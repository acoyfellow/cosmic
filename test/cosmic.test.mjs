import { describe, test, expect } from 'bun:test';
import { row, col, solveLayout, drawTextWrap, createCosmic } from '../src/cosmic.js';
import worker, { ORIGIN, librarySource, CONTENT, SINK_MODES } from '../src/index.js';
import { createSink, sinkLayout, sinkStep, sinkDraw, sinkGuides } from '../src/sink.js';
import { writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const get = (path, init) => worker.fetch(new Request(ORIGIN + path, init));
// Fixed-width fake 2D context: every character is 10px wide.
const fakeCtx = () => { const drawn = []; return { drawn, measureText: (s) => ({ width: s.length * 10 }), fillText: (s, x, y) => drawn.push([s, x, y]) }; };

describe('library', () => {
  test('exports the five functions', () => {
    for (const f of [row, col, solveLayout, drawTextWrap, createCosmic]) expect(typeof f).toBe('function');
  });

  test('row splits width by grow and gap', () => {
    const { byId } = solveLayout(row({ gap: 20, h: 100 }, { id: 'a', grow: 1 }, { id: 'b', grow: 3 }), { x: 0, y: 0, w: 420 });
    expect(byId.a).toMatchObject({ x: 0, y: 0, w: 100, h: 100 });
    expect(byId.b).toMatchObject({ x: 120, w: 300, h: 100 });
  });

  test('row mixes fixed and grow widths with padding', () => {
    const { byId } = solveLayout(row({ pad: 10, gap: 10, h: 60 }, { id: 'fixed', w: 100 }, { id: 'fill', grow: 1 }), { x: 0, y: 0, w: 400 });
    expect(byId.fixed).toMatchObject({ x: 10, y: 10, w: 100, h: 40 });
    expect(byId.fill).toMatchObject({ x: 120, w: 270 });
  });

  test('col stacks measured children and reports total height', () => {
    const out = solveLayout(col({ gap: 8 }, { id: 'a', h: 40 }, { id: 'b', h: (w) => w / 10 }), { x: 0, y: 0, w: 300 });
    expect(out.byId.a).toMatchObject({ y: 0, h: 40, w: 300 });
    expect(out.byId.b).toMatchObject({ y: 48, h: 30 });
    expect(out.height).toBe(78);
  });

  test('col distributes extra height to grow children', () => {
    const { byId } = solveLayout(col({}, { id: 'top', h: 20 }, { id: 'fill', grow: 1 }), { x: 0, y: 0, w: 100, h: 200 });
    expect(byId.fill).toMatchObject({ y: 20, h: 180 });
  });

  test('row auto-stacks into a column below stackBelow', () => {
    const tree = () => row({ id: 'r', gap: 10, stackBelow: 600, align: 'start' }, { id: 'a', grow: 1, h: 50 }, { id: 'b', grow: 1, h: 70 });
    const wide = solveLayout(tree(), { x: 0, y: 0, w: 800 });
    expect(wide.byId.r.dir).toBe('row');
    expect(wide.byId.b.x).toBe(405);
    expect(wide.height).toBe(70);
    const narrow = solveLayout(tree(), { x: 0, y: 0, w: 375 });
    expect(narrow.byId.r.dir).toBe('col');
    expect(narrow.byId.a).toMatchObject({ x: 0, y: 0, w: 375, h: 50 });
    expect(narrow.byId.b).toMatchObject({ x: 0, y: 60, w: 375, h: 70 });
    expect(narrow.height).toBe(130);
  });

  test('nested trees resolve to absolute coordinates', () => {
    const tree = col({ pad: 20, gap: 10 }, row({ h: 40, gap: 10 }, { id: 'l', grow: 1 }, { id: 'r', w: 50 }), { id: 'body', h: 100 });
    const { byId, height } = solveLayout(tree, { x: 100, y: 50, w: 300 });
    expect(byId.l).toMatchObject({ x: 120, y: 70, w: 200, h: 40 });
    expect(byId.r).toMatchObject({ x: 330, w: 50 });
    expect(byId.body).toMatchObject({ x: 120, y: 120, w: 260 });
    expect(height).toBe(50 + 20 + 40 + 10 + 100 + 20);
  });

  test('drawTextWrap wraps by width and paints each line', () => {
    const ctx = fakeCtx();
    const res = drawTextWrap(ctx, 'aaa bbb ccc', 5, 7, 75, 20);
    expect(res.lines).toEqual(['aaa bbb', 'ccc']);
    expect(res.height).toBe(40);
    expect(ctx.drawn).toEqual([['aaa bbb', 5, 7], ['ccc', 5, 27]]);
  });

  test('drawTextWrap measures without drawing and honours maxLines + newlines', () => {
    const ctx = fakeCtx();
    const res = drawTextWrap(ctx, 'one\ntwo three four', 0, 0, 50, 10, { draw: false, maxLines: 2 });
    expect(res.lines).toEqual(['one', 'two']);
    expect(ctx.drawn.length).toBe(0);
  });
});

describe('worker', () => {
  test('GET / serves the self-rendered, indexable PWA shell', async () => {
    const res = await get('/');
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('text/html');
    const html = await res.text();
    for (const needle of [
      '<link rel="canonical" href="https://cosmic.customer0.dev/">',
      'rel="manifest" href="/manifest.webmanifest"',
      'name="apple-mobile-web-app-capable" content="yes"',
      'content="black-translucent"',
      'viewport-fit=cover',
      'env(safe-area-inset-top)',
      'property="og:title"',
      '"@type":"SoftwareSourceCode"',
      'Google+Sans+Flex',
      '#141312', '#faf9f7', '#f38020',
      'font-size:16px',
      'id="mirror"', 'aria-live="polite"', 'type="range"',
      'window.__cosmic', 'modelContext', 'serviceWorker',
      'var solveLayout = (', 'var createCosmic = (', 'var __name',
    ]) expect(html).toContain(needle);
    for (const s of ['HERO', 'DEMO', 'DOCS', 'BRAND', 'SINK', 'BOARD']) expect(html).toContain(`>${s}</button>`);
    // the inlined client must be valid JavaScript
    const start = html.lastIndexOf('<script>') + 8;
    const script = html.slice(start, html.indexOf('</script>', start));
    expect(script).toContain('clientMain');
    expect(() => new Function(script)).not.toThrow();
  });

  test('GET /manifest.webmanifest is a complete standalone manifest', async () => {
    const res = await get('/manifest.webmanifest');
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('application/manifest+json');
    const m = await res.json();
    expect(m).toMatchObject({ name: 'cosmic', short_name: 'cosmic', display: 'standalone', start_url: '/', background_color: '#141312', theme_color: '#141312' });
    const sizes = m.icons.map((i) => i.sizes);
    expect(sizes).toContain('192x192');
    expect(sizes).toContain('512x512');
    expect(m.icons.some((i) => i.purpose === 'maskable')).toBe(true);
    for (const icon of m.icons) {
      const r = await get(icon.src);
      expect(r.status).toBe(200);
      expect(r.headers.get('content-type')).toBe(icon.type);
      if (icon.type === 'image/png') {
        const b = new Uint8Array(await r.arrayBuffer());
        expect([...b.slice(1, 4)].map((c) => String.fromCharCode(c)).join('')).toBe('PNG');
        const dv = new DataView(b.buffer);
        expect(`${dv.getUint32(16)}x${dv.getUint32(20)}`).toBe(icon.sizes);
      }
    }
  });

  test('GET /sw.js is a network-first service worker', async () => {
    const res = await get('/sw.js');
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('javascript');
    const js = await res.text();
    expect(js).toContain("addEventListener('fetch'");
    expect(js.indexOf('fetch(req)')).toBeLessThan(js.indexOf('caches.match(req)'));
    expect(() => new Function(js)).not.toThrow();
  });

  test('GET /robots.txt allows all and points to the sitemap', async () => {
    const res = await get('/robots.txt');
    expect(res.status).toBe(200);
    const t = await res.text();
    expect(t).toContain('User-agent: *');
    expect(t).toContain('Allow: /');
    expect(t).toContain('Sitemap: https://cosmic.customer0.dev/sitemap.xml');
  });

  test('GET /sitemap.xml lists the canonical URL', async () => {
    const res = await get('/sitemap.xml');
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('xml');
    const x = await res.text();
    expect(x).toContain('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">');
    expect(x).toContain('<loc>https://cosmic.customer0.dev/</loc>');
  });

  test('GET /llms.txt documents the API and agent surfaces', async () => {
    const res = await get('/llms.txt');
    expect(res.status).toBe(200);
    const t = await res.text();
    expect(t.startsWith('# cosmic')).toBe(true);
    for (const s of ['solveLayout', 'drawTextWrap', 'createCosmic', 'window.__cosmic', 'WebMCP']) expect(t).toContain(s);
  });

  test('GET /status.json reports health', async () => {
    const res = await get('/status.json');
    expect(res.status).toBe(200);
    const s = await res.json();
    expect(s).toMatchObject({ name: 'cosmic', ok: true, url: 'https://cosmic.customer0.dev/' });
    expect(s.exports).toEqual(['row', 'col', 'solveLayout', 'drawTextWrap', 'createCosmic']);
  });

  test('GET /cosmic.js ships an importable ESM library', async () => {
    const res = await get('/cosmic.js');
    expect(res.status).toBe(200);
    const body = await res.text();
    expect(body).toBe(librarySource());
    const file = join(tmpdir(), `cosmic-lib-${process.pid}-${Date.now()}.mjs`);
    writeFileSync(file, body);
    const mod = await import(pathToFileURL(file).href);
    rmSync(file);
    const { byId } = mod.solveLayout(mod.row({ h: 10 }, { id: 'x', grow: 1 }), { x: 0, y: 0, w: 50 });
    expect(byId.x.w).toBe(50);
  });

  test('unknown paths 404 and writes are rejected', async () => {
    expect((await get('/nope')).status).toBe(404);
    expect((await get('/', { method: 'POST' })).status).toBe(405);
  });
});

describe('sink engine (Float32Array SoA, 2,400 nodes)', () => {
  const N = CONTENT.sink.nodes;
  const BUFS = ['x', 'y', 'vx', 'vy', 'tx', 'ty', 'ox', 'oy', 'ph'];
  const fullView = (e) => ({ ox: 0, oy: 0, s: 1, x0: 0, y0: 0, x1: e.w, y1: e.h });
  const countCtx = () => { const c = { rects: 0, segs: 0, rect() { c.rects++; }, moveTo() { c.segs++; }, lineTo() {} }; return c; };
  const maxDist = (e) => { let m = 0; for (let i = 0; i < e.n; i++) m = Math.max(m, Math.hypot(e.x[i] - e.tx[i], e.y[i] - e.ty[i])); return m; };

  test('the kitchen sink ships 2,400+ nodes in flat Float32Array buffers', () => {
    expect(N).toBeGreaterThanOrEqual(2400);
    const e = createSink(N, { w: 1200, h: 720 });
    expect(e.n).toBe(N);
    for (const k of BUFS) { expect(e[k]).toBeInstanceOf(Float32Array); expect(e[k].length).toBe(N); }
  });

  test('every sub-layout places all nodes inside the world', () => {
    const e = createSink(N, { w: 1200, h: 720 });
    for (const m of SINK_MODES) {
      expect(sinkLayout(e, m)).toBe(m);
      for (let i = 0; i < N; i++) {
        expect(Number.isFinite(e.tx[i]) && Number.isFinite(e.ty[i])).toBe(true);
        if (e.tx[i] < 0 || e.tx[i] > e.w || e.ty[i] < 0 || e.ty[i] > e.h) throw new Error(`${m} node ${i} out of bounds`);
      }
    }
    expect(sinkLayout(e, 'bogus')).toBe('snap');
  });

  test('SNAP packs nodes into 24 instrument matrices', () => {
    const e = createSink(N); sinkLayout(e, 'snap');
    const cells = new Set();
    for (let i = 0; i < N; i++) cells.add(Math.floor(e.tx[i] / (e.w / 6)) + ',' + Math.floor(e.ty[i] / (e.h / 4)));
    expect(cells.size).toBe(24);
  });

  test('springs morph all nodes to every layout and settle', () => {
    const e = createSink(N);
    for (const m of ['grid', 'ring', 'snap']) {
      sinkLayout(e, m);
      for (let f = 0; f < 240; f++) sinkStep(e, 1 / 60, f / 60);
      expect(maxDist(e)).toBeLessThan(0.5);
      expect(e.settled).toBe(true);
    }
    sinkLayout(e, 'wave');
    for (let f = 0; f < 240; f++) sinkStep(e, 1 / 60, f / 60);
    expect(maxDist(e)).toBeLessThan(12); // WAVE stays live: nodes ride a moving sine
  });

  test('stepping and retargeting never reallocate buffers (zero per-frame allocation)', () => {
    const e = createSink(N);
    const before = BUFS.map((k) => e[k]);
    sinkLayout(e, 'ring');
    for (let f = 0; f < 30; f++) sinkStep(e, 1 / 60, f / 60);
    BUFS.forEach((k, i) => expect(e[k]).toBe(before[i]));
  });

  test(`SoA step for ${N} nodes stays under 16ms (60 FPS budget)`, () => {
    const e = createSink(N);
    sinkLayout(e, 'wave');
    for (let f = 0; f < 60; f++) sinkStep(e, 1 / 60, f / 60); // warm up the JIT
    for (const m of SINK_MODES) {
      sinkLayout(e, m);
      const frames = 240;
      const t0 = performance.now();
      for (let f = 0; f < frames; f++) sinkStep(e, 1 / 60, f / 60);
      const ms = (performance.now() - t0) / frames;
      console.log(`[sink] ${m.padEnd(4)} step ${N} nodes: ${ms.toFixed(4)} ms`);
      expect(ms).toBeLessThan(16);
    }
  });

  test('a full frame (step + culled batched draw + guides) stays under 16ms', () => {
    const e = createSink(N); sinkLayout(e, 'grid');
    const ctx = countCtx(); const v = fullView(e);
    const t0 = performance.now();
    for (let f = 0; f < 120; f++) { sinkStep(e, 1 / 60, f / 60); sinkDraw(e, ctx, v, 3, 0, 60); sinkDraw(e, ctx, v, 3, 1, 60); sinkGuides(e, ctx, v, 6); }
    const ms = (performance.now() - t0) / 120;
    console.log(`[sink] full frame ${N} nodes: ${ms.toFixed(4)} ms`);
    expect(ms).toBeLessThan(16);
  });

  test('frustum culling skips off-screen nodes and wires', () => {
    const e = createSink(N); sinkLayout(e, 'grid');
    for (let f = 0; f < 240; f++) sinkStep(e, 1 / 60);
    const all = countCtx();
    expect(sinkDraw(e, all, fullView(e), 3, -1)).toBe(N);
    expect(all.rects).toBe(N);
    const half = countCtx();
    const vis = sinkDraw(e, half, { ox: 0, oy: 0, s: 1, x0: 0, y0: 0, x1: e.w / 2, y1: e.h }, 3, -1);
    expect(vis).toBeGreaterThan(N * 0.4);
    expect(vis).toBeLessThan(N * 0.6);
    expect(half.rects).toBe(vis);
    expect(sinkDraw(e, countCtx(), { ox: 0, oy: 0, s: 1, x0: 5000, y0: 5000, x1: 6000, y1: 6000 }, 3, -1)).toBe(0);
    // the slow/fast passes partition the visible set
    expect(sinkDraw(e, countCtx(), fullView(e), 3, 0, 60) + sinkDraw(e, countCtx(), fullView(e), 3, 1, 60)).toBe(N);
    // zoomed 4× around the centre: only a fraction is visible
    const z = 4; const zv = { s: z, ox: e.w / 2 - (e.w / 2) * z, oy: e.h / 2 - (e.h / 2) * z, x0: 0, y0: 0, x1: e.w, y1: e.h };
    expect(sinkDraw(e, countCtx(), zv, 3, -1)).toBeLessThan(N / 8);
  });

  test('trajectory guides batch one segment per stride and cull off-screen ones', () => {
    const e = createSink(N); sinkLayout(e, 'ring');
    const ctx = countCtx();
    expect(sinkGuides(e, ctx, fullView(e), 6)).toBe(Math.ceil(N / 6));
    expect(ctx.segs).toBe(Math.ceil(N / 6));
    expect(sinkGuides(e, countCtx(), { ox: 0, oy: 0, s: 1, x0: -900, y0: -900, x1: -800, y1: -800 }, 6)).toBe(0);
  });

  test('the page inlines the engine, SINK nav, HUD and centred inputs', async () => {
    const html = await (await get('/')).text();
    for (const n of ['var createSink = (', 'var sinkStep = (', 'var sinkDraw = (', 'var sinkGuides = (', 'data-sink="wave"', '>SINK</button>', 'r.h * 0.5', 'CARET_H * 0.5', 'cosmic_sink_layout', 'cosmic_perf']) expect(html).toContain(n);
    expect(html).toMatch(/textBaseline = ["']middle["']/);
    expect(html).toMatch(/["'] FPS /);
    expect(html).toMatch(/nodes["']/);
    const s = await (await get('/status.json')).json();
    expect(s.sections).toEqual(['hero', 'demo', 'docs', 'brand', 'sink', 'board']);
    expect(s.sink.nodes).toBeGreaterThanOrEqual(2400);
  });
});
