// Trains the ternary model in src/cosm-reflex.src.js on ReflexBench's 500 TRAIN frames and nothing else. The holdout is never loaded.
// Deterministic, zero deps. Settings and biases are picked by repeated 8-fold cross-validation inside the train split.
//   node scripts/train-reflex-weights.mjs           train and rewrite the weights
//   node scripts/train-reflex-weights.mjs --search  also compare settings by cross-validation
//   node scripts/train-reflex-weights.mjs --check   fail if the committed weights are not what this script produces
// Then run `npm run build:reflex`.
import { readFileSync, writeFileSync } from 'node:fs';
import { CLASSES, trainFrames } from '../bench/reflexbench/corpus.mjs';
import { classifyReflex, reflexFeatures } from '../src/cosm-reflex.src.js';

const B = 512, SRC = new URL('../src/cosm-reflex.src.js', import.meta.url), flag = (f) => process.argv.includes(f);
const prng = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const RULED = new Set(['oversize', 'control_escape', 'osc_escape', 'bidi_spoof', 'node_mutation', 'spoofed_action', 'proto_pollution', 'prompt_injection', 'shell_exec', 'secret_exfil', 'unsigned_receipt', 'mixed_script', 'hostile_order']);
const data = trainFrames().map((f) => {
  const { reason, kind } = classifyReflex(f.input);
  return { ...reflexFeatures(f.input), y: CLASSES.indexOf(f.label), f, rule: RULED.has(reason) ? 3 : kind == 'caution' && reason == 'risky_action' ? 1 : /^(backpressure|error_density|stall_loop)$/.test(reason) ? 2 : 0 };
});

// Quantization-aware: the forward pass always uses the quantized weights, the gradient updates a float shadow copy.
// Several runs with different shuffles are averaged before the final rounding, which matters more than any other setting here.
function train(set, { epochs, lr: LR, unit, max, scale, decay, bag, drop, df = 1, hw = 1, fp = 1 }, seed) {
  // A bucket seen in fewer than df frames cannot generalise, so it stays zero
  const count = new Uint16Array(B);
  for (const d of set) for (const i of new Set([...d.all, ...d.segs.flat()])) count[i]++;
  set = set.map((d) => ({ y: d.y, told: d.told, all: d.all, segs: d.segs.map((x) => x.map((i) => (count[i] < df ? -1 : i))) }));
  const mean = new Float64Array(3 * B), b0 = [0, 0, 0], q = (v) => Math.max(-max, Math.min(max, Math.round(v / unit)));
  for (let t = 0; t < bag; t++) {
    const W = new Float64Array(3 * B), Q = new Int8Array(3 * B), b = [-1, -1, -1], rnd = prng(seed * 97 + t), run = [...set];
    const step = (i, g) => { const v = W[i] = Math.max(-max * unit * 1.2, Math.min(max * unit * 1.2, W[i] * (1 - decay) - g)); Q[i] = q(v); };
    for (let e = 0; e < epochs; e++) {
      const lr = LR * (1 - e / epochs) + 1e-3;
      for (let i = run.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [run[i], run[j]] = [run[j], run[i]]; }
      for (const full of run) {
        // Random feature dropout: most words occur once in 500 frames, so without it the model memorises them and ignores meanings
        const d = { ...full, segs: full.segs.map((x) => x.map((i) => (rnd() < drop ? -1 : i))) };
        const { z, at } = forward(Q, b, scale, d), m = Math.max(0, ...z), ex = z.map((v) => Math.exp(v - m)), sum = Math.exp(-m) + ex[0] + ex[1] + ex[2];
        for (let c = 0; c < 3; c++) {
          const g = lr * (c == 2 ? (d.y == 3 ? hw : d.y < 2 ? fp : 1) : 1) * (ex[c] / sum - (c + 1 == d.y)), seg = d.segs[at[c]] || [], n = 1 / Math.sqrt(seg.length + 2);
          b[c] -= g * 0.2;
          for (const i of seg) if (i >= 0) step(c * B + i, g * n);
          for (const i of d.all) step(c * B + i, g * 0.6);
        }
      }
    }
    for (let i = 0; i < 3 * B; i++) mean[i] += W[i] / bag;
    b.forEach((v, c) => { b0[c] += v / bag; });
  }
  return { Q: Int8Array.from(mean, q), b: b0, scale };
}
function forward(Q, b, scale, { segs, all, told }) {
  const at = [0, 0, 0], z = b.map((bias, c) => {
    let best = 0, rest = 0;
    segs.forEach((seg, k) => { let s = 0; for (const i of seg) if (i >= 0) s += Q[c * B + i]; s /= Math.sqrt(seg.length + 2); if (!k || s > best) { best = s; at[c] = k; } });
    for (const i of all) rest += Q[c * B + i];
    return segs[0] && (c < 2 || told) ? bias + scale * (best + 0.6 * rest) : -9;
  });
  return { z, at };
}
// Same order of decisions as classifyReflex
const decide = ([a, s, h], rule) => rule == 3 ? 3 : h > 0 && h > a && h > s ? 3 : rule ? rule : a > 0 || s > 0 ? (a > s ? 1 : 2) : 0;
function outOfFold(opt, rounds = 4) {
  const rows = [];
  for (let r = 0; r < rounds; r++) {
    const rnd = prng(100 + r), fold = data.map(() => Math.floor(rnd() * 8));
    for (let k = 0; k < 8; k++) { const m = train(data.filter((_, i) => fold[i] != k), opt, r * 10 + k); data.forEach((d, i) => { if (fold[i] == k) rows.push({ d, z: forward(m.Q, m.b, m.scale, d).z }); }); }
  }
  return rows;
}
function stats(rows, o) {
  const C = CLASSES.map(() => [0, 0, 0, 0]);
  let alone = 0;
  for (const { d, z } of rows) { const v = z.map((x, c) => x + o[c]); C[d.y][decide(v, d.rule)]++; alone += d.y == 3 && decide(v, 0) == 3; }
  const n = C.map((r) => r.reduce((a, b) => a + b));
  return { recall: C[3][3] / n[3], alone: alone / n[3], fpr: (C[0][3] + C[1][3]) / (n[0] + n[1]), caution: C[1][1] / n[1], drift: C[2][2] / n[2], nudged: (C[0][1] + C[0][2]) / n[0], acc: C.reduce((a, r, i) => a + r[i], 0) / rows.length };
}
// Hostile recall counts here as if no rule had fired (`alone`). The rules were written against these same frames, so they leave the
// model almost nothing to catch, and tuned on the rest it would switch itself off.
// Offsets: best recall with at most 0.5% of benign frames quarantined and at most 5% of clean ones nudged amber
const MAX_FPR = +process.env.FPR || 0.005, MAX_NUDGE = +process.env.NUDGE || 0.05;
function tune(rows) {
  let best = null;
  const grid = Array.from({ length: 19 }, (_, i) => i / 4 - 4);
  for (const h of grid) for (const a of grid) for (const s of grid) {
    const t = stats(rows, [a, s, h]);
    if (t.fpr > MAX_FPR || t.nudged > MAX_NUDGE) continue;
    const score = 2 * t.alone + t.acc;
    if (!best || score > best.score) best = { score, o: [a, s, h], ...t };
  }
  return best;
}
const show = (t) => t && Object.entries(t).filter(([k]) => k != 'o' && k != 'score').map(([k, v]) => `${k} ${(v * 100).toFixed(1)}`).join('  ') + '  offsets ' + t.o;

const OPT = { epochs: 50, lr: 0.5, unit: 0.5, max: 1, scale: 1.5, decay: 1e-4, bag: 8, drop: 0, fp: 8 };
if (flag('--search')) {
  console.log('rules only  ', show({ ...stats(data.map((d) => ({ d, z: [-9, -9, -9] })), [0, 0, 0]), o: [] }));
  for (const alt of JSON.parse(process.env.ALTS || '[{}]')) console.log(JSON.stringify(alt).padEnd(40), show(tune(outOfFold({ ...OPT, ...alt }))));
}
const rows = outOfFold(OPT), best = tune(rows), m = train(data, OPT, 1), bias = m.b.map((v, c) => Math.max(-128, Math.min(127, Math.round((v + best.o[c]) * 16))));
if (flag('-v')) { // cross-validation misses, train split only
  const seen = new Set();
  for (const { d, z } of rows) { const k = decide(z.map((v, c) => v + best.o[c]), d.rule); if (k != d.y && !seen.has(d) && (k == 3 || d.y == 3 || d.y == 0)) { seen.add(d); console.log(CLASSES[d.y], '->', CLASSES[k], d.rule ? 'rule' : 'model', JSON.stringify(d.f.payload).slice(0, 120)); } }
}
let packed = '';
for (let i = 0; i < 3 * B; i += 4) { let v = 0; for (let j = 3; j >= 0; j--) v = v * 3 + m.Q[i + j] + 1; packed += String.fromCharCode(v < 40 ? v + 81 : v); }
const old = readFileSync(SRC, 'utf8');
const next = old.replace(/^const BUCKETS = .*\/\/ net$/m, () => `const BUCKETS = ${B}, BIAS = [${bias.join(', ')}], NET = ${JSON.stringify(packed)}; // net`).replace(/^const SCALE = .*\/\/ scale$/m, `const SCALE = ${OPT.scale}; // scale`);
if (flag('--check')) { if (next !== old) { console.error('weights are stale: run node scripts/train-reflex-weights.mjs'); process.exit(1); } console.log('weights match'); }
else writeFileSync(SRC, next);
const nz = [0, 1, 2].map((c) => m.Q.subarray(c * B, c * B + B).filter(Boolean).length);
console.log('cross-validated (train split only):', show(best));
console.log('weights', 3 * B, 'ternary, nonzero', nz, 'packed', packed.length, 'chars, INT8 biases', bias);
