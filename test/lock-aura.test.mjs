import test from 'node:test';
import assert from 'node:assert/strict';
import {
  mountLockAura, normalizeLockAuraState, normalizeRadii,
  offsetRectRadii, superellipsePoint, perimSample,
  LOCK_AURA_MOODS, LOCK_AURA_PALETTE,
} from '../src/lock-aura.js';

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
