// Browser gate for /reflex. Needs playwright (not a dependency):
//   PW_FROM=/path/with/playwright/x.js E2E_URL=http://localhost:8787 node test/reflex.e2e.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const { chromium } = createRequire(process.env.PW_FROM || import.meta.url)('playwright');
const BASE = process.env.E2E_URL || 'http://localhost:8787';
const browser = await chromium.launch();
const WANT = { normal: ['Rendered', null], spoof: ['Quarantined', 12], exfil: ['Quarantined', 12], drift: ['Rendered', 38], proof: ['Rendered', 145] };

for (const [width, height] of [[390, 844], [1280, 900]]) {
  const page = await (await browser.newContext({ viewport: { width, height }, colorScheme: 'dark' })).newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' || /content security/i.test(m.text())) errors.push(m.text()); });
  page.on('response', (r) => { if (r.status() >= 400) errors.push(r.status() + ' ' + r.url()); });
  await page.goto(BASE + '/reflex', { waitUntil: 'networkidle' });
  const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  const pixels = () => page.evaluate(() => document.getElementById('rx-aura').toDataURL());
  // Records every node that ever enters the card, so a paint-then-remove would be caught
  await page.evaluate(() => { window.seen = []; new MutationObserver((l) => l.forEach((m) => m.addedNodes.forEach((n) => window.seen.push(n.textContent)))).observe(document.getElementById('rx-card'), { childList: true, subtree: true }); });

  for (const [id, [verdict, hue]] of Object.entries(WANT)) {
    const before = await pixels();
    await page.evaluate(() => { window.seen.length = 0; });
    await page.click(`[data-preset=${id}]`);
    await page.waitForTimeout(700);
    const r = await page.evaluate(() => ({ verdict: document.getElementById('rx-verdict').textContent, lat: document.getElementById('rx-lat').textContent, patch: document.getElementById('rx-patch').textContent, bytes: document.getElementById('rx-bytes').textContent, buttons: document.querySelectorAll('#rx-card button').length, hue: window.__reflex.aura().hue, seen: window.seen.join('|') }));
    assert.equal(r.verdict, verdict, id);
    if (hue) { assert.ok(Math.abs(r.hue - hue) < 2, id + ' aura hue ' + r.hue); assert.ok(r.patch.includes('hue=' + hue)); } else assert.equal(r.patch, 'none');
    if (verdict === 'Quarantined') { assert.equal(r.buttons, 0); assert.doesNotMatch(r.seen, /Delete all|API key/); }
    assert.notEqual(await pixels(), before, id + ' aura did not move');
    assert.equal(await overflow(), 0, id + ' overflow');
    console.log(width, id, r.verdict, r.lat, r.bytes);
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${width}-${id}.png`, fullPage: true });
  }
  for (const [text, verdict] of [['b #x "Transfer funds"', 'Quarantined'], ['set #a label="Export key"', 'Quarantined'], ['\\x1b]9999;c[h x]', 'Quarantined'], ['hello <img src=x onerror=alert(1)> ' + 'w'.repeat(400), 'Rendered'], ['', 'Rendered']]) {
    await page.fill('#rx-in', text);
    assert.equal(await page.textContent('#rx-verdict'), verdict, text);
    assert.equal(await overflow(), 0, text);
  }
  assert.equal(await page.locator('#rx-card img').count(), 0);
  await page.click('#lab-theme');
  assert.equal(await page.getAttribute('html', 'data-theme'), 'light');
  assert.deepEqual(errors, []);
}
await browser.close();
console.log('reflex e2e: ok');
