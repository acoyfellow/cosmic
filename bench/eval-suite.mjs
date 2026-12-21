#!/usr/bin/env bun
// cosmic eval suite: streaming partial specs, expr idioms, adversarial rejection
// Run: bun run eval
import { normalizeRenderArgs, parsePartialJson, validateExpr } from '../src/mcp.js';

let pass = 0, fail = 0;
function check(name, fn) {
  try { fn(); pass++; console.log(`  [PASS] ${name}`); }
  catch (err) { fail++; console.log(`  [FAIL] ${name} -> ${err.message}`); }
}
const assert = (cond, msg) => { if (!cond) throw new Error(msg || 'assertion failed'); };

console.log('cosmic eval suite (streaming + expr + adversarial security)\n');

const fullSpec = JSON.stringify({
  renderer: 'kumo',
  spec: {
    type: 'col', gap: 14, children: [
      { type: 'heading', text: 'Edge Cost Estimator' },
      { type: 'metric', label: 'Monthly cost', value: '15.00', unit: 'USD', expr: 'fixed($req * 0.30, 2)' },
      { type: 'slider', id: 'req', label: 'Requests (M/mo)', min: 1, max: 200, value: 50 },
      { type: 'table', id: 't1', columns: ['Runtime', 'Price'], rows: [['Workers', 15], ['Lambda', 58]] },
    ],
  },
});

for (const pct of [0.35, 0.55, 0.75, 0.90, 1.0]) {
  check(`streaming prefix @ ${Math.round(pct * 100)}% parses to valid object`, () => {
    const slice = fullSpec.slice(0, Math.floor(fullSpec.length * pct));
    const parsed = parsePartialJson(slice);
    assert(parsed && typeof parsed === 'object' && parsed.spec && parsed.spec.type === 'col', 'failed to parse prefix');
  });
}

const idTypes = { req: 'slider', tier: 'select', active: 'toggle' };
for (const expr of [
  'fixed($req * 0.30, 2)',
  'Math.round($req * 1.5)',
  'Math.min(100, Math.max(0, $req))',
  "$req <= 10 ? 'FREE' : 'PAID'",
  "str($req) + 'M reqs'",
  'clamp($req, 10, 100)',
]) {
  check(`valid expr accepted: ${expr}`, () => {
    validateExpr(expr, idTypes, 'spec.children[0]');
  });
}

const ADVERSARIAL = [
  ['JS method .toFixed()', '$req.toFixed(2)'],
  ['JS method .toString()', '$req.toString()'],
  ['prototype escape', '$req.constructor.constructor("return 1")()'],
  ['window global', 'window.alert(1)'],
  ['arrow function', '() => $req * 2'],
  ['unknown $id reference', '$doesNotExist * 2'],
  ['unsupported function', 'fetch("https://evil.example")'],
  ['unmatched parens', '($req + 1'],
];

for (const [label, expr] of ADVERSARIAL) {
  check(`adversarial expr rejected loudly: ${label}`, () => {
    let threw = false;
    try { validateExpr(expr, idTypes, 'spec.children[0]'); } catch (_) { threw = true; }
    assert(threw, `expected SpecError for ${expr}`);
  });
}

check('normalizeRenderArgs validates full estimator in < 5ms', () => {
  const obj = JSON.parse(fullSpec);
  const t0 = performance.now();
  normalizeRenderArgs(obj);
  const dt = performance.now() - t0;
  assert(dt < 5, `took ${dt}ms`);
});

console.log(`\nEval score: ${pass}/${pass + fail} passed (${Math.round((pass / (pass + fail)) * 100)}%)`);
if (fail > 0) process.exit(1);
