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
// scroll fractions + the pure-cosmic canvas sections (#slides, #3d, #cost) pinned to their solveLayout() rects
const STOPS = [0, 0.25, 0.5, 0.75, 1, 'slides', '3d', 'cost'];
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
      const pin = (p) => { const max = Math.max(0, document.documentElement.scrollHeight - innerHeight); let y = Math.round(max * p); if (typeof p === 'string') { const r = window.__cosmic.layout().find((q) => q.id === p); y = r ? Math.min(max, Math.max(0, Math.round(r.y - 16))) : 0; } scrollTo({ top: y, behavior: 'instant' }); return y; };
      await page.evaluate(pin, pct);
      // settle: frames + WebGL2 warm-up + projected DOM updates; re-pin the stop if layout grew meanwhile
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
      await sleep(pct === 0 ? 400 : 1200);
      await page.evaluate(pin, pct);
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
      await sleep(300);
      const d = await page.evaluate(() => {
        const d = window.__cosmicDiag();
        // 100% dogfood: no HTML showcase in the document at all, and nothing but canvas layers is the hit target on screen
        const leaks = [];
        if (document.querySelector('#showcase,.showcase,[data-showcase]')) leaks.push('HTML showcase present');
        const gl = document.getElementById('gl3d-portal');
        for (const fx of [0.1, 0.5, 0.9]) for (const fy of [0.15, 0.5, 0.85]) {
          const el = document.elementFromPoint(innerWidth * fx, innerHeight * fy);
          if (el && !(el.id === 'c' || el === gl || el.closest('#sel-layer,#portal-clip,.promo,#cosmic-diag,[data-fx],#cx-bar,#cx-drawer'))) leaks.push((el.id || el.tagName) + '@' + fx + ',' + fy);
        }
        const c = window.__cosmic, e3 = c && c.e3d, sl = c && c.slides;
        d.dogfood = { leaks, html: d.htmlChrome.length, gl: gl ? getComputedStyle(gl).visibility : 'missing', e3d: e3 ? { renderer: e3.renderer, drawCalls: e3.drawCalls, instances: e3.instances, visible: e3.viewport.visible } : null, slides: sl ? { movement: sl.movement, frames: sl.frames } : null, race: c && c.race ? { frames: c.race.frames, t: c.race.t, speed: c.race.speed, tokens: c.race.lanes.map((l) => l.tokens) } : null };
        // the WebGL2 viewport may only be visible while it sits exactly on the stage rect
        if (gl && e3 && e3.viewport.visible) {
          const st = c.layout().find((r) => r.id === 'e3-stage'), b = gl.getBoundingClientRect(), o = document.getElementById('c').getBoundingClientRect(); // the canvas sits inside the flex nav
          if (!st || Math.abs(b.left - o.left - st.x) > 1.5 || Math.abs(b.top - o.top - (st.y - scrollY)) > 1.5 || Math.abs(b.width - st.w) > 1.5) leaks.push('gl3d-portal off its solveLayout() rect');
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
      if (d.htmlChrome.length) fails.push('htmlChrome=' + JSON.stringify(d.htmlChrome));
      if (d.dogfood.leaks.length) fails.push('dogfoodLeaks=' + JSON.stringify(d.dogfood.leaks));
      if (pct === 'slides' && !(d.dogfood.slides && d.dogfood.slides.frames > 0)) fails.push('slides not painting: ' + JSON.stringify(d.dogfood.slides));
      if (pct === 'cost' && !(d.dogfood.race && d.dogfood.race.frames > 0 && d.dogfood.race.t > 0)) fails.push('cost race not animating: ' + JSON.stringify(d.dogfood.race));
      if (pct === '3d' && !(d.dogfood.e3d && d.dogfood.e3d.instances > 0 && (d.dogfood.e3d.renderer === 'canvas2d' || (d.dogfood.e3d.drawCalls === 1 && d.dogfood.e3d.visible)))) fails.push('3d not rendering: ' + JSON.stringify(d.dogfood.e3d));
      if (!d.badge || !/^DIAG OK/.test(d.badge)) fails.push('badge=' + d.badge);
      out.stops.push({ route, pct: typeof pct === 'string' ? '#' + pct : Math.round(pct * 100) + '%', y: d.scrollY, overflowX: d.viewport.overflowX, hiddenVisible: d.hiddenVisible.length, blocked: d.blockedControls.length, errors: d.errors.length, checked: d.checkedControls, html: d.htmlChrome.length, dogfood: d.dogfood, badge: d.badge, fails });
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
  const REDIRECTS = { '/bench': '/#slides', '/kitchen-sink': '/#sink', '/3d': '/#3d', '/eval': '/#eval' };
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
      console.log('  ' + (s.fails.length ? 'FAIL' : 'ok  ') + ' ' + s.route.padEnd(13) + String(s.pct).padStart(7) + '  y=' + String(s.y).padStart(6) + '  overflowX=' + s.overflowX + ' hiddenVisible=' + s.hiddenVisible + ' blocked=' + s.blocked + '/' + s.checked + ' errors=' + s.errors + ' html=' + s.html + ' gl=' + s.dogfood.gl + (s.pct === '#cost' && s.dogfood.race ? ' race=' + s.dogfood.race.frames + 'f/t' + s.dogfood.race.t + 's/' + s.dogfood.race.speed + 'x/' + s.dogfood.race.tokens.join('v') : '') + (s.dogfood.e3d && s.dogfood.e3d.visible ? ' e3d=' + s.dogfood.e3d.renderer + '/' + s.dogfood.e3d.drawCalls + 'dc/' + s.dogfood.e3d.instances : '') + (s.fails.length ? '\n        ' + s.fails.join('\n        ') : ''));
      if (s.fails.length) failed++;
    }
    const extra = [['console errors', r.console], ['page errors', r.pageErrors], ['4xx/5xx responses', r.badResponses], ['failed requests', r.failedRequests]];
    for (const [k, v] of extra) { console.log('  ' + k + ': ' + v.length); if (v.length) { failed++; v.slice(0, 10).forEach((x) => console.log('    ' + x)); } }
    const tot = r.stops.reduce((a, s) => ({ o: a.o + s.overflowX, h: a.h + s.hiddenVisible, b: a.b + s.blocked, e: a.e + s.errors, c: a.c + s.checked, x: a.x + s.html + s.dogfood.leaks.length }), { o: 0, h: 0, b: 0, e: 0, c: 0, x: 0 });
    r.summary = r.profile + ' ' + r.viewport + ': ' + r.stops.length + ' stops, ' + tot.e + ' errors, ' + tot.o + ' overflow, ' + tot.b + ' blocked (of ' + tot.c + ' control checks), ' + tot.h + ' hidden-visible, ' + tot.x + ' visible HTML showcase/chrome, ' + (r.console.length + r.pageErrors.length) + ' console/page errors, ' + r.badResponses.length + ' 4xx/5xx';
    console.log('  SUMMARY ' + r.summary);
  }
} finally { await browser.close(); }
console.log('\n' + (failed ? 'E2E FAIL (' + failed + ' problems)' : 'E2E PASS') + '\n' + results.map((r) => '  ' + r.summary).join('\n'));
process.exit(failed ? 1 : 0);
