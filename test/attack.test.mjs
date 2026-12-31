import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { renderAttackPage, runAttackProbe } from '../src/lab/pages/attack.js';
import { handleLab } from '../src/lab/index.js';

describe('/attack live security proof page', () => {
  it('blocks all 6 live attack vectors on the Worker edge', async () => {
    for (const kind of ['xss', 'ed25519', 'eval', 'proto', 'ssrf', 'macro']) {
      const res = await runAttackProbe(kind);
      assert.equal(res.blocked, true, `Expected ${kind} to be blocked: ${JSON.stringify(res)}`);
      assert.ok(res.code && res.detail && res.evidence);
    }
  });

  it('serves GET /attack with strict CSP + HSTS and handles POST /attack/probe', async () => {
    const html = renderAttackPage();
    assert.ok(html.includes('Attack cosmic'));
    assert.ok(html.includes('POST /attack/probe'));
    assert.ok(html.includes('data-cosm-chrome="true"'), 'must use unified COSM-compiled shell chrome');
    for (const lbl of ['Home', 'Components', 'Docs', 'Bench', 'Lab', 'cloudterm', 'COSM', 'Attack', 'Benchmarks']) assert.ok(html.includes('>' + lbl + '<'), 'missing chrome nav label: ' + lbl);
    const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
    assert.ok(scripts.length >= 2, 'must include theme + common + page scripts');
    for (const m of scripts) new Function(m[1]);

    const res = await handleLab(new Request('https://cosmic.customer0.dev/lab/attack'), {});
    assert.equal(res.status, 200);
    assert.match(res.headers.get('strict-transport-security') || '', /max-age=31536000/);
    assert.match(res.headers.get('content-security-policy') || '', /default-src 'self'/);

    const probe = await handleLab(new Request('https://cosmic.customer0.dev/attack/probe', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ kind: 'ed25519' }),
    }), {});
    assert.equal(probe.status, 200);
    const data = await probe.json();
    assert.equal(data.blocked, true);
    assert.equal(data.code, 'BAD-SIGNATURE');
  });
});
