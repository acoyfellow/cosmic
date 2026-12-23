// Loads the Blood build of the emitter. Same call shape as emitPatch().
import { readFileSync } from 'node:fs';

export function loadBlood(path) {
  const x = new WebAssembly.Instance(new WebAssembly.Module(readFileSync(path))).exports;
  x.__wasm_call_ctors?.();
  const IN = 4096, OUT = 256, src = x.blood_alloc(IN, 16) >>> 0, out = x.blood_alloc(OUT, 16) >>> 0;
  if (!src || !out) throw new Error('blood_alloc failed');
  const enc = new TextEncoder();
  let mem = new Uint8Array(x.memory.buffer);
  return (line) => {
    if (mem.buffer !== x.memory.buffer) mem = new Uint8Array(x.memory.buffer);
    const { read, written } = enc.encodeInto(line, mem.subarray(src, src + IN));
    if (read !== line.length) throw new Error('line too long');
    const n = x.scalpel_emit(src, written, out, OUT);
    if (n < 0) throw new Error(`blood ${n}`);
    return mem.slice(out, out + n);
  };
}
