import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { COSM_SITE_MANIFEST, SECURITY_HEADERS, compileSite, auditHtml } from '../../src/experimental/site-compiler.mjs';

describe('Whole-Site COSM -> Semantic SSR HTML + SEO Compiler', () => {
  const result = compileSite(COSM_SITE_MANIFEST);
  it('compiles all 4 routes with valid HTML5, landmarks, headings, alt, labels, JSON-LD, CSP/HSTS', () => {
    assert.deepEqual(result.routes.map((r) => r.path), ['/', '/cosm', '/drag-filter', '/realm']);
    for (const route of result.routes) {
      const audit = auditHtml(route.html);
      assert.equal(audit.ok, true, audit.issues.join('; '));
      assert.equal(audit.missingAlt, 0);
      assert.equal(audit.missingLabels, 0);
      assert.match(route.headers['Content-Security-Policy'], /default-src 'self'/);
      assert.match(route.headers['Strict-Transport-Security'], /max-age=63072000/);
      assert.equal(route.headers['X-Content-Type-Options'], SECURITY_HEADERS['X-Content-Type-Options']);
    }
  });
  it('rejects inaccessible wire missing alt or input label', () => {
    assert.throws(() => compileSite('COSM/1 site="t" origin="https://e.com" lang="en"\nroute "/" title="T" desc="D"\n  hero "H"\n  section id="s" h="M" level=2\n    img src="/a.png"'), /Missing required alt/);
    assert.throws(() => compileSite('COSM/1 site="t" origin="https://e.com" lang="en"\nroute "/" title="T" desc="D"\n  hero "H"\n  section id="s" h="F" level=2\n    form id="f" label="S"\n      input name="q"'), /Missing required label/);
  });
});
