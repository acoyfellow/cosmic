import test from 'node:test';
import assert from 'node:assert/strict';
import { cosmToJson, applyCosmPatch, renumber, solveLayout, SpeculativeSolver } from '../../src/experimental/speculative.mjs';

const WIRE = `col gap=12 pad=8
  row #r card=true gap=8 stackBelow=400
    h #t "Hello"
    m #k "Rate" 10 /s
    b #bg "ok" good
  t #note "Hover speculation keeps pointerdown free of layout work." tone=mut`;

const PRED = {
  t: 'set #t "Changed" size=30',
  bg: 'set #bg text="Armed" tone=good\nset #r pad=20',
};

test('onHover pre-solves and onPointerDown swaps exact precomputed frame', async () => {
  const base = renumber(cosmToJson(WIRE));
  const solver = new SpeculativeSolver(WIRE, { predictions: PRED, width: 960 });
  await solver.onHover('t');
  const preFrame = solver.cache.get('t').frame;
  const solvesBefore = solver.stats.solves;
  const res = solver.onPointerDown('t');
  assert.equal(res.hit, true);
  assert.equal(res.frame, preFrame);
  assert.equal(solver.stats.solves, solvesBefore);
  const expected = solveLayout(renumber(applyCosmPatch(base, PRED.t)), 960);
  assert.deepEqual(res.frame.rects, expected.rects);
});

test('stale cached frames are invalidated on commit and in-flight stale drops cleanly', async () => {
  const solver = new SpeculativeSolver(WIRE, { predictions: PRED, width: 960 });
  await solver.onHover('t');
  await solver.onHover('bg');
  assert.equal(solver.onPointerDown('t').hit, true);
  assert.equal(solver.onPointerDown('bg').hit, false);
  assert.equal(solver.hitRate, 0.5);
});
