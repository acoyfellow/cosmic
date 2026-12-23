// Scalpel: one `scene4d` COSM line in, one Transfusion ABI v1 patch module out.
// buildPatch() is the readable section-by-section builder with every hillclimb switch.
// emitPatch() is the fast path: a prebuilt module with holes. Both give identical bytes.

export const LAYOUT = 0x5452414e;
export const MODES = ['tesseract', 'clifford', 'hopf', 'julia4d']; // same order as src/lab/pages/fourd.js
export const OP = { SCENE: 1, ROT: 2, INK: 3 };
export const DRAW_BYTES = 52; // u32 op_count + 3 * 16-byte ops

// Winner of the hillclimb in bench.mjs. The earlier steps stay buildable from the same switches.
export const BEST = { apply: false, data: true, limits: false, order: ['render_drawlist', 'slot_id', 'layout_hash'] };
export const BASELINE = { apply: true, data: false, limits: true, order: ['slot_id', 'layout_hash', 'apply', 'render_drawlist'] };

// ---- COSM line -> props. Unknown, duplicate or malformed props are compile errors.
const NUM = /^-?\d{1,9}(\.\d{1,6})?$/;
export function parseCosm(line) {
  const t = line.replace(/^ +| +$/g, '').split(/ +/);
  if (t[0] !== 'scene4d') throw new Error('expected scene4d');
  const p = { mode: -1, xw: 0, yw: 0, zw: 0, slice: 0, breath: 0, color: 0xffffff, layoutHash: LAYOUT };
  const seen = new Set();
  for (const tok of t.slice(1)) {
    if (/^#[\w-]+$/.test(tok)) { if (seen.has('#')) throw new Error('duplicate id'); seen.add('#'); continue; }
    const eq = tok.indexOf('='), k = tok.slice(0, eq), v = tok.slice(eq + 1);
    if (eq < 1 || seen.has(k)) throw new Error(`bad or duplicate prop: ${tok}`);
    seen.add(k);
    if (k === 'mode') { p.mode = MODES.indexOf(v); if (p.mode < 0) throw new Error(`unknown mode: ${v}`); }
    else if (k === 'xw' || k === 'yw' || k === 'zw' || k === 'slice' || k === 'breath') {
      if (!NUM.test(v)) throw new Error(`bad number: ${tok}`);
      p[k] = Number(v);
    } else if (k === 'color') { if (!/^#[0-9a-f]{6}$/i.test(v)) throw new Error(`bad color: ${v}`); p.color = parseInt(v.slice(1), 16); }
    else if (k === 'layout_hash') { if (!/^0x[0-9a-f]{1,8}$/i.test(v)) throw new Error(`bad layout_hash: ${v}`); p.layoutHash = parseInt(v.slice(2), 16); }
    else throw new Error(`unknown prop: ${k}`);
  }
  if (p.mode < 0) throw new Error('mode is required');
  return p;
}

// ---- Encoding
export const u = (n) => { const o = []; do { let b = n & 127; n >>>= 7; if (n) b |= 128; o.push(b); } while (n); return o; };
export const s = (n) => { n |= 0; const o = []; for (;;) { const b = n & 127; n >>= 7; if ((n === 0 && !(b & 64)) || (n === -1 && b & 64)) { o.push(b); return o; } o.push(b | 128); } };
const s5 = (n) => [n & 127 | 128, n >> 7 & 127 | 128, n >> 14 & 127 | 128, n >> 21 & 127 | 128, n >> 28 & 127]; // fixed width, so it can be a hole
const str = (x) => [...u(x.length), ...Buffer.from(x)];
const sec = (id, b) => [id, ...u(b.length), ...b];
const vec = (xs) => [...u(xs.length), ...xs.flat()];
const f32 = (x) => [...new Uint8Array(Float32Array.of(x).buffer)];
const u32 = (x) => [...new Uint8Array(Uint32Array.of(x).buffer)];

const COUNTER = [0x20, 1, 0x20, 0, 0x28, 2, 4, 0xb3, 0x38, 2, 48]; // out[48] = f32(u32 state.counter)

export function buildPatch(p, o = BEST) {
  const slot = p.slot ?? 0;
  // Draw list: [3] [SCENE mode slice breath] [ROT xw yw zw] [INK color 0 counter]
  const words = [
    ['i', 3], ['i', OP.SCENE], ['f', p.mode], ['f', p.slice], ['f', p.breath],
    ['i', OP.ROT], ['f', p.xw], ['f', p.yw], ['f', p.zw],
    ['i', OP.INK], ['f', p.color], ['f', 0],
  ];
  const draw = o.data
    ? [0x20, 1, 0x41, 0, 0x41, 48, 0xfc, 8, 0, 0] // memory.init(out, 0, 48)
    : words.flatMap(([t, v], i) => [0x20, 1, ...(t === 'i' ? [0x41, ...s(v), 0x36] : [0x43, ...f32(v), 0x38]), 2, i * 4]);
  const fns = {
    slot_id: [0, 0x41, ...s(slot), 0x0b],
    layout_hash: [0, 0x41, ...s5(p.layoutHash), 0x0b],
    render_drawlist: [0, ...draw, ...COUNTER, 0x41, DRAW_BYTES, 0x0b],
    apply: [0, 0x41, ...s(slot), 0xd2, o.order.indexOf('render_drawlist'), 0x26, 0, 0x0b], // tbl[slot] = render_drawlist
  };
  const type = { slot_id: 0, layout_hash: 0, render_drawlist: 1, apply: 2 };
  const types = [[0x60, 0, 1, 0x7f], [0x60, 2, 0x7f, 0x7f, 1, 0x7f], ...(o.apply ? [[0x60, 0, 0]] : [])];
  return Uint8Array.from([
    0, 0x61, 0x73, 0x6d, 1, 0, 0, 0,
    ...sec(1, vec(types)),
    ...sec(2, vec([
      [...str('env'), ...str('mem'), 2, ...(o.limits ? [1, 2, 16] : [0, 0])],
      [...str('env'), ...str('tbl'), 1, 0x70, 0, o.limits ? 16 : 0],
    ])),
    ...sec(3, vec(o.order.map((n) => [type[n]]))),
    ...sec(7, vec(o.order.map((n, i) => [...str(n), 0, i]))),
    ...(o.data ? sec(12, [1]) : []),
    ...sec(10, vec(o.order.map((n) => [...u(fns[n].length), ...fns[n]]))),
    ...(o.data ? sec(11, [1, 1, 48, ...words.flatMap(([t, v]) => (t === 'i' ? u32(v) : f32(v)))]) : []),
  ]);
}

// ---- Fast path
const ZERO = { mode: 0, xw: 0, yw: 0, zw: 0, slice: 0, breath: 0, color: 0, layoutHash: 0 };
export const TEMPLATE = buildPatch(ZERO);
const DATA = TEMPLATE.length - 48;
const hashAt = (() => { const b = buildPatch({ ...ZERO, layoutHash: -1 }); return b.findIndex((x, i) => x !== TEMPLATE[i]); })();
export const HOLES = { hash: hashAt, mode: DATA + 8, slice: DATA + 12, breath: DATA + 16, xw: DATA + 24, yw: DATA + 28, zw: DATA + 32, color: DATA + 40 };

const P10 = [1, 10, 100, 1e3, 1e4, 1e5, 1e6];
const view = new DataView(new ArrayBuffer(TEMPLATE.length));
const scratch = new Uint8Array(view.buffer);
const bad = (m) => { throw new Error(m); };

export function emitPatch(line) {
  const n = line.length;
  let i = 0, seen = 0, hash = LAYOUT, color = 0xffffff;
  while (i < n && line.charCodeAt(i) === 32) i++;
  if (!line.startsWith('scene4d', i)) bad('expected scene4d');
  i += 7;
  if (i < n && line.charCodeAt(i) !== 32) bad('expected scene4d');
  scratch.set(TEMPLATE);
  for (;;) {
    while (i < n && line.charCodeAt(i) === 32) i++;
    if (i >= n) break;
    const start = i;
    let bit = 0, hole = 0;
    if (line.charCodeAt(i) === 35) { // #id
      i++;
      while (i < n && line.charCodeAt(i) !== 32) { if (!word(line.charCodeAt(i))) bad('bad id'); i++; }
      if (i === start + 1) bad('bad id');
      if (seen & 1) bad('duplicate id');
      seen |= 1;
      continue;
    }
    if (line.startsWith('xw=', i)) { bit = 2; hole = HOLES.xw; i += 3; }
    else if (line.startsWith('yw=', i)) { bit = 4; hole = HOLES.yw; i += 3; }
    else if (line.startsWith('zw=', i)) { bit = 8; hole = HOLES.zw; i += 3; }
    else if (line.startsWith('slice=', i)) { bit = 16; hole = HOLES.slice; i += 6; }
    else if (line.startsWith('breath=', i)) { bit = 32; hole = HOLES.breath; i += 7; }
    else if (line.startsWith('mode=', i)) bit = 64;
    else if (line.startsWith('color=#', i)) bit = 128;
    else if (line.startsWith('layout_hash=0x', i)) bit = 256;
    else bad('unknown prop');
    if (seen & bit) bad('duplicate prop');
    seen |= bit;
    if (hole) {
      const neg = line.charCodeAt(i) === 45;
      if (neg) i++;
      let v = 0, d = 0, c;
      while ((c = line.charCodeAt(i) - 48) >= 0 && c <= 9) { v = v * 10 + c; d++; i++; }
      if (d < 1 || d > 9) bad('bad number');
      if (line.charCodeAt(i) === 46) {
        i++; d = 0;
        while ((c = line.charCodeAt(i) - 48) >= 0 && c <= 9) { v = v * 10 + c; d++; i++; }
        if (d < 1 || d > 6) bad('bad number');
        v /= P10[d];
      }
      view.setFloat32(hole, neg ? -v : v, true);
    } else if (bit === 64) {
      i += 5;
      let m = -1;
      for (let k = 0; k < 4; k++) if (line.startsWith(MODES[k], i)) { m = k; break; }
      if (m < 0) bad('unknown mode');
      i += MODES[m].length;
      view.setFloat32(HOLES.mode, m, true);
    } else {
      i += bit === 128 ? 7 : 14;
      let v = 0, d = 0, h;
      while ((h = hex(line.charCodeAt(i))) >= 0) { v = v * 16 + h; d++; i++; }
      if (bit === 128) { if (d !== 6) bad('bad color'); color = v; }
      else { if (d < 1 || d > 8) bad('bad layout_hash'); hash = v | 0; }
    }
    if (i < n && line.charCodeAt(i) !== 32) bad('trailing junk in prop');
  }
  if (!(seen & 64)) bad('mode is required');
  view.setFloat32(HOLES.color, color, true);
  const h = HOLES.hash;
  scratch[h] = hash & 127 | 128; scratch[h + 1] = hash >> 7 & 127 | 128; scratch[h + 2] = hash >> 14 & 127 | 128;
  scratch[h + 3] = hash >> 21 & 127 | 128; scratch[h + 4] = hash >> 28 & 127;
  return scratch.slice();
}
const word = (c) => (c >= 48 && c <= 57) || (c >= 97 && c <= 122) || (c >= 65 && c <= 90) || c === 95 || c === 45;
const hex = (c) => (c >= 48 && c <= 57 ? c - 48 : c >= 97 && c <= 102 ? c - 87 : c >= 65 && c <= 70 ? c - 55 : -1);
