import test from 'node:test';
import assert from 'node:assert/strict';
import { cosmicApp, runStressBenchmark, verifySecurityHeaders } from '../../src/experimental/cosmic-app-bench.mjs';

const BASE = 'https://spore.local';

test('routes GET /, GET /cosm, GET /spec.json, and 404 return valid bodies + CSP/HSTS headers', async () => {
  const app = cosmicApp({ name: 'test-spore', initialState: { counter: 1, items: {} } });
  for (const path of ['/', '/cosm', '/spec.json']) {
    const res = await app.fetch(new Request(`${BASE}${path}`));
    assert.equal(res.status, 200);
    assert.equal(verifySecurityHeaders(res.headers).ok, true);
  }
  const miss = await app.fetch(new Request(`${BASE}/missing`));
  assert.equal(miss.status, 404);
  assert.equal(verifySecurityHeaders(miss.headers).ok, true);
});

test('POST /patch supports set, add, del and rolls back atomically on prototype pollution', async () => {
  const app = cosmicApp({ initialState: { counter: 0, items: {}, list: [] } });
  const patch = (body) => app.fetch(new Request(`${BASE}/patch`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }));
  const r1 = await patch([{ op: 'set', path: 'items.a', value: 42 }, { op: 'add', path: 'counter', value: 5 }]);
  assert.equal(r1.status, 200);
  const r2 = await patch([{ op: 'set', path: 'items.a', value: 999 }, { op: 'set', path: '__proto__.polluted', value: true }]);
  assert.equal(r2.status, 400);
  assert.equal(Object.prototype.polluted, undefined);
  assert.equal(app.getState().state.items.a, 42);
});

test('stress-test 1,000 sequential POST /patch + GET / requests with zero corruption & CSP/HSTS verified', async () => {
  const report = await runStressBenchmark({ iterations: 1000 });
  assert.equal(report.totalRequests, 2000);
  assert.equal(report.stateMatches, true);
  assert.equal(report.corruptionCount, 0);
  assert.equal(report.headersVerified, true);
});
