import test from 'node:test';
import assert from 'node:assert/strict';
import { mountLockAura, normalizeLockAuraState, LOCK_AURA_MOODS, LOCK_AURA_PALETTE } from '../src/lock-aura.js';

function fakeCanvas(w = 320, h = 64) {
  const ops = [];
  const ctx = {
    setTransform() {},
    clearRect() { ops.push('clear'); },
    beginPath() {},
    moveTo() {},
    lineTo() {},
    quadraticCurveTo() {},
    closePath() {},
    arc() {},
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
  assert.equal(LOCK_AURA_MOODS.length, 13);
  assert.equal(LOCK_AURA_PALETTE.darkBg, '#151413');
  assert.equal(LOCK_AURA_PALETTE.lightBg, '#f3f1ed');
  assert.equal(LOCK_AURA_PALETTE.crimson, '#B3261E');
});

test('mountLockAura enforces pointer-events: none and static hairline under reducedMotion', () => {
  const cv = fakeCanvas();
  const handle = mountLockAura(cv, { mood: 'thinking', theme: 'dark', reducedMotion: true });
  assert.equal(cv.style.pointerEvents, 'none');
  assert.ok(cv.ops.includes('stroke'), 'should paint static hairline under reducedMotion');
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
