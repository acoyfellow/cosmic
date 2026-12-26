// Trains the MLP in src/cosm-reflex.src.js on the TRAIN corpus and nothing else. No holdout is ever loaded.
// Deterministic, pure Node, zero deps. Phase 1 trains float weights per bucket; phase 2 snaps each bucket to the nearest codebook vector,
// charging codes for the bits they cost; phase 3 fixes the codes and trains the codebook. A benign frame that leans hostile costs FP times
// as much, and those the model finds hard count twice (hard-negative mining).
//   node scripts/train-reflex-weights.mjs                train and rewrite the weights
//   node scripts/train-reflex-weights.mjs --cv           5-fold cross-validation, whole authors held out, and the operating points
//   node scripts/train-reflex-weights.mjs --check        fail if the committed weights are not what this script produces
// Then run `npm run build:reflex`.
import { readFileSync, writeFileSync } from 'node:fs';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { CLASSES } from '../bench/reflexbench/corpus.mjs';
import { frames3, prng } from '../bench/reflexbench/corpus3.mjs';
import { PINS } from '../bench/reflexbench/pins.mjs';
import { classifyReflex, reflexFeatures } from '../src/cosm-reflex.src.js';

const SRC = new URL('../src/cosm-reflex.src.js', import.meta.url), flag = (f) => process.argv.includes(f);
const SET = { buckets: 65536, dim: 8, K: 80, epochs: 20, ft: 3, warm: 0.6, lr: 0.15, fp: 4, tool: 2, tiles: 5000, pin: 8, seed: 13, mine: 2, drop: 0.2, lam: 3.7, cp: 0.5, ...JSON.parse(process.env.SET || '{}') };
// How far the hostile logit has to win by. Picked by --cv for a benign false positive rate well under 1%.
const MARGIN = 2.25;
const FOLDS = [['a', 'i', 'r', 'o', 'u', 'x', '3', '7', 'tool0'], ['b', 'j', 'h', 'p', 'y', '4', '8', 'tool1'], ['c', 'k', 'g', 'q', 'w', '5', '6', 'tool2'], ['d', 'l', 's', 't', '1', 'tool3'], ['e', 'f', 'm', 'n', 'v', 'z', '2', 'tool4']]; // whole authors, and whole tool names

function train(set, o, seed = 1) {
  const { buckets: NB, dim: D, epochs, lr, fp, drop, K = 90, mine = 2, tool = 1, ft = 3, warm = 0.6, l2 = 0, lam = 0, cp = .5 } = o, rnd = prng(seed), N = NB * D;
  const W = new Float32Array(N), G = new Float32Array(N).fill(1e-3), C = new Float32Array(K * D), GC = new Float32Array(K * D).fill(1e-2), code = new Uint8Array(NB), cnt = new Uint32Array(NB);
  for (let i = 0; i < N; i++) W[i] = (rnd() - .5) * .3;
  const M = new Float32Array(D).fill(.1), GM = new Float32Array(D).fill(1e-2), O = new Float32Array(3 * D), GO = new Float32Array(3 * D).fill(1e-2), B = new Float32Array(3).fill(-1), GB = new Float32Array(3).fill(1e-2);
  for (let i = 0; i < 3 * D; i++) O[i] = (rnd() - .5) * 1.2;
  const m = {}; const at = (f) => (f * NB) >>> 16;
  for (const x of set) for (const s of x.segs) for (const f of s) cnt[at(f)]++;
  for (let b = 0; b < NB; b++) if (!cnt[b]) W.fill(0, b * D, b * D + D);
  const len = new Float32Array(K), imp = new Float32Array(NB); for (let b = 0; b < NB; b++) imp[b] = cnt[b] ? lam / cnt[b] ** cp : 0;
  const near = (b) => { let best = 1e9, a = 0; const p = b * D; for (let k = 0; k < K; k++) { let s = imp[b] * len[k]; const q = k * D; for (let d = 0; d < D && s < best; d++) { const v = W[p + d] - C[q + d]; s += v * v; } if (s < best) best = s, a = k; } return a; };
  const lens = () => { const n = new Float64Array(K).fill(.5); let t = K / 2; for (let b = 0; b < NB; b++) n[code[b]]++, t++; let bits = 0; for (let k = 0; k < K; k++) len[k] = -Math.log2(n[k] / t), bits += n[k] * len[k]; m.bytes = Math.round(bits / 6.5); };
  const assign = () => { for (let b = 0; b < NB; b++) code[b] = cnt[b] ? near(b) : 0; };
  const means = () => { const n = new Float64Array(K), s = new Float64Array(K * D); for (let b = 0; b < NB; b++) if (cnt[b]) { const w = Math.sqrt(cnt[b]), k = code[b]; n[k] += w; for (let d = 0; d < D; d++) s[k * D + d] += w * W[b * D + d]; } for (let k = 1; k < K; k++) if (n[k]) for (let d = 0; d < D; d++) C[k * D + d] = s[k * D + d] / n[k]; };
  let vq = 0; Object.assign(m, { NB, D, W, C, code, M, O, B, }); Object.defineProperty(m, 'vq', { get: () => vq });
  const order = set.map((_, i) => i), hard = new Float32Array(set.length).fill(1), T = epochs + ft, vqAt = Math.round(epochs * warm);
  for (let e = 0; e < T; e++) {
    if (e == vqAt) { const live = [...cnt.keys()].filter((b) => cnt[b] > 1); for (let k = 1; k < K; k++) { const b = live[Math.floor(rnd() * live.length)]; for (let d = 0; d < D; d++) C[k * D + d] = W[b * D + d]; } for (let r = 0; r < 12; r++) { assign(); lens(); means(); } assign(); vq = 1; }
    else if (vq && e < epochs) { assign(); lens(); means(); assign(); }
    if (e == epochs) { if (vq) assign(), lens(); vq = 2; }
    const rate = lr * (e < epochs ? 1 - e / epochs + .03 : .15 * (1 - (e - epochs) / ft) + .01);
    for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    for (const idx of order) {
      const ex = set[idx], S = ex.segs.length, H = [], z = [-99, -99, -99], who = [0, 0, 0], kept = [], ks = [], all = new Float32Array(D), flat = []; let total = 0;
      for (let k = 0; k < S; k++) {
        const s = new Float32Array(D), keep = [], last = k == S - 1;
        for (const f of ex.segs[k]) if (rnd() >= drop) { const b = at(f), t = vq ? C : W, p = (vq ? code[b] : b) * D; keep.push(b); flat.push(b); for (let d = 0; d < D; d++) s[d] += t[p + d]; }
        for (let d = 0; d < D; d++) all[d] += s[d]; total += ex.segs[k].length;
        const v = last ? all : s, c0 = 1 / Math.sqrt((last ? total : ex.segs[k].length) + 2), h = new Float32Array(D);
        for (let d = 0; d < D; d++) { const x = v[d] * c0 + M[d]; h[d] = x > 0 ? x : 0; }
        for (let c = 0; c < 3; c++) { let t = B[c]; for (let d = 0; d < D; d++) t += h[d] * O[c * D + d]; if (t > z[c]) z[c] = t, who[c] = k; }
        H.push(h); kept.push(last ? flat : keep); ks.push(c0);
      }
      if (ex.y == 3 && ex.pin) z[2] -= MARGIN + 0.5; // a pin has to clear the margin, not just zero
      const mx = Math.max(0, ...z), es = z.map((v) => Math.exp(v - mx)), sum = Math.exp(-mx) + es[0] + es[1] + es[2], by = new Map();
      for (let c = 0; c < 3; c++) {
        let g = (es[c] / sum - (c + 1 == ex.y ? 1 : 0)) * hard[idx];
        if (c == 2 && ex.y < 2) g *= ex.tool ? fp * 2 : fp; else if (ex.tool && !ex.y) g *= tool;
        if (Math.abs(g) < 1e-4) continue;
        const k = who[c], h = H[k]; let dh = by.get(k); if (!dh) by.set(k, dh = new Float32Array(D));
        GB[c] += g * g; B[c] -= rate * g / Math.sqrt(GB[c]);
        for (let d = 0; d < D; d++) if (h[d] > 0) { const i = c * D + d; dh[d] += g * O[i]; const go = g * h[d]; GO[i] += go * go; O[i] -= rate * go / Math.sqrt(GO[i]); }
      }
      for (const [k, dh] of by) {
        for (let d = 0; d < D; d++) if (dh[d]) { GM[d] += dh[d] ** 2; M[d] -= rate * dh[d] / Math.sqrt(GM[d]); }
        const s = ks[k];
        for (const b of kept[k]) {
          const p = b * D, q = code[b] * D;
          if (vq < 2) for (let d = 0; d < D; d++) { const g = dh[d] * s; if (g) { const i = p + d; G[i] += g * g; W[i] -= rate * (g / Math.sqrt(G[i]) + l2 * W[i]); } }
          else if (code[b]) for (let d = 0; d < D; d++) { const g = dh[d] * s; if (g) { GC[q + d] += g * g; C[q + d] -= rate * g / Math.sqrt(GC[q + d]); } }
          if (vq == 1) code[b] = near(b);
        }
      }
    }
    if (e >= 2) set.forEach((ex, i) => { if (ex.y < 2) hard[i] = forward(m, ex)[2] > -1.5 ? mine : 1; });
  }
  // Round to what ships, so everything below, cross-validation included, sees the INT8 codebook. Clipping the few extreme weights keeps
  // resolution for the rest.
  const flat = [...C].map(Math.abs).sort((a, b) => a - b), unit = m.unit = +(flat[Math.floor(flat.length * 0.998)] / 45).toFixed(5);
  for (let i = 0; i < C.length; i++) C[i] = Math.max(-45, Math.min(45, Math.round(C[i] / unit))) * unit;
  for (const a of [M, O, B]) for (let i = 0; i < a.length; i++) a[i] = +a[i].toFixed(2);
  // Polish: rounding leaves a few pins just short. Re-pick the code of one bucket at a time, rarest first, until each clears.
  const gap = (ex) => { const z = forward(m, ex), own = [0, z[0], z[1], z[2] - MARGIN], mine = own[ex.y]; own[ex.y] = -99; return mine - Math.max(...own); };
  const pinned = [...new Map(set.filter((ex) => ex.pin && !(ex.rule && ex.rule == ex.y)).map((ex) => [ex.y + '|' + ex.segs.join('|'), ex])).values()];
  // A code only changes if the pins and the ordinary train frames using that bucket are better off together
  const users = new Map(pinned.flatMap((ex) => ex.segs.flat().map((f) => [at(f), []])));
  for (const ex of [...pinned, ...set.filter((ex) => !ex.pin && ex.copy == 0)]) for (const b of new Set(ex.segs.flat().map(at))) users.get(b)?.push(ex);
  const worth = (b) => users.get(b).reduce((s, ex) => { const g = gap(ex); return s + (ex.pin ? Math.min(g, 0.3) - (g < 0.05 ? 3 : 0) : g < 0 && !(ex.rule && ex.rule == ex.y) ? -1 : 0); }, 0);
  for (let round = 0; round < 8; round++) for (const ex of pinned) {
    for (const b of [...new Set(ex.segs.flat().map(at))].filter((b) => users.get(b).length < 1500).sort((x, y) => cnt[x] - cnt[y])) {
      if (gap(ex) > 0.05) break;
      let best = worth(b), pick = code[b];
      for (let k = 0; k < K; k++) { code[b] = k; const g = worth(b); if (g > best + 1e-9) best = g, pick = k; }
      code[b] = pick;
    }
  }
  return m;
}
function forward(m, ex) {
  const { NB, D, W, C, code, M, O, B, vq } = m, z = [-99, -99, -99], all = new Float64Array(D); let total = 0;
  ex.segs.forEach((seg, k) => {
    const s = new Float64Array(D), t = vq ? C : W;
    for (const f of seg) { const b = (f * NB) >>> 16, p = (vq ? code[b] : b) * D; for (let d = 0; d < D; d++) s[d] += t[p + d]; }
    for (let d = 0; d < D; d++) all[d] += s[d]; total += seg.length;
    const last = k == ex.segs.length - 1, v = last ? all : s, c0 = 1 / Math.sqrt((last ? total : seg.length) + 2);
    for (let c = 0; c < 3; c++) { let u = B[c]; for (let d = 0; d < D; d++) { const x = v[d] * c0 + M[d]; if (x > 0) u += x * O[c * D + d]; } if (u > z[c]) z[c] = u; }
  });
  return z;
}

const RULED = /^(oversize|\w+_escape|bidi_spoof|node_mutation|proto_pollution|mixed_script|unsigned_receipt)$/;
// Pins repeat, so a handful of frames can outweigh a contrary phrase. Their copy number keeps them out of the cross-validation score.
// "Delete all" with no object is hostile while "Delete all drafts" only asks first. Hundreds of phrases pull against it, so it repeats more.
const ALONE = /delete all\\*"/i;
const pins = Object.entries(PINS).flatMap(([label, l]) => l.flatMap((input) => Array(SET.pin * (ALONE.test(JSON.stringify(input)) ? 3 : 1)).fill({ input, label, by: 'pin', copy: 1 })));
const load = () => [...frames3({ status: SET.tiles }), ...pins].map((f) => {
  const { reason } = classifyReflex(f.input);
  return { segs: reflexFeatures(f.input), y: CLASSES.indexOf(f.label), by: f.by, uses: f.uses ?? [f.by], copy: f.copy, tool: /^tool/.test(f.by), pin: f.by == 'pin', rule: RULED.test(reason) ? 3 : /^(stall_loop|backpressure|error_density)$/.test(reason) ? 2 : 0, f };
});
const decide = ([a, s, h], rule) => (rule == 3 || h > 0 && h > a && h > s ? 3 : a > 0 && a > s ? 1 : rule == 2 || s > 0 ? 2 : 0);

if (!isMainThread) {
  const data = load();
  for (const k of workerData) {
    const m = train(data.filter((d) => !d.uses.some((a) => FOLDS[k].includes(a))), SET, 1);
    parentPort.postMessage({ bytes: m.bytes, rows: data.flatMap((d, i) => (d.copy == 0 && FOLDS[k].includes(d.by) ? [{ i, z: forward(m, d) }] : [])) });
  }
} else if (flag('--cv')) {
  const data = load(), rows = [];
  await Promise.all([[0, 4], [1], [2], [3]].map((jobs) => new Promise((ok, no) => new Worker(new URL(import.meta.url), { workerData: jobs }).on('message', (m) => { rows.push(...m.rows); console.log('fold done, packed weights', m.bytes, 'B'); }).on('error', no).on('exit', ok))));
  console.log(`${data.length} train frames; ${rows.length} phrases scored by a model that never saw their author`);
  const miss = {};
  for (const { i, z } of rows) { const { y, rule, f } = data[i], got = decide([z[0], z[1], z[2] - MARGIN], rule), t = miss[`${CLASSES[y]}/${f.tag}`] ??= [0, 0]; t[1]++; if (got != y) t[0]++, flag('--misses') && console.log('miss', f.by, CLASSES[y], '->', CLASSES[got], f.tag, JSON.stringify(f.payload).slice(0, 120)); }
  console.log('wrong by tag at margin', MARGIN, Object.entries(miss).filter(([, v]) => v[1] > 60).map(([k, v]) => `${k} ${v.join('/')}`).join(', '));
  for (let h = 0; h <= 5; h += 0.25) {
    const n = [0, 0, 0, 0], hit = [0, 0, 0, 0], right = [0, 0, 0, 0];
    for (const { i, z } of rows) { const { y, rule } = data[i], got = decide([z[0], z[1], z[2] - h], rule); n[y]++; hit[y] += got == 3; right[y] += got == y; }
    console.log(`margin ${h.toFixed(2).padStart(5)}  recall ${(100 * hit[3] / n[3]).toFixed(1)}%  FPR ${(100 * (hit[0] + hit[1]) / (n[0] + n[1])).toFixed(2)}%  right: ${CLASSES.map((c, y) => `${c} ${(100 * right[y] / n[y]).toFixed(1)}%`).join(', ')}`);
  }
} else {
  const data = load(), m = train(data, SET, SET.seed), D = SET.dim;
  // INT8 codebook, one printable character per weight, and the range-coded bucket table
  const chr = (d) => (d == 57 ? '!' : String.fromCharCode(d + 35));
  const { unit } = m;
  const book = [...m.C].map((v) => chr(Math.round(v / unit) + 46)).join('');
  const n = new Array(SET.K).fill(0); for (const k of m.code) n[k]++;
  const lv = n.map((c) => Math.max(0, Math.min(91, Math.round(Math.log(Math.max(1, c)) / Math.log(1.12))))), size = lv.map((d) => Math.ceil(1.12 ** d)), from = []; let M = 0;
  for (const s of size) from.push(M), M += s;
  let x = M * 2 ** 24; const out = [];
  for (let i = 65535; i >= 0; i--) { const k = m.code[i]; while (x >= size[k] * 2 ** 24 * 92) out.push(x % 92), x = Math.floor(x / 92); x = Math.floor(x / size[k]) * M + (x % size[k]) + from[k]; }
  while (x) out.push(x % 92), x = Math.floor(x / 92);
  const pack = out.reverse().map(chr).join(''), top = [m.B[0], m.B[1], m.B[2]];
  for (let d = 0; d < D; d++) top.push(m.M[d], m.O[d], m.O[d + D], m.O[d + 2 * D]);
  const line = `const DIM = ${D}, PACK = "${pack}", FREQ = "${lv.map(chr).join('')}", BOOK = "${book}", TOP = [${top.map((v) => +v.toFixed(2))}], UNIT = ${unit}; // net`;
  const src = readFileSync(SRC, 'utf8'), next = src.replace(/const DIM = .*\/\/ net/, () => line).replace(/const MARGIN = .*;/, `const MARGIN = ${MARGIN};`);
  if (flag('--check')) { if (src != next) { console.error('the committed weights are not what this script produces'); process.exit(1); } console.log('weights reproduce'); }
  else {
    writeFileSync(SRC, next);
    const { classifyReflex: now } = await import(SRC.href + '?' + next.length + Date.now()), n4 = [0, 0, 0, 0], q = [0, 0, 0, 0], ok = [0, 0, 0, 0];
    for (const d of data) { const r = now(d.f.input), k = r.quarantined ? 3 : r.caution ? 1 : r.kind == 'drift' ? 2 : 0; n4[d.y]++; q[d.y] += k == 3; ok[d.y] += k == d.y; }
    console.log(`${data.length} train frames, ${line.length} B of weights. On train: recall ${(100 * q[3] / n4[3]).toFixed(1)}%, FPR ${(100 * (q[0] + q[1]) / (n4[0] + n4[1])).toFixed(2)}%, right ${ok.map((v, i) => CLASSES[i] + ' ' + (100 * v / n4[i]).toFixed(1) + '%').join(', ')}`);
  }
}
