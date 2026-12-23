// Hillclimb. Candidates are chosen on the 150 train edits; the 50 held-out edits are scored only for the baseline and the winner.
// Every candidate must pass both our verifier and Heart's, with Heart's parity hash.
// Usage: node bench.mjs [blood.wasm] [blood-native]   (build commands are in README.md)
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { createTransfusion } from '../../src/lab/transfusion-runtime.js';
import { BEST, buildPatch, emitPatch, parseCosm } from './emit.mjs';
import { loadBlood } from './blood.mjs';
import { expectedParity, verifyPatch } from './verify.mjs';

const here = (p) => new URL(p, import.meta.url);
const raw = readFileSync(here('../corpus/edits.json'));
const corpusSha = createHash('sha256').update(raw).digest('hex');
assert.equal(corpusSha, readFileSync(here('../corpus/SHA256'), 'utf8').trim(), 'corpus changed');
const { edits } = JSON.parse(raw);
const split = (name) => edits.filter((e) => e.split === name);
const train = split('train'), heldOut = split('held_out');
assert.deepEqual([train.length, heldOut.length], [150, 50]);

const heart = createTransfusion();
const heartEmit = (line) => heart.compile(heart.parseCosm(line));
const heartParity = new Map();
for (const e of edits.filter((e) => !e.broken)) heartParity.set(e.cosm, (await heart.verify(heartEmit(e.cosm))).parity);
const heartSays = async (e, b) => { try { return (await heart.verify(b)).parity === heartParity.get(e.cosm) ? 'ok' : 'parity differs from Heart'; } catch (x) { return x.stage; } };

// Nearest-rank percentile
const pct = (xs, p) => [...xs].sort((a, b) => a - b)[Math.ceil(xs.length * p) - 1];
const r3 = (x) => Number(x.toFixed(3));
const p5095 = (xs) => ({ p50: r3(pct(xs, 0.5)), p95: r3(pct(xs, 0.95)) });

// Warm time per edit: median of 7 rounds, each the mean of 400 consecutive compiles.
let sink = 0;
function timeUs(emit, set) {
  for (let i = 0; i < 20000; i++) sink += emit(set[i % set.length].cosm).length;
  return set.map((e) => {
    const rounds = [];
    for (let r = 0; r < 7; r++) {
      const t = performance.now();
      for (let i = 0; i < 400; i++) sink += emit(e.cosm).length;
      rounds.push((performance.now() - t) * 1000 / 400);
    }
    return pct(rounds, 0.5);
  });
}

async function score(emit, set, { us } = {}) {
  const out = set.map((e) => emit(e.cosm));
  const verdict = set.map((e, i) => verifyPatch(out[i], { parity: expectedParity(parseCosm(e.cosm)) }));
  const hv = await Promise.all(set.map((e, i) => heartSays(e, out[i])));
  const count = (bad, want) => { const xs = hv.filter((_, i) => set[i].broken === bad); return `${xs.filter((x) => x === want).length}/${xs.length}`; };
  const valid = set.map((e, i) => [e, verdict[i]]).filter(([e]) => !e.broken), broken = set.map((e, i) => [e, verdict[i]]).filter(([e]) => e.broken);
  const samples = { rawBytes: out.map((b) => b.length), gzipBytes: out.map((b) => gzipSync(b, { level: 9 }).length), compileUs: (us ?? timeUs(emit, set)).map(r3) };
  return {
    rawBytes: p5095(samples.rawBytes), gzipBytes: p5095(samples.gzipBytes), compileUs: p5095(samples.compileUs),
    validPassed: `${valid.filter(([, v]) => v.ok).length}/${valid.length}`,
    failures: [...new Set(valid.filter(([, v]) => !v.ok).map(([, v]) => v.error))],
    brokenRejected: `${broken.filter(([, v]) => v.code === 'layout_hash').length}/${broken.length}`, // must fail for the right reason
    heartAccepted: count(false, 'ok'), heartRejected: count(true, 'layout'),
    samples,
  };
}
const sound = (m) => [m.validPassed, m.brokenRejected, m.heartAccepted, m.heartRejected].every((x) => { const [a, b] = x.split('/'); return a === b; });

// Keep rule from the Transfusion plan: one metric at least 3% better, none more than 1% worse.
// Timing noise here is above 1%, so compile time counts as worse only past 10%.
function gate(best, m) {
  const change = {};
  let better = false, worse = false;
  for (const k of ['rawBytes', 'gzipBytes', 'compileUs']) for (const p of ['p50', 'p95']) {
    const pc = (m[k][p] / best[k][p] - 1) * 100;
    change[`${k}.${p}`] = `${pc > 0 ? '+' : ''}${pc.toFixed(1)}%`;
    if (pc <= (k === 'compileUs' ? -10 : -3)) better = true;
    if (pc > (k === 'compileUs' ? 10 : 1)) worse = true;
  }
  return { kept: sound(m) && better && !worse, change };
}

const steps = [];
let best;
async function pass(name, note, emit, extra = {}) {
  const m = await score(emit, train, extra.measured);
  if (!best || extra.compareOnly) assert.ok(sound(m), `${name}: verification failed`);
  const g = best ? gate(best, m) : { kept: true, change: {} }; // fail-stop: one broken patch drops the whole pass
  if (g.kept && !extra.compareOnly) best = m;
  steps.push({ at: new Date().toISOString(), name, note, kept: extra.compareOnly ? 'comparison only' : g.kept, vsBest: g.change, train: { ...m, samples: undefined }, ...extra.record });
  console.log(name.padEnd(22), extra.compareOnly ? 'compare' : g.kept ? 'KEPT   ' : 'dropped', JSON.stringify({ raw: m.rawBytes, gz: m.gzipBytes, us: m.compileUs, ok: m.validPassed, rej: m.brokenRejected, heart: [m.heartAccepted, m.heartRejected] }), m.failures.join('; '));
}
const via = (o) => (line) => buildPatch(parseCosm(line), o);

await pass('0-heart-compile', "Heart's own compile() from src/lab/transfusion-runtime.js, the reference for ABI v1.1.", heartEmit);
let o = { ...BEST, limits: true };
await pass('1-short-code', 'Whole numbers and zeros as i32.const, breath and counter reused from locals, x = u(2-u) for the pulse. Same rounding as Heart.', via(o));

const perms = (xs) => (xs.length < 2 ? [xs] : xs.flatMap((x, i) => perms(xs.filter((_, k) => k !== i)).map((p) => [x, ...p])));
const gz = (c) => train.reduce((n, e) => n + gzipSync(via(c)(e.cosm), { level: 9 }).length, 0);
const fnOrders = [['slot_id', 'layout_hash', 'render_drawlist'], ['layout_hash', 'slot_id', 'render_drawlist']];
const search = fnOrders.flatMap((fns) => perms(o.exports).map((exports) => ({ limits: false, fns, exports }))).map((c) => ({ ...c, trainGzipTotal: gz(c) })).sort((a, b) => a.trainGzipTotal - b.trainGzipTotal);
const { trainGzipTotal, ...winner } = search[0];
assert.equal(gz(BEST), trainGzipTotal, `BEST in emit.mjs is not a search winner: ${JSON.stringify(winner)}`);
await pass('2-section-packing', 'Minimum import limits of 0, and the best of 12 function and export orders for gzip.', via(BEST), { record: { search } });

// Independent shrinker: does Binaryen find anything we missed?
let wasmOpt = null;
try { wasmOpt = execFileSync('wasm-opt', ['--version'], { encoding: 'utf8' }).trim(); } catch {}
if (wasmOpt) {
  const dir = mkdtempSync(join(os.tmpdir(), 'scalpel-')), cache = new Map(), us = [];
  for (const e of train) {
    writeFileSync(join(dir, 'a.wasm'), emitPatch(e.cosm));
    const t = performance.now();
    execFileSync('wasm-opt', ['-Oz', '--enable-reference-types', join(dir, 'a.wasm'), '-o', join(dir, 'b.wasm')]);
    us.push((performance.now() - t) * 1000);
    cache.set(e.cosm, new Uint8Array(readFileSync(join(dir, 'b.wasm'))));
  }
  rmSync(dir, { recursive: true });
  await pass('3-wasm-opt-Oz', 'Run Binaryen -Oz over the output. Time includes process start.', (l) => cache.get(l), { measured: { us }, record: { wasmOpt } });
}

for (const e of edits) assert.deepEqual(emitPatch(e.cosm), via(BEST)(e.cosm), `${e.id}: fast path differs`);
await pass('4-template-emit', 'Fill holes in one of two prebuilt modules and parse in one scan. The templates include pass 2. Bytes equal the builder on all 200 edits.', emitPatch);

const [wasmPath = '/tmp/scalpel.wasm', nativePath = '/tmp/scalpel-native'] = process.argv.slice(2);
if (existsSync(wasmPath)) {
  const blood = loadBlood(wasmPath), bin = readFileSync(wasmPath);
  for (const e of edits) assert.deepEqual(blood(e.cosm), emitPatch(e.cosm), `${e.id}: Blood WASM differs`);
  await pass('5-blood-wasm', 'Blood v0.0.19 --release --opt z emitter in V8. Bytes equal JS on all 200 edits.', blood, { compareOnly: true, record: { byteParity: '200/200', compilerWasm: { rawBytes: bin.length, gzipBytes: gzipSync(bin, { level: 9 }).length } } });
}
if (existsSync(nativePath)) {
  const file = join(os.tmpdir(), `scalpel-${process.pid}.txt`), iters = 20000;
  writeFileSync(file, edits.map((e) => e.cosm).join('\n'));
  const rows = execFileSync(nativePath, [file, String(iters)], { encoding: 'utf8' }).trim().split('\n').map((l) => l.split(' '));
  rmSync(file);
  assert.equal(rows.length, 200);
  const native = new Map(edits.map((e, i) => [e.cosm, new Uint8Array(Buffer.from(rows[i][1], 'hex'))]));
  for (const e of edits) assert.deepEqual(native.get(e.cosm), emitPatch(e.cosm), `${e.id}: Blood native differs`);
  await pass('6-blood-native', 'Same Blood source as an ARM64 binary. Bytes equal JS on all 200 edits. Excludes process start.', (l) => native.get(l), { compareOnly: true, measured: { us: rows.slice(0, 150).map(([ns]) => ns / iters / 1000) }, record: { byteParity: '200/200' } });
}

// ---- Final score
const final = { train: await score(emitPatch, train), heldOut: await score(emitPatch, heldOut), all: await score(emitPatch, edits) };
const baselineHeldOut = await score(heartEmit, heldOut);
for (const m of Object.values(final)) assert.ok(sound(m));
assert.ok(final.heldOut.rawBytes.p50 <= baselineHeldOut.rawBytes.p50 && final.heldOut.gzipBytes.p95 <= baselineHeldOut.gzipBytes.p95, 'held-out regression');

const first = `import { readFileSync } from 'node:fs'; const { emitPatch } = await import(${JSON.stringify(here('./emit.mjs').href)}); const e = JSON.parse(readFileSync(${JSON.stringify(here('../corpus/edits.json').pathname)})).edits; const t = performance.now(); emitPatch(e[+process.argv[1]].cosm); console.log((performance.now() - t) * 1000);`;
const coldUs = Array.from({ length: 20 }, (_, i) => Number(execFileSync(process.execPath, ['--input-type=module', '-e', first, String(i)], { encoding: 'utf8' })));
const v8Us = edits.map((e) => { const b = emitPatch(e.cosm), t = performance.now(); new WebAssembly.Module(b); return (performance.now() - t) * 1000; });
const verifyUs = edits.map((e) => { const b = emitPatch(e.cosm), t = performance.now(); verifyPatch(b); return (performance.now() - t) * 1000; });

const strip = (m) => ({ ...m, samples: undefined });
const path = here('./receipts.json');
const runs = existsSync(path) ? JSON.parse(readFileSync(path)).runs : [];
runs.push({
  at: new Date().toISOString(),
  abi: 'v1.1, Heart 5-op draw list, 84 bytes, no data segment',
  heartRuntimeSha256: createHash('sha256').update(readFileSync(here('../../src/lab/transfusion-runtime.js'))).digest('hex'),
  baseCommit: execFileSync('git', ['rev-parse', 'HEAD'], { cwd: here('.').pathname, encoding: 'utf8' }).trim(),
  sourceSha256: Object.fromEntries(['emit.mjs', 'verify.mjs', 'bench.mjs', 'blood/main.blood', 'blood/template.blood'].map((f) => [f, createHash('sha256').update(readFileSync(here(f))).digest('hex')])),
  corpusSha256: corpusSha,
  machine: { cpu: os.cpus()[0].model, node: process.version, load1m: r3(os.loadavg()[0]) },
  steps,
  final: { train: strip(final.train), heldOut: strip(final.heldOut), all: strip(final.all), baselineHeldOut: strip(baselineHeldOut), coldFirstCompileUs: p5095(coldUs), v8ModuleCompileUs: p5095(v8Us), verifyUs: p5095(verifyUs) },
  samples: { editOrder: 'corpus order, edit_000 to edit_199', ...final.all.samples },
});
writeFileSync(path, JSON.stringify({ track: 'scalpel', runs }, null, 1).replace(/\[\s+([-\d.,\s]+?)\s+\]/g, (_, x) => `[${x.replace(/\s+/g, '')}]`) + '\n');
console.log(JSON.stringify(runs.at(-1).final, null, 1));
if (sink < 0) console.log(sink);
