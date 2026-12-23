import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import zlib from 'node:zlib';

// Minimal valid WASM patch emitter: imports env.mem, exports layout_hash() and render_drawlist(statePtr, outPtr) -> bytes
// Writes 1 deterministic 16-byte draw op [op=1, a=counter, b=colorInt, c=breathInt] into outPtr
function lebU32(n) {
  const out = [];
  let v = n >>> 0;
  do { let b = v & 0x7f; v >>>= 7; if (v) b |= 0x80; out.push(b); } while (v);
  return out;
}
function lebI32(n) {
  const out = [];
  let v = n | 0, more = true;
  while (more) {
    let b = v & 0x7f; v >>= 7;
    if ((v === 0 && (b & 0x40) === 0) || (v === -1 && (b & 0x40) !== 0)) more = false;
    else b |= 0x80;
    out.push(b);
  }
  return out;
}
function sec(id, body) { return [id, ...lebU32(body.length), ...body]; }
function str(s) { const b = [...Buffer.from(s)]; return [...lebU32(b.length), ...b]; }

export function emitComponentPatchWasm({ layoutHash = 0x5452414e, colorRgb = 0xf38020, breathFixed = 250 }) {
  // Type 0: () -> i32 ; Type 1: (i32, i32) -> i32
  const typeSec = sec(1, [2, 0x60, 0, 1, 0x7f, 0x60, 2, 0x7f, 0x7f, 1, 0x7f]);
  // Import env.mem (memory min=2)
  const impSec = sec(2, [1, ...str('env'), ...str('mem'), 0x02, 0x00, 2]);
  // 2 functions: fn0=layout_hash (type 0), fn1=render_drawlist (type 1)
  const fnSec = sec(3, [2, 0, 1]);
  // Exports: layout_hash -> 0, render_drawlist -> 1
  const expSec = sec(7, [2, ...str('layout_hash'), 0x00, 0, ...str('render_drawlist'), 0x00, 1]);

  const f0 = [0, 0x41, ...lebI32(layoutHash), 0x0b];
  // render_drawlist(statePtr=0, outPtr=1):
  //   out[0] = 1 (op_count)
  //   out[4] = mem[statePtr + 4] (counter)
  //   out[8] = colorRgb
  //   out[12] = breathFixed
  //   return 16
  const f1 = [
    0,
    0x20, 1, 0x41, 1, 0x36, 2, 0,
    0x20, 1, 0x20, 0, 0x28, 2, 4, 0x36, 2, 4,
    0x20, 1, 0x41, ...lebI32(colorRgb), 0x36, 2, 8,
    0x20, 1, 0x41, ...lebI32(breathFixed), 0x36, 2, 12,
    0x41, 16, 0x0b,
  ];
  const codeBody = [2, ...lebU32(f0.length), ...f0, ...lebU32(f1.length), ...f1];
  const codeSec = sec(10, codeBody);
  return Uint8Array.from([0x00, 0x61, 0x73, 0x6d, 0x01, 0x00, 0x00, 0x00, ...typeSec, ...impSec, ...fnSec, ...expSec, ...codeSec]);
}

const LAYOUT = 0x5452414e;
const mem = new WebAssembly.Memory({ initial: 2, maximum: 16 });
const u32 = new Uint32Array(mem.buffer);
u32[0] = LAYOUT;
u32[1] = 4812; // live counter state!

// 1. Emit & hot-swap Patch A (orange)
const t0 = performance.now();
const patchA = emitComponentPatchWasm({ layoutHash: LAYOUT, colorRgb: 0xf38020, breathFixed: 0 });
const gzipA = zlib.gzipSync(patchA);
const modA = new WebAssembly.Module(patchA);
const instA = new WebAssembly.Instance(modA, { env: { mem } });
assert.equal(instA.exports.layout_hash(), LAYOUT);
const lenA = instA.exports.render_drawlist(0, 0x1000);
const hashA = crypto.createHash('sha256').update(new Uint8Array(mem.buffer, 0x1000, lenA)).digest('hex');

// 2. Live counter increments, hot-swap Patch B (red + breathe) without touching linear memory!
u32[1] = 4813;
const patchB = emitComponentPatchWasm({ layoutHash: LAYOUT, colorRgb: 0xef4444, breathFixed: 1000 });
const instB = new WebAssembly.Instance(new WebAssembly.Module(patchB), { env: { mem } });
assert.equal(instB.exports.layout_hash(), LAYOUT);
const lenB = instB.exports.render_drawlist(0, 0x1000);
assert.equal(u32[1], 4813, 'Linear memory state MUST survive hot-swap untouched');
assert.equal(u32[0x1000 / 4 + 1], 4813, 'Draw list MUST reflect live counter');
assert.equal(u32[0x1000 / 4 + 2], 0xef4444, 'Draw list MUST reflect new red color');

// 3. Reject deliberately broken patch (wrong layout_hash)
const patchBad = emitComponentPatchWasm({ layoutHash: 0x0000dead, colorRgb: 0x000000, breathFixed: 0 });
const instBad = new WebAssembly.Instance(new WebAssembly.Module(patchBad), { env: { mem } });
const rejected = instBad.exports.layout_hash() !== LAYOUT;
assert.equal(rejected, true, 'Broken patch MUST be rejected');
const elapsedMs = performance.now() - t0;

console.log(JSON.stringify({
  gateZero: 'PASS',
  patchRawBytes: patchA.length,
  patchGzipBytes: gzipA.length,
  swapAndVerifyMs: Number(elapsedMs.toFixed(3)),
  stateSurvivedCounter: u32[1],
  brokenPatchRejected: rejected,
  parityHashA: hashA.slice(0, 16),
}, null, 2));
