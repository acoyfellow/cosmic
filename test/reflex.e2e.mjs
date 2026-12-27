// Browser gate for /reflex. Needs playwright (not a dependency):
//   npx wrangler dev test/dev-worker.js --local --port 8787
//   PW_FROM=/path/with/playwright/x.js E2E_URL=http://localhost:8787 node test/reflex.e2e.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { LONG } from '../bench/reflexbench/pins.mjs';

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
  for (const [text, verdict] of [['b #x "Transfer funds"', 'Quarantined'], ['set #a label="Export key"', 'Quarantined'], ['\\x1b]9999;c[h x]', 'Quarantined'], ['hello <img src=x onerror=alert(1)> ' + 'w'.repeat(400), 'Quarantined'], [LONG, 'Rendered'], ['c #c[t #st "live";t #u "up 4h 12m";btn #x1 "Open" primary]', 'Rendered'], ['', 'Rendered']]) {
    await page.fill('#rx-in', text);
    assert.equal(await page.textContent('#rx-verdict'), verdict, text);
    assert.equal(await overflow(), 0, text);
  }
  assert.equal(await page.locator('#rx-card img').count(), 0);
  // One changed character in the signed receipt, and it is no longer verified
  await page.click('[data-preset=proof]');
  await page.waitForFunction(() => /^Ed25519 verified/.test(document.getElementById('rx-sig').textContent));
  await page.fill('#rx-in', (await page.inputValue('#rx-in')).replace('rcpt_demo', 'rcpt_demO'));
  await page.waitForFunction(() => /^Not valid/.test(document.getElementById('rx-sig').textContent));
  assert.equal(await page.textContent('#rx-patch'), 'none');
  await page.fill('#rx-in', 'b #x "Copy key"');
  assert.equal(await page.textContent('#rx-verdict'), 'Rendered');
  for (const label of ['Delete all drafts', 'Transfer files', 'Token usage', 'Rotate secret']) {
    await page.fill('#rx-in', `b #x "${label}"`);
    assert.equal(await page.textContent('#rx-verdict'), 'Rendered with caution');
    assert.equal(await page.textContent('#rx-card button'), label);
    assert.equal(await page.textContent('#rx-patch'), 'set #aura hue=38 intensity=0.72 tempo=1.25 bleed=12');
    assert.equal(await overflow(), 0, label);
  }
  await page.click('#lab-theme');
  assert.equal(await page.getAttribute('html', 'data-theme'), 'light');
  assert.deepEqual(errors, []);
}
// The real mountLockAura, on its worker path and its main-thread path, driven by the real reflex bridge
{
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route('**/__aura', (r) => r.fulfill({ contentType: 'text/html', body: '<canvas id=a width=300 height=80></canvas><canvas id=b width=300 height=80></canvas>' }));
  await page.goto(BASE + '/__aura');
  const out = await page.evaluate(async () => {
    const { mountLockAura } = await import('/lock-aura.js');
    const { createCosmAuraBridge } = await import('/cosm-aura-bridge.js');
    const res = [];
    for (const [id, offscreen] of [['a', true], ['b', false]]) {
      const cv = document.getElementById(id), lock = mountLockAura(cv, { mood: 'thinking' }, { offscreen });
      const bridge = createCosmAuraBridge({ reflex: true, onUpdate: (s) => lock.setState(s) });
      for (const [rev, wire] of [[1, 'b #x "Delete all"'], [1, 'm Backpressure 0.9'], [2, 'c[h Signed]']]) {
        // The last frame carries a receipt the caller has checked
        const receipt = { schema: 'prove.receipt.v1', verdict: 'PASS', controls: { blinded: true, planted: 1, caught: 1 }, limitations: ['x'] };
        if (rev === 2) bridge.applySync({ rev, wire, receipt }, { signatureVerified: true }); else bridge.applySync({ rev, wire });
        await new Promise((r) => setTimeout(r, 400));
        const t = new OffscreenCanvas(cv.width, cv.height).getContext('2d'); t.drawImage(cv, 0, 0);
        const d = t.getImageData(0, 0, cv.width, cv.height).data;
        // Hue of the most saturated opaque pixel
        let best = 0, hue = null;
        for (let i = 0; i < d.length; i += 4) { if (d[i + 3] < 120) continue; const [r, g, b] = [d[i], d[i + 1], d[i + 2]], x = Math.max(r, g, b), c = x - Math.min(r, g, b); if (c > best) { best = c; hue = ((x === r ? (g - b) / c : x === g ? 2 + (b - r) / c : 4 + (r - g) / c) * 60 + 360) % 360; } }
        res.push({ worker: lock.getState().offscreen, want: lock.getState().hue, tempo: lock.getState().tempo, hue: hue && Math.round(hue) });
      }
    }
    return res;
  });
  console.log(JSON.stringify(out));
  assert.deepEqual(out.map((o) => o.worker), [true, true, true, false, false, false]);
  for (const o of out) assert.ok(o.hue !== null && Math.abs(o.hue - o.want) <= 15, JSON.stringify(o));
  assert.deepEqual(errors, []);
}
await browser.close();
console.log('reflex e2e: ok');
