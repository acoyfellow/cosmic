// Scalpel: one `scene4d` COSM line in, one Transfusion patch module out.
// The draw list is ABI v1.1: Heart's five ops, no data segment (src/lab/transfusion-runtime.js).
// buildPatch() is the readable section-by-section builder. emitPatch() is the fast path:
// a prebuilt module with holes. Both give identical bytes.

export const LAYOUT = 0x5452414e;
export const MODES = ['tesseract', 'clifford', 'hopf', 'julia4d']; // same order as src/lab/pages/fourd.js
export const OPS = 5;
export const DRAW_BYTES = 4 + OPS * 16;
export const DEFAULTS = { mode: 3, xw: 0.55, yw: 0.3, zw: 0.2, slice: 0, breath: 0, color: 0xf38020, layoutHash: LAYOUT }; // Heart's BOOT

// Winner of the hillclimb in bench.mjs
export const BEST = { limits: false, fns: ['slot_id', 'layout_hash', 'render_drawlist'], exports: ['layout_hash', 'slot_id', 'render_drawlist'] };

// ---- COSM line -> props. Unknown, duplicate or malformed props are compile errors.
const NUM = /^-?\d{1,9}(\.\d{1,6})?$/;
export function parseCosm(line) {
  const t = line.replace(/^ +| +$/g, '').split(/ +/);
  if (t[0] !== 'scene4d') throw new Error('expected scene4d');
  const p = { ...DEFAULTS };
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

// Small whole numbers are shorter as i32.const + convert than as a 5-byte f32.const.
const int = (n) => [0x41, ...s(n), 0xb3];
const num = (x) => [0x43, ...f32(x)];
const get = (i) => [0x20, i];
const load = (at) => [0x20, 0, 0x2a, 2, at];
const put = (at, expr) => [0x20, 1, ...expr, 0x38, 2, at];
const puti = (at, n) => [0x20, 1, 0x41, ...s(n), 0x36, 2, at];
const ADD = 0x92, SUB = 0x93, MUL = 0x94, DIV = 0x95;

// render_drawlist(state, out), locals: 0 state (later the counter), 1 out, 2 u then x, 3 breath amplitude.
// Holes come first and the pulse last, so STILL has the same holes as PULSE, two bytes earlier (no locals).
function render(p) {
  const still = p.breath === 0;
  // breath * x*x*(3 - 2x), where Heart has x = 4t(1-t) and t = (counter % 180) / 180.
  // Here u = 2t = (counter % 180) / 90 and x = u(2-u). Doubling is exact, so every rounding matches.
  const pulse = [
    ...get(0), 0x41, ...s(180), 0x70, 0xb3, ...int(90), DIV, 0x22, 2, ...int(2), ...get(2), SUB, MUL, 0x22, 2,
    ...get(2), MUL, ...int(3), ...get(2), ...get(2), ADD, SUB, MUL, ...get(3), MUL,
  ];
  return [
    ...(still ? [0] : [1, 2, 0x7d]),
    ...puti(0, OPS), ...puti(4, 1), ...puti(20, 2), ...puti(36, 3), ...puti(52, 4), ...puti(68, 5),
    ...put(8, int(p.mode)),
    ...put(12, [...load(20), ...num(p.slice === 0 ? -0 : p.slice), ADD]), // x + -0 is x for every x, including -0
    ...put(24, load(8)), ...put(28, load(12)), ...put(32, load(16)),
    ...put(40, num(p.xw)), ...put(44, num(p.yw)), ...put(48, num(p.zw)),
    ...[16, 8, 0].flatMap((k, i) => put(56 + i * 4, num((p.color >> k & 255) / 255))),
    ...puti(80, 0),
    ...put(16, [...num(p.breath), ...(still ? [] : [0x22, 3])]),
    ...put(76, [0x20, 0, 0x28, 2, 4, ...(still ? [] : [0x22, 0]), 0xb3]),
    ...(still ? puti(72, 0) : put(72, pulse)),
    0x41, ...s(DRAW_BYTES), 0x0b,
  ];
}

export function buildPatch(p, o = BEST) {
  const fns = { slot_id: [0, 0x41, ...s(p.slot ?? 0), 0x0b], layout_hash: [0, 0x41, ...s5(p.layoutHash), 0x0b], render_drawlist: render(p) };
  return Uint8Array.from([
    0, 0x61, 0x73, 0x6d, 1, 0, 0, 0,
    ...sec(1, vec([[0x60, 0, 1, 0x7f], [0x60, 2, 0x7f, 0x7f, 1, 0x7f]])),
    ...sec(2, vec([
      [...str('env'), ...str('mem'), 2, ...(o.limits ? [0, 2] : [0, 0])],
      [...str('env'), ...str('tbl'), 1, 0x70, 0, o.limits ? 16 : 0],
    ])),
    ...sec(3, vec(o.fns.map((n) => [n === 'render_drawlist' ? 1 : 0]))),
    ...sec(7, vec(o.exports.map((n) => [...str(n), 0, o.fns.indexOf(n)]))),
    ...sec(10, vec(o.fns.map((n) => [...u(fns[n].length), ...fns[n]]))),
  ]);
}

// ---- Fast path: one template for a pulsing scene, a shorter one for breath=0.
const BLANK = { mode: 0, xw: 0, yw: 0, zw: 0, slice: 1, breath: 1, color: 0, layoutHash: 0 };
export const PULSE = buildPatch(BLANK);
export const STILL = buildPatch({ ...BLANK, breath: 0 });
// 1.1 and 1/255 have no zero bytes, so the first difference from the blank is where the hole starts.
const hole = (change) => { const b = buildPatch({ ...BLANK, ...change }); return b.findIndex((x, i) => x !== PULSE[i]); };
export const HOLES = {
  hash: hole({ layoutHash: -1 }), mode: hole({ mode: 1 }), slice: hole({ slice: 1.1 }), xw: hole({ xw: 1.1 }), yw: hole({ yw: 1.1 }), zw: hole({ zw: 1.1 }),
  red: hole({ color: 0x010000 }), green: hole({ color: 0x000100 }), blue: hole({ color: 0x000001 }), breath: hole({ breath: 1.1 }),
};

export const STILL_SHIFT = 2; // applies to every hole except hash, which sits before the locals

const P10 = [1, 10, 100, 1e3, 1e4, 1e5, 1e6];
const view = new DataView(new ArrayBuffer(PULSE.length));
const scratch = new Uint8Array(view.buffer);
const bad = (m) => { throw new Error(m); };

export function emitPatch(line) {
  const n = line.length;
  let i = 0, seen = 0, hash = LAYOUT, { mode, color, xw, yw, zw, slice, breath } = DEFAULTS;
  while (i < n && line.charCodeAt(i) === 32) i++;
  if (!line.startsWith('scene4d', i)) bad('expected scene4d');
  i += 7;
  if (i < n && line.charCodeAt(i) !== 32) bad('expected scene4d');
  for (;;) {
    while (i < n && line.charCodeAt(i) === 32) i++;
    if (i >= n) break;
    const start = i;
    let bit = 0;
    if (line.charCodeAt(i) === 35) { // #id
      i++;
      while (i < n && line.charCodeAt(i) !== 32) { if (!word(line.charCodeAt(i))) bad('bad id'); i++; }
      if (i === start + 1) bad('bad id');
      if (seen & 1) bad('duplicate id');
      seen |= 1;
      continue;
    }
    if (line.startsWith('xw=', i)) { bit = 2; i += 3; }
    else if (line.startsWith('yw=', i)) { bit = 4; i += 3; }
    else if (line.startsWith('zw=', i)) { bit = 8; i += 3; }
    else if (line.startsWith('slice=', i)) { bit = 16; i += 6; }
    else if (line.startsWith('breath=', i)) { bit = 32; i += 7; }
    else if (line.startsWith('mode=', i)) { bit = 64; i += 5; }
    else if (line.startsWith('color=#', i)) { bit = 128; i += 7; }
    else if (line.startsWith('layout_hash=0x', i)) { bit = 256; i += 14; }
    else bad('unknown prop');
    if (seen & bit) bad('duplicate prop');
    seen |= bit;
    if (bit < 64) {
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
      if (neg) v = -v;
      if (bit === 2) xw = v; else if (bit === 4) yw = v; else if (bit === 8) zw = v; else if (bit === 16) slice = v; else breath = v;
    } else if (bit === 64) {
      mode = -1;
      for (let k = 0; k < 4; k++) if (line.startsWith(MODES[k], i)) { mode = k; break; }
      if (mode < 0) bad('unknown mode');
      i += MODES[mode].length;
    } else {
      let v = 0, d = 0, h;
      while ((h = hex(line.charCodeAt(i))) >= 0) { v = v * 16 + h; d++; i++; }
      if (bit === 128) { if (d !== 6) bad('bad color'); color = v; }
      else { if (d < 1 || d > 8) bad('bad layout_hash'); hash = v | 0; }
    }
    if (i < n && line.charCodeAt(i) !== 32) bad('trailing junk in prop');
  }
  const H = HOLES, still = breath === 0, t = still ? STILL : PULSE, k = still ? STILL_SHIFT : 0;
  scratch.set(t);
  scratch[H.mode - k] = mode;
  view.setFloat32(H.xw - k, xw, true); view.setFloat32(H.yw - k, yw, true); view.setFloat32(H.zw - k, zw, true);
  view.setFloat32(H.slice - k, slice === 0 ? -0 : slice, true);
  view.setFloat32(H.breath - k, breath, true);
  view.setFloat32(H.red - k, (color >> 16) / 255, true); view.setFloat32(H.green - k, (color >> 8 & 255) / 255, true); view.setFloat32(H.blue - k, (color & 255) / 255, true);
  const h = H.hash;
  scratch[h] = hash & 127 | 128; scratch[h + 1] = hash >> 7 & 127 | 128; scratch[h + 2] = hash >> 14 & 127 | 128;
  scratch[h + 3] = hash >> 21 & 127 | 128; scratch[h + 4] = hash >> 28 & 127;
  return scratch.slice(0, t.length);
}
const word = (c) => (c >= 48 && c <= 57) || (c >= 97 && c <= 122) || (c >= 65 && c <= 90) || c === 95 || c === 45;
const hex = (c) => (c >= 48 && c <= 57 ? c - 48 : c >= 97 && c <= 102 ? c - 87 : c >= 65 && c <= 70 ? c - 55 : -1);
