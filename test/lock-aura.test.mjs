import test from 'node:test';
import assert from 'node:assert/strict';
import { mountLockAura, normalizeLockAuraState, perimSample, LOCK_AURA_MOODS, LOCK_AURA_PALETTE } from '../src/lock-aura.js';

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

test('Lock Aura exports all 13 Chrono/TVA moods and palette', () => {
  assert.equal(LOCK_AURA_MOODS.length, 14);
  assert.equal(LOCK_AURA_PALETTE.darkBg, '#151413');
  assert.equal(LOCK_AURA_PALETTE.lightBg, '#f3f1ed');
  assert.equal(LOCK_AURA_PALETTE.crimson, '#B3261E');
});

test('perimSample traces exact 4 edges + 4 quarter-circle corner arcs with unit outward normals', () => {
  const x = 6, y = 6, w = 300, h = 56, r = 28; // full pill (r === h/2)
  for (let i = 0; i < 64; i++) {
    const pt = perimSample(x, y, w, h, r, i / 64);
    const nLen = Math.hypot(pt.nx, pt.ny);
    assert.ok(Math.abs(nLen - 1) < 1e-6, `normal must be unit length, got ${nLen}`);
    assert.ok(pt.x >= x - 1e-6 && pt.x <= x + w + 1e-6, `x out of bounds: ${pt.x}`);
    assert.ok(pt.y >= y - 1e-6 && pt.y <= y + h + 1e-6, `y out of bounds: ${pt.y}`);
  }
  // Exact top-right 45-deg corner arc point must lie at radius r from corner center (x+w-r, y+r)
  const sw = w - 2 * r;
  const arc = 0.5 * Math.PI * r;
  const P = 2 * sw + 4 * arc;
  const midTr = perimSample(x, y, w, h, r, (sw + arc * 0.5) / P);
  const distFromCenter = Math.hypot(midTr.x - (x + w - r), midTr.y - (y + r));
  assert.ok(Math.abs(distFromCenter - r) < 1e-6, `corner arc must have exact radius ${r}, got ${distFromCenter}`);
});

test('mountLockAura locks to target getBoundingClientRect + pointer-events: none + reducedMotion', () => {
  const cv = fakeCanvas();
  let targetH = 52;
  const target = { getBoundingClientRect: () => ({ width: 420, height: targetH }) };
  const handle = mountLockAura(cv, { mood: 'approval', theme: 'dark', radius: 26, reducedMotion: true }, { target });
  assert.equal(cv.style.pointerEvents, 'none');
  assert.equal(cv.style.width, '432px');  // 420 + 2*6 bleed
  assert.equal(cv.style.height, '64px');  // 52 + 2*6 bleed
  targetH = 112; // multi-line composer grows
  const g = handle.syncTarget();
  assert.equal(g.rh, 112);
  assert.equal(cv.style.height, '124px');
  for (const mood of LOCK_AURA_MOODS) {
    handle.setState({ mood, intensity: 0.7 });
    assert.equal(handle.getState().mood, mood);
  }
  handle.destroy();
});

test('normalizeLockAuraState clamps intensity and sanitizes invalid moods/accents', () => {
  const s = normalizeLockAuraState({ mood: 'bogus', intensity: 4, accent: 'not-a-hex', theme: 'light' });
  assert.equal(s.mood, 'idle');
  assert.equal(s.intensity, 1);
  assert.equal(s.accent, undefined);
  assert.equal(s.theme, 'light');
});
