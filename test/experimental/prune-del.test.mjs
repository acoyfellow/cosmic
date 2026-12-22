import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { suggestPrune, undoPrune, restoreFromPlan } from '../../src/experimental/prune-del.mjs';

const SPEC = `col #root gap=12
  h #title "Edge Ops"
  row #kpis
    m #rps "RPS" 1840
    m #err "Errors" 0.02
    m #unused-kpi "Idle" 4
  tbl #cold-table | Col | Val
    a | 1
    b | 2
  row #actions
    btn #deploy "Deploy" primary
`;

describe('prune-del.mjs', () => {
  it('prunes untouched non-essential nodes while keeping controls, headings, and touched nodes', () => {
    const plan = suggestPrune(SPEC, { rps: 5, err: 2 }, 1);
    assert.ok(plan.patches.includes('del #unused-kpi'));
    assert.ok(plan.patches.includes('del #cold-table'));
    assert.ok(plan.kept.includes('title'));
    assert.ok(plan.kept.includes('deploy'));
    assert.ok(plan.kept.includes('rps'));
    assert.ok(plan.bytes.saved > 0);
  });

  it('undoPrune restores byte-identical original COSM wire', () => {
    const plan = suggestPrune(SPEC, { rps: 3 }, 1);
    assert.ok(undoPrune(plan).includes('restore #'));
    assert.equal(restoreFromPlan(plan), SPEC);
  });
});
