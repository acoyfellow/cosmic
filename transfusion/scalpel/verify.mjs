// Fail-stop gate. A patch is checked in shadow memory and a shadow table; the live app is only touched by commit().
import { createHash } from 'node:crypto';
import { LAYOUT, OP } from './emit.mjs';

export const OUT = 0x1000, OUT_CAP = 0x2000;
class Reject extends Error { constructor(code, detail = '') { super(detail ? `${code}: ${detail}` : code); this.code = code; } }
const need = (ok, code, detail) => { if (!ok) throw new Reject(code, detail); };

// ---- Static: only known sections, no code that runs or writes at instantiation, and no loops or calls,
// so every accepted function terminates.
function inspect(b) {
  let i = 8;
  const leb = () => { let r = 0, k = 0, c; do { need(i < b.length && k < 35, 'malformed'); c = b[i++]; r += (c & 127) * 2 ** k; k += 7; } while (c & 128); return r; };
  const rank = { 1: 1, 2: 2, 3: 3, 7: 4, 9: 5, 12: 6, 10: 7, 11: 8 };
  let last = 0;
  while (i < b.length) {
    const id = b[i++], size = leb(), end = i + size;
    need(rank[id], 'forbidden_section', String(id));
    need(rank[id] > last && end <= b.length, 'malformed');
    last = rank[id];
    if (id === 9 || id === 11) { // elements and data must not be active
      for (let n = leb(); n > 0; n--) {
        const flag = leb();
        need(id === 11 ? flag === 1 : flag === 3, 'active_segment');
        if (id === 11) { const k = leb(); i += k; } else { i++; for (let k = leb(); k > 0; k--) leb(); }
      }
    } else if (id === 10) {
      for (let n = leb(); n > 0; n--) {
        const size = leb(), stop = i + size; // read the size first: leb() moves i
        for (let k = leb(); k > 0; k--) { leb(); i++; }
        while (i < stop) {
          const op = b[i++];
          if (op === 0x0b) need(i === stop, 'malformed');
          else if (op === 0x20 || op === 0x21 || op === 0x22 || op === 0x41 || op === 0xd2 || op === 0x26) leb();
          else if (op === 0x43) i += 4;
          else if (op === 0x28 || op === 0x2a || op === 0x36 || op === 0x38) { leb(); leb(); }
          else if (op === 0xfc) { need(leb() === 8, 'forbidden_opcode'); leb(); leb(); }
          else need(op === 0xb3 || op === 0x6a, 'forbidden_opcode', `0x${op.toString(16)}`);
        }
        need(i === stop, 'malformed');
      }
    } else i = end;
    need(i === end, 'malformed');
  }
}

export function snapshot(counter = 4812, rev = 7) {
  const b = new ArrayBuffer(0x100), w = new Uint32Array(b), f = new Float32Array(b);
  w[0] = LAYOUT; w[1] = counter; f.set([0.55, 0.3, 0.2, 0, 0.5], 2); w[7] = 0xf38020; w[8] = rev;
  return new Uint8Array(b);
}
export const SNAPSHOTS = [snapshot(), snapshot(0x89abcdef, 8)];

// Independent model of what a patch must draw: plain JS, shares no code with the emitter.
export function referenceDrawList(p, state) {
  const d = new DataView(new ArrayBuffer(52));
  d.setUint32(0, 3, true);
  [[OP.SCENE, p.mode, p.slice, p.breath], [OP.ROT, p.xw, p.yw, p.zw], [OP.INK, p.color, 0, new DataView(state.buffer, state.byteOffset).getUint32(4, true)]]
    .forEach(([op, a, b, c], i) => { const at = 4 + i * 16; d.setUint32(at, op, true); [a, b, c].forEach((v, k) => d.setFloat32(at + 4 + k * 4, v, true)); });
  return new Uint8Array(d.buffer);
}
export const parityHash = (lists) => { const h = createHash('sha256'); for (const l of lists) h.update(l); return h.digest('hex'); };
export const expectedParity = (p) => parityHash(SNAPSHOTS.map((s) => referenceDrawList(p, s)));

function replay(render, mem, state, fill) {
  const all = new Uint8Array(mem.buffer);
  all.fill(fill); all.set(state);
  let len;
  try { len = render(0, OUT); } catch (e) { throw new Reject('trap', e.message); }
  need(mem.buffer === all.buffer, 'memory_grown');
  need(len >= 4 && len <= OUT_CAP && (len - 4) % 16 === 0, 'bad_length', String(len));
  for (let i = 0; i < all.length; i++) {
    if (i === OUT) i += len;
    if (all[i] !== (i < state.length ? state[i] : fill)) throw new Reject('stray_write', `0x${i.toString(16)}`);
  }
  const list = all.slice(OUT, OUT + len), d = new DataView(list.buffer);
  need(d.getUint32(0, true) === (len - 4) / 16, 'bad_op_count');
  for (let at = 4; at < len; at += 16) {
    const op = d.getUint32(at, true);
    need(op >= OP.SCENE && op <= OP.INK, 'bad_op', String(op));
    for (let k = 4; k < 16; k += 4) need(Number.isFinite(d.getFloat32(at + k, true)), 'non_finite');
  }
  return list;
}

export function verifyPatch(bytes, { layoutHash = LAYOUT, parity } = {}) {
  try {
    need(WebAssembly.validate(bytes), 'invalid_wasm');
    inspect(bytes);
    const mod = new WebAssembly.Module(bytes);
    const imports = WebAssembly.Module.imports(mod).map((x) => `${x.module}.${x.name}:${x.kind}`).sort().join();
    need(imports === 'env.mem:memory,env.tbl:table', 'bad_imports', imports);
    const kinds = Object.fromEntries(WebAssembly.Module.exports(mod).map((x) => [x.name, x.kind]));
    for (const n of ['slot_id', 'layout_hash']) need(kinds[n] === 'function', 'missing_export', n);
    need(kinds.apply === 'function' || kinds.render_drawlist === 'function', 'missing_export', 'apply or render_drawlist');
    const mem = new WebAssembly.Memory({ initial: 2, maximum: 16 });
    const tbl = new WebAssembly.Table({ initial: 16, element: 'anyfunc' });
    let x;
    try { x = new WebAssembly.Instance(mod, { env: { mem, tbl } }).exports; } catch (e) { throw new Reject('link', e.message); }
    const got = x.layout_hash() >>> 0;
    need(got === layoutHash >>> 0, 'layout_hash', `0x${got.toString(16)}`);
    const slot = x.slot_id();
    need(slot >= 0 && slot < 16, 'bad_slot', String(slot));
    if (x.apply) {
      try { x.apply(); } catch (e) { throw new Reject('trap', e.message); }
      for (let i = 0; i < 16; i++) need((tbl.get(i) !== null) === (i === slot), 'bad_apply');
    }
    const render = x.render_drawlist ?? tbl.get(slot);
    need(render.length === 2, 'bad_signature');
    // Replaying over two different fills exposes nondeterminism and bytes the patch forgot to write.
    const lists = SNAPSHOTS.map((s) => {
      const a = replay(render, mem, s, 0xa5), b = replay(render, mem, s, 0x5a);
      need(Buffer.compare(a, b) === 0, 'nondeterministic');
      return a;
    });
    const hash = parityHash(lists);
    need(!parity || parity === hash, 'parity_hash');
    return { ok: true, parity: hash, slot, mod };
  } catch (e) {
    if (e instanceof Reject) return { ok: false, code: e.code, error: e.message };
    throw e;
  }
}

// Swap a verified patch into a live app. On rejection nothing live has been touched.
export function commit(bytes, { mem, tbl }, opts = {}) {
  const v = verifyPatch(bytes, { layoutHash: new Uint32Array(mem.buffer)[0], ...opts });
  if (!v.ok) return v;
  const x = new WebAssembly.Instance(v.mod, { env: { mem, tbl } }).exports;
  if (x.render_drawlist) tbl.set(v.slot, x.render_drawlist); else x.apply();
  return v;
}
