#!/usr/bin/env node
// Deterministic P0 Layout Policy Gate:
// 1. 0px horizontal page overflow (scrollWidth <= innerWidth)
// 2. 0px sibling grid overlap (.in-grid)
// 3. 0px inner canvas clipping (canvas right <= parent content-box right)
// Across all 6 routes × 4 widths (375, 768, 1024, 1280) = 24 checks
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const ORIGIN = process.env.COSMIC_ORIGIN || 'https://cosmic.customer0.dev';
const ROUTES = ['/', '/lab', '/hybrid', '/kumo', '/intent', '/benchmarks'];
const WIDTHS = [375, 768, 1024, 1280];

const browser = await chromium.launch();
let pass = 0, fail = 0;

for (const route of ROUTES) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 844 } });
  await page.goto(ORIGIN + route + '?policy=' + Date.now(), { waitUntil: 'load', timeout: 15000 });
  for (const w of WIDTHS) {
    await page.setViewportSize({ width: w, height: 844 });
    await page.waitForTimeout(220);
    const m = await page.evaluate(() => {
      const sw = document.documentElement.scrollWidth;
      const iw = window.innerWidth;
      let gridOverlap = 0;
      const ig = document.querySelector('.in-grid');
      if (ig && ig.children.length >= 2) {
        const a = ig.children[0].getBoundingClientRect();
        const b = ig.children[1].getBoundingClientRect();
        if (a.bottom > b.top + 2 && b.bottom > a.top + 2 && a.right > b.left + 1) {
          gridOverlap = Math.round(a.right - b.left);
        }
      }
      let canvasClip = 0;
      for (const cv of document.querySelectorAll('canvas')) {
        const p = cv.parentElement;
        if (!p || cv.offsetWidth === 0) continue;
        const cr = cv.getBoundingClientRect();
        const pr = p.getBoundingClientRect();
        const cs = getComputedStyle(p);
        const contentRight = pr.right - (parseFloat(cs.paddingRight) || 0) - (parseFloat(cs.borderRightWidth) || 0);
        if (cr.right > contentRight + 1.5) {
          canvasClip = Math.max(canvasClip, Math.round(cr.right - contentRight));
        }
      }
      return { overflow: Math.max(0, sw - iw), gridOverlap, canvasClip };
    });
    const ok = m.overflow === 0 && m.gridOverlap === 0 && m.canvasClip === 0;
    if (ok) pass++; else fail++;
    console.log(`${ok ? 'PASS' : 'FAIL'}  ${route.padEnd(13)} @ ${String(w).padStart(4)}px  overflow=${m.overflow}px  overlap=${m.gridOverlap}px  canvasClip=${m.canvasClip}px`);
  }
  await page.close();
}

await browser.close();
console.log(`\nLayout policy: ${pass}/${pass + fail} passed`);
if (fail > 0) process.exit(1);
