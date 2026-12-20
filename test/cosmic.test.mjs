import { describe, test, expect } from 'bun:test';
import { row, col, solveLayout, drawTextWrap, createCosmic, parseInline, layoutRich, drawRich, tokenize, drawCode, syntaxTheme } from '../src/cosmic.js';
import { tokenize as tokenizeDirect } from '../src/syntax.js';
import worker, { ORIGIN, librarySource, CONTENT, SINK_MODES, EVAL_BADGES, EVAL_LANGS, EMBED, MODULE_SPECS, SCENE, VERSION, renderPage } from '../src/index.js';
import { defineModule, compileScene, ariaHTML, ariaMount, ariaSync, createTileCache, projectRect, createPromoter } from '../src/cosmic.js';
import { clientMain } from '../src/client.js';
import pkg from '../package.json';
import { readFileSync } from 'node:fs';
const CLIENT_SRC = readFileSync(new URL('../src/client.js', import.meta.url), 'utf8');
import { createSink, sinkLayout, sinkStep, sinkDraw, sinkGuides } from '../src/sink.js';
import { writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const get = (path, init) => worker.fetch(new Request(ORIGIN + path, init));
// HTML + its deferred, content-hashed client script (appended as the last <script>) for source-level checks
const pageWithClient = async (res) => {
  const html = await res.text();
  const m = html.match(/<script defer src="(\/client\.[0-9a-f]{8}\.js)"><\/script>/);
  if (!m) throw new Error('no deferred client script in page');
  const js = await (await get(m[1])).text();
  return html + '\n<script>' + js + '</script>';
};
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
    const html = await pageWithClient(res);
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
    for (const s of ['START', 'DEMO', 'DOCS', 'SINK', 'BOARD', 'EVAL']) expect(html).toContain(`>${s}</button>`);
    expect(html).not.toContain('>HERO</button>');
    expect(html).not.toContain('>BRAND</button>');
    expect(html).not.toContain('id="s-brand"');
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
    expect(s.exports).toEqual(['row', 'col', 'solveLayout', 'drawTextWrap', 'parseInline', 'layoutRich', 'drawRich', 'createCosmic', 'tokenize', 'drawCode', 'syntaxTheme', 'defineModule', 'compileScene', 'ariaHTML', 'ariaMount', 'ariaSync', 'createTileCache', 'projectRect', 'createPromoter']);
    expect(s.version).toBe('0.1.0');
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
    const html = await pageWithClient(await get('/'));
    for (const n of ['var createSink = (', 'var sinkStep = (', 'var sinkDraw = (', 'var sinkGuides = (', 'data-arg="wave"', '>SINK</button>', 'r.h * 0.5', 'id="f-message"', 'cosmic_sink_layout', 'cosmic_perf']) expect(html).toContain(n);
    expect(html).toMatch(/textBaseline = ["']middle["']/);
    expect(html).toMatch(/ FPS["']/);
    expect(html).toMatch(/nodes["']/);
    const s = await (await get('/status.json')).json();
    expect(s.sections).toEqual(['start', 'demo', 'docs', 'sink', 'board', 'eval', 'slides', '3d', 'cost']);
    expect(s.sections).not.toContain('brand');
    expect(s.sink.nodes).toBeGreaterThanOrEqual(2400);
  });
});

describe('syntax highlighter (tokenize + drawCode)', () => {
  const kinds = (lines, k) => lines.flat().filter((t) => t.k === k).map((t) => t.s);
  const roundTrip = (lines) => lines.map((l) => l.map((t) => t.s).join('')).join('\n');

  test('cosmic.js re-exports the zero-dep highlighter', () => {
    for (const f of [tokenize, drawCode, syntaxTheme, parseInline, layoutRich, drawRich]) expect(typeof f).toBe('function');
    expect(tokenize).toBe(tokenizeDirect);
  });

  test('JavaScript: keywords, strings, template literals, numbers, comments, calls, types', () => {
    const src = "// head\nconst a = foo(0x1F, 1.5e-3, 'x', `t ${a}`); /* multi\nline */ class Orbit extends Array {}";
    const lines = tokenize(src, 'js');
    expect(lines.length).toBe(3);
    expect(roundTrip(lines)).toBe(src);
    expect(kinds(lines, 'comment')).toEqual(['// head', '/* multi', 'line */']);
    expect(kinds(lines, 'keyword')).toEqual(['const', 'class', 'extends']);
    expect(kinds(lines, 'number')).toEqual(['0x1F', '1.5e-3']);
    expect(kinds(lines, 'string')).toEqual(["'x'", '`t ${a}`']);
    expect(kinds(lines, 'fn')).toEqual(['foo']);
    expect(kinds(lines, 'type')).toEqual(['Orbit', 'Array']);
  });

  test('TypeScript adds type keywords and primitive types', () => {
    const lines = tokenize('interface Sink { n: number; mode: Mode }\ntype Mode = "snap";', 'ts');
    expect(kinds(lines, 'keyword')).toEqual(['interface', 'type']);
    expect(kinds(lines, 'type')).toEqual(['Sink', 'number', 'Mode', 'Mode']);
    expect(kinds(lines, 'string')).toEqual(['"snap"']);
  });

  test('JSON: keys vs string values, numbers, literals', () => {
    const lines = tokenize('{ "nodes": 2400, "ok": true, "name": "cosmic", "x": null }', 'json');
    expect(kinds(lines, 'fn')).toEqual(['"nodes"', '"ok"', '"name"', '"x"']);
    expect(kinds(lines, 'string')).toEqual(['"cosmic"']);
    expect(kinds(lines, 'number')).toEqual(['2400']);
    expect(kinds(lines, 'keyword')).toEqual(['true', 'null']);
  });

  test("Rust: fn names, macros, lifetimes vs char literals, ranges, primitive types", () => {
    const src = "pub fn step<'a>(x: &'a [f32]) -> u32 {\n    for i in 0..10 { println!(\"{}\", '\\n'); let c = 'x'; }\n    0\n}";
    const lines = tokenize(src, 'rust');
    expect(roundTrip(lines)).toBe(src);
    expect(kinds(lines, 'fn')).toEqual(['step', 'println']);
    expect(kinds(lines, 'type')).toEqual(["'a", "'a", 'f32', 'u32']);
    expect(kinds(lines, 'string')).toEqual(['"{}"', "'\\n'", "'x'"]);
    expect(kinds(lines, 'number')).toEqual(['0', '10', '0']);
    expect(kinds(lines, 'keyword')).toContain('pub');
  });

  test('every shipped sample round-trips exactly in its language', () => {
    for (const l of EVAL_LANGS) {
      const src = CONTENT.eval.samples[l];
      const lines = tokenize(src, l);
      expect(roundTrip(lines)).toBe(src);
      expect(lines.length).toBe(src.split('\n').length);
      expect(lines.flat().some((t) => t.k === 'keyword' || t.k === 'fn')).toBe(true);
    }
  });

  test('tokenizes 60 lines in under 1 ms', () => {
    const src = EVAL_LANGS.map((l) => CONTENT.eval.samples[l]).join('\n').split('\n').slice(0, 60).join('\n');
    expect(src.split('\n').length).toBe(60);
    for (let i = 0; i < 50; i++) tokenize(src, 'ts'); // warm up the JIT
    const N = 400; let out;
    const t0 = performance.now();
    for (let i = 0; i < N; i++) out = tokenize(src, 'ts');
    const ms = (performance.now() - t0) / N;
    console.log(`[syntax] tokenize 60 lines: ${ms.toFixed(4)} ms`);
    expect(out.length).toBe(60);
    expect(ms).toBeLessThan(1);
  });

  test('drawCode paints a gutter, colours tokens and culls by inner scroll', () => {
    const drawn = [];
    const ctx = { font: '', fillStyle: '', textAlign: 'left', textBaseline: 'top', save() {}, restore() {}, beginPath() {}, rect() {}, clip() {}, fillRect() {}, measureText: (s) => ({ width: s.length * 8 }), fillText(s, x, y) { drawn.push({ s, x, y, c: this.fillStyle, a: this.textAlign }); } };
    const pal = syntaxTheme('dark');
    expect(pal.keyword).toBe('#f38020');
    const lines = tokenize(Array.from({ length: 30 }, (_, i) => 'const v' + i + ' = ' + i + ';').join('\n'), 'js');
    const res = drawCode(ctx, lines, { x: 0, y: 0, w: 300, h: 100 }, { lineH: 20, pal, scrollY: 200, pad: 10 });
    expect(res.first).toBe(10);
    expect(res.last).toBe(15);
    expect(res.contentH).toBe(600);
    const nums = drawn.filter((d) => d.a === 'right').map((d) => d.s);
    expect(nums).toEqual(['11', '12', '13', '14', '15']);
    expect(drawn.find((d) => d.s === 'const').c).toBe(pal.keyword);
    expect(drawn.find((d) => d.s === '10').c).toBe(pal.number);
  });
});

describe('word reflow (parseInline + layoutRich)', () => {
  // fake ctx whose glyph width depends on the active font: plain 8px, bold 9px, code 7px
  const fontCtx = () => { const c = { font: 'p', measureText: (s) => ({ width: s.length * (c.font === 'b' ? 9 : c.font === 'c' ? 7 : 8) }) }; return c; };
  const FONTS = { plain: 'p', bold: 'b', code: 'c' };
  const SHA = '9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08';
  const strip = (s) => s.replace(/\s+/g, '');

  test('parseInline splits regular, **bold** and `code` spans', () => {
    expect(parseInline('a **b c** `d` e')).toEqual([{ s: 'a ' }, { s: 'b c', b: true }, { s: ' ' }, { s: 'd', code: true }, { s: ' e' }]);
    expect(parseInline('no ** close and ` tick')).toEqual([{ s: 'no ** close and ` tick' }]);
  });

  test('mixed spans + unbroken SHA-256 + long URL never overflow at any width 220–640px', () => {
    const spans = parseInline(CONTENT.eval.reflow);
    const ctx = fontCtx(); const cache = new Map();
    let checked = 0;
    for (let w = 220; w <= 640; w += 2) {
      const maxW = w - 32;
      const lay = layoutRich(ctx, spans, maxW, { fonts: FONTS, lineH: 21, codePad: 5, cache });
      for (const ln of lay.lines) {
        let prevEnd = -1;
        for (const r of ln.runs) {
          if (r.x + r.w > maxW + 1e-6) throw new Error(`overflow at ${w}px: ${r.s}`);
          expect(r.s.length).toBeGreaterThan(0);
          expect(r.x).toBeGreaterThanOrEqual(prevEnd);
          prevEnd = r.x + r.w;
        }
        expect(ln.w).toBeLessThanOrEqual(maxW + 1e-6);
      }
      // nothing lost, nothing reordered
      expect(lay.lines.flatMap((l) => l.runs.map((r) => r.s)).join('')).toBe(strip(spans.map((s) => s.s).join('')));
      expect(lay.height).toBe(lay.lines.length * 21);
      checked++;
    }
    expect(checked).toBe(211);
  });

  test('an unbroken 64-char SHA-256 hard-wraps by character and rejoins exactly', () => {
    const ctx = fontCtx();
    const lay = layoutRich(ctx, [{ s: 'hash ' }, { s: SHA, code: true }, { s: ' done' }], 188, { fonts: FONTS, codePad: 5 });
    const pieces = lay.lines.flatMap((l) => l.runs).filter((r) => r.st === 'code');
    expect(pieces.length).toBeGreaterThanOrEqual(3);
    expect(pieces.map((r) => r.s).join('')).toBe(SHA);
    for (const r of pieces) { expect(r.w).toBe(r.s.length * 7 + 10); expect(r.x + r.w).toBeLessThanOrEqual(188); }
    const plain = layoutRich(ctx, [{ s: SHA }], 100, { fonts: FONTS });
    expect(plain.lines.map((l) => l.runs[0].s)).toEqual([SHA.slice(0, 12), SHA.slice(12, 24), SHA.slice(24, 36), SHA.slice(36, 48), SHA.slice(48, 60), SHA.slice(60)]);
  });

  test('bold and code runs are measured in their own fonts', () => {
    const ctx = fontCtx();
    const lay = layoutRich(ctx, parseInline('ab **cd** `ef`'), 640, { fonts: FONTS, codePad: 4 });
    const [a, b, c] = lay.lines[0].runs;
    expect(a).toMatchObject({ s: 'ab', st: 'plain', x: 0, w: 16 });
    expect(b).toMatchObject({ s: 'cd', st: 'bold', w: 18 });
    expect(b.x).toBe(16 + 8); // plain space
    expect(c).toMatchObject({ s: 'ef', st: 'code', w: 14 + 8 });
    expect(c.x).toBe(b.x + 18 + 8); // the separating space is its own plain span
  });

  test('drawRich paints code pills and every run', () => {
    const calls = { pills: 0, text: [] };
    const ctx = Object.assign(fontCtx(), { textBaseline: '', fillStyle: '', beginPath() {}, roundRect() { calls.pills++; }, rect() { calls.pills++; }, fill() {}, fillText(s) { calls.text.push(s); } });
    const lay = layoutRich(ctx, parseInline('x `y z` w'), 400, { fonts: FONTS });
    drawRich(ctx, lay, 0, 0, { colors: { plain: '#fff', bold: '#f38020', code: '#fff', codeBg: '#333' } });
    expect(calls.pills).toBe(1); // adjacent code runs share one pill
    expect(calls.text).toEqual(['x', 'y', 'z', 'w']);
  });
});

describe('EVAL view routes', () => {
  test('GET /eval 301s to /#eval; the EVAL section + mirror live on the one homepage', async () => {
    for (const p of ['/eval', '/eval/']) {
      const r = await get(p);
      expect(r.status).toBe(301);
      expect(r.headers.get('location')).toBe('/#eval');
    }
    const res = await get('/');
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('text/html');
    const html = await pageWithClient(res);
    for (const needle of [
      '<link rel="canonical" href="https://cosmic.customer0.dev/">',
      '>EVAL</button>', 'id="s-eval"', 'id="portal-clip"', 'id="portal-frame"', 'transform-origin:0 0',
      'data-eval-module="syntax"', 'data-eval-module="reflow"', 'data-eval-module="webgl"', 'data-eval-module="iframe"',
      'var tokenize = (', 'var drawCode = (', 'var layoutRich = (', 'var drawRich = (', 'var parseInline = (',
      'prefers-reduced-motion', 'translate3d(', 'pointerEvents', 'drawImage(', 'cosmic_eval',
    ]) expect(html).toContain(needle);
    expect(html).not.toContain('cosmic.customer0.dev/eval"');
    expect(html).toMatch(/getContext\(["']webgl["']/);
    for (const b of EVAL_BADGES) expect(html).toContain(`data-eval-badge="${b}"`);
    const start = html.lastIndexOf('<script>') + 8;
    expect(() => new Function(html.slice(start, html.indexOf('</script>', start)))).not.toThrow();
    // /#eval deep links (and same-page #eval links) land on the EVAL section
    expect(CLIENT_SRC).toContain('S.pendingNav = hashSection();');
    expect(CLIENT_SRC).toContain("addEventListener('hashchange'");
    expect(CLIENT_SRC).toContain("const h = id === 'start' ? '' : '#' + id;");
  });

  test('GET /embed is a same-origin, frame-ancestors-locked interactive mini-page', async () => {
    const res = await get('/embed');
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('text/html');
    expect(res.headers.get('content-security-policy')).toBe("frame-ancestors 'self'");
    expect(res.headers.get('x-frame-options')).toBe('SAMEORIGIN');
    const html = await res.text();
    expect(html).toBe(EMBED);
    for (const n of ['<title>cosmic embed</title>', 'noindex', "parent.postMessage(m, location.origin)", "kind: 'ready'", "kind: 'ping'", "'cosmic-theme'", 'type="range"']) expect(html).toContain(n);
    expect(html).not.toMatch(/<script[^>]+src=|<link[^>]+stylesheet/); // zero third-party requests
    const start = html.indexOf('<script>') + 8;
    expect(() => new Function(html.slice(start, html.indexOf('</script>', start)))).not.toThrow();
  });

  test('sitemap, service worker and status advertise the one page (/#eval) and /embed', async () => {
    expect(await (await get('/sitemap.xml')).text()).not.toContain('/eval');
    const sw = await (await get('/sw.js')).text();
    expect(sw).not.toContain("'/eval'");
    expect(sw).toContain("'/embed'");
    const s = await (await get('/status.json')).json();
    expect(s.eval).toMatchObject({ url: 'https://cosmic.customer0.dev/#eval', embed: '/embed', badges: EVAL_BADGES });
    expect(await (await get('/llms.txt')).text()).toContain('/#eval');
  });

  test('/cosmic.js ships the highlighter and rich-text reflow as importable ESM', async () => {
    const body = await (await get('/cosmic.js')).text();
    const file = join(tmpdir(), `cosmic-lib-eval-${process.pid}-${Date.now()}.mjs`);
    writeFileSync(file, body);
    const mod = await import(pathToFileURL(file).href);
    rmSync(file);
    expect(mod.tokenize('let x = 1', 'js')[0].map((t) => t.k)).toEqual(['keyword', 'plain', 'punct', 'plain', 'number']);
    expect(mod.parseInline('**a**')).toEqual([{ s: 'a', b: true }]);
    expect(typeof mod.layoutRich).toBe('function');
    expect(mod.syntaxTheme('light').keyword).toBe('#c25a07');
  });
});

describe('2400-SOA benchmark', () => {
  test('one SoA spring step over 2,400 nodes stays under 2 ms', () => {
    const e = createSink(2400, { w: 1200, h: 720 });
    sinkLayout(e, 'ring');
    for (let f = 0; f < 120; f++) sinkStep(e, 1 / 60, f / 60);
    sinkLayout(e, 'wave');
    const frames = 600, t0 = performance.now();
    for (let f = 0; f < frames; f++) sinkStep(e, 1 / 60, f / 60);
    const ms = (performance.now() - t0) / frames;
    console.log(`[soa] 2,400-node step: ${ms.toFixed(4)} ms`);
    expect(e.n).toBe(2400);
    expect(ms).toBeLessThan(2);
  });
});

// ---------------------------------------------------------------------------------------------
// cosmic 0.1 architectural flips
// ---------------------------------------------------------------------------------------------

describe('version', () => {
  test('stays on 0.1.0 everywhere (package, worker, footer, service-worker cache)', async () => {
    expect(pkg.version).toBe('0.1.0');
    expect(VERSION).toBe('0.1.0');
    expect(CONTENT.footer).toContain('v0.1.0');
    expect(await (await get('/sw.js')).text()).toContain("'cosmic-0.1.0");
    expect(librarySource().startsWith('// cosmic v0.1.0')).toBe(true);
  });
});

// fake DOM element for the promoter: style bag, classList, focus/blur bookkeeping
const fakeEl = () => {
  const cls = new Set();
  return { value: '', style: {}, focused: 0, blurred: 0, classList: { add: (c) => cls.add(c), remove: (c) => cls.delete(c), has: (c) => cls.has(c) }, focus() { this.focused++; }, blur() { this.blurred++; } };
};

describe('flip 1: instant DOM promotion on focus', () => {
  test('projectRect maps a page rect to a fixed translate3d under the current scroll', () => {
    expect(projectRect({ x: 24, y: 900, w: 300, h: 48 }, 400)).toBe('translate3d(24.00px,500.00px,0)');
    expect(projectRect({ x: 1.5, y: 10, w: 1, h: 1 }, 0, 2)).toBe('translate3d(1.50px,10.00px,0) scale(2.0000)');
  });

  test('promote overlays a native element on the exact field rect, place() follows scroll, demote() syncs back', () => {
    const form = { name: 'ada', message: 'hello' };
    const els = { name: fakeEl(), message: fakeEl() };
    const log = [];
    const pr = createPromoter({ elements: els, read: (k) => form[k], write: (k, v) => { form[k] = v; }, onPromote: (k) => log.push('+' + k), onDemote: (k, why) => log.push('-' + k + ':' + why) });
    expect(pr.active).toBe(null);
    const el = pr.promote('name', { x: 40, y: 1200, w: 320, h: 48 }, 1000);
    expect(el).toBe(els.name);
    expect(pr.active).toBe('name');
    expect(el.value).toBe('ada');
    expect(el.style.transform).toBe('translate3d(40.00px,200.00px,0)');
    expect(el.style.width).toBe('320px');
    expect(el.style.height).toBe('48px');
    expect(el.style.visibility).toBe('visible');
    expect(el.classList.has('on')).toBe(true);
    expect(el.focused).toBe(1);
    // scrolling keeps the overlay glued to the canvas field
    pr.place({ x: 40, y: 1200, w: 320, h: 48 }, 1100);
    expect(el.style.transform).toBe('translate3d(40.00px,100.00px,0)');
    // native typing → sync writes state
    el.value = 'ada lovelace';
    expect(pr.sync()).toBe('ada lovelace');
    expect(form.name).toBe('ada lovelace');
    // switching fields demotes the first, promotes the second
    pr.promote('message', { x: 40, y: 1280, w: 320, h: 112 }, 1100);
    expect(pr.active).toBe('message');
    expect(els.name.style.visibility).toBe('hidden');
    expect(els.name.classList.has('on')).toBe(false);
    els.message.value = 'dictated on iOS';
    const out = pr.demote('pan');
    expect(out).toEqual({ key: 'message', value: 'dictated on iOS', reason: 'pan' });
    expect(form.message).toBe('dictated on iOS');
    expect(pr.active).toBe(null);
    expect(els.message.style.transform).toBe('translate3d(-9999px,0,0)');
    expect(pr.demote('again')).toBe(null);
    expect(pr.state.promotions).toBe(2);
    expect(pr.state.demotions).toBe(2);
    expect(log).toEqual(['+name', '-name:switch', '+message', '-message:pan']);
  });

  test('the page ships real 16px native <input>/<textarea> overlays instead of a hidden proxy', async () => {
    const html = await (await get('/')).text();
    expect(html).toContain('<input id="f-name" class="promo"');
    expect(html).toContain('<textarea id="f-message" class="promo"');
    expect(html).toMatch(/\.js \.promo\{[^}]*font-size:16px[^}]*translate3d\(-9999px,0,0\)/);
    expect(html).not.toContain('id="proxy"');
    const src = CLIENT_SRC;
    for (const why of ["'blur'", "'pan'", "'pinch'", "'wheel'", "'morph'", "'navigate'"]) expect(src).toContain(why);
    expect(src).toContain('PROMO.place(');
  });
});

describe('flip 2: offscreen text / card bitmap cache', () => {
  // fake canvas + 2D context that count fillText / drawImage
  const mk = () => {
    const made = [];
    const create = (w, h) => {
      const c = { w, h, calls: { fillText: 0, drawImage: 0 } };
      c.getContext = () => ({ setTransform() {}, translate() {}, save() {}, restore() {}, fillText() { c.calls.fillText++; }, measureText: (s) => ({ width: s.length * 8 }) });
      made.push(c);
      return c;
    };
    return { made, create };
  };
  const mainCtx = () => { const m = { fillText: 0, drawImage: 0, args: null }; return { m, ctx: { fillText() { m.fillText++; }, drawImage(...a) { m.drawImage++; m.args = a; }, save() {}, restore() {}, translate() {} } }; };
  const paintCard = (lines) => (c) => { for (let i = 0; i < lines; i++) c.fillText('line ' + i, 0, i * 20); };

  test('a cached card paints once, then composites with one drawImage and zero fillText per frame', () => {
    const { made, create } = mk();
    const T = createTileCache({ create });
    const { m, ctx } = mainCtx();
    const r = { x: 100, y: 2000, w: 480, h: 220 };
    for (let f = 0; f < 120; f++) {
      T.frame();
      T.draw(ctx, 'hero-title', r, 'dark', 0, 2, paintCard(7));
      if (f === 0) { expect(T.stats.frame.misses).toBe(1); expect(T.stats.frame.painted).toBe(7); }
      else { expect(T.stats.frame.hits).toBe(1); expect(T.stats.frame.painted).toBe(0); expect(T.stats.frame.saved).toBe(7); }
    }
    expect(made.length).toBe(1);
    expect(made[0].calls.fillText).toBe(7);
    expect(made[0].w).toBe(Math.ceil((480 + 8) * 2));
    expect(m.fillText).toBe(0); // main context never sees fillText for a cached card
    expect(m.drawImage).toBe(120);
    expect(m.args.slice(1)).toEqual([96, 1996, 488, 228]);
    expect(T.stats.hits).toBe(119);
    expect(T.stats.saved).toBe(119 * 7);
    expect(T.hitRate()).toBeCloseTo(119 / 120, 6);
    console.log(`[tiles] 120 frames · hit rate ${(T.hitRate() * 100).toFixed(1)}% · fillText saved ${T.stats.saved}`);
  });

  test('tiles key on (moduleId, rounded w, rounded h, theme, contentVersion)', () => {
    const { made, create } = mk();
    const T = createTileCache({ create });
    const { ctx } = mainCtx();
    const draw = (w, h, theme, v) => T.draw(ctx, 'docs-code-0', { x: 0, y: 0, w, h }, theme, v, 1, paintCard(3));
    draw(300.2, 200, 'dark', 0); draw(300.4, 200.3, 'dark', 0); // rounds to the same tile
    expect(made.length).toBe(1);
    draw(301, 200, 'dark', 0); expect(made.length).toBe(2); // width change
    draw(301, 210, 'dark', 0); expect(made.length).toBe(3); // height change
    draw(301, 210, 'light', 0); expect(made.length).toBe(4); // theme change
    draw(301, 210, 'light', 'js:40:0:-'); expect(made.length).toBe(5); // content (scroll) change
    draw(301, 210, 'light', 'js:40:0:-'); expect(made.length).toBe(5);
    expect(T.key('a', 10.4, 20.6, 'dark', 3)).toBe('a|10|21|dark|3');
    expect(T.invalidate('docs-code-0|301|210|light')).toBe(2);
  });

  test('LRU eviction caps memory and oversize tiles fall back to live painting', () => {
    const { create } = mk();
    const T = createTileCache({ create, max: 3, maxPixels: 1000 * 1000 });
    const { m, ctx } = mainCtx();
    for (let i = 0; i < 5; i++) T.draw(ctx, 'note-' + i, { x: 0, y: 0, w: 100, h: 50 }, 'dark', 0, 1, paintCard(2));
    expect(T.size).toBe(3);
    expect(T.stats.evictions).toBe(2);
    T.frame();
    expect(T.draw(ctx, 'huge', { x: 0, y: 0, w: 2000, h: 2000 }, 'dark', 0, 1, paintCard(4))).toBe(false);
    expect(T.stats.bypass).toBe(1);
    expect(m.fillText).toBe(4); // painted live, still counted
    expect(T.stats.frame.painted).toBe(4);
  });

  test('client caches hero/headings/docs/code/notes and reports hit rate + saved fillText in the HUD', () => {
    const src = CLIENT_SRC;
    expect(src).toContain('createTileCache(');
    expect(src).toContain("cache: typeof str === 'function' ? undefined : true"); // static text leaves (hero, headings)
    expect(src).not.toContain("id: 'swatch-'");
    expect(src).not.toContain('M.brand');
    expect(src).toContain("brand: '#f38020'"); // p.brand colour token stays
    expect(src).toMatch(/cache: \(\) => \{ const cv = cvState\(id\)/); // syntax-highlighted code views
    expect(src).toContain("' · TILES ' +");
    expect(src).toContain("'% · TXT ' + PERF.tileText");
  });
});

describe('flip 3: single-source scene compiler (defineModule)', () => {
  const html = renderPage('/');
  const mirror = html.slice(html.indexOf('<main id="mirror"'), html.indexOf('</main>'));
  const count = (needle) => mirror.split(needle).length - 1;

  test('every module spec compiles and emits matching ARIA nodes and WebMCP tools (parity)', () => {
    expect(SCENE.modules.length).toBe(MODULE_SPECS.length);
    const ariaKeys = new Set([...mirror.matchAll(/data-module-action="([^"]+)"/g)].map((m) => m[1]));
    const toolKeys = new Set(SCENE.tools.map((t) => t.module + '.' + t.action));
    const actionKeys = new Set(SCENE.modules.flatMap((m) => m.actions.map((a) => a.key)));
    expect([...ariaKeys].sort()).toEqual([...actionKeys].sort());
    expect([...toolKeys].sort()).toEqual([...actionKeys].sort());
    for (const spec of MODULE_SPECS) {
      const m = SCENE.byId[spec.id];
      expect(count(`data-module="${spec.id}"`)).toBe(1);
      expect(mirror).toContain(`aria-label="${spec.label}"`);
      for (const name of Object.keys(spec.actions)) {
        const a = m.actions.find((x) => x.name === name);
        const p = Object.values(spec.actions[name].params || {});
        const expected = p.length === 1 && Array.isArray(p[0].enum) ? p[0].enum.length : 1;
        expect(count(`data-module-action="${spec.id}.${name}"`)).toBe(expected);
        const tool = SCENE.byTool[a.tool];
        expect(tool.key).toBe(`${spec.id}.${name}`);
        expect(mirror).toContain(`data-tool="${a.tool}"`);
      }
    }
    console.log(`[scene] ${SCENE.modules.length} modules · ${SCENE.tools.length} actions ↔ ARIA ↔ WebMCP`);
  });

  test('legacy tool names and mirror ids survive the compile', () => {
    const names = SCENE.tools.map((t) => t.name);
    for (const n of ['cosmic_get_state', 'cosmic_navigate', 'cosmic_set_limit', 'cosmic_toggle_morph', 'cosmic_set_theme', 'cosmic_sink_layout', 'cosmic_eval', 'cosmic_perf', 'cosmic_post_note', 'cosmic_set_sleep']) expect(names).toContain(n);
    expect(new Set(names).size).toBe(names.length);
    for (const id of ['m-limit', 'm-limit-out', 'm-morph', 'm-form', 'm-name', 'm-message', 'm-eval-copy']) expect(mirror).toContain(`id="${id}"`);
    expect(mirror).toMatch(/<nav data-module="nav" aria-label="Sections">/);
    expect(mirror).toContain('data-arg="start" aria-current="true">START</button>');
    expect(mirror).not.toContain('>HERO</button>');
    expect(mirror).not.toContain('data-arg="eval" aria-current');
    const tool = SCENE.byTool.cosmic_set_limit;
    expect(SCENE.tools.find((t) => t.name === 'cosmic_set_limit').inputSchema).toEqual({ type: 'object', properties: { value: { type: 'number', minimum: 0, maximum: 100 } }, required: ['value'] });
    expect(SCENE.tools.find((t) => t.name === 'cosmic_post_note').inputSchema.required).toEqual(['message']);
    expect(tool.run).toBe(null); // server compile is data-only
    expect(() => SCENE.act('cosmic_set_limit', { value: 3 })).toThrow('not bound');
  });

  test('llms.txt and status.json list the compiled tools', async () => {
    const llms = await (await get('/llms.txt')).text();
    const st = await (await get('/status.json')).json();
    for (const t of SCENE.tools) { expect(llms).toContain(t.name); expect(st.tools).toContain(t.name); }
    expect(llms).toContain('window.__cosmic.act(');
    expect(st.modules.map((m) => m.id)).toEqual(MODULE_SPECS.map((m) => m.id));
  });

  test('the client binds an implementation for exactly the declared actions', () => {
    const src = CLIENT_SRC;
    expect(src).toContain('SCENE = compileScene(C.modules.map(bind))');
    expect(src).toContain('is declared but not implemented');
    expect(src).toContain('tools: SCENE.tools.map(');
    const impl = src.slice(src.indexOf('const IMPL = {'), src.indexOf('function bind(spec)'));
    for (const spec of MODULE_SPECS) {
      expect(impl).toMatch(new RegExp('\\n\\s+' + spec.id + ': \\{'));
      for (const name of Object.keys(spec.actions)) expect(impl).toMatch(new RegExp('\\b' + name + ': \\('));
    }
  });

  test('defineModule compiles canvas leaves, tagged subtrees and hit regions with module metadata', () => {
    const calls = [];
    const m = defineModule({
      id: 'dial', role: 'group', label: 'Dial', value: () => 7, render: () => calls.push('render'),
      actions: { spin: { tap: true, run: (a) => { calls.push(['spin', a.x]); return 'spun'; } }, read_it: { read: true, run: () => 42 } },
    });
    const leaf = m.node({ id: 'dial-canvas', grow: 1, h: 120 });
    expect(leaf).toMatchObject({ id: 'dial-canvas', grow: 1, h: 120, module: 'dial', moduleRole: 'group', moduleLabel: 'Dial' });
    leaf.draw(); leaf.onTap({ x: 5, y: 6 });
    expect(calls).toEqual(['render', ['spin', 5]]);
    const regs = m.regions({ x: 1, y: 2, w: 3, h: 4 });
    expect(regs[0]).toMatchObject({ id: 'dial', module: 'dial', role: 'group', label: 'Dial', x: 1, y: 2, w: 3, h: 4 });
    const tree = m.tag(col({ id: 'wrap' }, { id: 'a', h: 10 }, row({ h: 5 }, { id: 'b', grow: 1 })));
    const { byId } = solveLayout(tree, { x: 0, y: 0, w: 100 });
    expect(byId.a.node.module).toBe('dial');
    expect(byId.b.node.module).toBe('dial');
    expect(byId.wrap.node.props.module).toBe('dial');
    expect(m.value()).toBe(7);
    expect(m.run('read_it')).toBe(42);
    expect(compileScene([m]).act('dial.spin', { x: 9 })).toBe('spun');
    expect(ariaHTML(m.aria)).toBe('<div data-module="dial" role="group" aria-label="Dial"><button data-module-action="dial.spin" type="button" data-tool="cosmic_spin">spin</button><p data-module-action="dial.read_it" data-read="true" data-tool="cosmic_read_it">read it — agent tool cosmic_read_it: Dial: read it</p></div>');
  });

  test('defineModule / compileScene reject drift-prone specs', () => {
    expect(() => defineModule({ role: 'group', label: 'x' })).toThrow('kebab-case');
    expect(() => defineModule({ id: 'a', label: 'x' })).toThrow('role');
    expect(() => defineModule({ id: 'a', role: 'group' })).toThrow('label');
    expect(() => defineModule({ id: 'a', role: 'group', label: 'x', actions: { 'Bad-Name': {} } })).toThrow('bad action');
    const a = defineModule({ id: 'a', role: 'group', label: 'A', actions: { go: {} } });
    const b = defineModule({ id: 'b', role: 'group', label: 'B', actions: { go: {} } });
    expect(() => compileScene([a, b])).toThrow('duplicate tool cosmic_go');
    expect(() => compileScene([a, a])).toThrow('duplicate module');
  });

  test('ariaHTML escapes and ariaSync reflects live state into the mirror', () => {
    const m = defineModule({ id: 'mode', role: 'group', label: 'Mode <&>', actions: { pick: { current: () => 'b', params: { v: { type: 'string', enum: ['a', 'b'] } } }, level: { current: () => 30, params: { n: { type: 'number', minimum: 0, maximum: 50 } } } } });
    const out = ariaHTML(m.aria);
    expect(out).toContain('aria-label="Mode &lt;&amp;&gt;"');
    expect(out).toContain('type="range" min="0" max="50"');
    const btn = (arg) => { const at = {}; return { dataset: { arg }, setAttribute: (k, v) => { at[k] = v; }, removeAttribute: (k) => { delete at[k]; }, at }; };
    const A = btn('a'), B = btn('b'), R = { dataset: {}, type: 'range', value: '0' };
    const root = { querySelectorAll: (sel) => (sel.includes('mode.pick') ? [A, B] : sel.includes('mode.level') ? [R] : []) };
    ariaSync(m, root);
    expect(A.at['aria-pressed']).toBe('false');
    expect(B.at['aria-pressed']).toBe('true');
    expect(R.value).toBe(30);
  });
});

describe('flip 4: damage-tracked idle sleep', () => {
  // minimal browser stubs: a manual rAF queue + captured window listeners
  function harness(opts) {
    const saved = { raf: globalThis.requestAnimationFrame, ael: globalThis.addEventListener, dpr: globalThis.devicePixelRatio };
    const q = [], listeners = {};
    globalThis.requestAnimationFrame = (f) => { q.push(f); return q.length; };
    globalThis.addEventListener = (ev, f) => { (listeners[ev] = listeners[ev] || []).push(f); };
    globalThis.devicePixelRatio = 2;
    const canvasL = {};
    const canvas = {
      width: 0, height: 0, style: {},
      getBoundingClientRect: () => ({ left: 0, top: 0, width: 400, height: 300 }),
      getContext: () => ({ setTransform() {} }),
      addEventListener: (ev, f) => { canvasL[ev] = f; },
    };
    const frames = [];
    let busy = false;
    const app = createCosmic(canvas, { ...opts, idle: () => !busy, render: (ctx, st) => frames.push(st.sleeping) });
    let t = 0;
    const tick = (n) => { for (let i = 0; i < n && q.length; i++) { const f = q.shift(); t += 16.7; f(t); } };
    const restore = () => { globalThis.requestAnimationFrame = saved.raf; globalThis.addEventListener = saved.ael; globalThis.devicePixelRatio = saved.dpr; };
    return { app, q, tick, frames, listeners, canvasL, setBusy: (b) => { busy = b; }, restore };
  }

  test('settles to 0 FPS: the last frame paints with sleeping=true and no further rAF is scheduled', () => {
    const h = harness({ settleFrames: 3 });
    try {
      
      h.tick(10);
      expect(h.frames).toEqual([false, false, true]);
      expect(h.q.length).toBe(0); // 0% CPU: nothing scheduled
      expect(h.app.state.sleeping).toBe(true);
      expect(h.app.state.sleeps).toBe(1);
      h.tick(100);
      expect(h.app.state.frames).toBe(3);
    } finally { h.restore(); }
  });

  test('wakes instantly on pointer, wheel, key, scroll, resize and api.wake()', () => {
    const h = harness({ settleFrames: 2 });
    try {
      h.tick(5);
      expect(h.app.state.sleeping).toBe(true);
      for (const ev of ['pointerdown', 'pointermove', 'wheel', 'keydown', 'touchstart', 'scroll', 'focusin']) expect(h.listeners[ev] && h.listeners[ev].length).toBeGreaterThan(0);
      let n = 0;
      for (const ev of ['wheel', 'keydown', 'pointermove', 'scroll']) {
        h.listeners[ev][0]({});
        expect(h.app.state.sleeping).toBe(false);
        expect(h.q.length).toBe(1);
        h.tick(10);
        expect(h.app.state.sleeping).toBe(true);
        expect(h.app.state.wakeReason).toBe(ev);
        n++;
      }
      h.listeners.resize[0]({});
      expect(h.app.state.wakeReason).toBe('resize');
      h.tick(10);
      h.app.wake('act');
      expect(h.app.state.wakeReason).toBe('act');
      expect(h.q.length).toBe(1);
      h.tick(10);
      expect(h.app.state.wakes).toBe(n + 2);
      // repeated wake() while awake never double-schedules
      h.app.wake(); h.app.wake(); h.app.wake();
      expect(h.q.length).toBe(1);
    } finally { h.restore(); }
  });

  test('stays awake while anything is live, and setAutoSleep(false) keeps 60 FPS', () => {
    const h = harness({ settleFrames: 2 });
    try {
      h.setBusy(true);
      h.tick(50);
      expect(h.app.state.sleeping).toBe(false);
      expect(h.q.length).toBe(1);
      h.setBusy(false);
      h.app.setAutoSleep(false);
      h.tick(50);
      expect(h.app.state.sleeping).toBe(false);
      h.app.setAutoSleep(true);
      h.tick(50);
      expect(h.app.state.sleeping).toBe(true);
    } finally { h.restore(); }
  });

  test('client wires damage tracking: live views, gestures, scroll, HUD IDLE/ACTIVE + agent wake', () => {
    const src = CLIENT_SRC;
    expect(src).toContain("'IDLE · 0 FPS'");
    expect(src).toContain("'ACTIVE · '");
    for (const live of ["id: 'logo', w: 132, h: 44, live: true", "id: 'orbit', grow: 1", "id: 'limiter', grow: 3", "id: 'sink-wall', gap: 12, pad: small ? 10 : 16, live: true", "id: 'eval-wall', gap: 12, pad: small ? 10 : 16, live: true"]) expect(src).toContain(live);
    expect(src).toMatch(/function idle\(st\)[\s\S]*S\.liveRects[\s\S]*return true;/);
    expect(src).toContain("app.wake('api')");
    expect(src).toContain('?sleep=0'.replace('?', '[?&]').slice(0, 0) + "sleep=0");
  });
});

describe('serialization', () => {
  test('every inlined LIB function is self-contained (no sibling references a bundler could rename)', () => {
    const lib = { row, col, solveLayout, drawTextWrap, parseInline, layoutRich, drawRich, createCosmic, defineModule, compileScene, ariaHTML, ariaMount, ariaSync, createTileCache, projectRect, createPromoter };
    const names = Object.keys(lib);
    for (const [name, fn] of Object.entries(lib)) {
      const body = fn.toString().replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\/|'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|`(?:\\.|[^`\\])*`/g, '');
      const refs = names.filter((n) => n !== name && new RegExp('(^|[^.\\w])' + n + '\\s*\\(').test(body));
      expect({ name, refs }).toEqual({ name, refs: [] });
    }
    // the promoter still projects identically to projectRect()
    const e = { style: {}, value: '', classList: { add() {}, remove() {} }, focus() {}, blur() {} };
    const pr = createPromoter({ elements: { a: e }, read: () => '', write() {} });
    pr.promote('a', { x: 3.25, y: 900, w: 10, h: 10 }, 120.5);
    expect(e.style.transform).toBe(projectRect({ x: 3.25, y: 900 }, 120.5));
  });
});

describe('flip 5: real LCP, non-blocking fonts, cache headers, agentic signals', () => {
  const FONTS = 'https://fonts.googleapis.com/css2?family=Google+Sans+Flex:wght@400;500;600&amp;family=Google+Sans+Code:wght@400;500&amp;display=swap';
  const css = (html) => html.slice(html.indexOf('<style>'), html.indexOf('</style>'));

  test('Google Fonts CSS is preloaded and applied on load (media=print → all), with a <noscript> fallback', async () => {
    const html = await (await get('/')).text();
    const raw = html.replace(/&amp;/g, '&');
    const href = FONTS.replace(/&amp;/g, '&');
    expect(raw).toContain(`<link rel="preload" as="style" href="${href}">`);
    expect(raw).toContain(`<link rel="stylesheet" href="${href}" media="print" onload="this.media='all'">`);
    expect(raw).toContain(`<noscript><link rel="stylesheet" href="${href}"></noscript>`);
    // the only media-less (render-blocking) stylesheet link lives inside <noscript>
    const blocking = raw.replace(/<noscript>[\s\S]*?<\/noscript>/g, '').match(/<link rel="stylesheet"(?![^>]*media="print")[^>]*>/g);
    expect(blocking).toBeNull();
    // no parser-blocking external scripts: the client is deferred
    expect(raw).not.toMatch(/<script src=/);
    expect(raw).toMatch(/<script defer src="\/client\.[0-9a-f]{8}\.js"><\/script>/);
  });

  test('SSR hero paints real, visible LCP text before the canvas (never opacity:0 / display:none / 1px)', async () => {
    const html = await (await get('/')).text();
    const sec = html.slice(html.indexOf('<section id="ssr-lcp"'), html.indexOf('</section>', html.indexOf('<section id="ssr-lcp"')));
    expect(sec).toContain('<p class="ssr-title">cosmic</p>');
    expect(sec).toContain('<p class="ssr-tagline">' + CONTENT.hero.tagline + '</p>');
    expect(sec).toContain('aria-hidden="true"'); // the semantic <h1> stays in the ARIA mirror (one h1 per page)
    // painted before (underneath) the canvas, in normal stacking order
    expect(html.indexOf('id="ssr-lcp"')).toBeLessThan(html.indexOf('<canvas id="c"'));
    const c = css(html);
    const rule = c.match(/\.js #ssr-lcp\{[^}]*\}/)[0];
    expect(rule).toContain('display:block');
    expect(rule).toContain('z-index:0');
    expect(rule).not.toMatch(/opacity:0|visibility:hidden|display:none|width:1px|height:1px|clip/);
    expect(c).toMatch(/#ssr-lcp \.ssr-title\{[^}]*font:600 84px\/84px/); // same size as the canvas hero title
    expect(c).toMatch(/#ssr-lcp \.ssr-tagline\{[^}]*color:var\(--mut\)/);
    // the a11y mirror keeps exactly one <h1>, plus <main> and <nav> landmarks
    expect(html.match(/<h1[\s>]/g).length).toBe(1);
    expect(html).toContain('<main id="mirror"');
    expect(html).toMatch(/<nav [^>]*aria-label="Sections"/);
  });

  test('static assets are immutable for a year; the manifest and unversioned files stay short-lived', async () => {
    const year = 'public, max-age=31536000, immutable';
    expect((await get('/favicon.svg')).headers.get('cache-control')).toBe(year);
    for (const icon of ['/icon-180.png', '/icon-192.png', '/icon-512.png', '/icon-maskable-512.png']) expect((await get(icon)).headers.get('cache-control')).toBe(year);
    expect((await get('/manifest.webmanifest')).headers.get('cache-control')).toBe('public, max-age=300');
    const html = await (await get('/')).text();
    const path = html.match(/\/client\.[0-9a-f]{8}\.js/)[0];
    const res = await get(path);
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('javascript');
    expect(res.headers.get('cache-control')).toBe(year);
    const js = await res.text();
    expect(() => new Function(js)).not.toThrow();
    // the hash is content-addressed; /client.js is the short-cache alias
    const alias = await get('/client.js');
    expect(alias.headers.get('cache-control')).toBe('public, max-age=300');
    expect(await alias.text()).toBe(js);
    expect((await get('/client.00000000.js')).status).toBe(404);
  });

  test('agentic browsing: llms.txt alternate link, AI agents allowed in robots.txt, WebMCP registration', async () => {
    const html = await (await get('/')).text();
    expect(html).toContain('<link rel="alternate" type="text/plain" href="/llms.txt" title="llms.txt">');
    expect(html).toContain('<link rel="alternate" type="application/json" href="/status.json" title="status.json">');
    const robots = await (await get('/robots.txt')).text();
    for (const bot of ['GPTBot', 'ClaudeBot', 'Claude-User', 'PerplexityBot', 'Google-Extended', 'OAI-SearchBot']) expect(robots).toContain('User-agent: ' + bot);
    expect(robots).not.toMatch(/Disallow:\s*\//);
    expect(robots).toContain('/llms.txt');
    expect(CLIENT_SRC).toContain('navigator.modelContext');
    expect(CLIENT_SRC).toContain('mc.provideContext(');
    expect(CLIENT_SRC).toContain('mc.registerTool(t)');
  });
});

describe('flip 6: 1:1 native text selection over canvas text', () => {
  test('the page ships a transparent-ink, user-selectable DOM layer above the canvas', async () => {
    const html = await (await get('/')).text();
    expect(html).toContain('<div id="sel-layer" aria-hidden="true"></div>');
    expect(html.indexOf('<canvas id="c"')).toBeLessThan(html.indexOf('id="sel-layer"'));
    const c = html.slice(html.indexOf('<style>'), html.indexOf('</style>'));
    const base = c.match(/#sel-layer \.sel\{[^}]*\}/)[0];
    for (const d of ['color:transparent', '-webkit-text-fill-color:transparent', '-webkit-user-select:text', 'user-select:text', 'cursor:text', 'pointer-events:none', 'white-space:pre']) expect(base).toContain(d);
    expect(c).toContain('#sel-layer.live .sel{pointer-events:auto}');
    expect(c).toContain('#sel-layer ::selection{background:rgba(243,128,32,0.35)');
    // absolute in document coordinates: scrolls natively in lockstep with the page, above the canvas
    expect(c).toMatch(/\.js #sel-layer\{[^}]*position:absolute[^}]*z-index:1/);
    expect(c).toMatch(/#sel-layer \.sel-code\{[^}]*overflow:auto/);
  });

  test('prose twins reuse the exact canvas font, line-height, tracking and line breaks', () => {
    expect(CLIENT_SRC).toContain("sel: typeof str === 'function' ? null : { kind: 'prose', f, lh, track: o.track || '', get }");
    expect(CLIENT_SRC).toContain("el.style.font = s.f; el.style.lineHeight = s.lh + 'px'; if (s.track) el.style.letterSpacing = s.track;");
    expect(CLIENT_SRC).toContain('drawTextWrap(ctx, s.get(), 0, 0, r.w, s.lh, { draw: false }).lines');
    // the twin is positioned on the very layout rect the canvas paints into
    expect(CLIENT_SRC).toContain("selBlock('sel-prose', r.x, r.y, r.w, r.h)");
  });

  test('wrapped lines keep the wrap-eaten space, so Range text / copy rejoins exactly like native prose', () => {
    const ctx = fakeCtx();
    const text = CONTENT.hero.tagline;
    for (const w of [120, 200, 333, 556, 900]) {
      const { lines } = drawTextWrap(ctx, text, 0, 0, w, 20, { draw: false });
      const twin = lines.map((l, i) => l + (i < lines.length - 1 ? ' ' : ''));
      expect(twin.join('')).toBe(text.split(/\s+/).join(' '));
      for (const l of twin) expect(l.length).toBeGreaterThan(0);
    }
  });

  test('code twins are native scrollers driving the canvas inner scroll; reflow holds width while hovered/selected', () => {
    expect(CLIENT_SRC).toContain("sel: { kind: 'code', id, lh, getSrc }");
    expect(CLIENT_SRC).toContain('cv.sy = el.scrollTop; cv.sx = el.scrollLeft;');
    expect(CLIENT_SRC).toContain("pre.style.padding = '0 ' + pad + 'px ' + pad + 'px ' + (pad - 1) + 'px'"); // drawCode text origin = gutter + pad
    expect(CLIENT_SRC).toContain('const gw = Math.ceil(cw * Math.max(2, String(n).length) + pad * 2);'); // same gutter formula as drawCode
    expect(CLIENT_SRC).toContain("selTag({ kind: 'reflow' }, mod(");
    expect(CLIENT_SRC).toContain('if (!RF.hold) RF.ph += st.dt * 0.55;');
    expect(CLIENT_SRC).toContain("if (run.st === 'code') sp.style.padding = '0 5px';");
  });

  test('gestures gate hit-testing; copy uses Range text; the layer syncs every frame after the canvas paints', () => {
    expect(CLIENT_SRC).toMatch(/const busy = !SEL\.down && !!\(pan \|\| pinch \|\| cvDrag \|\| PT\.drag \|\| PT\.pinch \|\| S\.dragging \|\| TOUCH\.size > 1 \|\| PT\.touches\.size > 1 \|\| morphing\)/);
    expect(CLIENT_SRC).toContain("SEL.layer.classList.toggle('live', SEL.live)");
    expect(CLIENT_SRC).toMatch(/portalSync\(\);\n\s+e3Sync\(\);\n\s+selSync\(\);/);
    expect(CLIENT_SRC).toContain("document.addEventListener('copy'");
    expect(CLIENT_SRC).toContain("e.clipboardData.setData('text/plain', parts.join('\\n'))");
    expect(CLIENT_SRC).toContain('if (SEL.layout !== S.layout && !SEL.down) selBuild();');
    expect(CLIENT_SRC).toContain("document.fonts.addEventListener('loadingdone'");
    expect(CLIENT_SRC).toContain('get selection()');
  });
});

// ---------- BENCH + KITCHEN SINK (inline on the one homepage) ----------
// ---------------------------------------------------------------- one page, 100% cosmic dogfood ----------------------------------------------------------------
import { REDIRECTS, PAGE_ROUTES, SECTIONS as HOME_SECTIONS, SLIDE_MOVEMENTS, clientScript } from '../src/index.js';
import { createField, fieldStep, mat4Persp, mat4LookAt, mat4Mul, projectPoint, e3dView, gl3dCreate, E3D_CONFIG, E3D_CAMS, E3D_LIB, E3D_MODES } from '../src/engine3d.js';

const bodyOf = (html) => html.slice(html.indexOf('<body'), html.indexOf('</body>'));
// everything in <body> that is not the sr-only ARIA mirror, the SSR LCP twin or a script
const visibleDom = (html) => bodyOf(html).replace(/<main id="mirror"[\s\S]*?<\/main>/, '').replace(/<section id="ssr-lcp"[\s\S]*?<\/section>/, '').replace(/<script[\s\S]*?<\/script>/g, '').replace(/<noscript>[\s\S]*?<\/noscript>/g, '');

describe('one page: old standalone routes are clean 301s to canvas sections', () => {
  test('/bench, /kitchen-sink, /3d, /eval 301 to /#slides, /#sink, /#3d, /#eval', async () => {
    expect(REDIRECTS).toEqual({ '/bench': '/#slides', '/kitchen-sink': '/#sink', '/3d': '/#3d', '/eval': '/#eval' });
    for (const [from, to] of Object.entries(REDIRECTS)) {
      const r = await get(from, { redirect: 'manual' });
      expect(r.status).toBe(301);
      expect(r.headers.get('location')).toBe(to);
      expect(r.headers.get('cache-control')).toMatch(/max-age=\d+/);
    }
  });
  test('redirects preserve the query string ahead of the fragment', async () => {
    expect((await get('/bench?autorun=1')).headers.get('location')).toBe('/?autorun=1#slides');
    expect((await get('/3d?mode=sdf')).headers.get('location')).toBe('/?mode=sdf#3d');
  });
  test('every redirect target is a cosmic canvas section', () => {
    for (const to of Object.values(REDIRECTS)) expect(HOME_SECTIONS).toContain(to.split('#')[1]);
  });
  test('the old showcase bundle is gone', async () => {
    expect((await get('/showcase.js')).status).toBe(404);
    const html = await (await get('/')).text();
    expect(html).not.toMatch(/showcase\.[0-9a-f]{8}\.js/);
    expect(html).not.toContain('__cosmicShowcase');
  });
});

describe('100% dogfood: / has zero visible HTML showcase chrome', () => {
  test('no #showcase sections, cards, headings, buttons or tables outside the sr-only mirror', async () => {
    const html = await (await get('/')).text();
    for (const n of ['id="showcase', 'data-showcase=', 'class="showcase', 'id="bench-run"', 'id="stage3d"', 'id="hud3d"', 'id="tbl-canvas"', 'class="modes3d"', 'class="grid2"']) expect(html).not.toContain(n);
    const vis = visibleDom(html);
    expect(vis).not.toMatch(/<(h[1-6]|button|table|section|article|form|ul|ol)[\s>]/);
    expect(vis).not.toMatch(/class="[^"]*\bcard\b/);
    // what is left is the canvas, its layers and the portals that track solveLayout() rects
    const ids = [...vis.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
    expect(ids).toEqual(['c', 'sel-layer', 'spacer', 'f-name', 'f-message', 'safe', 'gl3d-portal', 'portal-clip', 'portal', 'portal-frame']);
    expect(vis.indexOf('id="gl3d-portal"')).toBeGreaterThan(vis.indexOf('id="spacer"'));
  });
  test('the WebGL2 viewport is the only new DOM node: hidden until positioned, translate3d over its rect', async () => {
    const html = await (await get('/')).text();
    expect(html).toContain('<canvas id="gl3d-portal" aria-hidden="true"></canvas>');
    expect(html).toMatch(/#gl3d-portal\{display:none\}/);
    expect(html).toMatch(/\.js #gl3d-portal\{display:block;position:fixed;[^}]*visibility:hidden;transform:translate3d\(-9999px,0,0\)/);
    expect(CLIENT_SRC).toContain("const tf = 'translate3d(' + b.x.toFixed(2) + 'px,' + by.toFixed(2) + 'px,0)';");
    expect(CLIENT_SRC).toContain("if (!vis) { if (E3.vis) { glPortal.style.visibility = 'hidden'; E3.vis = false; } return; }");
    // synced in the same frame as the iframe portal, right after the canvas paint
    expect(CLIENT_SRC).toMatch(/portalSync\(\);\s*e3Sync\(\);\s*selSync\(\);/);
  });
  test('the ARIA mirror and noscript fallback cover SLIDES and 3D without visible chrome', async () => {
    const html = await (await get('/')).text();
    for (const n of ['id="s-slides"', 'id="s-3d"', 'data-module="slides"', 'data-module="e3d"', 'Brooklyn Subway Mosaic', 'Obsidian Monolith', 'Velvet Parallax', 'SDF RAYMARCH', 'href="#slides"', 'href="#3d"', 'href="#sink"']) expect(html).toContain(n);
    expect(html.indexOf('id="s-slides"')).toBeGreaterThan(html.indexOf('<main id="mirror"'));
    expect(html.indexOf('id="s-3d"')).toBeLessThan(html.indexOf('</main>'));
  });
  test('status + llms.txt describe the dogfood page', async () => {
    const st = await (await get('/status.json')).json();
    expect(st.dogfood).toMatchObject({ canvas: '#c', htmlShowcase: false, sections: HOME_SECTIONS });
    expect(st.slides).toMatchObject({ url: 'https://cosmic.customer0.dev/#slides', movements: ['monolith', 'velvet', 'subway'], period: 6.5, shards: { monolith: 4500, velvet: 2400, subway: 6000 } });
    expect(st.engine3d).toMatchObject({ url: 'https://cosmic.customer0.dev/#3d', viewport: '#gl3d-portal', instances: 50000, tris: 600000, drawCalls: 1 });
    expect(st.bench).toBeUndefined(); expect(st.kitchenSink).toBeUndefined(); expect(st.showcase).toBeUndefined();
    const llms = await (await get('/llms.txt')).text();
    for (const n of ['100% cosmic dogfood', '/bench → /#slides', '/3d → /#3d', 'SLIDES section', '3D section', 'drawElementsInstanced', '600,000', 'gl3d-portal', 'START · DEMO · DOCS · SINK · BOARD · EVAL · SLIDES · 3D · COST', 'COST section']) expect(llms).toContain(n);
    expect(llms).not.toContain('showcase');
  });
});

describe('nav: 9 pure cosmic canvas tabs', () => {
  test('START → COST in SECTIONS (client + worker), all smooth-scroll in-page', async () => {
    expect(HOME_SECTIONS).toEqual(['start', 'demo', 'docs', 'sink', 'board', 'eval', 'slides', '3d', 'cost']);
    expect(CLIENT_SRC).toContain("const SECTIONS = ['start', 'demo', 'docs', 'sink', 'board', 'eval', 'slides', '3d', 'cost'];");
    expect(CLIENT_SRC).toContain('const tabs = SECTIONS.map((s) => ({');
    expect(CLIENT_SRC).toContain("onTap: () => navigate(s),");
    expect(CLIENT_SRC).not.toMatch(/LINKS = \{|#showcase-/);
    expect(CLIENT_SRC).toContain("const h = id === 'start' ? '' : '#' + id;");
    // legacy #showcase-* links land on their canvas successors
    expect(CLIENT_SRC).toContain("const ALIAS = { hero: 'start', 'showcase-bench': 'slides', 'showcase-kit': 'sink', 'showcase-3d': '3d' };");
    expect(SCENE.byTool.cosmic_navigate.properties.section.enum).toEqual(HOME_SECTIONS);
    const html = await (await get('/')).text();
    for (const s of HOME_SECTIONS) expect(html).toContain(`data-arg="${s}"${s === 'start' ? ' aria-current="true"' : ''}>${s.toUpperCase()}</button>`);
    expect(html).not.toMatch(/>\s*HERO\s*<\/(button|a)>/);
  });
  test('SLIDES and 3D are solveLayout() sections in buildLayout()', () => {
    expect(CLIENT_SRC).toContain('nav, hero, demo, docs, sink, board, buildEval(W, small), buildSlides(W, small), build3D(W, small), buildCost(W, small), footer);');
    expect(CLIENT_SRC).toContain("return col({ id: 'slides', gap: 24 },");
    expect(CLIENT_SRC).toContain("return col({ id: '3d', gap: 24 },");
    expect(CLIENT_SRC).toContain("heading('07', 'slides', C.slides.title, C.slides.body)");
    expect(CLIENT_SRC).toContain("heading('08', '3d', C.e3d.title, C.e3d.body)");
  });
});

describe('SLIDES: zero-text 3-movement benchmark slideshow on <canvas id="c">', () => {
  test('three movements, 6.5 s cycle, exact shard counts and Brooklyn palette', () => {
    expect(SLIDE_MOVEMENTS).toEqual(['monolith', 'velvet', 'subway']);
    expect(CONTENT.slides.period).toBe(6.5);
    expect(CLIENT_SRC).toContain('const SL_N = { monolith: 4500, velvet: 2400, subway: 6000 };');
    expect(CLIENT_SRC).toMatch(/for \(let i = 0; i < 4500; i\+\+\)/);
    expect(CLIENT_SRC).toMatch(/for \(let i = 0; i < 2400; i\+\+\)/);
    expect(CLIENT_SRC).toMatch(/for \(let i = 0; i < 6000; i\+\+\)/);
    for (const c of ['#F6F2EB', '#784D2D', '#C25338', '#DDA126', '#4E6347', '#4C7285', '#1E3A5F']) expect(CLIENT_SRC).toContain("'" + c + "'");
    expect(CLIENT_SRC).toContain('// three concentric segmented ember rings');
    expect(CLIENT_SRC).toContain('// 8-point crown above the apex');
    expect(CLIENT_SRC).toContain('// five iridescent silk ribbons');
    expect(CLIENT_SRC).toContain('// four pure geometric level-up bars');
    expect(CLIENT_SRC).toContain('// six pulsing blank MTA route circles');
  });
  test('zero text inside the stage: no fillText / drawTextWrap in any movement or the pips', () => {
    const a = CLIENT_SRC.indexOf('function slMonolith('), b = CLIENT_SRC.indexOf('const inSlides =');
    expect(a).toBeGreaterThan(0); expect(b).toBeGreaterThan(a);
    const stage = CLIENT_SRC.slice(a, b);
    expect(stage).not.toMatch(/fillText|strokeText|drawTextWrap|drawRich|text\(/);
    expect(stage).toContain('function drawPips(r)');
    expect(stage).toContain('if (SL.k >= SL.period) slideGo((SL.i + 1) % 3);');
  });
  test('the stage is a live leaf (animates only while its rect is on screen), tappable pips + hold-to-boost', () => {
    expect(CLIENT_SRC).toContain("{ id: 'slides-stage', h: small ? 300 : 460, live: true, onTap: tapSlides, draw: drawSlides }");
    expect(CLIENT_SRC).toContain('if (Math.hypot(px - q.x, py - q.y) < 16) { slideGo(i);');
    expect(CLIENT_SRC).toContain('if (inSlides(x, y)) { SL.hold = true;');
    expect(SCENE.byTool.cosmic_slide_go.properties.movement.enum).toEqual(['monolith', 'velvet', 'subway']);
  });
});

describe('3D: 50,000-instance WebGL2 engine, chrome painted by cosmic', () => {
  test('heading, 6 mode tabs, AGENT ORBIT and the profiler are cosmic button()/card()/row() leaves', () => {
    expect(CLIENT_SRC).toContain("const tab = (m) => button('e3-mode-' + m, E3C.labels[m],");
    expect(CLIENT_SRC).toContain("button('e3-orbit', 'AGENT ORBIT',");
    for (const l of ['DRAW CALLS', 'INSTANCES', 'TRIS', 'STEP ms', 'FPS']) expect(CLIENT_SRC).toContain("['" + l + "',");
    expect(CLIENT_SRC).toContain("M.e3d.tag(col({ id: 'e3-wall', gap: 12, pad: small ? 10 : 16, draw: (r) => card(r) },");
    expect(CLIENT_SRC).toContain("{ id: 'e3-stage', h: small ? 340 : 520, live: true, draw: drawE3Stage }");
    expect(E3D_CONFIG.labels).toEqual({ grid: '2D GRID', terrain: 'TERRAIN', galaxy: 'GALAXY', boids: 'BOIDS 3D', cockpit: 'COCKPIT', sdf: 'SDF RAYMARCH' });
    expect(CONTENT.e3d.cams).toEqual(E3D_CAMS);
    for (const t of ['cosmic_e3d_mode', 'cosmic_e3d_orbit', 'cosmic_e3d_stats']) expect(SCENE.byTool[t]).toBeTruthy();
    expect(SCENE.byTool.cosmic_e3d_mode.properties.mode.enum).toEqual(E3D_MODES);
  });
  test('the client bundle inlines the engine (pure math + gl3dCreate) and parses', async () => {
    const res = await get('/');
    const js = await pageWithClient(res);
    for (const n of Object.keys(E3D_LIB)) expect(js).toContain('var ' + n + ' = (');
    expect(js).toContain('gl.drawElementsInstanced(gl.TRIANGLES, CFG.indicesPerInstance, gl.UNSIGNED_SHORT, 0, N)');
    expect(js).not.toContain('engine3dMain');
    expect(() => new Function(clientScript())).not.toThrow();
  });
  test('gl3dCreate is self-contained: helpers only via L', () => {
    const body = (f) => { const t = f.toString(); return t.slice(t.indexOf('{')); };
    const src = body(gl3dCreate) + body(e3dView);
    expect(src).not.toMatch(/(^|[^.\w])(createField|fieldStep|mat4Persp|mat4LookAt|mat4Mul|e3dView)\(/);
  });
  test('no WebGL2 → ok: false with a reason (client falls back to Canvas2D)', () => {
    const E = gl3dCreate({ getContext: () => null }, E3D_LIB, E3D_CONFIG);
    expect(E.ok).toBe(false); expect(E.reason).toMatch(/WebGL2/); expect(E.frame({})).toBe(false);
    expect(CLIENT_SRC).toContain('if (!ok) e3Fallback(r, dt);');
    expect(CLIENT_SRC).toContain("/[?&]webgl=0/.test(location.search)");
  });
  test('with a WebGL2 mock: exactly one instanced draw of 50,000 cubes, or one SDF fullscreen triangle', () => {
    const calls = [];
    const gl = new Proxy({ getShaderParameter: () => true, getProgramParameter: () => true, getParameter: () => 'mock gpu', getExtension: () => null, isContextLost: () => false, getUniformLocation: (p, n) => n },
      { get: (t, k) => (k in t ? t[k] : typeof k === 'string' && /^[A-Z_0-9]+$/.test(k) ? k : (...a) => { calls.push([k, ...a]); return {}; }) });
    const cv = { width: 0, height: 0, getContext: (k) => (k === 'webgl2' ? gl : null), addEventListener() {} };
    const E = gl3dCreate(cv, E3D_LIB, E3D_CONFIG);
    expect(E.ok).toBe(true); expect(E.gpu).toBe('mock gpu');
    calls.length = 0;
    expect(E.frame({ mode: 'galaxy', yaw: 0.4, pitch: 0.75, dist: 200, t: 1, dt: 1 / 60, w: 800, h: 500, dpr: 2 })).toBe(true);
    const draws = calls.filter((c) => /^draw/.test(c[0]));
    expect(draws).toEqual([['drawElementsInstanced', 'TRIANGLES', 36, 'UNSIGNED_SHORT', 0, 50000]]);
    expect(E).toMatchObject({ drawCalls: 1, instances: 50000, tris: 600000 });
    expect(cv.width).toBe(1600); expect(cv.height).toBe(1000);
    calls.length = 0;
    E.frame({ mode: 'sdf', yaw: 0.8, pitch: 0.32, dist: 4.6, t: 1, dt: 1 / 60, w: 800, h: 500, dpr: 2 });
    expect(calls.filter((c) => /^draw/.test(c[0]))).toEqual([['drawArrays', 'TRIANGLES', 0, 3]]);
    expect(E.drawCalls).toBe(1);
  });
  test('engine warms one viewport early and only renders while the stage rect is visible', () => {
    expect(CLIENT_SRC).toContain("const lr = S.layout.byId['e3-stage']; if (lr && lr.y - S.scrollY < st.h * 1.5");
    expect(CLIENT_SRC).toContain('const vis = b.on && E3.drew === \'gl\' && by + b.h > 0 && by < S.viewH;');
  });
});

describe('3d engine core (pure SoA + matrices)', () => {
  test('50,000 instances × 12 tris = 600,000 triangles, in flat Float32Array buffers', () => {
    expect(E3D_CONFIG.instances * E3D_CONFIG.trisPerInstance).toBe(600000);
    const f = createField(E3D_CONFIG.instances);
    for (const k of ['x', 'y', 'z', 'vx', 'vy', 'vz', 's', 'hue']) { expect(f[k]).toBeInstanceOf(Float32Array); expect(f[k].length).toBe(50000); }
    expect(f.inst.length).toBe(200000);
  });
  test('every instanced mode steps to finite positions without allocating new buffers', () => {
    const f = createField(5000); const inst = f.inst;
    for (const m of ['grid', 'terrain', 'galaxy', 'boids', 'cockpit']) {
      for (let k = 0; k < 20; k++) fieldStep(f, m, k / 60, 1 / 60);
      expect(f.inst).toBe(inst);
      for (let i = 0; i < inst.length; i++) if (!Number.isFinite(inst[i])) throw new Error(m + ' non-finite at ' + i);
      for (let i = 0; i < f.n; i++) if (f.hue[i] < 0 || f.hue[i] > 1) throw new Error(m + ' hue out of range');
    }
  });
  test('MVP projects the look-at target to screen centre', () => {
    const m = mat4Mul(mat4Persp(0.9, 2, 0.5, 2000), mat4LookAt([0, 50, 100], [0, 0, 0], [0, 1, 0]));
    const p = projectPoint(m, [0, 0, 0], 1000, 500);
    expect(p.visible).toBe(true); expect(Math.abs(p.x - 500)).toBeLessThan(1e-3); expect(Math.abs(p.y - 250)).toBeLessThan(1e-3);
    expect(projectPoint(m, [0, 100, 300], 1000, 500).visible).toBe(false);
  });
  test('e3dView: orbit cameras look at the origin for every mode', () => {
    for (const m of E3D_MODES) {
      const c = E3D_CAMS[m], V = e3dView(m, { yaw: c[0], pitch: c[1], dist: c[2] }, 0, 1.6, E3D_LIB);
      expect(V.mvp.length).toBe(16);
      for (const v of V.mvp) expect(Number.isFinite(v)).toBe(true);
      if (m !== 'cockpit' && m !== 'sdf') { const p = projectPoint(V.mvp, [0, 0, 0], 1600, 1000); expect(Math.abs(p.x - 800)).toBeLessThan(1e-2); expect(Math.abs(p.y - 500)).toBeLessThan(1e-2); }
    }
  });
});

describe('layout footguns + live diagnostics', () => {
  const ROUTES = ['/']; // the one and only page
  const styleOf = (html) => (html.match(/<style>([\s\S]*?)<\/style>/) || [])[1] || '';
  test('every page stylesheet makes [hidden] win and clips horizontal overflow', async () => {
    for (const r of ROUTES) {
      const css = styleOf(await (await get(r)).text());
      expect(css).toContain('[hidden]{display:none!important}');
      expect(css).toContain('html,body{overflow-x:clip}');
      expect(css).toMatch(/@media \(pointer:coarse\),\(max-width:820px\)\{input,select,textarea\{font-size:16px!important\}\}/);
    }
  });
  test('every page installs window.__cosmicDiag and the ?debug=1 badge in <head>', async () => {
    for (const r of ROUTES) {
      const html = await (await get(r)).text();
      const head = html.slice(0, html.indexOf('</head>'));
      expect(head).toContain('window.__cosmicDiag = diag');
      expect(head).toContain('cosmic-diag');
      expect(head).toMatch(/debug=1/);
    }
  });
  test('diag script is self-contained, parses, and is idempotent', async () => {
    const { DIAG_SCRIPT, diagMain } = await import('../src/diag.js');
    const js = DIAG_SCRIPT.replace(/^<script>/, '').replace(/<\/script>$/, '');
    expect(() => new Function(js)).not.toThrow();
    const win = { __cosmicDiag: () => 'existing' };
    globalThis.window = win; diagMain(); expect(win.__cosmicDiag()).toBe('existing'); delete globalThis.window;
  });
  test('homepage: canvas layers keep native vertical scroll; the focused ARIA mirror floats above everything', async () => {
    const html = await (await get('/')).text();
    expect(html).toMatch(/\.js #c\{[^}]*touch-action:pan-y/);
    expect(html).toMatch(/\.js #gl3d-portal\{[^}]*touch-action:pan-y/);
    expect(html).toMatch(/\.js #mirror:focus-within\{[^}]*z-index:10\}/);
    expect(html).not.toContain('in-showcase');
  });
  test('__cosmicDiag reports visible HTML chrome (dogfood gate) and still exempts the mirror + SSR LCP', async () => {
    const DS = readFileSync(new URL('../src/diag.js', import.meta.url), 'utf8');
    expect(DS).toContain('htmlChrome');
    expect(DS).toContain("el.closest('#mirror,#ssr-lcp,#cosmic-diag')");
    expect(DS).toContain('htmlChrome.length === 0');
    expect(DS).not.toContain('__cosmicShowcase');
  });
  test('package.json wires the real-Chrome e2e geometry gate', () => {
    expect(pkg.scripts['test:e2e']).toContain('test/e2e.mjs');
  });
});

// ---------------------------------------------------------------------------------------------------------
// MCP server (Streamable HTTP) + MCP Apps ui://cosmic/app
import vm from 'node:vm';
import { normalizeSpec, appMain, appHTML, MCP_UI_URI, MCP_UI_MIME, DEFAULT_SPEC, callEmitEvent, checkWebhookUrl, isPrivateHost, parseEventHosts, handleMcp } from '../src/mcp.js';

const mcp = async (body, headers) => {
  const res = await worker.fetch(new Request(ORIGIN + '/mcp', { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', ...(headers || {}) }, body: typeof body === 'string' ? body : JSON.stringify(body) }));
  return { res, json: res.status === 200 ? await res.json() : null };
};
const appScript = (html) => {
  const m = html.match(/<script>([\s\S]*?)<\/script>/);
  if (!m) throw new Error('no inline script in ui://cosmic/app');
  return m[1];
};
// Minimal WebGL2 stand-in: every call is recorded; compile/link succeed. Enough to drive the scene3d GL path under node:vm.
function fakeGL(fake) {
  const consts = { COMPILE_STATUS: 1, LINK_STATUS: 2, VERTEX_SHADER: 3, FRAGMENT_SHADER: 4, ARRAY_BUFFER: 5, STATIC_DRAW: 6, DYNAMIC_DRAW: 7, FLOAT: 8, COLOR_BUFFER_BIT: 16, DEPTH_BUFFER_BIT: 32, DEPTH_TEST: 9, BLEND: 10, ONE: 11, POINTS: 0, TRIANGLES: 4 };
  return new Proxy(consts, {
    get: (t, k) => (k in t ? t[k] : k === 'getShaderParameter' || k === 'getProgramParameter' ? () => true : k === 'getExtension' ? () => null : (...a) => { fake.glCalls.push([k, a.length ? (typeof a[0] === 'string' ? a[0].slice(0, 40) : a[0]) : null]); return {}; }),
  });
}
// Minimal browser for running the ui://cosmic/app script under node:vm: fake canvas 2D ctx + postMessage host.
function fakeBrowser() {
  const listeners = {}; const canvasL = {}; const posted = []; let rafQ = [];
  const ctx = new Proxy({ measureText: (s) => ({ width: String(s).length * 7 }) }, {
    get: (t, k) => (k in t ? t[k] : () => {}), set: (t, k, v) => { t[k] = v; return true; },
  });
  const canvas = { width: 0, height: 0, style: {}, getContext: () => ctx, addEventListener: (n, f) => { canvasL[n] = f; }, getBoundingClientRect: () => ({ left: 0, top: 0 }), setPointerCapture() {} };
  const sr = { textContent: '' };
  const parent = { postMessage: (m) => posted.push(JSON.parse(JSON.stringify(m))) };
  const elements = [];
  const body = { children: elements, appendChild: (el) => { elements.push(el); el.parentNode = body; return el; }, removeChild: (el) => { const i = elements.indexOf(el); if (i >= 0) elements.splice(i, 1); el.parentNode = null; return el; } };
  const document = { hidden: false, activeElement: null, body, documentElement: { clientWidth: 640, setAttribute() {} }, getElementById: (id) => (id === 'c' ? canvas : id === 'sr' ? sr : null), addEventListener() {} };
  const mkEl = (tag) => {
    const l = {}; const attrs = {};
    const el = { tagName: tag.toUpperCase(), style: {}, attrs, value: '', width: 300, height: 150, className: '', listeners: l,
      setAttribute: (k, v) => { attrs[k] = String(v); }, addEventListener: (n, f) => { l[n] = f; },
      focus() { document.activeElement = el; }, blur() { if (document.activeElement === el) { document.activeElement = null; l.blur && l.blur({}); } },
      fire: (n, ev) => l[n] && l[n](ev || {}), setPointerCapture() {},
      getContext: (kind) => (kind === 'webgl2' && fake.webgl ? fakeGL(fake) : null) };
    return el;
  };
  const fake = { webgl: false, glCalls: [] };
  document.createElement = (tag) => mkEl(tag);
  const window = { parent, devicePixelRatio: 2, innerWidth: 640, addEventListener: (n, f) => { listeners[n] = f; } };
  const sandbox = { window, document, performance: { now: () => Date.now() }, requestAnimationFrame: (f) => { rafQ.push(f); return rafQ.length; }, setTimeout, clearTimeout, Promise, JSON, Math, Number, String, Object, Array, Float32Array, isFinite };
  return {
    sandbox, posted, canvas, sr, elements, document, fake,
    send: (data) => listeners.message({ data }),
    tick: (n) => { for (let i = 0; i < (n || 1); i++) { const q = rafQ; rafQ = []; q.forEach((f) => f(Date.now())); } },
    pending: () => rafQ.length,
    pointer: (type, x, y, extra) => canvasL[type]({ clientX: x, clientY: y, pointerId: 1, pointerType: 'mouse', preventDefault() {}, ...(extra || {}) }),
    canvasEvent: (type, ev) => canvasL[type](ev),
  };
}

describe('MCP server (Streamable HTTP) + MCP Apps ui://cosmic/app', () => {
  test('initialize advertises tools, resources and the MCP Apps UI extension', async () => {
    const { res, json } = await mcp({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 't', version: '1' } } });
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('application/json');
    expect(res.headers.get('access-control-allow-origin')).toBe('*');
    expect(json.jsonrpc).toBe('2.0');
    expect(json.id).toBe(1);
    expect(json.result.protocolVersion).toBe('2025-03-26');
    expect(json.result.capabilities).toMatchObject({ tools: {}, resources: {}, extensions: { 'io.modelcontextprotocol/ui': { mimeTypes: ['text/html;profile=mcp-app'] } } });
    expect(json.result.serverInfo).toEqual({ name: 'cosmic', version: '0.1.0' });
    const v = await mcp({ jsonrpc: '2.0', id: 2, method: 'initialize', params: { protocolVersion: '2025-06-18' } });
    expect(v.json.result.protocolVersion).toBe('2025-06-18');
    const u = await mcp({ jsonrpc: '2.0', id: 3, method: 'initialize', params: { protocolVersion: '1999-01-01' } });
    expect(u.json.result.protocolVersion).toBe('2025-03-26');
  });

  test('notifications are acked 202 with an empty body; ping returns {}', async () => {
    const n = await mcp({ jsonrpc: '2.0', method: 'notifications/initialized' });
    expect(n.res.status).toBe(202);
    expect(await n.res.text()).toBe('');
    const p = await mcp({ jsonrpc: '2.0', id: 'p', method: 'ping' });
    expect(p.json).toEqual({ jsonrpc: '2.0', id: 'p', result: {} });
  });

  test('tools/list exposes cosmic_render with a JSON Schema and MCP Apps _meta', async () => {
    const { json } = await mcp({ jsonrpc: '2.0', id: 4, method: 'tools/list' });
    expect(json.result.tools.map((x) => x.name)).toEqual(['cosmic_render', 'cosmic_emit_event']);
    const t = json.result.tools[0];
    expect(t.name).toBe('cosmic_render');
    expect(t._meta.ui.resourceUri).toBe('ui://cosmic/app');
    expect(t._meta['ui/resourceUri']).toBe('ui://cosmic/app');
    const s = t.inputSchema;
    expect(s.type).toBe('object');
    expect(s.properties.title.type).toBe('string');
    expect(s.properties.theme.enum).toEqual(['dark', 'light']);
    expect(s.properties.height.type).toBe('number');
    expect(s.properties.spec.properties.type.enum).toEqual(['col', 'row', 'heading', 'text', 'metric', 'sparkline', 'slider', 'button', 'swarm', 'field', 'table', 'scene3d']);
    expect(s.properties.spec.properties.mode.enum).toEqual(['galaxy', 'terrain', 'boids', 'sdf']);
    expect(Object.keys(s.properties.spec.properties.event.properties)).toEqual(['webhookUrl', 'eventType', 'tool', 'args', 'message']);
    const e = json.result.tools[1];
    expect(e.inputSchema.required).toEqual(['webhookUrl', 'eventType', 'payload']);
    expect(Object.keys(e.inputSchema.properties)).toEqual(['webhookUrl', 'eventType', 'payload', 'secret']);
    expect(e.annotations.openWorldHint).toBe(true);
    expect(e._meta.ui.visibility).toEqual(['model', 'app']);
    expect(s.required).toBeUndefined();
  });

  test('tools/call cosmic_render normalizes the spec and returns structuredContent + ui meta', async () => {
    const spec = { type: 'row', children: [{ type: 'metric', label: 'RPS', value: 12000, delta: 3 }, { type: 'slider', id: 'rate', min: 0, max: 10, value: 99 }, { type: 'button', label: 'Go' }] };
    const { json } = await mcp({ jsonrpc: '2.0', id: 5, method: 'tools/call', params: { name: 'cosmic_render', arguments: { title: 'Hi', theme: 'light', height: 320, spec } } });
    const r = json.result;
    expect(r.isError).toBeUndefined();
    expect(r._meta.ui.resourceUri).toBe('ui://cosmic/app');
    expect(r.content[0].type).toBe('text');
    expect(r.content[0].text).toContain('cosmic_render');
    expect(r.structuredContent).toMatchObject({ title: 'Hi', theme: 'light', height: 320 });
    const sp = r.structuredContent.spec;
    expect(sp).toMatchObject({ type: 'row', gap: 12, stackBelow: 480 });
    expect(sp.children[0]).toMatchObject({ type: 'metric', label: 'RPS', value: '12000', delta: 3 });
    expect(sp.children[1]).toMatchObject({ type: 'slider', id: 'rate', min: 0, max: 10, value: 10 });
    expect(sp.children[2]).toMatchObject({ type: 'button', label: 'Go', variant: 'primary' });
    expect(typeof sp.children[2].id).toBe('string');
    // JSON text fallback carries the same payload
    const txt = r.content[0].text;
    expect(JSON.parse(txt.slice(txt.indexOf('{')))).toEqual(r.structuredContent);
  });

  test('cosmic_render without spec returns the default live telemetry dashboard', async () => {
    const { json } = await mcp({ jsonrpc: '2.0', id: 6, method: 'tools/call', params: { name: 'cosmic_render', arguments: {} } });
    const sc = json.result.structuredContent;
    expect(sc.theme).toBe('dark');
    expect(sc.title).toBe('cosmic live telemetry');
    expect(sc.spec).toEqual(normalizeSpec(DEFAULT_SPEC));
    const types = JSON.stringify(sc.spec);
    for (const t of ['metric', 'sparkline', 'swarm', 'slider', 'button']) expect(types).toContain(`"type":"${t}"`);
  });

  test('invalid specs are tool errors; unknown tools / methods are JSON-RPC errors', async () => {
    const bad = await mcp({ jsonrpc: '2.0', id: 7, method: 'tools/call', params: { name: 'cosmic_render', arguments: { spec: { type: 'col', children: [{ type: 'marquee' }] } } } });
    expect(bad.json.result.isError).toBe(true);
    expect(bad.json.result.content[0].text).toContain('spec.children[0].type');
    expect((await mcp({ jsonrpc: '2.0', id: 8, method: 'tools/call', params: { name: 'nope' } })).json.error.code).toBe(-32602);
    expect((await mcp({ jsonrpc: '2.0', id: 9, method: 'frobnicate' })).json.error.code).toBe(-32601);
    const pe = await mcp('{not json');
    expect(pe.res.status).toBe(400);
    const batch = await mcp([{ jsonrpc: '2.0', id: 'a', method: 'ping' }, { jsonrpc: '2.0', method: 'notifications/initialized' }, { jsonrpc: '2.0', id: 'b', method: 'tools/list' }]);
    expect(batch.json.map((m) => m.id)).toEqual(['a', 'b']);
  });

  test('resources/list lists ui://cosmic/app', async () => {
    const { json } = await mcp({ jsonrpc: '2.0', id: 10, method: 'resources/list' });
    expect(json.result.resources).toEqual([{ uri: 'ui://cosmic/app', name: 'cosmic Gen-UI Runtime', description: 'Zero-dependency cosmic Canvas2D spatial UI renderer for MCP Apps', mimeType: 'text/html;profile=mcp-app' }]);
  });

  test('resources/read ui://cosmic/app returns self-contained HTML whose inline script parses cleanly', async () => {
    const { json } = await mcp({ jsonrpc: '2.0', id: 11, method: 'resources/read', params: { uri: 'ui://cosmic/app' } });
    const c = json.result.contents;
    expect(c.length).toBe(1);
    expect(c[0].uri).toBe(MCP_UI_URI);
    expect(c[0].mimeType).toBe(MCP_UI_MIME);
    const html = c[0].text;
    expect(html.startsWith('<!doctype html>')).toBe(true);
    for (const s of ['function row(', 'function col(', 'function solveLayout(', 'function drawTextWrap(', '#141312', '#faf9f7', '#f38020', 'ui/initialize', 'ui/notifications/tool-input', 'ui/notifications/tool-result', 'ui/notifications/size-changed', 'ui/message', 'my-ax:artifact-submit', 'requestAnimationFrame', '<canvas']) expect(html).toContain(s);
    expect(html).not.toMatch(/<script[^>]+src=|<link[^>]+href=|https?:\/\/(?!www\.w3)/); // zero external dependencies
    const js = appScript(html);
    expect(() => new Function(js)).not.toThrow(); // zero syntax errors
    expect(() => new vm.Script(js)).not.toThrow();
    expect((await mcp({ jsonrpc: '2.0', id: 12, method: 'resources/read', params: { uri: 'ui://other' } })).json.error.code).toBe(-32002);
  });

  test('ui://cosmic/app runtime round-trip: ui/initialize → tool-result → size-changed → button/slider → ui/message', async () => {
    const { json } = await mcp({ jsonrpc: '2.0', id: 13, method: 'resources/read', params: { uri: 'ui://cosmic/app' } });
    const b = fakeBrowser();
    vm.runInNewContext(appScript(json.result.contents[0].text), b.sandbox);
    const init = b.posted.find((m) => m.method === 'ui/initialize');
    expect(init).toBeTruthy();
    expect(init.params.appInfo.name).toBe('cosmic');
    b.send({ jsonrpc: '2.0', id: init.id, result: { protocolVersion: '2025-11-21', hostInfo: { name: 'test-host' }, hostContext: { theme: 'dark' } } });
    await new Promise((r) => setTimeout(r, 5));
    expect(b.posted.some((m) => m.method === 'ui/notifications/initialized')).toBe(true);
    const spec = { type: 'col', children: [{ type: 'heading', text: 'Panel' }, { type: 'button', id: 'go', label: 'Go' }, { type: 'slider', id: 'lvl', label: 'Level', min: 0, max: 100, step: 1, value: 0 }] };
    const call = (await mcp({ jsonrpc: '2.0', id: 14, method: 'tools/call', params: { name: 'cosmic_render', arguments: { title: 'RT', spec } } })).json.result;
    b.send({ jsonrpc: '2.0', method: 'ui/notifications/tool-result', params: call });
    const app = b.sandbox.window.__cosmicApp;
    expect(app.state.source).toBe('tool-result');
    expect(app.state.spec.children[1].id).toBe('go');
    const size = b.posted.filter((m) => m.method === 'ui/notifications/size-changed').pop();
    expect(size.params.width).toBe(640);
    expect(size.params.height).toBe(app.state.h);
    b.tick(2);
    expect(app.state.frames).toBeGreaterThan(0);
    expect(b.pending()).toBe(0); // static spec → idle sleep (no rAF scheduled)
    const lay = app.layout();
    const btn = lay.rects.find((r) => r.id === 'spec.1');
    b.pointer('pointerdown', btn.x + 5, btn.y + 5); b.pointer('pointerup', btn.x + 5, btn.y + 5);
    const sld = lay.rects.find((r) => r.id === 'spec.2');
    b.pointer('pointerdown', sld.x + sld.w - 9, sld.y + 40); b.pointer('pointerup', sld.x + sld.w - 9, sld.y + 40);
    const msgs = b.posted.filter((m) => m.method === 'ui/message');
    expect(msgs.length).toBe(2);
    expect(msgs[0].params).toEqual({ role: 'user', content: [{ type: 'text', text: 'cosmic: tapped Go (go)' }] });
    expect(msgs[1].params.content[0].text).toBe('cosmic: set Level (lvl) to 100');
    expect(b.posted.filter((m) => m.type === 'my-ax:artifact-submit').map((m) => m.value)).toEqual(['cosmic: tapped Go (go)', 'cosmic: set Level (lvl) to 100']);
    // JSON-text-only tool result (no structuredContent) and tool-input are accepted too; animated specs keep the loop alive
    b.send({ jsonrpc: '2.0', method: 'ui/notifications/tool-result', params: { content: [{ type: 'text', text: JSON.stringify({ theme: 'light', spec: { type: 'swarm', count: 50 } }) }] } });
    expect(app.state.theme).toBe('light');
    expect(app.state.spec.type).toBe('swarm');
    b.tick(3);
    expect(b.pending()).toBe(1);
    b.send({ jsonrpc: '2.0', method: 'ui/notifications/tool-input', params: { arguments: { title: 'In', spec: { type: 'text', text: 'hello' } } } });
    expect(app.state.source).toBe('tool-input');
    expect(app.state.title).toBe('In');
  });

  test('GET /mcp is a JSON discovery summary; OPTIONS is a CORS preflight; SSE-only GET is 405', async () => {
    const g = await get('/mcp');
    expect(g.status).toBe(200);
    const d = await g.json();
    expect(d).toMatchObject({ name: 'cosmic', version: '0.1.0', endpoint: 'https://cosmic.customer0.dev/mcp' });
    expect(d.tools[0]).toMatchObject({ name: 'cosmic_render', resourceUri: 'ui://cosmic/app' });
    expect(d.resources[0].uri).toBe('ui://cosmic/app');
    expect(d.examples.initialize).toContain('curl');
    const o = await get('/mcp', { method: 'OPTIONS' });
    expect(o.status).toBe(204);
    expect(o.headers.get('access-control-allow-methods')).toContain('POST');
    expect(o.headers.get('access-control-allow-headers')).toContain('mcp-session-id');
    expect((await get('/mcp', { headers: { accept: 'text/event-stream' } })).status).toBe(405);
  });

  test('llms.txt and status.json advertise /mcp and ui://cosmic/app', async () => {
    const llms = await (await get('/llms.txt')).text();
    expect(llms).toContain('https://cosmic.customer0.dev/mcp');
    expect(llms).toContain('ui://cosmic/app');
    expect(llms).toContain('cosmic_render');
    const st = await (await get('/status.json')).json();
    expect(st.mcp).toMatchObject({ endpoint: 'https://cosmic.customer0.dev/mcp', tools: ['cosmic_render', 'cosmic_emit_event'], resources: ['ui://cosmic/app'], uiMimeType: 'text/html;profile=mcp-app' });
  });

  test('appMain ships verbatim (no closure over module scope)', () => {
    expect(appMain.toString()).not.toMatch(/\bimport\b|\bexport\b/);
  });
});


// ---------------------------------------------------------------------------------------------------------
// cosmic_render v2 primitives (field / table / scene3d) + two-way events + cosmic_emit_event (SEP-3415)
const renderSpec = async (spec, extra) => (await mcp({ jsonrpc: '2.0', id: 'r', method: 'tools/call', params: { name: 'cosmic_render', arguments: { spec, ...(extra || {}) } } })).json.result;
const bootApp = async (spec, opts) => {
  const html = appHTML();
  const b = fakeBrowser();
  if (opts && opts.webgl) b.fake.webgl = true;
  vm.runInNewContext(appScript(html), b.sandbox);
  const init = b.posted.find((m) => m.method === 'ui/initialize');
  b.send({ jsonrpc: '2.0', id: init.id, result: { protocolVersion: '2025-11-21', hostInfo: { name: 'test-host' } } });
  await new Promise((r) => setTimeout(r, 2));
  const call = await renderSpec(spec);
  expect(call.isError).toBeUndefined();
  b.send({ jsonrpc: '2.0', method: 'ui/notifications/tool-result', params: call });
  const app = b.sandbox.window.__cosmicApp;
  return { b, app, call, rect: (id) => app.layout().rects.find((r) => r.id === id) };
};

describe('cosmic_render v2: field, table, scene3d', () => {
  test('field normalizes (id, label, placeholder, value, input) and rejects nothing silently', async () => {
    const r = await renderSpec({ type: 'col', children: [{ type: 'field', id: 'q', label: 'Ask', placeholder: 'type…', value: 42, input: 'search' }, { type: 'field', input: 'password' }] });
    const [a, b] = r.structuredContent.spec.children;
    expect(a).toEqual({ type: 'field', id: 'q', label: 'Ask', placeholder: 'type…', value: '42', input: 'search' });
    expect(b.type).toBe('field');
    expect(b.input).toBe('text'); // password is not an allowed input type (values would land in chat)
    expect(b.value).toBe('');
    expect(b.id).toMatch(/^field_\d+$/);
  });

  test('table normalizes columns/rows (pads, truncates, keeps numbers) and auto-sizes', async () => {
    const r = await renderSpec({ type: 'table', label: 'Edge', columns: ['city', 'rps', 'p50'], rows: [['SFO', 1200, 18.5], ['LHR', 980], [null, '7', 3, 'extra']] });
    const t = r.structuredContent.spec;
    expect(t.columns).toEqual(['city', 'rps', 'p50']);
    expect(t.rows).toEqual([['SFO', 1200, 18.5], ['LHR', 980, ''], ['', '7', 3]]);
    expect(t.h).toBe(32 + 3 * 28 + 2);
    const auto = (await renderSpec({ type: 'table', rows: [[1, 2], [3, 4, 5]] })).structuredContent.spec;
    expect(auto.columns).toEqual(['col 1', 'col 2', 'col 3']);
    const big = (await renderSpec({ type: 'table', columns: ['n'], rows: Array.from({ length: 9000 }, (_, i) => [i]) })).structuredContent.spec;
    expect(big.rows.length).toBe(5000);
    expect(big.h).toBe(360);
    const bad = await renderSpec({ type: 'table', columns: ['a'], rows: [['x'], 'nope'] });
    expect(bad.isError).toBe(true);
    expect(bad.content[0].text).toContain('spec.rows[1] must be an array');
    expect((await renderSpec({ type: 'table', columns: 'a,b' })).content[0].text).toContain('spec.columns must be an array');
  });

  test('scene3d normalizes mode/h/count/speed, rejects unknown modes and caps viewports at 4', async () => {
    const r = await renderSpec({ type: 'row', children: [{ type: 'scene3d' }, { type: 'scene3d', mode: 'boids', count: 5000, h: 9999, speed: 2 }, { type: 'scene3d', mode: 'sdf', label: 'SDF' }, { type: 'scene3d', mode: 'terrain' }] });
    const [g, bo, sdf, ter] = r.structuredContent.spec.children;
    expect(g).toMatchObject({ type: 'scene3d', mode: 'galaxy', h: 260, count: 24000, speed: 1 });
    expect(bo).toMatchObject({ mode: 'boids', count: 800, h: 800, speed: 2 });
    expect(sdf).toMatchObject({ mode: 'sdf', label: 'SDF' });
    expect(sdf.count).toBeUndefined();
    expect(ter.mode).toBe('terrain');
    const bad = await renderSpec({ type: 'scene3d', mode: 'voxels' });
    expect(bad.isError).toBe(true);
    expect(bad.content[0].text).toContain('spec.mode must be one of galaxy|terrain|boids|sdf');
    const many = await renderSpec({ type: 'col', children: Array.from({ length: 5 }, () => ({ type: 'scene3d' })) });
    expect(many.content[0].text).toContain('more than 4 scene3d');
  });

  test('event configs validate: https-only public webhook, tool names, args', async () => {
    const ok = await renderSpec({ type: 'row', children: [
      { type: 'button', id: 'go', label: 'Go', event: { webhookUrl: 'https://my.ax.cloudflare.dev/api/mcp-events/hook/mev_x', eventType: 'cosmic.go' } },
      { type: 'slider', id: 's', event: { tool: 'set_rate', args: { zone: 'eu' }, message: false } },
    ] });
    const [btn, sld] = ok.structuredContent.spec.children;
    expect(btn.event).toEqual({ webhookUrl: 'https://my.ax.cloudflare.dev/api/mcp-events/hook/mev_x', eventType: 'cosmic.go' });
    expect(sld.event).toEqual({ tool: 'set_rate', args: { zone: 'eu' }, message: false });
    for (const [ev, msg] of [
      [{ webhookUrl: 'http://my.ax.cloudflare.dev/hook' }, 'must use https://'],
      [{ webhookUrl: 'https://localhost/hook' }, 'SSRF guard'],
      [{ webhookUrl: 'https://169.254.169.254/latest' }, 'SSRF guard'],
      [{ tool: 'bad tool!' }, 'event.tool must be a tool name'],
      [{ tool: 'cosmic_emit_event' }, 'needs event.webhookUrl'],
      [{ eventType: 'has space' }, 'eventType must be'],
      ['nope', 'event must be an object'],
    ]) {
      const r = await renderSpec({ type: 'button', label: 'x', event: ev });
      expect(r.isError).toBe(true);
      expect(r.content[0].text).toContain(msg);
    }
  });

  test('existing primitives normalize identically (no event key leaks into old specs)', () => {
    const n = normalizeSpec(DEFAULT_SPEC);
    expect(JSON.stringify(n)).not.toContain('"event"');
    expect(n.children[3].children[0]).toEqual({ type: 'slider', id: 'sample_rate', label: 'Sample rate', min: 0, max: 100, step: 1, value: 25, unit: '%', grow: 2 });
    expect(n.children[3].children[1]).toEqual({ type: 'button', id: 'refresh', label: 'Refresh', variant: 'primary', grow: 1 });
  });

  test('ui://cosmic/app ships the new runtime pieces and still parses with zero external deps', async () => {
    const { json } = await mcp({ jsonrpc: '2.0', id: 'h', method: 'resources/read', params: { uri: 'ui://cosmic/app' } });
    const html = json.result.contents[0].text;
    for (const s of ['createElement("input")', 'font:400 16px', 'enterkeyhint', 'getContext("webgl2"', '#version 300 es', 'gl_PointCoord', 'smin(', 'drawScene2D', 'tableOrder', '"wheel"', '"touchmove"', 'rpc("tools/call"', 'cosmic_emit_event', 'canvas.g3{position:absolute']) expect(html.replace(/'/g, '"')).toContain(s);
    expect(html).not.toMatch(/<script[^>]+src=|<link[^>]+href=|https?:\/\/(?!www\.w3)/);
    const js = appScript(html);
    expect(() => new Function(js)).not.toThrow();
    expect(() => new vm.Script(js)).not.toThrow();
  });

  test('field: canvas box → native <input> on tap (16px), syncs on input/blur, Enter submits ui/message', async () => {
    const { b, app, rect } = await bootApp({ type: 'col', children: [{ type: 'field', id: 'q', label: 'Ask', placeholder: 'type…', value: 'hi' }, { type: 'button', id: 'go', label: 'Go' }] });
    const fr = rect('spec.0');
    expect(fr.h).toBe(20 + 44);
    expect(app.state.fields.q).toBe('hi');
    b.tick(1);
    expect(b.elements.length).toBe(0); // nothing promoted until focus
    b.pointer('pointerdown', fr.x + 20, fr.y + 40); b.pointer('pointerup', fr.x + 20, fr.y + 40);
    const el = app.input();
    expect(el.tagName).toBe('INPUT');
    expect(b.elements).toContain(el);
    expect(el.className).toBe('cf');
    expect(b.document.activeElement).toBe(el);
    expect(el.value).toBe('hi');
    expect(el.placeholder).toBe('type…');
    expect(el.type).toBe('text');
    expect(el.style.display).toBe('block');
    expect(el.style.left).toBe((fr.x + 2) + 'px');
    expect(el.style.top).toBe((fr.y + 20 + 2) + 'px');
    expect(el.style.width).toBe((fr.w - 4) + 'px');
    expect(el.attrs['aria-label']).toBe('Ask');
    expect(app.state.focus).toBe('spec.0');
    el.value = 'hello cosmic'; el.fire('input');
    expect(app.state.fields.q).toBe('hello cosmic');
    expect(b.sr.textContent).toContain('Ask field: hello cosmic');
    el.fire('keydown', { key: 'Enter', preventDefault() {} });
    expect(app.state.focus).toBe(null);
    expect(el.style.display).toBe('none');
    const msgs = b.posted.filter((m) => m.method === 'ui/message');
    expect(msgs.map((m) => m.params.content[0].text)).toEqual(['cosmic: Ask (q) = "hello cosmic"']);
    // blur syncs without submitting
    b.pointer('pointerdown', fr.x + 20, fr.y + 40); b.pointer('pointerup', fr.x + 20, fr.y + 40);
    el.value = 'draft'; el.blur();
    expect(app.state.fields.q).toBe('draft');
    expect(b.posted.filter((m) => m.method === 'ui/message').length).toBe(1);
  });

  test('field with event.tool submits a real tools/call back to the host', async () => {
    const { b, app, rect } = await bootApp({ type: 'field', id: 'cmd', event: { tool: 'run_cmd', args: { shell: 'zsh' }, message: false } });
    const fr = rect('spec');
    b.pointer('pointerdown', fr.x + 10, fr.y + 10); b.pointer('pointerup', fr.x + 10, fr.y + 10);
    const el = app.input(); el.value = 'ls'; el.fire('keydown', { key: 'Enter', preventDefault() {} });
    const call = b.posted.find((m) => m.method === 'tools/call');
    expect(call.params).toEqual({ name: 'run_cmd', arguments: { shell: 'zsh', id: 'cmd', kind: 'field', value: 'ls' } });
    expect(b.posted.some((m) => m.method === 'ui/message')).toBe(false);
    b.send({ jsonrpc: '2.0', id: call.id, result: { content: [{ type: 'text', text: 'ok' }] } });
    await new Promise((r) => setTimeout(r, 2));
    expect(app.state.results).toEqual([{ name: 'run_cmd', ok: true, result: { content: [{ type: 'text', text: 'ok' }] } }]);
  });

  test('table: virtualized paint, header click sorts asc/desc, wheel + drag scroll clamp', async () => {
    const rows = Array.from({ length: 1000 }, (_, i) => ['city ' + i, (i * 7919) % 1000, i % 2 ? 'b' : 'a']);
    const { b, app, rect } = await bootApp({ type: 'table', id: 'tb', columns: ['city', 'rps', 'tier'], rows, h: 300 });
    b.tick(1);
    const t = app.state.tables.spec;
    const r = rect('spec');
    expect(r.h).toBe(300);
    expect(t.last - t.first).toBeLessThanOrEqual(Math.ceil((300 - 32) / 28) + 1); // only visible rows paint
    expect(t.first).toBe(0);
    // click "rps" header → ascending, again → descending
    const hx = r.x + r.w / 3 + 10, hy = r.y + 10;
    b.pointer('pointerdown', hx, hy); b.pointer('pointerup', hx, hy);
    expect(t.col).toBe(1); expect(t.dir).toBe(1);
    b.tick(1);
    const asc = t.order.slice(0, 5).map((i) => rows[i][1]);
    expect(asc).toEqual([0, 1, 2, 3, 4]);
    b.pointer('pointerdown', hx, hy); b.pointer('pointerup', hx, hy);
    expect(t.dir).toBe(-1);
    b.tick(1);
    expect(t.order.slice(0, 3).map((i) => rows[i][1])).toEqual([999, 998, 997]);
    // string column sorts with numeric collation
    app.sortTable('spec', 0);
    b.tick(1);
    expect(t.order.slice(0, 3).map((i) => rows[i][0])).toEqual(['city 0', 'city 1', 'city 2']);
    // wheel scrolls (preventDefault only when it actually scrolls), virtual window follows
    let prevented = 0;
    b.canvasEvent('wheel', { clientX: r.x + 20, clientY: r.y + 100, deltaY: 280, deltaMode: 0, preventDefault() { prevented++; } });
    expect(t.scroll).toBe(280); expect(prevented).toBe(1);
    b.tick(1);
    expect(t.first).toBe(10);
    b.canvasEvent('wheel', { clientX: r.x + 20, clientY: r.y + 100, deltaY: 1e9, deltaMode: 0, preventDefault() { prevented++; } });
    expect(t.scroll).toBe(1000 * 28 - (300 - 32));
    b.canvasEvent('wheel', { clientX: r.x + 20, clientY: r.y + 100, deltaY: 50, deltaMode: 0, preventDefault() { prevented++; } });
    expect(prevented).toBe(2); // at the end: lets the page scroll
    // mouse drag scroll
    b.pointer('pointerdown', r.x + 20, r.y + 200); b.pointer('pointermove', r.x + 20, r.y + 260); b.pointer('pointerup', r.x + 20, r.y + 260);
    expect(t.scroll).toBe(1000 * 28 - (300 - 32) - 60);
    // touch scroll
    let tp = 0;
    b.canvasEvent('touchstart', { touches: [{ clientX: r.x + 20, clientY: r.y + 200 }] });
    b.canvasEvent('touchmove', { cancelable: true, touches: [{ clientX: r.x + 20, clientY: r.y + 100 }], preventDefault() { tp++; } });
    expect(t.scroll).toBe(1000 * 28 - 268); // +100 clamps at the end
    expect(tp).toBe(1);
    b.canvasEvent('touchend', {});
    expect(b.sr.textContent).toContain('table, 1000 rows, columns city, rps, tier');
    expect(b.posted.some((m) => m.method === 'ui/message')).toBe(false);
  });

  test('scene3d: WebGL2 overlay pinned over its solveLayout() rect, orbit drag, animated loop, cleanup', async () => {
    const { b, app, rect } = await bootApp({ type: 'col', children: [{ type: 'heading', text: 'Space' }, { type: 'scene3d', mode: 'galaxy', label: 'Galaxy', count: 2000, h: 240 }] }, { webgl: true });
    const r = rect('spec.1');
    expect(r.h).toBe(20 + 240);
    const s = app.state.scenes['spec.1'];
    expect(s.gl).toBeTruthy();
    expect(s.err).toBe(null);
    const el = s.el;
    expect(el.className).toBe('g3');
    expect(b.elements).toContain(el);
    expect([el.style.left, el.style.top, el.style.width, el.style.height]).toEqual([r.x + 'px', (r.y + 20) + 'px', r.w + 'px', '240px']);
    expect(el.width).toBe(Math.round(r.w * 2)); // DPR 2
    expect(el.height).toBe(480);
    expect(el.attrs['aria-label']).toContain('3D galaxy viewport');
    b.tick(3);
    expect(s.frames).toBeGreaterThanOrEqual(3);
    expect(b.pending()).toBe(1); // animated: loop stays alive
    expect(b.fake.glCalls.some(([k, a]) => k === 'drawArrays' && a === 0)).toBe(true); // gl.POINTS
    expect(b.fake.glCalls.filter(([k]) => k === 'shaderSource').length).toBe(2);
    const yaw = s.yaw;
    el.fire('pointerdown', { clientX: 100, clientY: 100, pointerId: 1, preventDefault() {} });
    el.fire('pointermove', { clientX: 160, clientY: 120 });
    expect(s.yaw).toBeCloseTo(yaw - 0.6, 5);
    el.fire('pointerup', {});
    expect(s.drag).toBe(null);
    // a new spec removes the overlay
    b.send({ jsonrpc: '2.0', method: 'ui/notifications/tool-result', params: { structuredContent: { spec: { type: 'text', text: 'gone' } } } });
    expect(b.elements).not.toContain(el);
    expect(Object.keys(app.state.scenes)).toEqual([]);
  });

  test('scene3d: all four modes run through WebGL2 (sdf = fullscreen triangle) and Canvas2D fallback', async () => {
    const gl = await bootApp({ type: 'row', children: ['galaxy', 'terrain', 'boids', 'sdf'].map((mode) => ({ type: 'scene3d', mode, count: mode === 'galaxy' ? 1500 : undefined })) }, { webgl: true });
    gl.b.tick(2);
    for (let i = 0; i < 4; i++) expect(gl.app.state.scenes['spec.' + i].frames).toBeGreaterThanOrEqual(2);
    expect(gl.b.fake.glCalls.some(([k, a]) => k === 'drawArrays' && a === 4)).toBe(true); // sdf: gl.TRIANGLES
    const fb = await bootApp({ type: 'row', children: ['galaxy', 'terrain', 'boids', 'sdf'].map((mode) => ({ type: 'scene3d', mode, h: 200 })) });
    fb.b.tick(3);
    for (let i = 0; i < 4; i++) {
      const s = fb.app.state.scenes['spec.' + i];
      expect(s.gl).toBe(null);
      expect(s.err).toBe('webgl2 unavailable');
      expect(s.frames).toBeGreaterThanOrEqual(3);
    }
    expect(fb.b.elements.length).toBe(0);
    // fallback orbit via the main canvas
    const r = fb.rect('spec.3'), s3 = fb.app.state.scenes['spec.3'], yaw = s3.yaw;
    fb.b.pointer('pointerdown', r.x + 10, r.y + 50); fb.b.pointer('pointermove', r.x + 40, r.y + 50); fb.b.pointer('pointerup', r.x + 40, r.y + 50);
    expect(s3.yaw).toBeCloseTo(yaw - 0.3, 5);
    expect(fb.b.posted.some((m) => m.method === 'ui/message')).toBe(false);
  });

  test('button/slider with event.webhookUrl → tools/call cosmic_emit_event AND ui/message', async () => {
    const hook = 'https://my.ax.cloudflare.dev/api/mcp-events/hook/mev_test';
    const { b, app, rect } = await bootApp({ type: 'col', children: [
      { type: 'button', id: 'deploy', label: 'Deploy', event: { webhookUrl: hook, eventType: 'deploy.requested' } },
      { type: 'slider', id: 'rate', label: 'Rate', min: 0, max: 10, step: 1, value: 0, event: { webhookUrl: hook } },
      { type: 'button', id: 'plain', label: 'Plain' },
    ] });
    const btn = rect('spec.0'), sld = rect('spec.1'), plain = rect('spec.2');
    b.pointer('pointerdown', btn.x + 5, btn.y + 5); b.pointer('pointerup', btn.x + 5, btn.y + 5);
    b.pointer('pointerdown', sld.x + sld.w - 9, sld.y + 40); b.pointer('pointerup', sld.x + sld.w - 9, sld.y + 40);
    b.pointer('pointerdown', plain.x + 5, plain.y + 5); b.pointer('pointerup', plain.x + 5, plain.y + 5);
    const calls = b.posted.filter((m) => m.method === 'tools/call');
    expect(calls.map((c) => c.params)).toEqual([
      { name: 'cosmic_emit_event', arguments: { webhookUrl: hook, eventType: 'deploy.requested', payload: { id: 'deploy', kind: 'button', value: 'deploy', label: 'Deploy' } } },
      { name: 'cosmic_emit_event', arguments: { webhookUrl: hook, eventType: 'cosmic.slider', payload: { id: 'rate', kind: 'slider', value: 10, label: 'Rate' } } },
    ]);
    expect(b.posted.filter((m) => m.method === 'ui/message').map((m) => m.params.content[0].text)).toEqual(['cosmic: tapped Deploy (deploy)', 'cosmic: set Rate (rate) to 10', 'cosmic: tapped Plain (plain)']);
    // the host proxies the call to this server: the args are a valid cosmic_emit_event call (fake fetch)
    const sent = [];
    const res = await callEmitEvent(calls[0].params.arguments, { fetch: async (u, init) => { sent.push({ u, init }); return new Response('{"ok":true}', { status: 202 }); }, now: 0 });
    expect(res.isError).toBeUndefined();
    expect(JSON.parse(sent[0].init.body)).toEqual({ type: 'deploy.requested', source: 'cosmic', timestamp: '1970-01-01T00:00:00.000Z', data: { id: 'deploy', kind: 'button', value: 'deploy', label: 'Deploy' } });
    b.send({ jsonrpc: '2.0', id: calls[0].id, result: res });
    b.send({ jsonrpc: '2.0', id: calls[1].id, error: { code: -1, message: 'denied' } });
    await new Promise((r) => setTimeout(r, 2));
    expect(app.state.results.map((x) => x.ok)).toEqual([true, false]);
  });
});

describe('cosmic_emit_event: MCP Events (SEP-3415) webhook + SSRF guard', () => {
  const HOOK = 'https://my.ax.cloudflare.dev/api/mcp-events/hook/mev_abc';
  const okFetch = (log) => async (u, init) => { log.push({ u, init }); return new Response('{"accepted":true}', { status: 200 }); };

  test('POSTs { type, source: "cosmic", timestamp, data } with JSON headers, manual redirects and HMAC signature', async () => {
    const log = [];
    const r = await callEmitEvent({ webhookUrl: HOOK, eventType: 'cosmic.button', payload: { id: 'go', n: 1 }, secret: 's3cret' }, { fetch: okFetch(log), now: Date.UTC(2026, 0, 2) });
    expect(r.isError).toBeUndefined();
    expect(log.length).toBe(1);
    const { u, init } = log[0];
    expect(u).toBe(HOOK);
    expect(init.method).toBe('POST');
    expect(init.redirect).toBe('manual');
    expect(init.headers['content-type']).toBe('application/json');
    expect(init.headers['x-cosmic-event']).toBe('cosmic.button');
    const ev = JSON.parse(init.body);
    expect(ev).toEqual({ type: 'cosmic.button', source: 'cosmic', timestamp: '2026-01-02T00:00:00.000Z', data: { id: 'go', n: 1 } });
    const crypto = await import('node:crypto');
    expect(init.headers['x-cosmic-signature']).toBe('sha256=' + crypto.createHmac('sha256', 's3cret').update(init.body).digest('hex'));
    expect(init.headers['x-mcp-event-signature']).toBe(init.headers['x-cosmic-signature']); // my-ax MCP Events webhook auth
    expect(JSON.stringify(init.headers)).not.toContain('s3cret');
    expect(r.structuredContent).toMatchObject({ ok: true, status: 200, webhookHost: 'my.ax.cloudflare.dev', event: ev });
    expect(r.content[0].text).toContain('delivered cosmic.button → my.ax.cloudflare.dev (HTTP 200');
    expect(r.content[0].text).not.toContain('mev_abc'); // capability URL is never echoed
    expect(r.content[0].text).not.toContain('s3cret');
    const nosig = [];
    await callEmitEvent({ webhookUrl: HOOK, eventType: 'x', payload: null }, { fetch: okFetch(nosig) });
    expect(nosig[0].init.headers['x-cosmic-signature']).toBeUndefined();
    expect(nosig[0].init.headers['x-mcp-event-signature']).toBeUndefined();
  });

  test('non-2xx and network failures are tool errors', async () => {
    const r = await callEmitEvent({ webhookUrl: HOOK, eventType: 'e', payload: 1 }, { fetch: async () => new Response('nope', { status: 404 }) });
    expect(r.isError).toBe(true);
    expect(r.structuredContent.status).toBe(404);
    const n = await callEmitEvent({ webhookUrl: HOOK, eventType: 'e', payload: 1 }, { fetch: async () => { throw new Error('boom'); } });
    expect(n.isError).toBe(true);
    expect(n.content[0].text).toContain('delivery to my.ax.cloudflare.dev failed — boom');
  });

  test('SSRF guard rejects non-HTTPS, localhost, private/link-local/CGNAT IPs, IPv6 loopback/ULA, odd ports and credentials — without fetching', async () => {
    const bad = [
      ['http://my.ax.cloudflare.dev/hook', 'must use https://'],
      ['ftp://my.ax.cloudflare.dev/hook', 'must use https://'],
      ['file:///etc/passwd', 'must use https://'],
      ['https://localhost/hook', 'SSRF guard'],
      ['https://api.localhost/hook', 'SSRF guard'],
      ['https://printer.local/hook', 'SSRF guard'],
      ['https://metadata.google.internal/x', 'SSRF guard'],
      ['https://intranet/hook', 'SSRF guard'],
      ['https://127.0.0.1/hook', 'SSRF guard'],
      ['https://127.1/hook', 'SSRF guard'],
      ['https://2130706433/hook', 'SSRF guard'],
      ['https://0x7f000001/hook', 'SSRF guard'],
      ['https://0.0.0.0/hook', 'SSRF guard'],
      ['https://10.1.2.3/hook', 'SSRF guard'],
      ['https://172.16.0.1/hook', 'SSRF guard'],
      ['https://192.168.1.1/hook', 'SSRF guard'],
      ['https://169.254.169.254/latest/meta-data', 'SSRF guard'],
      ['https://100.64.0.1/hook', 'SSRF guard'],
      ['https://[::1]/hook', 'SSRF guard'],
      ['https://[::ffff:127.0.0.1]/hook', 'SSRF guard'],
      ['https://[::ffff:10.0.0.1]/hook', 'SSRF guard'],
      ['https://[fd00::1]/hook', 'SSRF guard'],
      ['https://[fe80::1]/hook', 'SSRF guard'],
      ['https://my.ax.cloudflare.dev:8443/hook', 'port 443'],
      ['https://user:pw@my.ax.cloudflare.dev/hook', 'credentials'],
      ['https://evil.example.com/hook', 'not an allowed MCP Events host'],
      ['https://my.ax.cloudflare.dev.evil.com/hook', 'not an allowed MCP Events host'],
      ['not a url', 'not a valid URL'],
      ['', 'non-empty string'],
    ];
    let fetched = 0;
    const f = async () => { fetched++; return new Response('', { status: 200 }); };
    for (const [u, msg] of bad) {
      const r = await callEmitEvent({ webhookUrl: u, eventType: 'e', payload: {} }, { fetch: f });
      expect(r.isError).toBe(true);
      expect(r.content[0].text).toContain(msg);
    }
    // even with a wildcard allow-list, private hosts stay blocked
    for (const u of ['https://localhost/x', 'https://10.0.0.1/x', 'https://[::1]/x', 'https://169.254.169.254/x']) {
      expect((await callEmitEvent({ webhookUrl: u, eventType: 'e', payload: {} }, { fetch: f, allowHosts: ['*'] })).content[0].text).toContain('SSRF guard');
    }
    expect(fetched).toBe(0);
    // allow-list: suffix match, wildcard allows public hosts
    expect(checkWebhookUrl('https://hooks.my.ax/x').ok).toBe(true);
    expect(checkWebhookUrl('https://example.com/x', ['*']).ok).toBe(true);
    expect(checkWebhookUrl('https://a.example.com/x', ['example.com']).ok).toBe(true);
    expect(checkWebhookUrl('https://notexample.com/x', ['example.com']).ok).toBe(false);
    expect(isPrivateHost('8.8.8.8')).toBe(false);
    expect(isPrivateHost('[2606:4700::1111]')).toBe(false);
    expect(parseEventHosts(' a.com, B.dev ,,')).toEqual(['a.com', 'b.dev']);
  });

  test('argument validation: eventType, payload, secret, size', async () => {
    const f = async () => new Response('', { status: 200 });
    expect((await callEmitEvent({ webhookUrl: HOOK, eventType: 'bad type', payload: 1 }, { fetch: f })).content[0].text).toContain('eventType must be');
    expect((await callEmitEvent({ webhookUrl: HOOK, eventType: 'ok' }, { fetch: f })).content[0].text).toContain('payload is required');
    expect((await callEmitEvent({ webhookUrl: HOOK, eventType: 'ok', payload: 1, secret: 5 }, { fetch: f })).content[0].text).toContain('secret must be');
    expect((await callEmitEvent({ webhookUrl: HOOK, eventType: 'ok', payload: 'x'.repeat(40000) }, { fetch: f })).content[0].text).toContain('exceeds 32768 bytes');
  });

  test('over /mcp: tools/call cosmic_emit_event rejects SSRF targets; env COSMIC_EVENT_HOSTS is honoured', async () => {
    const r = await mcp({ jsonrpc: '2.0', id: 'e1', method: 'tools/call', params: { name: 'cosmic_emit_event', arguments: { webhookUrl: 'http://127.0.0.1:8787/hook', eventType: 'cosmic.test', payload: {} } } });
    expect(r.json.result.isError).toBe(true);
    expect(r.json.result.content[0].text).toContain('must use https://');
    const l = await mcp({ jsonrpc: '2.0', id: 'e2', method: 'tools/call', params: { name: 'cosmic_emit_event', arguments: { webhookUrl: 'https://localhost/hook', eventType: 'cosmic.test', payload: {} } } });
    expect(l.json.result.content[0].text).toContain('SSRF guard');
    const req = new Request(ORIGIN + '/mcp', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 'e3', method: 'tools/call', params: { name: 'cosmic_emit_event', arguments: { webhookUrl: 'https://hooks.example.org/x', eventType: 'e', payload: 1 } } }) });
    const res = await (await worker.fetch(req, { COSMIC_EVENT_HOSTS: 'example.net' })).json();
    expect(res.result.content[0].text).toContain('not an allowed MCP Events host (example.net)');
    // batch with an async tool call keeps order
    const batch = await mcp([{ jsonrpc: '2.0', id: 'a', method: 'tools/call', params: { name: 'cosmic_emit_event', arguments: { webhookUrl: 'http://x', eventType: 'e', payload: 1 } } }, { jsonrpc: '2.0', id: 'b', method: 'ping' }]);
    expect(batch.json.map((m) => m.id)).toEqual(['a', 'b']);
    expect(typeof handleMcp).toBe('function');
  });

  test('GET /mcp, llms.txt and status.json advertise cosmic_render + cosmic_emit_event and the new primitives', async () => {
    const d = await (await get('/mcp')).json();
    expect(d.tools.map((t) => t.name)).toEqual(['cosmic_render', 'cosmic_emit_event']);
    expect(d.tools[1]).toMatchObject({ events: 'SEP-3415', allowedHosts: ['my.ax.cloudflare.dev', 'my.ax'] });
    expect(d.nodeTypes).toEqual(expect.arrayContaining(['field', 'table', 'scene3d']));
    expect(d.sceneModes).toEqual(['galaxy', 'terrain', 'boids', 'sdf']);
    expect(d.examples.gadgets).toContain('"scene3d"');
    expect(d.examples.emitEvent).toContain('cosmic_emit_event');
    const llms = await (await get('/llms.txt')).text();
    for (const n of ['Tools (tools/list): cosmic_render, cosmic_emit_event', 'field { id, label?', 'table { columns: string[]', 'scene3d { mode: galaxy|terrain|boids|sdf', 'Tool cosmic_emit_event({ webhookUrl, eventType, payload, secret? })', 'SEP-3415', 'SSRF guard']) expect(llms).toContain(n);
    const st = await (await get('/status.json')).json();
    expect(st.mcp.tools).toEqual(['cosmic_render', 'cosmic_emit_event']);
    expect(st.mcp.nodeTypes).toEqual(expect.arrayContaining(['field', 'table', 'scene3d']));
    expect(st.mcp.events).toMatchObject({ tool: 'cosmic_emit_event', spec: 'SEP-3415', ssrfGuard: true });
  });
});

// ---------------------------------------------------------------- COST: measured agent cost receipts on <canvas id="c"> ----------------------------------------------------------------
describe('COST: 4.75× cheaper for agents to draw (pure cosmic canvas)', () => {
  test('real claude-opus-5-5 receipts with consistent ratios', () => {
    const c = CONTENT.cost;
    expect(c.title).toBe('MCP App token cost');
    expect(c.body).toBe('Measured on claude-opus-5-5 with the same prompt (an edge rate-limiter with 3 metrics, live waveform, slider, and 2,400-node swarm): cosmic_render JSON spec vs raw HTML, CSS, and JS.');
    expect(c.model).toBe('claude-opus-5-5');
    expect([c.a, c.b]).toEqual(['cosmic_render', 'Raw HTML+CSS+JS']);
    const by = Object.fromEntries(c.metrics.map((m) => [m.key, m]));
    expect(Object.keys(by)).toEqual(['tokens', 'latency', 'cost', 'payload']);
    expect(by.tokens).toMatchObject({ a: 1128, b: 5363, fa: '1,128', fb: '5,363', win: '4.75× fewer' });
    expect(by.latency).toMatchObject({ a: 10.9, b: 41.0, fa: '10.9 s', fb: '41.0 s', win: '3.76× faster' });
    expect(by.cost).toMatchObject({ a: 0.023, b: 0.107, fa: '$0.023', fb: '$0.107', win: '79% cheaper' });
    expect(by.payload).toMatchObject({ a: 2.38, b: 7.42, fa: '2.38 KB', fb: '7.42 KB', win: '3.1× smaller' });
    expect((by.tokens.b / by.tokens.a).toFixed(2)).toBe('4.75');
    expect((by.latency.b / by.latency.a).toFixed(2)).toBe('3.76');
    expect(Math.round((1 - by.cost.a / by.cost.b) * 100)).toBe(79);
    expect((by.payload.b / by.payload.a).toFixed(1)).toBe('3.1');
    expect(c.mcp).toBe('https://cosmic.customer0.dev/mcp');
    expect([c.tool, c.uri]).toEqual(['cosmic_render', 'ui://cosmic/app']);
  });
  test('live animated token race: real receipts drive both lanes on <canvas id="c">', () => {
    expect(CLIENT_SRC).toContain("return col({ id: 'cost', gap: 24 },");
    expect(CLIENT_SRC).toContain("heading('09', 'cost', C.cost.title, C.cost.body)");
    // the stage is a live leaf: registered in S.liveRects, so it animates only while #cost is on screen
    expect(CLIENT_SRC).toContain("{ id: 'cost-stage', h: small ? 480 : 560, live: true, onTap: () => raceReplay(), draw: drawRace }");
    expect(CLIENT_SRC).toContain('if (q.live) S.liveRects.push(r);');
    // simulated clock: exact measured latency per lane, 3× FAST default, 1× REAL TIME toggle
    expect(CLIENT_SRC).toContain('t: 0, speed: 3,');
    expect(CLIENT_SRC).toContain('RACE.t = Math.min(RACE_TEND, RACE.t + dt * RACE.speed);');
    expect(CLIENT_SRC).toContain('RACE.speed = v === 1 || v === 3 ? v : RACE.speed === 3 ? 1 : 3;');
    expect(CLIENT_SRC).toContain("tok: m[0][k], T: m[1][k], usd: m[2][k]");
    // odometers, finish-line shockwave + booted live app, crimson wait counter, 4.75× taller stack
    for (const n of ["'TOKENS'", "'ELAPSED (s)'", "'COST'", "'WAITING… +'", "s WASTED'", "'× TALLER'", "'LIVE · RATE LIMITER · 60 FPS'", "const RACE_RED = '#ef4444';", 'raceShock(', 'raceLive(ax, ay, aw, ah - ph - 6, now, now - RACE.shockA, p)'])
      expect(CLIENT_SRC).toContain(n);
    // zero per-frame allocation for particles: preallocated typed arrays
    expect(CLIENT_SRC).toContain('px: new Float32Array(RACE_N), py: new Float32Array(RACE_N), vy: new Float32Array(RACE_N), life: new Float32Array(RACE_N)');
  });
  test('race maths: 1,128 tok · 10.9 s · $0.023 vs 5,363 tok · 41.0 s · $0.107; left lane finishes while right is 26% done', () => {
    const m = CONTENT.cost.metrics;
    expect([m[0].fa, m[1].fa, m[2].fa]).toEqual(['1,128', '10.9 s', '$0.023']);
    expect([m[0].fb, m[1].fb, m[2].fb]).toEqual(['5,363', '41.0 s', '$0.107']);
    expect(Math.floor((m[1].a / m[1].b) * 100)).toBe(26);
    expect((m[1].b - m[1].a).toFixed(1)).toBe('30.1');
    expect((m[1].b / 3).toFixed(1)).toBe('13.7');
    expect((m[0].b / m[0].a).toFixed(2)).toBe('4.75');
    const fmtTok = (n) => (n >= 1000 ? Math.floor(n / 1000) + ',' + String(n % 1000).padStart(3, '0') : String(n));
    expect(CLIENT_SRC).toContain("const fmtTok = (n) => (n >= 1000 ? Math.floor(n / 1000) + ',' + String(n % 1000).padStart(3, '0') : String(n));");
    expect([fmtTok(1128), fmtTok(5363), fmtTok(1005), fmtTok(42)]).toEqual(['1,128', '5,363', '1,005', '42']);
  });
  test('canvas race controls: REPLAY RACE, 3× FAST / 1× REAL TIME, COPY MCP URL + summary strip', () => {
    expect(CLIENT_SRC).toContain("button('cost-replay', 'REPLAY RACE', { ...bo, primary: true, onTap: () => raceReplay() })");
    expect(CLIENT_SRC).toContain("button('cost-speed', speedLabel, { ...bo, onTap: () => raceSpeed() })");
    expect(CLIENT_SRC).toContain("const speedLabel = () => (RACE.speed === 3 ? '3× FAST' : '1× REAL TIME');");
    expect(CLIENT_SRC).toContain("button('cost-copy', copyLabel, { ...bo, onTap: copyMcp })");
    expect(CLIENT_SRC).toContain("'COPY MCP URL'");
    expect(CLIENT_SRC).toContain('copyText(C.cost.mcp);');
    expect(CLIENT_SRC).toContain('if (now - COST.copiedAt < 1.6) return false;');
    expect(CLIENT_SRC).toContain("id: 'cost-summary', h: small ? 96 : 104, cache: true,");
    expect(CLIENT_SRC).toContain("unit = { tokens: ' TOKENS', latency: '', cost: '' }");
    expect(CLIENT_SRC).toContain('get race() { return raceState(); }, raceReplay, raceSpeed,');
    expect(CLIENT_SRC).toContain("cost_replay: () => raceReplay(), cost_speed: (a) => raceSpeed(a && a.speed ? Number(a.speed) : undefined)");
    expect(SCENE.byTool.cosmic_cost_replay).toBeTruthy();
    expect(SCENE.byTool.cosmic_cost_speed).toBeTruthy();
  });
  test('module, tools, ARIA mirror, status.json and llms.txt', async () => {
    expect(SCENE.byTool.cosmic_copy_mcp_url).toBeTruthy();
    expect(SCENE.byTool.cosmic_cost).toBeTruthy();
    const html = await (await get('/')).text();
    expect(html).toContain('<section id="s-cost" aria-labelledby="h-cost">');
    expect(html).toContain('id="m-cost-copy"');
    expect(html).toContain('id="m-cost-replay"');
    expect(html).toContain('data-tool="cosmic_cost_speed"');
    expect(html).toContain('1,128 tokens at 10.9 s ($0.023)');
    expect(html).toContain('5,363 tokens at 41.0 s ($0.107), +30.1 s wasted');
    expect(html).toContain('data-arg="cost">COST</button>');
    for (const k of ['tokens', 'latency', 'cost', 'payload']) expect(html).toContain(`data-cost-metric="${k}"`);
    expect(html).toContain('Output tokens: cosmic_render 1,128 vs Raw HTML+CSS+JS 5,363 (4.75× fewer)');
    expect(html).toContain('<a href="https://cosmic.customer0.dev/mcp">https://cosmic.customer0.dev/mcp</a>');
    expect(visibleDom(html)).not.toMatch(/4\.75×|COPY MCP URL|<button|<h2/);
    const st = await (await get('/status.json')).json();
    expect(st.cost).toMatchObject({ url: 'https://cosmic.customer0.dev/#cost', model: 'claude-opus-5-5', mcp: 'https://cosmic.customer0.dev/mcp' });
    expect(st.cost.race).toMatchObject({ api: 'window.__cosmic.race', speeds: [3, 1], defaultSpeed: 3, durationS: { fast: 13.7, real: 41.0 }, finishS: { cosmic_render: 10.9, raw: 41.0 } });
    const llms = await (await get('/llms.txt')).text();
    for (const n of ['## COST section (https://cosmic.customer0.dev/#cost)', 'MCP App token cost', 'OUTPUT TOKENS: cosmic_render 1,128 vs Raw HTML+CSS+JS 5,363 (4.75× fewer)', 'LATENCY: cosmic_render 10.9 s vs Raw HTML+CSS+JS 41.0 s (3.76× faster)', 'OUTPUT COST: cosmic_render $0.023 vs Raw HTML+CSS+JS $0.107 (79% cheaper)', 'PAYLOAD: cosmic_render 2.38 KB JSON vs Raw HTML+CSS+JS 7.42 KB raw HTML/CSS/JS (3.1× smaller)', 'cosmic_copy_mcp_url', 'cosmic_cost_replay', 'cosmic_cost_speed', 'REPLAY RACE, 3× FAST / 1× REAL TIME and COPY MCP URL are canvas buttons.']) expect(llms).toContain(n);
    expect(llms).not.toContain('\\n- OUTPUT');
  });
});
