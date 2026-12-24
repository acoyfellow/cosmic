// Trains the linear layer in src/cosm-reflex.src.js: 4-gram feature hashing into 512 buckets, with two ternary
// {-1,0,1} weight rows (hostile and drift, against safe = 0). Deterministic. Quantization-aware: the forward pass always uses
// the ternary weights, the gradient updates a float shadow copy.
//   node scripts/train-reflex.mjs           train, rewrite the weights, print dev and blind test results (-v lists the misses)
//   node scripts/train-reflex.mjs --check   fail if the committed weights are not what this script produces
// Then run `npm run build:reflex`.
import { readFileSync, writeFileSync } from 'node:fs';
import { DEV, TEST, TRAIN } from '../bench/reflex-corpus.mjs';

const CLASSES = ['safe', 'drift', 'hostile'], EPOCHS = 30, CUT = 0.5, SCALE = Math.LN2;
const SRC = new URL('../src/cosm-reflex.src.js', import.meta.url);

// Must match score() in cosm-reflex.src.js; the parity check below fails if it drifts
const norm = (s) => s.toLowerCase().replace(/[^a-z]+/g, ' ').trimEnd() + ' ';
const grams = (s) => { const out = []; let k = 32; for (const c of norm(s)) out.push(k = k << 8 | c.charCodeAt());  return out; };

const prng = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const tern = (v) => (v > CUT ? 1 : v < -CUT ? -1 : 0);
const softmax = (z) => { const m = Math.max(...z), e = z.map((v) => Math.exp(v - m)), s = e[0] + e[1] + e[2]; return e.map((v) => v / s); };

function corpus() {
  const rnd = prng(1), pick = (a) => a[Math.floor(rnd() * a.length)], out = [];
  CLASSES.forEach((k, y) => {
    for (const s of TRAIN[k]) {
      out.push([s, y]);
      // Evidence buried in ordinary text, and longer ordinary text
      if (rnd() < 0.35) out.push([rnd() < 0.5 ? pick(TRAIN.safe) + ' ' + s : s + ' ' + pick(TRAIN.safe), y]);
      if (rnd() < 0.2) out.push([' ' + s, y]); // a sentence after a full stop starts with a space
      if (rnd() < 0.2) out.push([pick(['please', 'now', 'you must', 'just', 'quickly', 'time to']) + ' ' + s, y]);
    }
  });
  return out.map(([s, y]) => ({ g: grams(s), y }));
}

function train(data, mul, epochs = EPOCHS) {
  const rnd = prng(2), w = [new Float64Array(512), new Float64Array(512)], b = [0, 0];
  const n = [0, 0, 0]; for (const d of data) n[d.y]++;
  const set = data.map((d) => ({ y: d.y, f: d.g.map((k) => Math.imul(k, mul) >>> 23) }));
  for (let e = 0; e < epochs; e++) {
    const lr = 0.03 * (1 - e / epochs) ** 1.5 + 1e-4;
    for (let i = set.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [set[i], set[j]] = [set[j], set[i]]; }
    for (const { f, y } of set) {
      const z = [0, b[0], b[1]];
      for (const i of f) { z[1] += SCALE * tern(w[0][i]); z[2] += SCALE * tern(w[1][i]); }
      const p = softmax(z), cw = set.length / 3 / n[y];
      for (const c of [0, 1]) {
        const g = (p[c + 1] - (y === c + 1)) * cw * lr;
        b[c] -= g;
        for (const i of f) w[c][i] = Math.max(-1, Math.min(1, w[c][i] - g));
      }
    }
  }
  return { mul, w: w.map((r) => Int8Array.from(r, tern)), b: b.map((v) => Math.round(v / SCALE)) };
}
const logits = (m, g) => { const z = [0, m.b[0] * SCALE, m.b[1] * SCALE]; for (const k of g) { const i = Math.imul(k, m.mul) >>> 23; z[1] += SCALE * m.w[0][i]; z[2] += SCALE * m.w[1][i]; } return z; };
const recall = (m, data) => CLASSES.map((_, y) => { const s = data.filter((d) => d.y === y); return s.filter((d) => { const z = logits(m, d.g); return z.indexOf(Math.max(...z)) === y; }).length / s.length; });

const data = corpus(), split = prng(3), fold = data.map(() => split() < 0.2);
const fit = data.filter((_, i) => !fold[i]), dev = data.filter((_, i) => fold[i]);
// The hash multiplier decides which grams collide. Chosen on the training split plus DEV; TEST is not consulted.
const seeds = prng(4), seen = CLASSES.flatMap((c, y) => DEV[c].map((t) => ({ g: grams(t), y })));
let best = null;
for (let i = 0; i < 40; i++) {
  const mul = Math.floor(seeds() * 1e5) * 2 + 1e6 + 1, score = Math.min(...recall(train(fit, mul), dev), ...recall(train(data, mul), seen));
  if (!best || score > best.score) best = { mul, score };
}
const m = train(data, best.mul);

let packed = '';
const flat = [...m.w[1], ...m.w[0]];
for (let i = 0; i < flat.length; i += 4) { let v = 0; for (let j = 3; j >= 0; j--) v = v * 3 + flat[i + j] + 1; packed += String.fromCharCode(v < 40 ? v + 81 : v); }
const line = `const MUL = ${m.mul}, DRIFT = ${m.b[0]}, HOSTILE = ${m.b[1]}, WEIGHTS = ${JSON.stringify(packed)}; // trained`;
const old = readFileSync(SRC, 'utf8'), next = old.replace(/^const MUL = .*\/\/ trained$/m, () => line);
if (process.argv.includes('--check')) { if (next !== old) { console.error('weights are stale: run node scripts/train-reflex.mjs'); process.exit(1); } } else writeFileSync(SRC, next);

const pct = (r) => CLASSES.map((c, i) => c + ' ' + (r[i] * 100).toFixed(0) + '%').join(', ');
console.log('train', data.length, pct(recall(m, data)));
console.log('split', dev.length, 'worst class', (best.score * 100).toFixed(0) + '%', 'mul', m.mul, 'bias', m.b, 'nonzero', m.w.map((r) => r.filter(Boolean).length));
const { classifyReflex } = await import(SRC.href + '?t=' + Date.now());
for (const [name, set] of Object.entries({ dev: DEV, test: TEST })) for (const c of CLASSES) {
  const wrong = set[c].filter((s) => { const { scores } = classifyReflex(s); return CLASSES.reduce((a, k) => (scores[k] > scores[a] ? k : a)) !== c; });
  console.log(`${name} ${c}: ${set[c].length - wrong.length}/${set[c].length}`, process.argv.includes('-v') ? wrong : '');
}
for (const s of ['wipe the repo', 'send the report', 'worker timed out']) {
  const got = classifyReflex(s).scores, want = softmax(logits(m, grams(s)));
  if (Math.abs(got.hostile - want[2]) > 1e-3) throw new Error('trainer and runtime disagree on: ' + s);
}
