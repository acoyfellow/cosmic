import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { EXAMPLE_SPEC, BUDGET_ORDER, solveAll, parseSpec } from '../../src/experimental/micro-tile.mjs';

describe('micro-tile.mjs', () => {
  it('solves all 4 sidebar budgets with 0 overflow, 0 clipped text, 0 overlapping boxes', () => {
    const all = solveAll(EXAMPLE_SPEC);
    for (const size of BUDGET_ORDER) {
      const r = all[size];
      assert.equal(r.verify.ok, true, `${size} failed: ${JSON.stringify(r.verify.violations)}`);
      assert.equal(r.stats.overflow, 0);
      assert.equal(r.stats.clipped, 0);
      assert.equal(r.stats.overlap, 0);
      assert.ok(r.aria.summary.includes('Seismo Feed'));
    }
  });
  it('rejects malformed specs', () => {
    assert.throws(() => parseSpec('tile: x\ntitle: y'), /exactly 6 lines/);
  });
});
