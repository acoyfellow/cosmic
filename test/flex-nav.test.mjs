import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/index.js';
import { FLEX_CSS, FLEX_JS, FLEX_RING, FLEX_ROUTES, FLEX_TIERS } from '../src/flex-nav.js';

const get = async (p) => (await worker.fetch(new Request('https://cosmic.customer0.dev' + p), {})).text();

test('ten breakpoints, each with its own media rule', () => {
  assert.deepEqual(FLEX_TIERS, [320, 375, 430, 560, 680, 820, 980, 1140, 1340, 1560]);
  for (const w of FLEX_TIERS.slice(1)) assert.ok(FLEX_CSS.includes(`@media (min-width:${w}px){`), String(w));
});

test('routes and ecosystem ring are complete and in order', () => {
  assert.deepEqual(FLEX_ROUTES.map((l) => l.href), ['/', '/browser', '/world3d', '/reflex', '/4d', '/transfusion', '/snapbench', '/mcp', '/cosm2-parser.js']);
  assert.deepEqual(FLEX_RING.map((l) => l.href), [
    'https://cosm.customer0.dev', 'https://cosm-ui.customer0.dev', 'https://cosmic.customer0.dev', 'https://cloudterm.customer0.dev',
    'https://prove.customer0.dev', 'https://coey.dev/cosm', 'https://spore.customer0.dev/acoyfellow/cosmic', 'https://github.com/acoyfellow/cosmic',
  ]);
});

test('every shell page has one nav, the full ring and the right current page', async () => {
  for (const p of ['/', '/browser', '/world3d', '/reflex', '/4d', '/transfusion', '/snapbench', '/cosm', '/lab', '/attack']) {
    const html = await get(p);
    const nav = html.match(/<!--flex-nav-->[\s\S]*?<!--\/flex-nav-->/g);
    assert.equal(nav?.length, 1, p);
    for (const l of [...FLEX_ROUTES, ...FLEX_RING]) assert.ok(nav[0].includes(`href="${l.href}"`), p + ' ' + l.href);
    assert.ok(nav[0].includes(`href="${p}" aria-current="page"`), p);
    assert.ok(nav[0].includes('aria-expanded="false" aria-controls="fx-side"'), p);
    assert.doesNotMatch(nav[0], /kumo-|artifact|rewind|\$35/i);
  }
  new Function(FLEX_JS);
});

test('/browser serves COSM Browser with strict CSP and /browser/cosm/:name pages', async () => {
  const res = await worker.fetch(new Request('https://cosmic.customer0.dev/browser'), {});
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-security-policy') || '', /default-src 'self'/);
  assert.match(res.headers.get('strict-transport-security') || '', /max-age=/);
  const html = await res.text();
  assert.ok(html.includes('COSM Browser'));
  assert.ok(html.includes('id="cb-app"'));

  const home = await worker.fetch(new Request('https://cosmic.customer0.dev/browser/cosm/home'), {});
  assert.equal(home.status, 200);
  assert.match(home.headers.get('content-type') || '', /text\/plain/);
  assert.ok((await home.text()).startsWith('col\n'));

  const missing = await worker.fetch(new Request('https://cosmic.customer0.dev/browser/cosm/nope'), {});
  assert.equal(missing.status, 404);
});
