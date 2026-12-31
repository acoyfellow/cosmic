import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createTransfusion } from '../src/lab/transfusion-runtime.js';
import { emitPatch } from '../transfusion/scalpel/emit.mjs';
import { handleLab } from '../src/lab/index.js';

const corpus = JSON.parse(fs.readFileSync(new URL('../transfusion/corpus/edits.json', import.meta.url)));
const boot = async () => {
  const rt = createTransfusion();
  rt.commit(await rt.stage(rt.BOOT));
  rt.draw();
  return rt;
};

test('transfusion: all 200 corpus edits are accepted or rejected as labelled, and state survives', async () => {
  const rt = await boot();
  let accepted = 0, rejected = 0;
  for (const e of corpus.edits) {
    rt.tick();
    const before = rt.header();
    const active = rt.tbl.get(0);
    const spec = rt.parseCosm(e.cosm);
    if (e.broken) {
      await assert.rejects(rt.stage(spec), (err) => err.stage === 'layout', e.id);
      assert.equal(rt.tbl.get(0), active);
      assert.deepEqual(rt.header(), before);
      rejected++;
    } else {
      const r = rt.commit(await rt.stage(spec));
      assert.ok(r.stateKept, e.id);
      assert.deepEqual(rt.header().slice(0, 8), before.slice(0, 8));
      const ops = rt.draw();
      assert.equal(ops[2], rt.MODES.indexOf(spec.mode));
      assert.equal(ops[10], Math.fround(spec.xw));
      assert.equal(ops[19], rt.counter);
      accepted++;
    }
  }
  assert.deepEqual([accepted, rejected, rt.counter, rt.rollbacks], [192, 8, 200, 0]);
});

test('transfusion: every fault is rejected by the gate meant for it, live slot and memory untouched', async () => {
  const rt = await boot();
  const want = { layout: 'layout', trap: 'replay', nan: 'drawlist', scribble: 'state', oob: 'replay', truncated: 'module' };
  assert.deepEqual(rt.FAULTS.slice().sort(), Object.keys(want).sort());
  for (const [fault, stage] of Object.entries(want)) {
    const active = rt.tbl.get(0), image = Buffer.from(rt.mem.buffer.slice(0));
    await assert.rejects(rt.stage(rt.BOOT, fault), (e) => e instanceof rt.Rejected && e.stage === stage, fault);
    assert.equal(rt.tbl.get(0), active);
    assert.ok(image.equals(Buffer.from(rt.mem.buffer)));
  }
  assert.ok(await rt.stage(rt.BOOT), 'a good patch still verifies after rejections');
});

test('transfusion: a gate-zero style module without env.tbl and slot_id is not ABI v1', async () => {
  const rt = await boot();
  await assert.rejects(rt.stage(Uint8Array.from([0, 97, 115, 109, 1, 0, 0, 0])), (e) => e.stage === 'abi');
});

test('transfusion: parity hash is reproducible across hosts and distinguishes edits', async () => {
  const a = await boot(), b = await boot();
  for (let n = 0; n < 50; n++) b.tick();
  const red = { ...a.BOOT, color: '#ef4444' };
  assert.equal((await a.stage(red)).parity, (await b.stage(red)).parity);
  assert.notEqual((await a.stage(red)).parity, (await a.stage(a.BOOT)).parity);
});

test('transfusion: Scalpel, a separate compiler, produces patches this host accepts with the same parity hash', async () => {
  const rt = await boot();
  for (const e of corpus.edits) {
    const theirs = rt.stage(emitPatch(e.cosm));
    if (e.broken) await assert.rejects(theirs, (err) => err.stage === 'layout', e.id);
    else assert.equal((await theirs).parity, (await rt.stage(rt.parseCosm(e.cosm))).parity, e.id);
  }
});

test('transfusion: plain-English edits', async () => {
  const rt = createTransfusion();
  const say = (t, base = rt.BOOT) => rt.interpret(t, base);
  let r = say('make it breathe, turn it red');
  assert.deepEqual([r.spec.breath, r.spec.color, r.spec.xw, r.unknown.length], [1, '#ef4444', 0.55, 0]);
  assert.equal(say('stop breathing', r.spec).spec.breath, 0);
  assert.equal(say('stop breathing', r.spec).spec.xw, 0.55);
  assert.equal(say('breathe slowly').spec.xw, 0.55);
  assert.equal(say('fold it into a tesseract and spin faster').spec.mode, 'tesseract');
  assert.deepEqual(say('do my taxes').unknown, ['do my taxes']);
  assert.throws(() => say('scene4d mode=nope'), /unknown mode/);
  assert.throws(() => say('scene4d xw=NaN'), /between/);
  assert.equal(rt.formatCosm(rt.parseCosm(rt.formatCosm(r.spec))), rt.formatCosm(r.spec));
});

test('transfusion: page is served on both routes and only it may compile WebAssembly', async () => {
  const redir = await handleLab(new Request('https://x.test/transfusion'), {});
  assert.equal(redir.status, 301);
  assert.equal(redir.headers.get('location'), '/lab/transfusion');
  for (const p of ['/lab/transfusion']) {
    const res = await handleLab(new Request('https://x.test' + p), {});
    assert.equal(res.status, 200);
    assert.match(res.headers.get('content-security-policy'), /script-src [^;]*'wasm-unsafe-eval'/);
    const html = await res.text();
    for (const [, js] of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) new Function(js);
  }
  const other = await handleLab(new Request('https://x.test/lab/4d'), {});
  assert.doesNotMatch(other.headers.get('content-security-policy'), /wasm-unsafe-eval/);
});
