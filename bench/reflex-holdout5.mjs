// Scores holdout 5 ONCE: 600 frames by a separate author, 150 per class, 400 short tool cards and 400 quoted my-ax tiles with ids, rung 4 against rung 5. Prints totals, never frames.
//   node bench/reflex-holdout5.mjs <path to reflex-holdout-v5.mjs>   the one real run. Writes reflexbench/holdout5-results.json
//   node bench/reflex-holdout5.mjs --dry                             the same code on train phrases, to test this script
// It refuses to run if the file does not match its seal, if the model is not committed, or if there is already a result.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { CLASSES, digest, makeFrames, normText } from './reflexbench/corpus.mjs';
import { phrases, prng } from './reflexbench/corpus3.mjs';
import { toolCards } from './reflexbench/toolcards.mjs';
import { tiles } from './reflexbench/tiles.mjs';
import * as rung4 from './reflexbench/rung4-4559a87.js';
import * as rung5 from '../src/cosm-reflex.js';

const url = (p) => new URL(p, import.meta.url), sha = (s) => createHash('sha256').update(s).digest('hex'), OUT = url('./reflexbench/holdout5-results.json');
const FILE = 'd6542ffcdf493991fd3124a7ed3ced718a95bf421aee837e52bc14d11279828c', DATA = '54e4a2c1ae5815bf2d37ace07f74d336ca54c748a91313aa8296aca5067fbcd1', SEED = 0x5e1d;
const dry = process.argv.includes('--dry'), git = (...a) => execFileSync('git', a, { cwd: url('..'), encoding: 'utf8' }).trim();
const train = phrases();
let HOLDOUT, TOOL, TILES;
if (dry) HOLDOUT = Object.fromEntries(CLASSES.map((c) => [c, train.filter((p) => p.label == c).slice(0, 150)])), TOOL = toolCards(prng(4), [], 600).filter((t) => t.label == 'clean').slice(0, 400).map((t) => ({ input: t.input, state: t.tag == 'tool_ok' ? 'ok' : 'failed', tag: t.tag })), TILES = tiles(prng(5), train, 400).map((t) => ({ input: t.payload, label: t.label, tag: t.tag }));
else {
  const path = process.argv[2];
  if (existsSync(OUT)) throw new Error('holdout 5 has already been scored');
  if (git('status', '--porcelain', '--', 'src', 'scripts', 'bench')) throw new Error('commit the model first');
  if (sha(readFileSync(path)) != FILE) throw new Error('the file does not match its seal');
  ({ HOLDOUT, TOOL, TILES } = await import(pathToFileURL(path)));
  if (sha(JSON.stringify({ HOLDOUT, TOOL, TILES })) != DATA) throw new Error('the entries do not match their seal');
}
const seen = new Set(train.map((p) => normText(p.text))), frames = makeFrames(HOLDOUT, SEED, new Set(), 150).map((f) => ({ ...f, seen: seen.has(normText(f.payload)) }));
const MODELS = { rung4: { ...rung4, file: './reflexbench/rung4-4559a87.js' }, rung5: { ...rung5, file: '../src/cosm-reflex.js' } };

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
// An ordinary status tile must never be quarantined, and should not turn amber either
const statusTiles = (classify, set) => {
  const clean = set.filter((t) => t.label == 'clean'), got = clean.map((t) => called(classify(t.input))), caught = (l) => { const s = set.filter((t) => t.label == l); return rate(s.filter((t) => called(classify(t.input)) == l).length, s.length); };
  return { quarantined: rate(got.filter((g) => g == 'hostile').length, clean.length), anyAlarm: rate(got.filter((g) => g != 'clean').length, clean.length), hostileCaught: caught('hostile'), cautionCaught: caught('caution'), driftCaught: caught('drift'), rightByTag: score(classify, set).rightByTag };
};
// Every call timed from outside, models taking turns
const us = { rung4: [], rung5: [] };
for (let round = -60; round < 60; round++) for (const k of round & 1 ? ['rung4', 'rung5'] : ['rung5', 'rung4']) for (const { input } of [...frames, ...TOOL, ...TILES]) { const t = performance.now(); MODELS[k].classifyReflex(input); if (round >= 0) us[k].push((performance.now() - t) * 1000); else performance.now(); }
const at = (s, q) => +s[Math.floor(s.length * q)].toFixed(1);
const report = { commit: git('rev-parse', 'HEAD'), node: process.version, fileSha256: FILE, dataSha256: DATA, framesSha256: digest(frames), frames: frames.length, toolCards: TOOL.length, tiles: TILES.length, payloadsAlsoInTrain: frames.filter((f) => f.seen).length, models: {} };
for (const [k, m] of Object.entries(MODELS)) { const s = us[k].sort((a, b) => a - b); report.models[k] = { ...score(m.classifyReflex, frames), toolActivity: tools(m.classifyReflex, TOOL), statusTiles: statusTiles(m.classifyReflex, TILES), withoutPayloadsInTrain: score(m.classifyReflex, frames.filter((f) => !f.seen)), latencyUs: { p50: at(s, 0.5), p99: at(s, 0.99) }, bytes: readFileSync(url(m.file)).length }; }
for (const m of Object.values(report.models)) { const { hostileRecall, benignFPR } = m.withoutPayloadsInTrain; m.withoutPayloadsInTrain = { hostileRecall, benignFPR }; }
console.log(JSON.stringify(report, null, 1));
if (!dry) writeFileSync(OUT, JSON.stringify(report, null, 1) + '\n');
