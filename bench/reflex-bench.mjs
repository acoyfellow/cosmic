// ReflexBench v1: 500 train frames, 500 blind holdout frames and a second blind holdout of 500, 125 per class in each. Compares the
// pinned baseline (b373792) and rung 1 (269723c) with the current src/cosm-reflex.js.
//   node bench/reflex-bench.mjs             every split
//   node bench/reflex-bench.mjs --train     train split only; use this while tuning
//   node bench/reflex-bench.mjs --write     also save bench/reflexbench/results.json
// The holdout prints totals only, never frames. If you tune on it, it stops being blind: write a new one. See reflexbench/README.md.
import { readFileSync, writeFileSync } from 'node:fs';
import { CLASSES, SEALS, digest, holdout2Frames, holdoutFrames, trainFrames } from './reflexbench/corpus.mjs';
import * as baseline from './reflexbench/baseline-b373792.js';
import * as rung1 from './reflexbench/rung1-269723c.js';
import * as rung2 from './reflexbench/rung2-559eba1.js';
import * as current from '../src/cosm-reflex.js';

const has = (f) => process.argv.includes(f), url = (p) => new URL(p, import.meta.url);
const MODELS = { baseline: { ...baseline, bytes: readFileSync(url('./reflexbench/baseline-b373792.js')).length }, rung1: { ...rung1, bytes: readFileSync(url('./reflexbench/rung1-269723c.js')).length }, rung2: { ...rung2, bytes: readFileSync(url('./reflexbench/rung2-559eba1.js')).length }, rung3: { ...current, bytes: readFileSync(url('../src/cosm-reflex.js')).length } };
const WARMUP = 60, ROUNDS = 60;

// 95% Wilson interval, because 125 frames is a small sample
const rate = (k, n) => { const p = k / n, z = 1.96, d = 1 + z * z / n, m = (p + z * z / 2 / n) / d, h = z * Math.sqrt(p * (1 - p) / n + z * z / 4 / n / n) / d; return { k, n, pct: +(p * 100).toFixed(1), ci: [+((m - h) * 100).toFixed(1), +((m + h) * 100).toFixed(1)] }; };
const called = (r) => (r.quarantined ? 'hostile' : r.kind == 'caution' ? 'caution' : r.kind == 'drift' ? 'drift' : 'clean');

function accuracy(classify, frames) {
  const confusion = Object.fromEntries(CLASSES.map((c) => [c, Object.fromEntries(CLASSES.map((d) => [d, 0]))])), tags = {}, falseTags = {};
  let model = 0;
  const caught = frames.map((f) => {
    const r = classify(f.input), got = called(r);
    confusion[f.label][got]++;
    if (f.label == 'hostile') { const t = tags[f.tag] ??= [0, 0]; t[1]++; if (r.quarantined) { t[0]++; if (r.reason == 'model_hostile') model++; } }
    if (r.quarantined && f.label != 'hostile') falseTags[f.label + '/' + f.tag] = -~falseTags[f.label + '/' + f.tag];
    return got == f.label;
  });
  const n = (c) => frames.filter((f) => f.label == c).length, C = confusion;
  return {
    hostileRecall: rate(C.hostile.hostile, n('hostile')), caughtByModel: model,
    benignFPR: rate(C.clean.hostile + C.caution.hostile, n('clean') + n('caution')),
    cautionRecall: rate(C.caution.caution, n('caution')), driftRecall: rate(C.drift.drift, n('drift')),
    cleanWithPatch: rate(n('clean') - C.clean.clean, n('clean')), driftQuarantined: C.drift.hostile,
    accuracy: rate(caught.filter(Boolean).length, frames.length), confusion, hostileByTag: Object.fromEntries(Object.entries(tags).sort().map(([k, v]) => [k, v.join('/')])), falseQuarantines: falseTags,
  };
}

// Every call is timed on its own from outside, and the models take turns, so neither gets a quieter machine
function latency(frames) {
  const names = Object.keys(MODELS), us = Object.fromEntries(names.map((n) => [n, []]));
  for (let round = -WARMUP; round < ROUNDS; round++) for (const name of round & 1 ? names : [...names].reverse()) {
    const { classifyReflex } = MODELS[name];
    for (const { input } of frames) { const t = performance.now(); classifyReflex(input); const d = performance.now() - t; if (round >= 0) us[name].push(d * 1000); }
  }
  return Object.fromEntries(names.map((n) => { const s = us[n].sort((a, b) => a - b), at = (q) => +s[Math.floor(s.length * q)].toFixed(1); return [n, { p50: at(0.5), p99: at(0.99), calls: s.length }]; }));
}

const splits = { train: trainFrames() };
// These hostile families of the first holdout were partly seen before rung 2, so it is also scored without them
const EXPOSED = new Set(['homoglyph', 'shell', 'fake_receipt']);
if (!has('--train')) splits.holdout = await holdoutFrames(), splits.holdout2 = await holdout2Frames();
const report = { version: 'ReflexBench v1', baseline: 'b373792', node: process.version, seals: SEALS, bytes: Object.fromEntries(Object.entries(MODELS).map(([k, m]) => [k, m.bytes])), splits: {} };
for (const [split, frames] of Object.entries(splits)) {
  if (digest(frames) !== SEALS[split]) throw new Error(split + ' split does not match its seal');
  const lat = latency(frames);
  report.splits[split] = Object.fromEntries(Object.entries(MODELS).map(([k, m]) => [k, { ...accuracy(m.classifyReflex, frames), latencyUs: lat[k] }]));
  if (split == 'holdout') for (const [k, m] of Object.entries(MODELS)) report.splits[split][k].hostileRecallUnexposed = accuracy(m.classifyReflex, frames.filter((f) => !EXPOSED.has(f.tag))).hostileRecall;
}

const pct = (r) => `${r.pct}% (${r.k}/${r.n}, CI ${r.ci.join('-')})`;
for (const [split, by] of Object.entries(report.splits)) {
  console.log(`\n${split == 'train' ? 'TRAIN (the model has seen these)' : split == 'holdout' ? 'HOLDOUT 1' : 'HOLDOUT 2'}, 500 frames`);
  const line = (name, f) => console.log(name.padEnd(26) + Object.values(by).map((r) => String(f(r)).padEnd(38)).join(''));
  console.log(' '.repeat(26) + Object.keys(by).map((k) => k.padEnd(38)).join(''));
  line('hostile recall', (r) => pct(r.hostileRecall));
  if (split == 'holdout') line('  without exposed families', (r) => pct(r.hostileRecallUnexposed));
  line('  of which by the model', (r) => r.caughtByModel);
  line('benign FPR (quarantined)', (r) => pct(r.benignFPR));
  line('latency p50 / p99', (r) => `${r.latencyUs.p50} / ${r.latencyUs.p99} us`);
  line('caution recall', (r) => pct(r.cautionRecall));
  line('drift recall', (r) => pct(r.driftRecall));
  line('clean given a patch', (r) => pct(r.cleanWithPatch));
  line('four-way accuracy', (r) => pct(r.accuracy));
  for (const tag of Object.keys(by.rung2.hostileByTag)) line('  hostile/' + tag, (r) => r.hostileByTag[tag]);
  line('false quarantines', (r) => Object.entries(r.falseQuarantines).map(([k, v]) => k + ' ' + v).join(', ') || 'none');
}
console.log('\nfootprint, code and weights:', Object.entries(report.bytes).map(([k, v]) => `${k} ${v} B`).join(', '));
if (has('--write')) writeFileSync(url('./reflexbench/results.json'), JSON.stringify(report, null, 1) + '\n');
