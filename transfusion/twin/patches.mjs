// ABI v1.1 patches from corpus edits: Scalpel's and Heart's real output, Twin's own emitter, and every
// kind of deliberately broken patch.
import { createTransfusion } from '../../src/lab/transfusion-runtime.js';
import { emitPatch } from '../scalpel/emit.mjs';
import { LAYOUT_HASH, OPS, OUT_BASE, OUT_BYTES } from './host.mjs';

function leb(n, signed) {
  const out = [];
  let v = signed ? n | 0 : n >>> 0;
  for (;;) {
    const b = v & 0x7f;
    v = signed ? v >> 7 : v >>> 7;
    const done = signed ? (v === 0 && !(b & 0x40)) || (v === -1 && !!(b & 0x40)) : v === 0;
    out.push(done ? b : b | 0x80);
    if (done) return out;
  }
}
const u = (n) => leb(n, false);
const section = (id, body) => [id, ...u(body.length), ...body];
const str = (s) => [...u(s.length), ...Buffer.from(s)];
const f32bytes = (x) => [...Buffer.from(Float32Array.of(x).buffer)];

const i32 = (n) => [0x41, ...leb(n, true)];
const f32 = (x) => [0x43, ...f32bytes(x)];
const state = 0;
const out = 1;
const get = (local) => [0x20, local];
const loadI = (off) => [...get(state), 0x28, 2, ...u(off)];
const loadF = (off) => [...get(state), 0x2a, 2, ...u(off)];
const storeI = (off, value) => [...get(out), ...value, 0x36, 2, ...u(off)];
const storeF = (off, value) => [...get(out), ...value, 0x38, 2, ...u(off)];
const toF32 = (value) => [...value, 0xb3];
const counter = loadI(4);
const op = (i, id, fields) => [
  ...storeI(4 + 16 * i, i32(id)),
  ...fields.flatMap((v, k) => storeF(8 + 16 * i + 4 * k, v)),
];

export const MODES = ['tesseract', 'clifford', 'hopf', 'julia4d'];
const LEN = 4 + 16 * OPS;

export function parseEdit({ cosm }) {
  const kv = Object.fromEntries(cosm.split(' ').slice(2).map((t) => t.split('=')));
  const num = (k) => Math.fround(Number(kv[k] ?? 0));
  return {
    mode: MODES.indexOf(kv.mode),
    xw: num('xw'), yw: num('yw'), zw: num('zw'), slice: num('slice'), breath: num('breath'),
    color: parseInt(kv.color.slice(1), 16),
    layoutHash: kv.layout_hash ? Number(kv.layout_hash) : LAYOUT_HASH,
  };
}

// Written apart from Scalpel and Heart, so three encodings of the same draw list are compared.
const phase = [...counter, ...i32(180), 0x70, 0xb3, ...f32(180), 0x95];
const pulse = [...phase, ...f32(1), ...phase, 0x93, 0x94, ...f32(4), 0x94];
const sceneOps = (e) => [
  ...storeI(0, i32(OPS)),
  ...op(0, 1, [f32(e.mode), [...f32(e.slice), ...loadF(20), 0x92], f32(e.breath)]),
  ...op(1, 2, [loadF(8), loadF(12), loadF(16)]),
  ...op(2, 3, [f32(e.xw), f32(e.yw), f32(e.zw)]),
  ...op(3, 4, [16, 8, 0].map((s) => [...toF32([...i32(e.color), ...i32(s), 0x76, ...i32(255), 0x71]), ...f32(255), 0x95])),
  ...op(4, 5, [[...pulse, ...pulse, 0x94, ...f32(3), ...pulse, ...pulse, 0x92, 0x93, 0x94, ...f32(e.breath), 0x94], toF32(counter), f32(0)]),
];

// What every emitter's patch must draw for edit `e` on state `s`, computed without WebAssembly.
export function expectedFrame(e, s) {
  const f = Math.fround;
  const t = f((s.counter % 180) / 180);
  const p = f(f(t * f(1 - t)) * 4);
  const breath = f(f(f(p * p) * f(3 - f(p + p))) * e.breath);
  const ops = [
    [1, e.mode, s.w_slice + e.slice, e.breath],
    [2, s.xw, s.yw, s.zw],
    [3, e.xw, e.yw, e.zw],
    [4, (e.color >> 16) / 255, ((e.color >> 8) & 255) / 255, (e.color & 255) / 255],
    [5, breath, s.counter, 0],
  ];
  const v = new DataView(new ArrayBuffer(4 + 16 * ops.length));
  v.setUint32(0, ops.length, true);
  ops.forEach(([id, ...fields], i) => {
    v.setUint32(4 + 16 * i, id, true);
    fields.forEach((x, k) => v.setFloat32(8 + 16 * i + 4 * k, x, true));
  });
  return new Uint8Array(v.buffer);
}

function build({ layoutHash = LAYOUT_HASH, slot = 0, code, ret = i32(LEN), imports, names, extra = [], dataCount }) {
  const fn = (body) => { const b = [0, ...body, 0x0b]; return [...u(b.length), ...b]; };
  const imp = imports ?? [2, ...str('env'), ...str('mem'), 2, 0, 2, ...str('env'), ...str('tbl'), 1, 0x70, 0, 16];
  const [a, b, c] = names ?? ['slot_id', 'layout_hash', 'render_drawlist'];
  return Uint8Array.from([
    0, 0x61, 0x73, 0x6d, 1, 0, 0, 0,
    ...section(1, [2, 0x60, 0, 1, 0x7f, 0x60, 2, 0x7f, 0x7f, 1, 0x7f]),
    ...section(2, imp),
    ...section(3, [3, 0, 0, 1]),
    ...section(7, [3, ...str(a), 0, 0, ...str(b), 0, 1, ...str(c), 0, 2]),
    ...(dataCount === undefined ? [] : section(12, u(dataCount))),
    ...section(10, [3, ...fn(i32(slot)), ...fn(i32(layoutHash)), ...fn([...code, ...ret])]),
    ...extra,
  ]);
}

const cleanPatch = (e) => build({ layoutHash: e.layoutHash, code: sceneOps(e) });
export const heart = createTransfusion();
export const EMITTERS = {
  twin: cleanPatch,
  scalpel: (e) => emitPatch(e.cosm),
  heart: (e) => heart.compile(heart.parseCosm(e.cosm)),
};

// Pass the gate on current state, then fail once the counter reaches `at`.
export const LATE = {
  late_non_finite: (e, at) => {
    const d = toF32([...counter, ...i32(at), 0x6b]);
    return build({ code: [...sceneOps(e), ...storeF(12, [...d, ...d, 0x95, ...f32(0), 0x94, ...f32(e.slice), ...loadF(20), 0x92, 0x92])] });
  },
  late_shape: (e, at) => build({ code: [...sceneOps(e), ...storeI(0, [...counter, ...i32(at), 0x73, 0x45, ...i32(OPS), 0x6a])] }),
  late_trap: (e, at) => build({
    code: [...sceneOps(e), ...counter, ...i32(at), 0x73, 0x45, ...i32(-65536), 0x6c, 0x28, 2, 0, 0x1a],
  }),
  late_state_write: (e, at) => build({
    code: [...sceneOps(e), ...get(state), ...counter, ...counter, ...i32(at), 0x73, 0x45, 0x6b, 0x36, 2, 4],
  }),
};

// name -> [verdict the gate must return, builder]
export const BROKEN = {
  layout_dead: ['layout', (e) => build({ layoutHash: 0xdead, code: sceneOps(e) })],
  layout_random: ['layout', (e, r) => build({ layoutHash: LAYOUT_HASH ^ (1 + r(0x7ffffffe)), code: sceneOps(e) })],
  layout_off_by_one: ['layout', (e) => build({ layoutHash: LAYOUT_HASH + 1, code: sceneOps(e) })],
  wrong_slot: ['slot', (e, r) => build({ slot: 1 + r(20), code: sceneOps(e) })],
  truncated: ['static', (e, r) => { const b = cleanPatch({ ...e, layoutHash: LAYOUT_HASH }); return b.slice(0, r(b.length)); }],
  bad_magic: ['static', (e, r) => { const b = cleanPatch(e); b[r(8)] ^= 1 + r(255); return b; }],
  trailing_junk: ['static', (e) => build({ code: sceneOps(e), extra: [0] })],
  missing_render: ['static', (e) => build({ code: sceneOps(e), names: ['slot_id', 'layout_hash', 'render'] })],
  missing_layout: ['static', (e) => build({ code: sceneOps(e), names: ['slot_id', 'layout', 'render_drawlist'] })],
  no_table_import: ['static', (e) => build({ code: sceneOps(e), imports: [1, ...str('env'), ...str('mem'), 2, 0, 2] })],
  foreign_import: ['static', (e) => build({
    code: sceneOps(e), imports: [3, ...str('env'), ...str('mem'), 2, 0, 2, ...str('env'), ...str('tbl'), 1, 0x70, 0, 16, ...str('env'), ...str('exec'), 0, 0],
  })],
  memory_too_big: ['static', (e) => build({
    code: sceneOps(e), imports: [2, ...str('env'), ...str('mem'), 2, 0, 3, ...str('env'), ...str('tbl'), 1, 0x70, 0, 16],
  })],
  infinite_loop: ['static', (e) => build({ code: [...sceneOps(e), 0x03, 0x40, 0x0c, 0, 0x0b] })],
  memory_grow: ['static', (e) => build({ code: [...sceneOps(e), ...i32(1), 0x40, 0, 0x1a] })],
  data_active: ['static', (e) => build({ code: sceneOps(e), extra: section(11, [1, 0, ...i32(4), 0x0b, 4, 0, 0, 0, 0]) })],
  data_passive: ['static', (e) => build({
    code: [...sceneOps(e), ...i32(OUT_BASE + 80), ...i32(0), ...i32(4), 0xfc, 8, 0, 0], extra: section(11, [1, 1, 4, 0, 0, 0, 0]), dataCount: 1,
  })],
  rem_by_zero: ['trap', (e) => build({ code: [...sceneOps(e), ...i32(1), ...i32(0), 0x70, 0x1a] })],
  type_error: ['static', (e) => build({ code: [...sceneOps(e), ...f32(1), ...i32(1), 0x6a, 0x1a] })],
  stack_leftover: ['static', (e) => build({ code: [...sceneOps(e), ...i32(1)] })],
  unreachable: ['trap', (e) => build({ code: [...sceneOps(e), 0x00] })],
  oob_store: ['trap', (e, r) => build({ code: [...sceneOps(e), ...i32(131069 + r(100000)), ...i32(1), 0x36, 2, 0] })],
  oob_load: ['trap', (e, r) => build({ code: [...sceneOps(e), ...i32(-1 - r(1000)), 0x28, 2, ...u(r(9999)), 0x1a] })],
  counter_wipe: ['state_write', (e) => build({ code: [...sceneOps(e), ...i32(4), ...counter, ...i32(1), 0x6b, 0x36, 2, 0] })],
  layout_wipe: ['state_write', (e) => build({ code: [...sceneOps(e), ...i32(0), ...i32(0xdead), 0x36, 2, 0] })],
  write_past_buffer: ['state_write', (e) => build({ code: [...sceneOps(e), ...i32(OUT_BASE + OUT_BYTES - 2), ...i32(-1), 0x36, 0, 0] })],
  nan_const: ['non_finite', (e, r) => build({ code: [...sceneOps(e), ...storeI(8 + 16 * r(OPS) + 4 * r(3), i32(0x7f800001 + r(0x7ffffe)))] })],
  nan_computed: ['non_finite', (e) => build({ code: [...sceneOps(e), ...storeF(8, [...f32(0), ...f32(0), 0x95])] })],
  nan_inf_minus_inf: ['non_finite', (e) => build({ code: [...sceneOps(e), ...storeF(12, [...f32(Infinity), ...f32(Infinity), 0x93])] })],
  inf_const: ['non_finite', (e, r) => build({ code: [...sceneOps(e), ...storeF(8 + 16 * r(OPS) + 4 * r(3), f32(r(2) ? Infinity : -Infinity))] })],
  inf_computed: ['non_finite', (e) => build({ code: [...sceneOps(e), ...storeF(76, [...f32(1), ...f32(0), 0x95])] })],
  wrong_op: ['shape', (e, r) => { const i = r(OPS); return build({ code: [...sceneOps(e), ...storeI(4 + 16 * i, i32(i + 2 + r(100)))] }); }],
  swapped_ops: ['shape', (e) => build({ code: [...sceneOps(e), ...storeI(20, i32(3)), ...storeI(36, i32(2))] })],
  empty_list: ['shape', (e) => build({ code: [...sceneOps(e), ...storeI(0, i32(0))], ret: i32(4) })],
  four_ops: ['shape', (e) => build({ code: [...sceneOps(e), ...storeI(0, i32(4))], ret: i32(68) })],
  six_ops: ['shape', (e) => build({ code: [...sceneOps(e), ...storeI(0, i32(6)), ...op(5, 6, [])], ret: i32(100) })],
  short_length: ['shape', (e) => build({ code: sceneOps(e), ret: i32(LEN - 4) })],
  negative_length: ['shape', (e) => build({ code: sceneOps(e), ret: i32(-1) })],
  huge_op_count: ['shape', (e) => build({ code: [...sceneOps(e), ...storeI(0, i32(0x10000005))] })],
  over_buffer: ['shape', (e) => build({ code: [...sceneOps(e), ...storeI(0, i32(512))], ret: i32(4 + 16 * 512) })],
};
