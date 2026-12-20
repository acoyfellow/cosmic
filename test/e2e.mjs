// cosmic real-Chrome geometry gate: Desktop 1440x900 + Mobile 390x844, scroll stops 0/25/50/75/100%.
// At every stop window.__cosmicDiag() must report overflowX 0, no visible [hidden], no overlay-blocked controls,
// no JS errors; the whole run must see zero console errors, page errors, failed requests or 4xx/5xx responses.
//   bun run test:e2e                              # live https://cosmic.customer0.dev/
//   E2E_URL=http://localhost:8787 bun run test:e2e
//   E2E_ROUTES=/ bun run test:e2e                 # default: / (the only page); /bench, /kitchen-sink, /3d, /eval must 301 to /#...
// Uses Playwright with the installed Google Chrome (channel 'chrome'); E2E_CHANNEL=chromium for bundled Chromium.
import { chromium } from 'playwright';

const BASE = (process.env.E2E_URL || process.argv[2] || 'https://cosmic.customer0.dev').replace(/\/+$/, '');
const ROUTES = (process.env.E2E_ROUTES || '/').split(',').map((s) => s.trim()).filter(Boolean);
const STOPS = [0, 0.25, 0.5, 0.75, 1];
const PROFILES = [
  { name: 'Desktop', viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, isMobile: false, hasTouch: false },
  { name: 'Mobile', viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true,
    userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36' },
];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function runProfile(browser, prof) {
  const { name, ...ctxOpts } = prof;
  const ctx = await browser.newContext({ ...ctxOpts, serviceWorkers: 'block', bypassCSP: false });
  const out = { profile: name, viewport: prof.viewport.width + 'x' + prof.viewport.height, stops: [], console: [], pageErrors: [], badResponses: [], failedRequests: [] };
  for (const route of ROUTES) {
    const page = await ctx.newPage();
    page.on('console', (m) => { if (m.type() === 'error') out.console.push(route + ' ' + m.text().slice(0, 300)); });
    page.on('pageerror', (e) => out.pageErrors.push(route + ' ' + String(e && e.message || e).slice(0, 300)));
    page.on('response', (r) => { if (r.status() >= 400) out.badResponses.push(route + ' ' + r.status() + ' ' + r.url()); });
    page.on('requestfailed', (q) => { const f = q.failure(); const t = f && f.errorText || ''; if (!/ERR_ABORTED/.test(t)) out.failedRequests.push(route + ' ' + t + ' ' + q.url()); });
    const url = BASE + route + (route.includes('?') ? '&' : '?') + 'debug=1';
    const res = await page.goto(url, { waitUntil: 'load', timeout: 60000 });
    if (!res || res.status() !== 200) out.badResponses.push(route + ' document ' + (res && res.status()));
    await page.waitForFunction(() => typeof window.__cosmicDiag === 'function', null, { timeout: 15000 });
    if (route === '/') await page.waitForFunction(() => { const s = document.getElementById('spacer'); return s && s.offsetHeight > 0; }, null, { timeout: 15000 });
    await sleep(800);
    for (const pct of STOPS) {
      const y = await page.evaluate((p) => { const max = Math.max(0, document.documentElement.scrollHeight - innerHeight); const y = Math.round(max * p); scrollTo({ top: y, behavior: 'instant' }); return y; }, pct);
      // settle: frames + lazy showcase boot + projected DOM updates; re-pin the stop if layout grew meanwhile
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
      await sleep(pct === 0 ? 400 : 1200);
      await page.evaluate((p) => { const max = Math.max(0, document.documentElement.scrollHeight - innerHeight); scrollTo({ top: Math.round(max * p), behavior: 'instant' }); }, pct);
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
      await sleep(300);
      const d = await page.evaluate(() => {
        const d = window.__cosmicDiag();
        const sc = document.getElementById('showcase');
        if (sc) {
          const top = sc.getBoundingClientRect().top;
          d.home = { showcaseTop: Math.round(top), inShowcase: document.documentElement.classList.contains('in-showcase') };
          // where the showcase covers the viewport, the canvas layers must not be the hit target anywhere
          const leaks = [];
          for (const fx of [0.1, 0.5, 0.9]) for (const fy of [0.1, 0.5, 0.9]) {
            const x = innerWidth * fx, yy = innerHeight * fy;
            if (yy < top + 2) continue;
            const el = document.elementFromPoint(x, yy);
            if (el && (el.id === 'c' || el.closest('#sel-layer,#portal-clip'))) leaks.push((el.id || el.tagName) + '@' + Math.round(x) + ',' + Math.round(yy));
          }
          d.home.leaks = leaks;
          if (top <= 1 && !d.home.inShowcase) leaks.push('html.in-showcase missing');
          if (top > 1 && d.home.inShowcase) leaks.push('html.in-showcase set while canvas section is on screen');
          if (top <= 1) { const pc = document.getElementById('portal-clip'), sl = document.getElementById('sel-layer'); if (pc && getComputedStyle(pc).visibility !== 'hidden') leaks.push('#portal-clip visible'); if (sl && getComputedStyle(sl).visibility !== 'hidden') leaks.push('#sel-layer visible'); }
        }
        const b = document.getElementById('cosmic-diag');
        d.badge = b ? b.textContent : null;
        return d;
      });
      const fails = [];
      if (d.viewport.overflowX !== 0) fails.push('overflowX=' + d.viewport.overflowX);
      if (d.hiddenVisible.length) fails.push('hiddenVisible=' + JSON.stringify(d.hiddenVisible));
      if (d.blockedControls.length) fails.push('blocked=' + JSON.stringify(d.blockedControls.slice(0, 5)));
      if (d.errors.length) fails.push('errors=' + JSON.stringify(d.errors.slice(0, 5)));
      if (d.home && d.home.leaks.length) fails.push('canvasLeaks=' + JSON.stringify(d.home.leaks));
      if (!d.badge || !/^DIAG OK/.test(d.badge)) fails.push('badge=' + d.badge);
      out.stops.push({ route, pct: Math.round(pct * 100), y: d.scrollY, overflowX: d.viewport.overflowX, hiddenVisible: d.hiddenVisible.length, blocked: d.blockedControls.length, errors: d.errors.length, checked: d.checkedControls, home: d.home, badge: d.badge, fails });
    }
    await page.close();
  }
  await ctx.close();
  return out;
}

const channel = process.env.E2E_CHANNEL || 'chrome';
const browser = await chromium.launch(channel === 'chromium' ? { headless: true } : { channel, headless: true, args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let failed = 0;
const results = [];
try {
  console.log('cosmic e2e geometry gate → ' + BASE + '  (' + channel + ' ' + browser.version() + ')');
  // one page: every old standalone route must be a clean 301 to its inline section on /
  const REDIRECTS = { '/bench': '/#showcase-bench', '/kitchen-sink': '/#showcase-kit', '/3d': '/#showcase-3d', '/eval': '/#eval' };
  console.log('\nRedirects');
  for (const [from, to] of Object.entries(REDIRECTS)) {
    const r = await fetch(BASE + from, { redirect: 'manual' });
    const loc = r.headers.get('location');
    const ok = r.status === 301 && loc === to;
    console.log('  ' + (ok ? 'ok  ' : 'FAIL') + ' ' + from.padEnd(13) + ' ' + r.status + ' → ' + loc);
    if (!ok) failed++;
  }
  for (const prof of PROFILES) {
    const r = await runProfile(browser, prof);
    results.push(r);
    console.log('\n' + r.profile + ' ' + r.viewport);
    for (const s of r.stops) {
      console.log('  ' + (s.fails.length ? 'FAIL' : 'ok  ') + ' ' + s.route.padEnd(13) + String(s.pct).padStart(3) + '%  y=' + String(s.y).padStart(6) + '  overflowX=' + s.overflowX + ' hiddenVisible=' + s.hiddenVisible + ' blocked=' + s.blocked + '/' + s.checked + ' errors=' + s.errors + (s.home ? '  showcaseTop=' + s.home.showcaseTop + (s.home.inShowcase ? ' in-showcase' : '') : '') + (s.fails.length ? '\n        ' + s.fails.join('\n        ') : ''));
      if (s.fails.length) failed++;
    }
    const extra = [['console errors', r.console], ['page errors', r.pageErrors], ['4xx/5xx responses', r.badResponses], ['failed requests', r.failedRequests]];
    for (const [k, v] of extra) { console.log('  ' + k + ': ' + v.length); if (v.length) { failed++; v.slice(0, 10).forEach((x) => console.log('    ' + x)); } }
    const tot = r.stops.reduce((a, s) => ({ o: a.o + s.overflowX, h: a.h + s.hiddenVisible, b: a.b + s.blocked, e: a.e + s.errors, c: a.c + s.checked }), { o: 0, h: 0, b: 0, e: 0, c: 0 });
    r.summary = r.profile + ' ' + r.viewport + ': ' + r.stops.length + ' stops, ' + tot.e + ' errors, ' + tot.o + ' overflow, ' + tot.b + ' blocked (of ' + tot.c + ' control checks), ' + tot.h + ' hidden-visible, ' + (r.console.length + r.pageErrors.length) + ' console/page errors, ' + r.badResponses.length + ' 4xx/5xx';
    console.log('  SUMMARY ' + r.summary);
  }
} finally { await browser.close(); }
console.log('\n' + (failed ? 'E2E FAIL (' + failed + ' problems)' : 'E2E PASS') + '\n' + results.map((r) => '  ' + r.summary).join('\n'));
process.exit(failed ? 1 : 0);
