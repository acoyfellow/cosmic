// Transfusion runtime: ABI v1 host, patch compiler, verifier gate and slot swapper.
// One self-contained factory so the page can inline it with toString() and Node can import it:
// the browser, the tests and the bench all run this exact code.
//
// Draw-list ops written by render_drawlist (u32 op_count, then 16-byte [u32 op, f32 a, f32 b, f32 c]):
//   1 SCENE  mode (0 tesseract, 1 clifford, 2 hopf, 3 julia4d), slice (state.w_slice + patch), breath amplitude
//   2 ANGLE  xw, yw, zw           copied from live state
//   3 SPIN   xw, yw, zw           rad/s constants; the host integrates them into state each tick
//   4 COLOR  r, g, b              0..1
//   5 LIVE   breath value now, counter as f32, 0
export function createTransfusion() {
  const LAYOUT_HASH = 0x5452414e;
  const OUT = 0x1000, OUT_END = 0x3000, OPS = 5, TICK_HZ = 60;
  const MODES = ['tesseract', 'clifford', 'hopf', 'julia4d'];
  const BOOT = { mode: 'julia4d', xw: 0.55, yw: 0.3, zw: 0.2, slice: 0, breath: 0, color: '#f38020' };
  const LIMITS = { xw: [-4, 4], yw: [-4, 4], zw: [-4, 4], slice: [-2, 2], breath: [0, 2] };
  const now = () => performance.now();

  // ---- .cosm source ----
  function parseCosm(line, base = BOOT) {
    const tok = String(line).trim().split(/\s+/);
    if (tok.shift() !== 'scene4d') throw new Error('source must start with scene4d');
    const spec = { ...base };
    delete spec.layoutHash;
    for (const t of tok) {
      if (/^#[\w-]+$/.test(t)) continue;
      const eq = t.indexOf('=');
      const k = t.slice(0, eq), v = t.slice(eq + 1);
      if (eq < 1 || !v) throw new Error('cannot read "' + t + '"');
      if (k === 'mode') {
        if (!MODES.includes(v)) throw new Error('unknown mode "' + v + '"');
        spec.mode = v;
      } else if (k === 'color') {
        if (!/^#[0-9a-f]{6}$/i.test(v)) throw new Error('color must be #rrggbb');
        spec.color = v.toLowerCase();
      } else if (k === 'layout_hash') {
        if (!/^0x[0-9a-f]{1,8}$/i.test(v)) throw new Error('layout_hash must be hex');
        spec.layoutHash = parseInt(v, 16);
      } else if (LIMITS[k]) {
        const n = Number(v), [lo, hi] = LIMITS[k];
        if (!Number.isFinite(n) || n < lo || n > hi) throw new Error(k + ' must be between ' + lo + ' and ' + hi);
        spec[k] = n;
      } else throw new Error('unknown attribute "' + k + '"');
    }
    return spec;
  }
  function formatCosm(s) {
    const f = (n) => (Math.abs(n) < 0.005 ? 0 : n).toFixed(2);
    return 'scene4d #hyper mode=' + s.mode + ' xw=' + f(s.xw) + ' yw=' + f(s.yw) + ' zw=' + f(s.zw)
      + ' slice=' + f(s.slice) + ' breath=' + f(s.breath) + ' color=' + s.color;
  }

  // Plain-English edits. A small fixed vocabulary, not a model.
  const COLORS = { red: '#ef4444', orange: '#f38020', gold: '#e8b959', yellow: '#facc15', green: '#4cc38a', teal: '#2dd4bf', blue: '#38bdf8', purple: '#a78bfa', violet: '#a78bfa', pink: '#f472b6', white: '#f5f0e8' };
  function interpret(text, base) {
    const raw = String(text).trim();
    if (/^scene4d\b/.test(raw)) return { spec: parseCosm(raw, base), unknown: [] };
    const spec = { ...base }, unknown = [];
    const lim = (k, n) => { spec[k] = Math.min(LIMITS[k][1], Math.max(LIMITS[k][0], n)); };
    const spin = (fn) => ['xw', 'yw', 'zw'].forEach((k) => lim(k, fn(spec[k], k)));
    for (const clause of raw.toLowerCase().split(/,|;|\.\s|\band\b|\bthen\b/).map((c) => c.trim().replace(/\.$/, '')).filter(Boolean)) {
      let hit = false;
      const off = /\b(stop|don'?t|no|without|hold|never)\b/.test(clause);
      const slow = /\b(slow|slower|slowly|gentle|gently|soft|softly|calm|less)\b/.test(clause);
      const hex = clause.match(/#[0-9a-f]{6}\b/);
      const name = Object.keys(COLORS).find((c) => new RegExp('\\b' + c + '\\b').test(clause));
      if (hex || name) { spec.color = hex ? hex[0] : COLORS[name]; hit = true; }
      if (/\b(julia|fractal|quaternion)\b/.test(clause)) { spec.mode = 'julia4d'; hit = true; }
      else if (/\b(tesseract|hypercube|cube)\b/.test(clause)) { spec.mode = 'tesseract'; hit = true; }
      else if (/\b(clifford|torus|donut)\b/.test(clause)) { spec.mode = 'clifford'; hit = true; }
      else if (/\b(hopf|fibration|fibers)\b/.test(clause)) { spec.mode = 'hopf'; hit = true; }
      if (/\b(breath\w*|pulse|pulsing|inhale)\b/.test(clause)) { spec.breath = off ? 0 : slow ? 0.4 : 1; hit = true; }
      else if (/\bslice\b|\bdeeper\b|\bshallower\b/.test(clause)) { lim('slice', spec.slice + (/\b(back|shallower|up|less)\b/.test(clause) ? -0.25 : 0.25)); hit = true; }
      else if (/\b(faster|speed up|quicker)\b/.test(clause)) { spin((v) => v * 1.6); hit = true; }
      else if (slow) { spin((v) => v / 1.6); hit = true; }
      else if (/\b(reverse|backwards?)\b/.test(clause)) { spin((v) => -v); hit = true; }
      else if (/\b(freeze|still)\b/.test(clause) || (off && /\b(spin\w*|rotat\w*|moving|turning|it)\b/.test(clause)) || clause === 'stop') { spin(() => 0); hit = true; }
      else if (/\b(spin\w*|rotat\w*)\b/.test(clause)) { spin((v, k) => ({ xw: 0.9, yw: 0.5, zw: 0.35 })[k]); hit = true; }
      if (/\b(reset|start over|original)\b/.test(clause)) { Object.assign(spec, BOOT); hit = true; }
      if (!hit) unknown.push(clause);
    }
    return { spec, unknown };
  }

  // ---- compiler: spec -> ABI v1 patch module ----
  const u = (n) => { const o = []; n >>>= 0; do { let b = n & 127; n >>>= 7; if (n) b |= 128; o.push(b); } while (n); return o; };
  const i = (n) => { const o = []; n |= 0; for (;;) { const b = n & 127; n >>= 7; if ((n === 0 && !(b & 64)) || (n === -1 && b & 64)) { o.push(b); return o; } o.push(b | 128); } };
  const str = (s) => [s.length, ...[...s].map((c) => c.charCodeAt(0))];
  const sec = (id, body) => [id, ...u(body.length), ...body];
  const fbuf = new DataView(new ArrayBuffer(4));
  const f32 = (x) => { fbuf.setFloat32(0, x, true); return [0x43, fbuf.getUint8(0), fbuf.getUint8(1), fbuf.getUint8(2), fbuf.getUint8(3)]; };

  // fault: undefined | 'layout' | 'trap' | 'nan' | 'oob' | 'scribble' | 'truncated'
  function compile(spec, fault) {
    const ST = [0x20, 0], O = [0x20, 1];
    const at = (op, col) => u(4 + (op - 1) * 16 + col * 4);
    const op = (n) => [...O, 0x41, ...i(n), 0x36, 2, ...at(n, 0)];
    const put = (n, col, expr) => [...O, ...expr, 0x38, 2, ...at(n, col)];
    const load = (off) => [...ST, 0x2a, 2, ...u(off)];
    const rgb = [1, 3, 5].map((k) => parseInt(spec.color.slice(k, k + 2), 16) / 255);
    // breath = amp * smoothstep(4t(1-t)), t = (counter % 180) / 180
    const breath = spec.breath === 0 ? f32(0) : [
      ...ST, 0x28, 2, 4, 0x41, ...i(180), 0x70, 0xb3, ...f32(180), 0x95, 0x22, 2,
      ...f32(1), 0x20, 2, 0x93, 0x94, ...f32(4), 0x94, 0x22, 2,
      0x20, 2, 0x94, ...f32(3), 0x20, 2, 0x20, 2, 0x92, 0x93, 0x94, ...f32(spec.breath), 0x94];
    const body = [
      1, 1, 0x7d,
      ...(fault === 'trap' ? [0x00] : []),
      ...(fault === 'oob' ? [0x41, 0x7c, 0x28, 2, 0, 0x1a] : []),
      ...(fault === 'scribble' ? [...ST, 0x41, 0, 0x36, 2, 4] : []),
      ...O, 0x41, OPS, 0x36, 2, 0,
      ...op(1), ...put(1, 1, f32(MODES.indexOf(spec.mode))), ...put(1, 2, spec.slice === 0 ? load(20) : [...load(20), ...f32(spec.slice), 0x92]), ...put(1, 3, f32(spec.breath)),
      ...op(2), ...put(2, 1, load(8)), ...put(2, 2, load(12)), ...put(2, 3, load(16)),
      ...op(3), ...put(3, 1, f32(spec.xw)), ...put(3, 2, f32(spec.yw)), ...put(3, 3, f32(spec.zw)),
      ...op(4), ...put(4, 1, f32(fault === 'nan' ? NaN : rgb[0])), ...put(4, 2, f32(rgb[1])), ...put(4, 3, f32(rgb[2])),
      ...op(5), ...put(5, 1, breath), ...put(5, 2, [...ST, 0x28, 2, 4, 0xb3]), ...put(5, 3, f32(0)),
      0x41, ...i(4 + OPS * 16), 0x0b];
    const hash = fault === 'layout' ? 0xdead : spec.layoutHash ?? LAYOUT_HASH;
    const fns = [[0, 0x41, 0, 0x0b], [0, 0x41, ...i(hash), 0x0b], body];
    const bytes = Uint8Array.from([0, 0x61, 0x73, 0x6d, 1, 0, 0, 0,
      ...sec(1, [2, 0x60, 0, 1, 0x7f, 0x60, 2, 0x7f, 0x7f, 1, 0x7f]),
      ...sec(2, [2, ...str('env'), ...str('mem'), 2, 0, 2, ...str('env'), ...str('tbl'), 1, 0x70, 0, 16]),
      ...sec(3, [3, 0, 0, 1]),
      ...sec(7, [3, ...str('slot_id'), 0, 0, ...str('layout_hash'), 0, 1, ...str('render_drawlist'), 0, 2]),
      ...sec(10, [3, ...fns.flatMap((f) => [...u(f.length), ...f])])]);
    return fault === 'truncated' ? bytes.slice(0, bytes.length - 40) : bytes;
  }

  // ---- host ----
  const mem = new WebAssembly.Memory({ initial: 2, maximum: 16 });
  const tbl = new WebAssembly.Table({ initial: 16, element: 'anyfunc' });
  let U = new Uint32Array(mem.buffer), F = new Float32Array(mem.buffer);
  const views = () => { if (U.buffer !== mem.buffer) { U = new Uint32Array(mem.buffer); F = new Float32Array(mem.buffer); } };
  U[0] = LAYOUT_HASH;

  // Candidates run here first, against a copy of the live state. Live memory is never lent to an unverified patch.
  let shadow, shadowTbl;
  const freshShadow = () => {
    shadow = new WebAssembly.Memory({ initial: 2, maximum: 16 });
    shadowTbl = new WebAssembly.Table({ initial: 16, element: 'anyfunc' });
  };
  freshShadow();

  class Rejected extends Error {
    constructor(stage, message) { super(message); this.stage = stage; }
  }
  const hex = (n) => '0x' + (n >>> 0).toString(16).padStart(8, '0');

  function readOps(buffer, len) {
    if (len !== 4 + OPS * 16) return 'draw list has the wrong length';
    const du = new Uint32Array(buffer, OUT, len / 4), df = new Float32Array(buffer, OUT, len / 4);
    if (du[0] !== OPS) return 'draw list has the wrong op count';
    for (let n = 0; n < OPS; n++) {
      if (du[1 + n * 4] !== n + 1) return 'draw list has an unknown op';
      for (let c = 1; c < 4; c++) if (!Number.isFinite(df[1 + n * 4 + c])) return 'draw list contains NaN or infinity';
    }
    return df;
  }

  function runShadow(fn, header) {
    const su = new Uint32Array(shadow.buffer);
    su.fill(0); su.set(header);
    let len;
    try { len = fn(0, OUT); } catch (e) { throw new Rejected('replay', 'trapped during replay: ' + e.message); }
    if (shadow.buffer.byteLength !== 0x20000) throw new Rejected('replay', 'patch resized memory');
    for (let n = 0; n < su.length; n++) {
      if (n === OUT >> 2) n = OUT_END >> 2;
      if (su[n] !== (n < header.length ? header[n] : 0)) throw new Rejected('state', 'patch wrote outside its draw list, at ' + hex(n * 4));
    }
    const ops = readOps(shadow.buffer, len);
    if (typeof ops === 'string') throw new Rejected('drawlist', ops);
    return new Uint8Array(shadow.buffer.slice(OUT, OUT + len));
  }

  // Fixed state for parity hashes, so any host can reproduce them.
  const canon = new Uint32Array(64);
  canon[0] = LAYOUT_HASH; canon[1] = 4812;
  new Float32Array(canon.buffer).set([0.5, 0.25, 0.125], 2);

  async function verify(bytes) {
    let mod;
    try { mod = await WebAssembly.compile(bytes); } catch { throw new Rejected('module', 'not a valid WebAssembly module'); }
    const imports = WebAssembly.Module.imports(mod).map((m) => m.module + '.' + m.name + ':' + m.kind).sort().join();
    if (imports !== 'env.mem:memory,env.tbl:table') throw new Rejected('abi', 'patch must import exactly env.mem and env.tbl');
    const names = WebAssembly.Module.exports(mod).filter((e) => e.kind === 'function').map((e) => e.name);
    for (const n of ['slot_id', 'layout_hash', 'render_drawlist']) if (!names.includes(n)) throw new Rejected('abi', 'patch does not export ' + n);
    // Start, element and data sections would run or write at instantiation, before the swap.
    for (let p = 8; p < bytes.length;) {
      const id = bytes[p++];
      let size = 0, shift = 0, b;
      do { b = bytes[p++]; size |= (b & 127) << shift; shift += 7; } while (b & 128);
      if (id === 8 || id === 9 || id === 11) throw new Rejected('abi', 'patch may not carry start, element or data sections');
      p += size;
    }
    let live, drawn;
    try {
      const inst = new WebAssembly.Instance(mod, { env: { mem: shadow, tbl: shadowTbl } });
      const lh = inst.exports.layout_hash() >>> 0;
      if (lh !== LAYOUT_HASH) throw new Rejected('layout', 'layout hash ' + hex(lh) + ' does not match ' + hex(LAYOUT_HASH));
      if (inst.exports.slot_id() !== 0) throw new Rejected('abi', 'patch targets an unknown slot');
      views();
      runShadow(inst.exports.render_drawlist, U.slice(0, 64));
      drawn = runShadow(inst.exports.render_drawlist, canon);
      const again = runShadow(inst.exports.render_drawlist, canon);
      if (drawn.some((v, n) => v !== again[n])) throw new Rejected('parity', 'replay was not deterministic');
      live = new WebAssembly.Instance(mod, { env: { mem, tbl } });
    } catch (e) {
      freshShadow();
      throw e instanceof Rejected ? e : new Rejected('replay', String(e.message || e));
    }
    const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', drawn));
    return { fn: live.exports.render_drawlist, parity: [...digest].map((b) => b.toString(16).padStart(2, '0')).join('') };
  }

  // Compile and verify off to the side. Nothing live changes until commit().
  async function stage(spec, fault) {
    const t0 = now();
    const bytes = spec instanceof Uint8Array ? spec : compile(spec, fault);
    const tCompiled = now();
    const v = await verify(bytes);
    return { ...v, bytes, submittedAt: t0, compileMs: tCompiled - t0, verifyMs: now() - tCompiled };
  }

  // The swap: one table write between two frames.
  let previous = null;
  function commit(staged) {
    views();
    const before = U.slice(0, 8);
    const t0 = now();
    const old = tbl.get(0);
    tbl.set(0, staged.fn);
    const t1 = now();
    previous = old;
    let stateKept = true;
    for (let n = 0; n < 8; n++) if (U[n] !== before[n]) stateKept = false;
    U[8]++;
    return { flipMs: t1 - t0, latencyMs: t1 - staged.submittedAt, stateKept, counter: U[1] };
  }

  // Run the active slot. If a verified patch still fails on live state, fall back to the one before it.
  let last = null, rollbacks = 0;
  function draw() {
    for (;;) {
      let ops;
      try { ops = readOps(mem.buffer, tbl.get(0)(0, OUT)); } catch (e) { ops = String(e.message || e); }
      if (typeof ops !== 'string') { last = ops; return ops; }
      if (!previous) throw new Error('active patch failed: ' + ops);
      tbl.set(0, previous); previous = null; rollbacks++;
    }
  }
  function tick(moving = true) {
    views();
    U[1]++;
    if (moving && last) for (let n = 0; n < 3; n++) F[2 + n] += last[10 + n] / TICK_HZ;
  }

  return {
    LAYOUT_HASH, OUT, TICK_HZ, BOOT, MODES, FAULTS: ['layout', 'trap', 'nan', 'scribble', 'oob', 'truncated'],
    mem, tbl, Rejected, parseCosm, formatCosm, interpret, compile, verify, stage, commit, draw, tick, hex,
    get counter() { views(); return U[1]; },
    get rev() { views(); return U[8]; },
    get angles() { views(); return [F[2], F[3], F[4]]; },
    get rollbacks() { return rollbacks; },
    header() { views(); return U.slice(0, 9); },
    nudge(xw, yw) { views(); F[2] += xw; F[3] += yw; },
  };
}
