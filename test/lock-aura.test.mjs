import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  mountLockAura, normalizeLockAuraState, normalizeRadii,
  offsetRectRadii, superellipsePoint, perimSample,
  LOCK_AURA_MOODS, LOCK_AURA_PALETTE, paintLockAuraFrame, tintPalette, hexToRgb,
} from '../src/lock-aura.js';
import { createCosmAuraBridge } from '../src/cosm-aura-bridge.js';
import worker from '../src/index.js';

function fakeCanvas(w = 320, h = 64) {
  const ops = [];
  const ctx = {
    setTransform() {},
    clearRect() { ops.push('clear'); },
    beginPath() {},
    moveTo() {},
    lineTo() {},
    arc() {},
    closePath() {},
    stroke() { ops.push('stroke'); },
    fill() { ops.push('fill'); },
  };
  return {
    width: w, height: h, clientWidth: w, clientHeight: h,
    style: {},
    getContext: (t) => (t === '2d' ? ctx : null),
    ops,
  };
}

test('Lock Aura exports all 14 Chrono/TVA moods and palette', () => {
  assert.equal(LOCK_AURA_MOODS.length, 14);
  assert.equal(LOCK_AURA_PALETTE.darkBg, '#151413');
  assert.equal(LOCK_AURA_PALETTE.lightBg, '#f3f1ed');
  assert.equal(LOCK_AURA_PALETTE.crimson, '#B3261E');
});

test('perimSample traces exact 4 edges + 4 independent corners with unit outward normals (k=1 circular & k=2 squircle)', () => {
  const x = 6, y = 6, w = 300, h = 56, radii = [28, 28, 12, 12];
  for (const ck of [1, 2]) {
    for (let i = 0; i < 64; i++) {
      const pt = perimSample(x, y, w, h, radii, i / 64, ck);
      const nLen = Math.hypot(pt.nx, pt.ny);
      assert.ok(Math.abs(nLen - 1) < 1e-6, `k=${ck}: normal must be unit length, got ${nLen}`);
      assert.ok(pt.x >= x - 1e-6 && pt.x <= x + w + 1e-6, `k=${ck}: x out of bounds: ${pt.x}`);
      assert.ok(pt.y >= y - 1e-6 && pt.y <= y + h + 1e-6, `k=${ck}: y out of bounds: ${pt.y}`);
    }
  }
  // Verify squircle satisfies |u|^4 + |v|^4 = 1
  const sp = superellipsePoint(Math.PI / 4, 2);
  const lhs = Math.pow(sp.u, 4) + Math.pow(sp.v, 4);
  assert.ok(Math.abs(lhs - 1) < 1e-6, `squircle must satisfy u^4 + v^4 = 1, got ${lhs}`);
});

test('offsetRectRadii applies exact concentric parallel-offset R_outer = R_inner + delta', () => {
  const o = offsetRectRadii(10, 10, 200, 60, [20, 20, 10, 10], 3);
  assert.equal(o.x, 7);
  assert.equal(o.y, 7);
  assert.equal(o.w, 206);
  assert.equal(o.h, 66);
  assert.deepEqual(o.radii, [23, 23, 13, 13]);
});

test('mountLockAura applies border-box centerline inset (b/2), 4-corner radii, 3x DPR, and reducedMotion', () => {
  const prevGcs = globalThis.getComputedStyle;
  const prevDpr = globalThis.devicePixelRatio;
  globalThis.devicePixelRatio = 3;
  globalThis.getComputedStyle = () => ({
    borderTopWidth: '2px', borderRightWidth: '2px', borderBottomWidth: '2px', borderLeftWidth: '2px',
    borderTopLeftRadius: '26px', borderTopRightRadius: '26px', borderBottomRightRadius: '14px', borderBottomLeftRadius: '14px',
  });
  try {
    const cv = fakeCanvas();
    const target = { getBoundingClientRect: () => ({ width: 420, height: 52 }) };
    const handle = mountLockAura(cv, { mood: 'approval', theme: 'dark', cornerShape: 'squircle', reducedMotion: true }, { target });
    const g = handle.syncTarget();
    assert.equal(g.dpr, 2);
    assert.equal(g.rx, 7);   // bleed(6) + bl/2(1)
    assert.equal(g.ry, 7);   // bleed(6) + bt/2(1)
    assert.equal(g.rw, 418); // 420 - (2+2)/2
    assert.equal(g.rh, 50);  // 52 - (2+2)/2
    assert.deepEqual(g.radii, [25, 25, 13, 13]); // r_outer - b/2
    assert.equal(handle.getState().cornerK, 2);
    handle.destroy();
  } finally {
    globalThis.getComputedStyle = prevGcs;
    globalThis.devicePixelRatio = prevDpr;
  }
});

test('normalizeLockAuraState clamps intensity and sanitizes invalid moods/accents', () => {
  const s = normalizeLockAuraState({ mood: 'bogus', intensity: 4, accent: 'not-a-hex', theme: 'light' });
  assert.equal(s.mood, 'idle');
  assert.equal(s.intensity, 1);
  assert.equal(s.accent, undefined);
  assert.equal(s.theme, 'light');
  assert.equal(s.cornerK, 1);
});

const hueOf = ([r, g, b]) => {
  const x = Math.max(r, g, b), d = x - Math.min(r, g, b);
  return ((x === r ? (g - b) / d : x === g ? 2 + (b - r) / d : 4 + (r - g) / d) * 60 + 360) % 360;
};
const hueGap = (a, b) => Math.abs(((a - b + 540) % 360) - 180);
// Every stroke/fill colour one frame uses
function frameColors(state, elapsed = 0.3) {
  const colors = [], ctx = new Proxy({}, { get: (t, k) => t[k] ?? (() => {}), set: (t, k, v) => { if (/Style$/.test(k)) colors.push(v); t[k] = v; return true; } });
  const sim = { elapsed, moodAge: 0.5, dvd: { x: 0.3, y: 0.4, vx: 0.2, vy: 0.2, hits: 0, flare: 0 }, embers: [{ x: 0.5, y: 0.5, vy: 0.01, ph: 1 }], sparks: [{ x: 0.5, vx: 0, vy: 0.1, ph: 0.1 }] };
  paintLockAuraFrame(ctx, { w: 300, h: 60, rx: 6, ry: 6, rw: 288, rh: 48, radii: [12, 12, 12, 12], dpr: 1 }, normalizeLockAuraState(state), sim, 0.016, LOCK_AURA_PALETTE);
  return colors;
}

test('hue tints every mood; without hue the mood palette is untouched', () => {
  const neutral = ['walnut', 'concrete', 'parchment'].map((k) => hexToRgb(LOCK_AURA_PALETTE[k]).join());
  const base = new Set(Object.values(LOCK_AURA_PALETTE).map((h) => hexToRgb(h).join()));
  const rgb = (c) => c.match(/\d+(?=,)/g).slice(0, 3).map(Number);
  for (const mood of LOCK_AURA_MOODS) {
    for (const c of frameColors({ mood })) assert.ok(base.has(rgb(c).join()), mood + ' ' + c);
    const tinted = frameColors({ mood, hue: 210 }).map(rgb).filter((c) => !neutral.includes(c.join()));
    if (mood !== 'coffee') assert.ok(tinted.length, mood);
    for (const c of tinted) assert.ok(hueGap(hueOf(c), 210) <= 14, mood + ' ' + c);
  }
  for (const h of [0, 12, 38, 145, 359]) assert.ok(hueGap(hueOf(hexToRgb(tintPalette(LOCK_AURA_PALETTE, h).amber)), h) <= 2);
});

test('hue and tempo normalize with or without cosm, and stay absent when unset', () => {
  const n = normalizeLockAuraState;
  assert.deepEqual([n({ hue: 370 }).hue, n({ hue: -10 }).hue, n({ tempo: 99 }).tempo, n({ tempo: 0 }).tempo], [10, 350, 4, 0.25]);
  for (const s of [{}, { hue: null, tempo: null }, { hue: 'x', tempo: NaN }]) { assert.equal('hue' in n(s), false); assert.equal('tempo' in n(s), false); }
});

test('reflex -> bridge -> mounted lock-aura: hue and tempo follow each frame and clear again', () => {
  const lock = mountLockAura(fakeCanvas(), { mood: 'thinking' });
  const bridge = createCosmAuraBridge({ reflex: true, onUpdate: (s) => lock.setState(s) });
  const look = () => { const { hue, tempo, intensity } = lock.getState(); return [hue, tempo, intensity]; };
  assert.deepEqual(look(), [undefined, undefined, 0.5]);
  bridge.applySync({ rev: 1, wire: 'b #x "Delete all"' });
  assert.deepEqual(look(), [12, 1.8, 0.95]);
  bridge.applySync({ rev: 1, wire: 'm Backpressure 0.9' });
  assert.deepEqual(look(), [38, 1.3, 0.75]);
  // A card that only says VERIFIED gets no green aura; a receipt the caller has checked does
  bridge.applySync({ rev: 2, wire: 'c[m Verdict VERIFIED;m Defects 5/5]' });
  assert.deepEqual(look(), [undefined, undefined, 0.5]);
  const receipt = { schema: 'prove.receipt.v1', verdict: 'PASS', controls: { blinded: true, planted: 1, caught: 1 }, limitations: ['x'] };
  bridge.applySync({ rev: 3, wire: 'h Signed', receipt }, { signatureVerified: true });
  assert.deepEqual(look(), [145, 0.65, 0.35]);
  bridge.applySync({ rev: 4, wire: 'h Hello' });
  assert.deepEqual(look(), [undefined, undefined, 0.5]);
  // Explicit caller values still win over cosm
  lock.setState({ hue: 200, cosm: { values: { hue: 10, tempo: 2 } } });
  assert.deepEqual(look(), [200, 2, 0.5]);
  lock.destroy();
});

test('tempo scales the animation clock', () => {
  const run = (tempo) => {
    const prev = globalThis.requestAnimationFrame;
    let next, xs = [];
    globalThis.requestAnimationFrame = (f) => { next = f; return 1; };
    try {
      const cv = fakeCanvas(), ctx = cv.getContext('2d');
      const lock = mountLockAura(cv, { mood: 'thinking', tempo });
      for (let i = 1; i <= 20; i++) { const arcs = []; ctx.moveTo = (x) => arcs.push(x); next(i * 20); xs.push(arcs.at(-2)); }
      lock.destroy();
    } finally { globalThis.requestAnimationFrame = prev; }
    return xs;
  };
  const slow = run(1), fast = run(2);
  // The arc head moves along the straight top edge: twice the tempo, twice the distance per frame
  const a = slow[12] - slow[8], b = fast[12] - fast[8];
  assert.ok(a > 0 && Math.abs(b / a - 2) < 0.01, `${a} vs ${b}`);
});

test('served /lock-aura.js is self-contained and carries hue and tempo', async () => {
  const src = await (await worker.fetch(new Request('https://cosmic.customer0.dev/lock-aura.js'), {})).text();
  const file = join(mkdtempSync(join(tmpdir(), 'aura-')), 'lock-aura.mjs');
  writeFileSync(file, src);
  const m = await import(pathToFileURL(file).href);
  assert.equal(m.normalizeLockAuraState({ hue: 12, tempo: 1.8 }).hue, 12);
  assert.match(src, /function buildWorkerSource/);
  const body = src.slice(src.indexOf('function buildWorkerSource'));
  assert.match(body, /tintPalette/);
  assert.match(body, /state\.tempo/);
});
