// Ten-breakpoint browser gate for the flex nav. Needs playwright (not a dependency):
//   E2E_URL=https://cosmic.customer0.dev node test/flex-nav.e2e.mjs
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { FLEX_RING, FLEX_ROUTES, FLEX_TIERS } from '../src/flex-nav.js';

const { chromium } = createRequire(process.env.PW_FROM || import.meta.url)('playwright');
const BASE = process.env.E2E_URL || 'http://localhost:8787';
const LOCAL = BASE.includes('localhost');
const PAGES = (process.env.E2E_ROUTES || '/,/4d,/transfusion,/cosm,/snapbench').split(',');
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const fails = [], cells = [];

for (const path of PAGES) for (const width of FLEX_TIERS) {
  const ctx = await browser.newContext({ viewport: { width, height: width < 680 ? 740 : 900 }, hasTouch: width < 680, serviceWorkers: 'block' });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  // A local run has no Durable Object, so the /transfusion socket cannot connect there
  page.on('console', (m) => { if (m.type() === 'error' && !(LOCAL && /WebSocket/.test(m.text()))) errors.push(m.text() + ' ' + (m.location().url || '')); });
  const at = `${path} ${width}`;
  const ok = (c, why) => { if (!c) fails.push(`${at}: ${why}`); return !!c; };
  const settle = (ms = 800) => page.waitForTimeout(ms);
  await page.goto(BASE + path, { waitUntil: 'load' }); await settle();
  const look = () => page.evaluate(() => {
    const vis = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.bottom > 0 && r.right > 0 && r.left < innerWidth && r.top < innerHeight && getComputedStyle(e).visibility !== 'hidden'; };
    const side = document.getElementById('fx-side'), d = document.documentElement, bar = document.querySelector('.fx-bar').getBoundingClientRect();
    const hits = [...side.querySelectorAll('a')].filter(vis);
    const spill = [];
    for (const a of document.querySelectorAll('.fx-bar a,.fx-bar button,.fx-side a,.fx-side button')) {
      if (!vis(a)) continue;
      const r = a.getBoundingClientRect(), box = a.closest('.fx-side') ? side.getBoundingClientRect() : bar;
      if (r.left < box.left - 1 || r.right > box.right + 1) spill.push(a.textContent.trim());
      for (const k of a.querySelectorAll('span,small,b')) { const q = k.getBoundingClientRect(); if (q.width && (q.left < r.left - 1 || q.right > r.right + 1)) spill.push(k.textContent); }
    }
    const kids = [...document.querySelectorAll('.fx-bar>*')].filter(vis).map((e) => e.getBoundingClientRect());
    for (let i = 1; i < kids.length; i++) if (kids[i].left < kids[i - 1].right - 1) spill.push('bar overlap');
    const main = document.querySelector('#c,body>canvas,main'), m = main && main.getBoundingClientRect(), s = side.getBoundingClientRect();
    return {
      overflow: d.scrollWidth - d.clientWidth, sideVis: vis(side), sideW: Math.round(s.width), minHit: Math.min(...hits.map((a) => a.getBoundingClientRect().height)),
      top: vis(document.querySelector('.fx-top')), burger: vis(document.getElementById('fx-menu')), expanded: document.getElementById('fx-menu').getAttribute('aria-expanded'),
      hrefs: hits.map((a) => a.getAttribute('href')), spill, barH: Math.round(bar.height), locked: getComputedStyle(d).overflowY === 'hidden',
      inset: m ? Math.round(m.left) >= Math.round(bar.left) && Math.round(m.top + scrollY) >= Math.round(bar.bottom) : false, focusIn: side.contains(document.activeElement),
    };
  });
  // Poll: springs run long on software-rendered WebGL pages
  const until = async (f) => { let r; for (let i = 0; i < 25; i++) { r = await look(); if (f(r)) break; await settle(150); } return r; };
  const shut = (r) => !r.sideVis && r.expanded === 'false' && !r.focusIn && r.locked === a.locked;
  const want = [...FLEX_ROUTES, ...FLEX_RING].map((l) => l.href);
  const all = (r) => want.every((h) => r.hrefs.includes(h));
  const a = await look();
  ok(a.overflow === 0, `overflow ${a.overflow}px`); ok(!a.spill.length, 'spill ' + a.spill.join('|')); ok(a.inset, 'page sits under the chrome');
  let menu = 'n/a';
  if (width < 680) {
    ok(a.barH === 48, `bar ${a.barH}px`); ok(!a.sideVis && a.burger && a.expanded === 'false', 'closed state');
    await page.click('#fx-menu'); await settle();
    const o = await look();
    ok(o.sideVis && o.expanded === 'true' && o.locked && o.focusIn, 'open state ' + JSON.stringify(o)); ok(o.minHit >= 44, `tap target ${o.minHit}px`);
    ok(o.overflow === 0 && !o.spill.length, 'open overflow/spill ' + o.spill.join('|'));
    const listed = await page.$$eval('.fx-side a', (n) => n.map((e) => e.getAttribute('href'))); ok(want.every((h) => listed.includes(h)), 'links missing');
    for (let i = 0; i < 30; i++) await page.keyboard.press('Tab');
    ok(await page.evaluate(() => !!document.activeElement.closest('.fx-side,#fx-menu')), 'focus escaped the menu');
    await page.keyboard.press('Escape');
    ok(shut(await until(shut)), 'Esc close');
    await page.click('#fx-menu'); await settle(); await page.mouse.click(20, 70);
    ok(shut(await until(shut)), 'backdrop close');
    await page.click('#fx-menu'); await settle(); await page.click('#fx-menu');
    ok(shut(await until(shut)), 'button close');
    menu = 'button+Esc+backdrop';
  } else if (width < 1140) {
    ok(a.sideVis && a.sideW >= 60 && a.sideW <= 90 && !a.top && !a.burger, `rail ${a.sideW}`); ok(all(a), 'rail links'); ok(a.minHit >= 44, `rail target ${a.minHit}`);
    await page.click('#fx-fold'); await settle();
    const o = await look(); ok(o.sideW === 276 && o.overflow === 0 && !o.spill.length, 'rail expand ' + o.sideW + o.spill.join('|'));
    await page.keyboard.press('Escape');
    ok((await until((r) => r.sideW === a.sideW)).sideW === a.sideW, 'rail collapse'); menu = 'rail expand+Esc';
  } else {
    ok(a.sideVis && a.sideW >= 236 && a.top, `sidebar ${a.sideW} top ${a.top}`); ok(all(a), 'sidebar links');
    await page.click('#fx-fold'); await settle();
    const o = await look(); ok(o.sideW < 100 && o.overflow === 0 && !o.spill.length && o.inset, 'fold ' + JSON.stringify(o));
    await page.click('#fx-fold'); ok((await until((r) => r.sideW === a.sideW)).sideW === a.sideW, 'unfold'); menu = 'fold+unfold';
  }
  if (path === '/') {
    // section jump drives the canvas, and the highlight follows
    if (width < 680) { await page.click('#fx-menu'); await settle(); } else if (width < 1140) { await page.click('#fx-fold'); await settle(); }
    await page.click('.fx-jump a[href="/#docs"]'); await settle(1500);
    const j = await page.evaluate(() => [scrollY, document.querySelector('.fx-jump [aria-current]')?.hash, location.hash]);
    ok(j[0] > 300 && j[1] === '#docs' && j[2] === '#docs', 'section jump ' + j);
    const before = await page.evaluate(() => document.documentElement.dataset.theme);
    await page.click('#lab-theme'); ok(before !== await page.evaluate(() => document.documentElement.dataset.theme), 'theme toggle');
  }
  ok(!errors.length, 'errors ' + errors.join(' | '));
  cells.push({ path, width, overflow: a.overflow, errors: errors.length, bar: a.barH, side: a.sideVis ? a.sideW : 0, top: a.top, menu, minHit: Number.isFinite(a.minHit) ? a.minHit : null, spill: a.spill.length, inset: a.inset });
  if (process.env.E2E_SHOTS) await page.screenshot({ path: `${process.env.E2E_SHOTS}/${path.slice(1) || 'home'}-${width}.png` });
  await ctx.close();
}
await browser.close();
const receipt = { url: BASE, tiers: FLEX_TIERS, pages: PAGES, cells, fails };
if (process.env.E2E_OUT) writeFileSync(process.env.E2E_OUT, JSON.stringify(receipt));
console.log(fails.length ? fails.join('\n') : 'ok', `\n${cells.length} cells, ${fails.length} failures`);
process.exit(fails.length ? 1 : 0);
