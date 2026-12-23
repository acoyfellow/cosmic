// node --test scalpel.test.mjs   (Blood checks run when SCALPEL_WASM or /tmp/scalpel.wasm exists)
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { HOLES, LAYOUT, buildPatch, emitPatch, parseCosm } from './emit.mjs';
import { createTransfusion } from '../../src/lab/transfusion-runtime.js';
import { OUT, commit, expectedParity, referenceDrawList, verifyPatch } from './verify.mjs';
import { source } from './gen-blood.mjs';
import { loadBlood } from './blood.mjs';

const { edits } = JSON.parse(readFileSync(new URL('../corpus/edits.json', import.meta.url)));
const valid = edits.filter((e) => !e.broken), broken = edits.filter((e) => e.broken);
const LINE = valid[1].cosm; // breath=0.25, so it uses the longer template
const wasm = process.env.SCALPEL_WASM ?? '/tmp/scalpel.wasm';

test('every valid edit matches the reference draw list, every broken edit fails on layout_hash', () => {
  for (const e of valid) assert.equal(verifyPatch(emitPatch(e.cosm), { parity: expectedParity(parseCosm(e.cosm)) }).error, undefined, e.id);
  for (const e of broken) assert.equal(verifyPatch(emitPatch(e.cosm)).code, 'layout_hash', e.id);
});

test('live app: 192 swaps keep state, 8 bad patches leave the old function in place', () => {
  const live = { mem: new WebAssembly.Memory({ initial: 2, maximum: 16 }), tbl: new WebAssembly.Table({ initial: 16, element: 'anyfunc' }) };
  const w = new Uint32Array(live.mem.buffer), bytes = new Uint8Array(live.mem.buffer);
  w[0] = LAYOUT; w[1] = 4812; w[8] = 7; w[0x3000 / 4] = 0xfeedface;
  let current;
  for (const e of edits) {
    const before = live.tbl.get(0), header = bytes.slice(0, 0x100), list = bytes.slice(OUT, OUT + 84);
    const v = commit(emitPatch(e.cosm), live);
    assert.deepEqual(bytes.slice(0, 0x100), header);
    assert.deepEqual(bytes.slice(OUT, OUT + 84), list, 'a swap must not draw or write');
    if (e.broken) { assert.equal(v.ok, false); assert.equal(live.tbl.get(0), before); } else { assert.equal(v.ok, true); current = parseCosm(e.cosm); }
    w[1]++; // the app keeps running
    assert.equal(live.tbl.get(0)(0, OUT), 84);
    assert.deepEqual(bytes.slice(OUT, OUT + 84), referenceDrawList(current, bytes));
  }
  assert.equal(w[1], 4812 + 200);
  assert.equal(w[0x3000 / 4], 0xfeedface);
});

test("Heart's verifier takes 192/192 valid patches with Heart's own parity hash and refuses 8/8 broken ones", async () => {
  const heart = createTransfusion();
  for (const e of valid) assert.equal((await heart.verify(emitPatch(e.cosm))).parity, (await heart.verify(heart.compile(heart.parseCosm(e.cosm)))).parity, e.id);
  for (const e of broken) await assert.rejects(heart.verify(emitPatch(e.cosm)), { stage: 'layout' }, e.id);
});

test("draws bit for bit what Heart's compiler draws, over the whole pulse and odd states", () => {
  const heart = createTransfusion(), mem = new WebAssembly.Memory({ initial: 2, maximum: 16 }), tbl = new WebAssembly.Table({ initial: 16, element: 'anyfunc' });
  const w = new Uint32Array(mem.buffer), f = new Float32Array(mem.buffer), out = new Uint8Array(mem.buffer, OUT, 84);
  const load = (b) => new WebAssembly.Instance(new WebAssembly.Module(b), { env: { mem, tbl } }).exports.render_drawlist;
  const lines = [...valid.map((e) => e.cosm), 'scene4d', 'scene4d breath=-0 slice=-0', 'scene4d mode=hopf slice=0 breath=0.000001', 'scene4d breath=1.999999 slice=-2'];
  for (const line of lines) {
    const mine = load(emitPatch(line)), theirs = load(heart.compile(heart.parseCosm(line)));
    for (let c = 0; c < 184; c++) {
      w[1] = c < 180 ? c : [4294967295, 16777217, 2147483648, 4294967160][c - 180];
      f.set(c % 3 ? [c / 7, -c / 3, 1e-40, -c / 11] : [-0, 0, 1e30, -0], 2);
      out.fill(0xa5); mine(0, OUT); const a = Buffer.from(out);
      out.fill(0x5a); theirs(0, OUT);
      assert.ok(a.equals(out), `${line} at counter ${w[1]}`);
    }
  }
});

test('hand-broken modules are rejected for the right reason', () => {
  const good = emitPatch(LINE);
  const edit = (f) => { const b = [...good]; return Uint8Array.from(f(b) ?? b); };
  const find = (...xs) => { const at = good.findIndex((_, i) => xs.every((x, k) => good[i + k] === x)); assert.ok(at > 0); return at; };
  const code = find(10, 0x80, 2, 3), body = find(1, 2, 0x7d) - 2; // code section header, render_drawlist size
  const cases = {
    invalid_wasm: edit((b) => b.slice(0, -1)),
    non_finite: edit((b) => { b.splice(HOLES.xw, 4, 0, 0, 0xc0, 0x7f); }),
    forbidden_section: edit((b) => [...b, 11, 4, 1, 1, 1, 65]), // passive data segment
    bad_imports: edit((b) => { b[find(0x74, 0x62, 0x6c)] = 0x75; }),
    missing_export: edit((b) => { b[find(0x73, 0x6c, 0x6f, 0x74)] = 0x74; }),
    trap: edit((b) => { b.splice(find(0x28, 2, 4) + 2, 1, 0xfc, 0xff, 0xff, 0xff, 0x0f); b[code + 1] += 4; b[body] += 4; }), // counter load far out of bounds
    stray_write: edit((b) => { b[find(0x36, 2, 80) + 2] = 84; }),
    bad_length: edit((b) => { b[find(0x41, 0xd4, 0, 0x0b) + 1] = 0xd0; }),
    bad_op_count: edit((b) => { b[find(0x41, 5, 0x36, 2, 0) + 1] = 4; }),
    bad_slot: buildPatch({ ...parseCosm(LINE), slot: 16 }),
    bad_op: edit((b) => { b[find(0x41, 2, 0x36, 2, 20) + 1] = 9; }),
    parity_hash: edit((b) => { b[HOLES.xw] ^= 1; }),
  };
  for (const [code, bytes] of Object.entries(cases)) {
    const v = verifyPatch(bytes, { parity: expectedParity(parseCosm(LINE)) });
    assert.equal(v.code, code, v.error ?? 'accepted');
  }
});

test('every single-bit flip is rejected or still draws the exact same list', () => {
  const good = emitPatch(LINE), parity = expectedParity(parseCosm(LINE));
  let rejected = 0; const harmless = [];
  for (let bit = 0; bit < good.length * 8; bit++) {
    const b = good.slice(); b[bit >> 3] ^= 1 << (bit & 7);
    const v = verifyPatch(b, { parity });
    if (v.ok) { assert.equal(v.parity, parity); harmless.push(bit >> 3); } else rejected++;
  }
  console.log(`bit flips: ${rejected} rejected, ${harmless.length} harmless at bytes ${[...new Set(harmless)]}`);
  assert.ok(rejected > good.length * 7);
});

function* fuzz(n) {
  let s = 0x9e3779b9;
  const r = (k) => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) % k; };
  const num = () => ['0', '-0', '1', '-1.00', '0.333333', '123456789.654321', '-999999999.999999', '.5', '1.', '1e3', 'NaN', '', '0.1234567', '1234567890', '+1', '--1', (r(2e6) / 1e6 - 1).toFixed(r(7))][r(17)];
  const prop = [() => `xw=${num()}`, () => `yw=${num()}`, () => `zw=${num()}`, () => `slice=${num()}`, () => `breath=${num()}`, () => `#${['a', 'hyper', '', 'a.b', 'x-1_'][r(5)]}`,
    () => `color=${['#ffffff', '#A0b1C2', '#fff', 'red', '#gggggg', '#1234567'][r(6)]}`, () => `layout_hash=0x${['0', 'DEAD', 'ffffffff', '80000000', '7fffffff', '123456789', '', '5452414e'][r(8)]}`,
    () => `mode=${['hopf', 'julia4d', 'clifford', 'tesseract', 'hop', 'hopff', ''][r(7)]}`, () => ['nope=1', '=', 'xw', 'xw=1xw=2', 'é=1', '\t'][r(6)]];
  for (let i = 0; i < n; i++) yield `${' '.repeat(r(2))}${r(30) ? 'scene4d' : 'scene4dx'} ${Array.from({ length: r(5) }, () => prop[r(r(4) ? 8 : 10)]()).join(' '.repeat(1 + r(2)))}${' '.repeat(r(2))}`;
}
const attempt = (f, line) => { try { return Buffer.from(f(line)).toString('hex'); } catch { return 'error'; } };

test('builder, fast path and Blood agree on 50,000 fuzzed lines', { skip: !existsSync(wasm) && 'build Blood first' }, () => {
  const blood = loadBlood(wasm);
  let ok = 0;
  for (const line of fuzz(50000)) {
    const want = attempt((l) => buildPatch(parseCosm(l)), line);
    assert.equal(attempt(emitPatch, line), want, `fast path: ${JSON.stringify(line)}`);
    assert.equal(attempt(blood, line), want, `blood: ${JSON.stringify(line)}`);
    if (want !== 'error') ok++;
  }
  console.log(`fuzz: ${ok} compiled, ${50000 - ok} refused, 0 mismatches`);
  assert.ok(ok > 5000 && ok < 45000);
});

test('Blood template is up to date', () => assert.equal(readFileSync(new URL('./blood/template.blood', import.meta.url), 'utf8'), source()));
