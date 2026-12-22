import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildCard, applyCardPatch, MAX_CARD_LINES } from '../../src/experimental/status-card.mjs';

const FIXTURES = [
  { service: 'scout', slug: 'cosmic.customer0.dev', score: 98, grade: 'A+', layers: [{ layer: 'TLS', status: 'PASS', ms: 12 }, { layer: 'CSP', status: 'PASS', ms: 8 }] },
  { service: 'worker', name: 'cosmic-edge', status: 'healthy', requests: 184200, p99: 14, colo: 'SJC', uptimeSec: 86400 * 14 },
  { service: 'assay', runId: 'run_42', status: 'passed', exitCode: 0, attempts: [{ branch: 'try-1', verdict: 'PASS' }] },
  { service: 'spore', cellId: 'cell_7', status: 'ready', checkpoints: ['cp_1'], vfs: [{ path: 'worker.js', bytes: 2048 }] },
];

describe('status-card.mjs', () => {
  it('generates valid <=35-line COSM cards with stable #ids for all 4 *.customer0.dev service types', () => {
    for (const fx of FIXTURES) {
      const card = buildCard(fx);
      assert.equal(card.valid, true, `${fx.service}: ${JSON.stringify(card.errors)}`);
      assert.ok(card.lines <= MAX_CARD_LINES);
      assert.ok(card.ids.includes('card') && card.ids.includes('title'));
    }
  });

  it('supports live set / add / del patching on generated cards', () => {
    const card = buildCard(FIXTURES[1]);
    const patched = applyCardPatch(card.cosm, 'set #status text="degraded" tone=warn\nadd under #card t #alert "p99 spike" tone=acc\ndel #meta');
    assert.equal(patched.valid, true);
    assert.ok(patched.cosm.includes('degraded'));
    assert.ok(patched.cosm.includes('p99 spike'));
    assert.ok(!patched.cosm.includes('#meta'));
  });
});
