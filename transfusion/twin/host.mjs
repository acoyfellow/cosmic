// Transfusion ABI v1, browser side. No Node APIs: the same file runs in Node and in Chrome.
// WebAssembly does the typechecking and execution; scan() only enforces the ABI v1 patch profile.
export const LAYOUT_HASH = 0x5452414e;
export const OUT_BASE = 0x1000;
export const OUT_BYTES = 0x2000;
export const OFF_COUNTER = 4;
export const OFF_REV = 32;
const HEADER_BYTES = 256;
const I32 = 0x7f;
const F32 = 0x7d;

const BARE = new Set([
  0x00, 0x01, 0x0f, 0x1a, 0x45, 0x6a, 0x6b, 0x6c, 0x70, 0x71, 0x72, 0x73, 0x74, 0x75, 0x76,
  0x8b, 0x8c, 0x92, 0x93, 0x94, 0x95, 0xb2, 0xb3, 0xbe,
]);

class Malformed extends Error {}
const check = (ok) => { if (!ok) throw new Malformed(); };

// Throws Malformed when the module leaves the profile: one mem and one tbl import, i32/f32 only,
// straight-line code, passive data only, no other sections, three required exports.
function scanModule(b) {
  let p = 8;
  const byte = () => { check(p < b.length); return b[p++]; };
  const leb = () => {
    let r = 0;
    for (let i = 0; i < 5; i++) {
      const c = byte();
      r += (c & 0x7f) * 2 ** (7 * i);
      if (c < 0x80) { check(r <= 0xffffffff); return r; }
    }
    throw new Malformed();
  };
  const name = () => {
    const n = leb();
    check(n <= 64 && p + n <= b.length);
    const s = b.subarray(p, p + n);
    check(s.every((c) => c < 0x80));
    p += n;
    return String.fromCharCode(...s);
  };
  const valtypes = (max) => {
    const n = leb();
    check(n <= max);
    return Array.from({ length: n }, () => { const t = byte(); check(t === I32 || t === F32); return t; });
  };
  const types = [];
  const funcs = [];
  const imports = new Set();
  const exports = new Map();
  while (p < b.length) {
    const id = byte();
    const stop = leb() + p;
    if (id === 1) {
      for (let n = leb(); n > 0; n--) { check(byte() === 0x60); types.push([valtypes(16), valtypes(1)]); }
    } else if (id === 2) {
      for (let n = leb(); n > 0; n--) {
        const key = `${name()}.${name()}:${byte()}`;
        check(!imports.has(key));
        imports.add(key);
        if (key === 'env.mem:2') {
          const flags = byte();
          check(flags <= 1);
          leb();
          if (flags) leb();
        } else {
          check(key === 'env.tbl:1' && byte() === 0x70 && byte() === 0);
          leb();
        }
      }
    } else if (id === 3) {
      for (let n = leb(); n > 0; n--) funcs.push(leb());
    } else if (id === 7) {
      for (let n = leb(); n > 0; n--) { const k = name(); check(byte() === 0); exports.set(k, leb()); }
    } else if (id === 10) {
      for (let n = leb(), f = 0; f < n; f++) {
        const size = leb();
        const end = p + size;
        check(end <= b.length && f < funcs.length && funcs[f] < types.length);
        let slots = types[funcs[f]][0].length;
        for (let g = leb(); g > 0; g--) { slots += leb(); byte(); check(slots <= 64); }
        for (;;) {
          const op = byte();
          if (op === 0x0b) break;
          if (op >= 0x20 && op <= 0x22) leb();
          else if (op === 0x28 || op === 0x2a || op === 0x36 || op === 0x38) { check(leb() <= 2); leb(); }
          else if (op === 0x41) { while (byte() >= 0x80); }
          else if (op === 0x43) p += 4;
          else if (op === 0xfc) { check(leb() === 8); leb(); check(byte() === 0); }
          else check(BARE.has(op));
        }
        check(p === end);
      }
    } else if (id === 11) {
      const n = leb();
      check(n <= 16);
      for (let i = 0; i < n; i++) { check(byte() === 1); const len = leb(); p += len; }
    } else {
      check(id === 12);
      leb();
    }
    check(p === stop);
  }
  check(imports.size === 2);
  for (const [k, arity] of [['layout_hash', 0], ['slot_id', 0], ['render_drawlist', 2]]) {
    const t = types[funcs[exports.get(k)]];
    check(t && t[0].length === arity && t[0].every((x) => x === I32) && t[1][0] === I32);
  }
}

export function inProfile(bytes) {
  try { scanModule(bytes); return true; } catch (e) { if (e instanceof Malformed) return false; throw e; }
}

export class Host {
  constructor() {
    this.header = new Uint8Array(HEADER_BYTES);
    this.state = new DataView(this.header.buffer);
    this.state.setUint32(0, LAYOUT_HASH, true);
    this.scratch = Host.scratch ??= new WebAssembly.Memory({ initial: 2, maximum: 16 });
    this.table = Host.table ??= new WebAssembly.Table({ initial: 16, element: 'anyfunc' });
    this.active = null;
    this.previous = null;
    this.faults = 0;
  }
  get(off) { return this.state.getUint32(off, true); }
  set(off, v) { this.state.setUint32(off, v >>> 0, true); }
  get counter() { return this.get(OFF_COUNTER); }
  tick(n) { this.set(OFF_COUNTER, this.counter + n); }
  layoutOk(hash) { return hash >>> 0 === LAYOUT_HASH; }

  // Runs the verifier gate on scratch memory holding a copy of current state.
  replay(x) {
    const mem = new Uint8Array(this.scratch.buffer);
    mem.set(this.header);
    try { return this.attempt(x, mem); } catch (e) {
      if (e instanceof WebAssembly.RuntimeError) return { verdict: 'trap' };
      throw e;
    } finally { mem.fill(0); }
  }
  attempt(x, mem) {
    if (!this.layoutOk(x.layout_hash())) return { verdict: 'layout' };
    if (x.slot_id() !== 0) return { verdict: 'slot' };
    const len = x.render_drawlist(0, OUT_BASE) >>> 0;
    for (let i = 0; i < HEADER_BYTES; i++) if (mem[i] !== this.header[i]) return { verdict: 'state_write' };
    const words = new Int32Array(mem.buffer);
    for (let i = HEADER_BYTES / 4; i < words.length; i++) {
      if (i === OUT_BASE / 4) i += OUT_BYTES / 4;
      if (words[i] !== 0) return { verdict: 'state_write' };
    }
    const view = new DataView(mem.buffer, OUT_BASE, OUT_BYTES);
    if (len > OUT_BYTES || len !== 4 + 16 * view.getUint32(0, true)) return { verdict: 'shape' };
    for (let at = 4; at < len; at += 16) {
      for (let f = 4; f < 16; f += 4) if (Number.isNaN(view.getFloat32(at + f, true))) return { verdict: 'nan' };
    }
    return { verdict: 'accepted', bytes: mem.slice(OUT_BASE, OUT_BASE + len) };
  }

  offer(rev, bytes) {
    if (rev <= this.get(OFF_REV)) return 'stale';
    if (!inProfile(bytes)) return 'static';
    let x;
    try {
      x = new WebAssembly.Instance(new WebAssembly.Module(bytes), { env: { mem: this.scratch, tbl: this.table } }).exports;
    } catch (e) {
      if (e instanceof WebAssembly.CompileError || e instanceof WebAssembly.LinkError) return 'static';
      throw e;
    }
    const { verdict } = this.replay(x);
    if (verdict !== 'accepted') return verdict;
    this.previous = this.active;
    this.active = x;
    this.set(OFF_REV, rev);
    return verdict;
  }

  // A patch that fails on later state is rolled back to the previous slot, then to an empty list.
  frame() {
    while (this.active) {
      const run = this.replay(this.active);
      if (run.verdict === 'accepted') return run.bytes;
      this.active = this.previous;
      this.previous = null;
      this.faults++;
    }
    return new Uint8Array(4);
  }
}

const hex32 = (s, at) => parseInt(s.slice(at, at + 8), 16);
export function hexBytes(s) {
  const out = new Uint8Array(s.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(s.slice(2 * i, 2 * i + 2), 16);
  return out;
}

// Applies one trace line (format in twin.blood) and returns [host, verdict].
export function step(host, line, HostType = Host) {
  const a = hex32(line, 2);
  switch (line[0]) {
    case 'N': return [new HostType(), '-'];
    case 'S': host.set(a, hex32(line, 11)); return [host, '-'];
    case 'T': host.tick(a); return [host, '-'];
    case 'P': return [host, host.offer(a, hexBytes(line.slice(11)))];
    default: throw new Error(`bad trace line: ${line.slice(0, 40)}`);
  }
}

export function replayTrace(lines, HostType = Host) {
  let host = new HostType();
  let verdict;
  return lines.map((line) => {
    [host, verdict] = step(host, line, HostType);
    const hash = sha256Hex(host.frame());
    return `${verdict} ${host.counter} ${host.get(OFF_REV)} ${host.faults} ${hash}`;
  });
}

// crypto.subtle is async, and this runs once per frame.
const K = [];
const H0 = [];
for (let n = 2; K.length < 64; n++) {
  let prime = true;
  for (let d = 2; d * d <= n; d++) if (n % d === 0) prime = false;
  if (!prime) continue;
  if (H0.length < 8) H0.push((Math.sqrt(n) % 1) * 2 ** 32 | 0);
  K.push((Math.cbrt(n) % 1) * 2 ** 32 | 0);
}
export function sha256Hex(msg) {
  const total = (msg.length + 9 + 63) & ~63;
  const buf = new Uint8Array(total);
  buf.set(msg);
  buf[msg.length] = 0x80;
  const dv = new DataView(buf.buffer);
  dv.setUint32(total - 4, msg.length * 8);
  const h = Int32Array.from(H0);
  const w = new Int32Array(64);
  const rot = (x, n) => (x >>> n) | (x << (32 - n));
  for (let at = 0; at < total; at += 64) {
    for (let i = 0; i < 16; i++) w[i] = dv.getInt32(at + 4 * i);
    for (let i = 16; i < 64; i++) {
      const s0 = rot(w[i - 15], 7) ^ rot(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rot(w[i - 2], 17) ^ rot(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = w[i - 16] + s0 + w[i - 7] + s1;
    }
    let [a, b, c, d, e, f, g, k] = h;
    for (let i = 0; i < 64; i++) {
      const t1 = (k + (rot(e, 6) ^ rot(e, 11) ^ rot(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) | 0;
      const t2 = ((rot(a, 2) ^ rot(a, 13) ^ rot(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
      k = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
    }
    [a, b, c, d, e, f, g, k].forEach((v, i) => { h[i] += v; });
  }
  return [...h].map((v) => (v >>> 0).toString(16).padStart(8, '0')).join('');
}
