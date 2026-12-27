// Browser gate for /world3d and for /cosm buttons in light mode. Needs playwright (not a dependency):
//   npx wrangler dev test/dev-worker.js --local --port 8787
//   PW_FROM=/path/with/playwright/x.js E2E_URL=http://localhost:8787 node test/world3d.e2e.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const { chromium } = createRequire(process.env.PW_FROM || import.meta.url)('playwright');
const BASE = process.env.E2E_URL || 'http://localhost:8787';
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });

async function open(path, { width = 1280, height = 900, scheme = 'dark' } = {}) {
  const page = await (await browser.newContext({ viewport: { width, height }, colorScheme: scheme })).newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  // This file reads pixels back, and the driver remarks on that
  page.on('console', (m) => { if (/stall due to ReadPixels/.test(m.text())) return; if (m.type() === 'error' || /webgl|content security/i.test(m.text())) errors.push(m.text()); });
  page.on('response', (r) => { if (r.status() >= 400) errors.push(r.status() + ' ' + r.url()); });
  await page.goto(BASE + path, { waitUntil: 'load' });
  return { page, errors };
}
const overflow = (page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

// Draws, then reads the canvas in the same task, before the browser clears it
const LOOK = `(gl) => {
  const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, d = new Uint8Array(w * h * 4), seen = new Set();
  gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, d);
  let sum = 0;
  for (let i = 0; i < d.length; i += 4) { sum += d[i] + d[i + 1] + d[i + 2]; seen.add((d[i] >> 3) << 10 | (d[i + 1] >> 3) << 5 | d[i + 2] >> 3); }
  return { error: gl.getError(), light: sum / (w * h * 3), colors: seen.size };
}`;

for (const [query, webgl2, width, height] of [['', true, 1280, 900], ['', true, 390, 844], ['?webgl1', false, 1280, 900]]) {
  const { page, errors } = await open('/world3d' + query, { width, height });
  await page.waitForFunction(() => document.getElementById('w3-gl').textContent !== '–', null, { timeout: 60000 });
  const shot = (time) => page.evaluate(([time, look]) => {
    const { world, setTime, step } = window.__world3d;
    setTime(time);
    step(0.05);
    return { ...(0, eval)(look)(world.gl), webgl2: world.webgl2, ...world.stats };
  }, [time, LOOK]);
  const noon = await shot(0.5), night = await shot(0.98);
  console.log(width, query || 'default', JSON.stringify(noon));
  for (const s of [noon, night]) { assert.equal(s.error, 0); assert.equal(s.webgl2, webgl2); assert.ok(s.colors > 500, 'colors ' + s.colors); }
  assert.ok(noon.light > night.light * 1.5, `noon ${noon.light} night ${night.light}`);
  assert.ok(night.lights > noon.lights && night.particles > noon.particles);

  // Dragging orbits, keys zoom
  const box = await page.locator('#w3-canvas').boundingBox(), view = () => page.evaluate(() => ({ ...window.__world3d.view, target: 0 }));
  const before = await view();
  await page.mouse.move(box.x + 100, box.y + 100);
  await page.mouse.down();
  await page.mouse.move(box.x + 200, box.y + 140, { steps: 4 });
  await page.mouse.up();
  await page.focus('#w3-canvas');
  await page.keyboard.press('+');
  const after = await view();
  assert.ok(Math.abs(after.yaw - before.yaw - 0.6) < 0.02 && after.pitch > before.pitch && after.distance < before.distance);
  assert.equal(await overflow(page), 0);
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/world3d-${width}${query.slice(1)}.png` });
  assert.deepEqual(errors, []);
  await page.context().close();
}

// The engine on its own: an empty world, a full one, a lost context, and a canvas used again after dispose()
{
  const { page, errors } = await open('/cosm');
  const out = await page.evaluate(async (look) => {
    const read = (0, eval)(look), { createWorld3D } = await import('/world3d.js'), res = {};
    for (const webgl1 of [false, true]) {
      const canvas = Object.assign(document.createElement('canvas'), { width: 200, height: 120 });
      const draw = (world, color) => { world.setCamera([4, 3, 4], [0, 0, 0]).begin().box([0, 0, 0], [2, 2, 2], color); world.render(0.1); return read(world.gl); };
      const bare = createWorld3D(canvas, { webgl1, shadow: false, msaa: 0 });
      const red = draw(bare, '#f00');
      bare.staticBox([0, -2, 0], [9, 0.2, 9], '#fff').begin();
      // More than the starting capacity
      for (let i = 0; i < 3000; i++) bare.oval([i % 50 / 10, i / 900, 0], [0.1, 0.1, 0.1], '#0f0').particle(0, 0, 0, 0.1, '#00f');
      bare.render(0);
      const many = { ...read(bare.gl), n: bare.stats.instances, p: bare.stats.particles };
      bare.dispose();
      const drawn = bare.render(0);
      const full = createWorld3D(canvas, { webgl1, terrain: { heightFn: (x, z) => 2 - (x * x + z * z) / 90, radius: 30 }, sea: true, grass: { count: 500 } });
      const first = draw(full, '#f00');
      const lose = full.gl.getExtension('WEBGL_lose_context'), event = (n) => new Promise((r) => canvas.addEventListener(n, r, { once: true }));
      const lost = event('webglcontextlost');
      lose.loseContext();
      await lost;
      const whileLost = full.render(0.1);
      await new Promise((r) => setTimeout(r, 50));
      const back = event('webglcontextrestored');
      lose.restoreContext();
      await back;
      const again = draw(full, '#f00');
      full.resize(321, 77);
      res[webgl1 ? 'webgl1' : 'webgl2'] = { red, many, drawn, first, whileLost, again, size: [canvas.width, canvas.height, full.render(0), full.gl.getError()] };
    }
    return res;
  }, LOOK);
  for (const [name, r] of Object.entries(out)) {
    console.log(name, JSON.stringify(r));
    for (const s of [r.red, r.many, r.first, r.again]) { assert.equal(s.error, 0); assert.ok(s.colors > 20, name + ' colors ' + s.colors); }
    assert.deepEqual([r.many.n, r.many.p, r.drawn, r.whileLost], [3001, 3000, false, false]);
    assert.ok(Math.abs(r.first.light - r.again.light) < 3, 'looks the same after the context came back');
    assert.deepEqual(r.size, [321, 77, true, 0]);
  }
  assert.deepEqual(errors.filter((e) => !/CONTEXT_LOST_WEBGL|context lost/i.test(e)), []);
}

// Buttons on /cosm can be read in both themes
for (const scheme of ['light', 'dark']) {
  const { page, errors } = await open('/cosm', { scheme });
  const buttons = await page.evaluate(() => [...document.querySelectorAll('main .btn')].map((b) => {
    const s = getComputedStyle(b), lum = (c) => c.match(/[\d.]+/g).slice(0, 3).map((v) => (v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4).reduce((t, v, i) => t + v * [0.2126, 0.7152, 0.0722][i], 0);
    const [hi, lo] = [lum(s.color), lum(s.backgroundColor)].sort((a, b) => b - a);
    return [b.textContent, +((hi + 0.05) / (lo + 0.05)).toFixed(1)];
  }));
  console.log('/cosm', scheme, JSON.stringify(buttons));
  assert.equal(await page.getAttribute('html', 'data-mode'), scheme);
  assert.equal(buttons.length, 2);
  for (const [label, contrast] of buttons) assert.ok(contrast >= 4.5, `${label} ${contrast}`);
  if (process.env.SHOTS) await page.locator('#btnPatch').locator('xpath=../..').screenshot({ path: `${process.env.SHOTS}/cosm-${scheme}.png` });
  assert.deepEqual(errors, []);
  await page.context().close();
}
await browser.close();
console.log('world3d e2e: ok');
