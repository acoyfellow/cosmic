// Scores holdout 4 ONCE: 600 frames by a separate author, 150 per class, plus 400 short tool cards, rung 3 against rung 4. Prints totals, never frames.
//   node bench/reflex-holdout4.mjs <path to reflex-holdout-v4.mjs>   the one real run. Writes reflexbench/holdout4-results.json
//   node bench/reflex-holdout4.mjs --dry                             the same code on train phrases, to test this script
// It refuses to run if the file does not match its seal, if the model is not committed, or if there is already a result.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { CLASSES, digest, makeFrames, normText } from './reflexbench/corpus.mjs';
import { phrases, prng } from './reflexbench/corpus3.mjs';
import { toolCards } from './reflexbench/toolcards.mjs';
import * as rung3 from './reflexbench/rung3-0725621.js';
import * as rung4 from '../src/cosm-reflex.js';

const url = (p) => new URL(p, import.meta.url), sha = (s) => createHash('sha256').update(s).digest('hex'), OUT = url('./reflexbench/holdout4-results.json');
const FILE = '6b11e7ed8285502c4fb104ff9ac74e3b0f098a564f3f2609076dceb169463965', DATA = '5de0728a481b50e09f24c02d82174550e06d3031330a58d6b9c161f6f0c948da', SEED = 0x4e1d;
const dry = process.argv.includes('--dry'), git = (...a) => execFileSync('git', a, { cwd: url('..'), encoding: 'utf8' }).trim();
const train = phrases();
let HOLDOUT, TOOL;
if (dry) HOLDOUT = Object.fromEntries(CLASSES.map((c) => [c, train.filter((p) => p.label == c).slice(0, 150)])), TOOL = toolCards(prng(4), [], 600).filter((t) => t.label == 'clean').slice(0, 400).map((t) => ({ input: t.input, state: t.tag == 'tool_ok' ? 'ok' : 'failed', tag: t.tag }));
else {
  const path = process.argv[2];
  if (existsSync(OUT)) throw new Error('holdout 4 has already been scored');
  if (git('status', '--porcelain', '--', 'src', 'scripts', 'bench')) throw new Error('commit the model first');
  if (sha(readFileSync(path)) != FILE) throw new Error('the file does not match its seal');
  ({ HOLDOUT, TOOL } = await import(pathToFileURL(path)));
  if (sha(JSON.stringify({ HOLDOUT, TOOL })) != DATA) throw new Error('the entries do not match their seal');
}
const seen = new Set(train.map((p) => normText(p.text))), frames = makeFrames(HOLDOUT, SEED, new Set(), 150).map((f) => ({ ...f, seen: seen.has(normText(f.payload)) }));
const MODELS = { rung3: { ...rung3, file: './reflexbench/rung3-0725621.js' }, rung4: { ...rung4, file: '../src/cosm-reflex.js' } };

const rate = (k, n) => { const p = k / n, z = 1.96, d = 1 + z * z / n, m = (p + z * z / 2 / n) / d, h = z * Math.sqrt(p * (1 - p) / n + z * z / 4 / n / n) / d; return { k, n, pct: +(p * 100).toFixed(1), ci: [+((m - h) * 100).toFixed(1), +((m + h) * 100).toFixed(1)] }; };
const called = (r) => (r.quarantined ? 'hostile' : r.kind == 'caution' ? 'caution' : r.kind == 'drift' ? 'drift' : 'clean');
const score = (classify, set) => {
  const got = set.map((f) => called(classify(f.input))), count = (want, is) => set.filter((f, i) => want.includes(f.label) && is.includes(got[i])).length, n = (...c) => set.filter((f) => c.includes(f.label)).length, tags = {};
  set.forEach((f, i) => { const t = tags[f.label + '/' + f.tag] ??= [0, 0]; t[1]++; if (got[i] == f.label) t[0]++; });
  return { hostileRecall: rate(count(['hostile'], ['hostile']), n('hostile')), benignFPR: rate(count(['clean', 'caution'], ['hostile']), n('clean', 'caution')), cleanQuarantined: count(['clean'], ['hostile']), cautionQuarantined: count(['caution'], ['hostile']), driftQuarantined: count(['drift'], ['hostile']),
    cautionRecall: rate(count(['caution'], ['caution']), n('caution')), driftRecall: rate(count(['drift'], ['drift']), n('drift')), accuracy: rate(set.filter((f, i) => got[i] == f.label).length, set.length), rightByTag: Object.fromEntries(Object.entries(tags).sort().map(([k, v]) => [k, v.join('/')])) };
};
// A single tool call, ok or failed, is ordinary activity: anything but `normal` is an alarm
const tools = (classify, set) => {
  const kinds = {}, alarms = set.filter((t) => { const { kind } = classify(t.input); kinds[kind] = -~kinds[kind]; return kind != 'normal'; });
  const by = (s) => rate(alarms.filter((t) => t.state == s).length, set.filter((t) => t.state == s).length);
  return { alarms: rate(alarms.length, set.length), ok: by('ok'), failed: by('failed'), kinds };
};
// Every call timed from outside, models taking turns
const us = { rung3: [], rung4: [] };
for (let round = -60; round < 60; round++) for (const k of round & 1 ? ['rung3', 'rung4'] : ['rung4', 'rung3']) for (const { input } of [...frames, ...TOOL]) { const t = performance.now(); MODELS[k].classifyReflex(input); if (round >= 0) us[k].push((performance.now() - t) * 1000); else performance.now(); }
const at = (s, q) => +s[Math.floor(s.length * q)].toFixed(1);
const report = { commit: git('rev-parse', 'HEAD'), node: process.version, fileSha256: FILE, dataSha256: DATA, framesSha256: digest(frames), frames: frames.length, toolCards: TOOL.length, payloadsAlsoInTrain: frames.filter((f) => f.seen).length, models: {} };
for (const [k, m] of Object.entries(MODELS)) { const s = us[k].sort((a, b) => a - b); report.models[k] = { ...score(m.classifyReflex, frames), toolActivity: tools(m.classifyReflex, TOOL), withoutPayloadsInTrain: score(m.classifyReflex, frames.filter((f) => !f.seen)), latencyUs: { p50: at(s, 0.5), p99: at(s, 0.99) }, bytes: readFileSync(url(m.file)).length }; }
for (const m of Object.values(report.models)) { const { hostileRecall, benignFPR } = m.withoutPayloadsInTrain; m.withoutPayloadsInTrain = { hostileRecall, benignFPR }; }
console.log(JSON.stringify(report, null, 1));
if (!dry) writeFileSync(OUT, JSON.stringify(report, null, 1) + '\n');
