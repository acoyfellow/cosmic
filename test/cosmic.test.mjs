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
    expect(s.sections).toEqual(['start', 'demo', 'docs', 'sink', 'board', 'eval']);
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
    expect(CLIENT_SRC).toContain("const h = id === 'eval' ? '#eval' : '';");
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
    expect(CLIENT_SRC).toMatch(/portalSync\(\);\n\s+selSync\(\);/);
    expect(CLIENT_SRC).toContain("document.addEventListener('copy'");
    expect(CLIENT_SRC).toContain("e.clipboardData.setData('text/plain', parts.join('\\n'))");
    expect(CLIENT_SRC).toContain('if (SEL.layout !== S.layout && !SEL.down) selBuild();');
    expect(CLIENT_SRC).toContain("document.fonts.addEventListener('loadingdone'");
    expect(CLIENT_SRC).toContain('get selection()');
  });
});

// ---------- BENCH + KITCHEN SINK (inline on the one homepage) ----------
import { benchMain, benchBody, kitchenMain, BENCH_CONFIG as BC, BENCH_ROUNDS as BR, KITCHEN_MODULES as KM } from '../src/pages.js';
import { REDIRECTS, PAGE_ROUTES } from '../src/index.js';
const inlineScripts = (html) => [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
// the homepage HTML plus its lazily-loaded, content-hashed showcase script (bench + kitchen sink + 3D engine)
const homeWithShowcase = async (fetcher = get) => {
  const html = await (await fetcher('/')).text();
  const m = html.match(/e\.src='(\/showcase\.[0-9a-f]{8}\.js)'/);
  if (!m) throw new Error('no showcase loader on /');
  const js = await (await fetcher(m[1])).text();
  return { html, js, all: html + '\n<script>' + js + '</script>' };
};

describe('one page: old standalone routes are clean 301s', () => {
  test('/bench, /kitchen-sink, /3d, /eval (and trailing-slash forms) 301 to their inline section on /', async () => {
    expect(REDIRECTS).toEqual({ '/bench': '/#showcase-bench', '/kitchen-sink': '/#showcase-kit', '/3d': '/#showcase-3d', '/eval': '/#eval' });
    expect(PAGE_ROUTES).toEqual(['/bench', '/kitchen-sink', '/3d', '/eval']);
    for (const [from, to] of Object.entries(REDIRECTS)) for (const p of [from, from + '/']) {
      const r = await get(p);
      expect(r.status).toBe(301);
      expect(r.headers.get('location')).toBe(to);
      expect(r.headers.get('x-content-type-options')).toBe('nosniff');
      expect(await r.text()).toBe('');
    }
    // query strings survive the redirect (e.g. the old /bench?autorun=1 still autoruns)
    expect((await get('/bench?autorun=1')).headers.get('location')).toBe('/?autorun=1#showcase-bench');
  });
  test('the only HTML page is /: zero links to standalone pages, every tab scrolls within /', async () => {
    const { html, js } = await homeWithShowcase();
    for (const src of [html, js, CLIENT_SRC]) {
      expect(src).not.toMatch(/href="\/(bench|kitchen-sink|3d|eval)\/?"/);
      expect(src).not.toMatch(/href=\\?"\/(bench|kitchen-sink|3d|eval)/);
      expect(src).not.toContain('OPEN STANDALONE');
    }
    for (const a of ['href="#showcase-bench"', 'href="#showcase-kit"', 'href="#showcase-3d"', 'href="#eval"']) expect(html).toContain(a);
    expect(CLIENT_SRC).toContain("const LINKS = { bench: '#showcase-bench', kit: '#showcase-kit', '3d': '#showcase-3d' }");
    expect(CLIENT_SRC).not.toContain('location.href = dst');
    expect(CLIENT_SRC).toMatch(/el\.scrollIntoView\(\{ behavior: [^}]*'smooth', block: 'start' \}\)/);
    // /#showcase-* deep links land on the section once the canvas has sized #spacer
    expect(html).toContain("/^showcase-(bench|kit|3d)$/.test(h)");
  });
  test('sitemap, sw.js, llms.txt and status.json describe ONE page', async () => {
    const sm = await (await get('/sitemap.xml')).text();
    const locs = [...sm.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    expect(locs).toEqual(['https://cosmic.customer0.dev/', 'https://cosmic.customer0.dev/llms.txt', 'https://cosmic.customer0.dev/cosmic.js']);
    const sw = await (await get('/sw.js')).text();
    expect(sw).toContain("const PRECACHE = ['/', '/embed', '/manifest.webmanifest', '/favicon.svg', '/icon-192.png'];");
    for (const p of ['/bench', '/kitchen-sink', '/3d', '/eval']) expect(sw).not.toContain("'" + p + "'");
    const llms = await (await get('/llms.txt')).text();
    for (const n of ['ONE page', '/#showcase-bench', '/#showcase-kit', '/#showcase-3d', '/#eval', 'window.__cosmicBench.run(', 'window.__cosmicSink', 'window.__cosmic3d', 'P50 / P95 / P99']) expect(llms).toContain(n);
    expect(llms).not.toMatch(/customer0\.dev\/(bench|kitchen-sink|3d|eval)\b/);
    const st = await (await get('/status.json')).json();
    expect(st.pages).toEqual(['/']);
    expect(st.redirects).toEqual(REDIRECTS);
    expect(st.bench.url).toBe('https://cosmic.customer0.dev/#showcase-bench');
    expect(st.kitchenSink).toMatchObject({ url: 'https://cosmic.customer0.dev/#showcase-kit', modules: ['table', 'audio', 'forms', 'unicode', 'tiling'] });
    expect(st.engine3d).toMatchObject({ url: 'https://cosmic.customer0.dev/#showcase-3d', instances: 50000, tris: 600000, drawCalls: 1 });
    expect(st.showcase.embeds).toEqual(['bench', 'kitchen-sink', '3d']);
    // kept intact
    for (const p of ['/embed', '/cosmic.js', '/manifest.webmanifest', '/robots.txt', '/status.json', '/llms.txt', '/sitemap.xml', '/sw.js']) expect((await get(p)).status).toBe(200);
  });
});

describe('bench (inline on /)', () => {
  test('/ embeds the bench race: RUN BENCHMARK, stage, scorecard and both rounds', async () => {
    const html = await (await get('/')).text();
    expect(html).toContain(benchBody());
    for (const n of ['id="showcase-bench"', 'data-showcase="bench"', 'id="bench-run"', 'RUN BENCHMARK', 'id="bench-stage"', 'id="bench-results"', 'id="bench-json"', 'id="bench-status"', 'Round 1', 'Round 2', 'translate3d', 'will-change: transform', 'contain: layout style paint', '&lt;polyline&gt;', '2,400', 'window.__cosmicBench.run()', 'cosmic vs GPU-composited DOM.']) expect(html).toContain(n);
    expect(html).toContain('.bench-running #bench-stage{height:auto}');
  });
  test('config matches the spec: 2400 nodes x 120 frames, 500 waves x 90 frames, 16.67 ms budget', () => {
    expect(BC.nodes).toBe(2400); expect(BC.morphFrames).toBe(120); expect(BC.waves).toBe(500); expect(BC.waveFrames).toBe(90); expect(BC.budgetMs).toBe(16.67);
    expect(BR.map((r) => r.id)).toEqual(['morph', 'waves']);
  });
  test('the showcase script inlines the SoA engine and benchMain, and parses', async () => {
    const { js } = await homeWithShowcase();
    for (const n of ['var createSink = (', 'var sinkLayout = (', 'var sinkStep = (', 'var sinkDraw = (', 'var benchMain = (', 'window.__cosmicBench = api', 'requestAnimationFrame(tick)', 'P50', 'P95', 'P99']) expect(js).toContain(n);
    expect(js).toMatch(/getElementById\(["']bench-["'] \+ id\)/);
    expect(() => new Function(js)).not.toThrow();
  });
  test('benchMain is self-contained (no free references to module scope)', () => {
    const src = benchMain.toString();
    expect(src).not.toMatch(/\bBENCH_CONFIG\b|\bimport\b|\brequire\(/);
    expect(src).toContain('dropped: d.filter((x) => x > CFG.budgetMs)');
    expect(src).toMatch(/location\.origin \+ ["']\/#showcase-bench["']/);
  });
});

// Minimal DOM + rAF stub so benchMain can run end-to-end under bun.
function fakeDom() {
  const byId = {}; let count = 0; const listeners = {};
  const mkCtx = () => new Proxy({}, { get: (o, k) => (k in o ? o[k] : () => 0), set: (o, k, v) => { o[k] = v; return true; } });
  function el(tag) {
    count++;
    const e = { tagName: tag, children: [], style: {}, attrs: {}, classList: { add() {}, remove() {} }, clientWidth: 640, clientHeight: 360, firstChild: null, hidden: false, disabled: false, textContent: '', innerHTML: '',
      appendChild(ch) { if (ch.isFrag) { ch.children.forEach((x) => this.appendChild(x)); ch.children = []; return ch; } this.children.push(ch); this.firstChild = this.children[0]; return ch; },
      removeChild(ch) { this.children = this.children.filter((x) => x !== ch); this.firstChild = this.children[0] || null; return ch; },
      setAttribute(k, v) { this.attrs[k] = v; }, getAttribute(k) { return this.attrs[k]; },
      addEventListener(t, f) { (this.l = this.l || {})[t] = f; },
      getContext: () => mkCtx(),
      getElementsByTagName() { const all = []; const walk = (n) => n.children.forEach((x) => { all.push(x); walk(x); }); walk(this); return all; },
    };
    return e;
  }
  ['stage', 'run', 'status', 'results', 'json', 'share', 'copy'].forEach((id) => { byId['bench-' + id] = el('div'); });
  const doc = { body: el('body'), documentElement: el('html'), getElementById: (id) => byId[id], createElement: el, createElementNS: (ns, t) => el(t), createDocumentFragment: () => ({ isFrag: true, children: [], appendChild(c) { this.children.push(c); return c; } }), getElementsByTagName: () => ({ length: count }) };
  let now = 0;
  const g = { document: doc, navigator: { userAgent: 'bun', hardwareConcurrency: 8, platform: 'test' }, location: { search: '', href: 'https://cosmic.customer0.dev/#showcase-bench', origin: 'https://cosmic.customer0.dev' }, innerWidth: 640, innerHeight: 800, devicePixelRatio: 1,
    getComputedStyle: () => ({ getPropertyValue: () => '#f38020' }), addEventListener: (t, f) => { listeners[t] = f; },
    requestAnimationFrame: (f) => setTimeout(() => { now += 16.6; f(now); }, 0), performance: { now: () => now } };
  return { g, byId };
}

describe('bench engine (headless run under a DOM stub)', () => {
  test('window.__cosmicBench.run() returns a complete scorecard for both rounds', async () => {
    const { g, byId } = fakeDom();
    const names = Object.keys(g);
    const lib = { createSink, sinkLayout, sinkStep, sinkDraw };
    const fn = new Function(...names, 'window', ...Object.keys(lib), 'CFG', '(' + benchMain.toString() + ')(CFG, { createSink, sinkLayout, sinkStep, sinkDraw }); return window.__cosmicBench;');
    const win = Object.assign({}, g);
    const api = fn(...names.map((n) => g[n]), win, ...Object.values(lib), { ...BC, version: VERSION });
    expect(typeof api.run).toBe('function');
    const card = await api.run({ nodes: 300, waves: 40, morphFrames: 12, waveFrames: 8 });
    expect(card.name).toBe('cosmic-bench');
    for (const r of ['round1', 'round2']) for (const e of ['cosmic', 'dom']) {
      const s = card[r][e];
      for (const k of ['p50', 'p95', 'p99', 'dropped', 'missed', 'frames', 'domNodes', 'jsP95']) expect(typeof s[k]).toBe('number');
      expect(s.p50).toBeLessThanOrEqual(s.p95); expect(s.p95).toBeLessThanOrEqual(s.p99);
    }
    expect(card.round1.cosmic.frames).toBe(12); expect(card.round2.dom.frames).toBe(8);
    expect(card.round1.dom.drawn).toBe(300);
    expect(typeof card.round1.verdict).toBe('string');
    expect(api.last).toBe(card);
    expect(byId['bench-json'].textContent).toContain('"round2"');
    expect(byId['bench-results'].innerHTML).toContain('P95 ms');
  });
});

describe('kitchen sink (inline on /)', () => {
  test('ships all five modules with native controls', async () => {
    const html = await (await get('/')).text();
    expect(KM).toEqual(['table', 'audio', 'forms', 'unicode', 'tiling']);
    for (const n of ['id="m-table"', 'id="tbl-scroll"', 'id="tbl-filter"', 'id="m-audio"', 'id="au-toggle"', 'AUDIO', 'id="m-forms"', '<select id="f-region">', 'type="color"', 'type="date"', 'type="checkbox"', 'type="range"', 'type="file"', 'id="f-drop"', 'id="m-unicode"', 'dir="rtl" lang="ar"', 'dir="rtl" lang="he"', '宇宙', 'id="m-tiling"', 'id="bsp"']) expect(html).toContain(n);
  });
  test('kitchen client uses real Web Audio + AnalyserNode with synthetic fallback, sorting, virtualization and BSP ops', () => {
    const src = kitchenMain.toString();
    for (const n of ['createAnalyser', 'getByteFrequencyData', 'createOscillator', 'synthetic fallback', 'localeCompare', 'Math.floor(sy / rh)', 'setPointerCapture', 'removeLeaf', 'insertAt', 'center', 'window.__cosmicSink']) expect(src).toContain(n);
  });
  test('every inline homepage script parses (HTML + showcase bundle)', async () => {
    const { all } = await homeWithShowcase();
    for (const js of inlineScripts(all)) expect(() => new Function(js)).not.toThrow();
  });
});

describe('bench survives bundling (bindings renamed by esbuild/wrangler)', () => {
  test('benchMain never references the sink engine as a free variable', () => {
    const src = benchMain.toString();
    expect(src).toMatch(/sinkDraw \} = L\b/);
    expect(src).not.toMatch(/(^|[^.\w])(createSink2|sinkLayout2|sinkStep2|sinkDraw2)\b/);
  });
  test('bundled worker (Bun.build, same renaming as wrangler) serves a / whose inline bench runs headless', async () => {
    const out = await Bun.build({ entrypoints: [new URL('../src/index.js', import.meta.url).pathname], target: 'browser', format: 'esm' });
    expect(out.success).toBe(true);
    const code = await out.outputs[0].text();
    const file = join(tmpdir(), 'cosmic-bundle-' + process.pid + '-' + Date.now() + '.mjs');
    writeFileSync(file, code);
    try {
      const mod = await import(pathToFileURL(file).href);
      const { js } = await homeWithShowcase((p) => mod.default.fetch(new Request(ORIGIN + p)));
      expect(js).toContain('__cosmicBench');
      expect((await mod.default.fetch(new Request(ORIGIN + '/bench'))).status).toBe(301);
      const { g } = fakeDom(); g.IntersectionObserver = class { observe() {} unobserve() {} };
      const names = Object.keys(g); const win = Object.assign({}, g);
      const sc = new Function(...names, 'window', js + '; return window.__cosmicShowcase;')(...names.map((n) => g[n]), win);
      expect(sc.booted.bench).toBe(false); // nothing boots until the section scrolls near
      const api = sc.boot('bench');
      expect(sc.errors).toEqual([]);
      expect(api).toBe(win.__cosmicBench);
      const card = await api.run({ nodes: 120, waves: 20, morphFrames: 6, waveFrames: 4 });
      expect(card.round1.cosmic.frames).toBe(6); expect(card.round2.dom.frames).toBe(4);
    } finally { rmSync(file, { force: true }); }
  });
});

describe('bench scorecard honesty', () => {
  test('never reads bare navigator.userAgent (wrangler defines it as "Cloudflare-Workers" at build time)', () => {
    expect(benchMain.toString()).not.toMatch(/(^|[^.\w])navigator\.userAgent/);
    expect(benchMain.toString()).toContain('window.navigator');
  });
  test('verdict picks the winner by mean frame time with a 5% tie band and reports both engines', async () => {
    const { g } = fakeDom(); const names = Object.keys(g); const win = Object.assign({}, g);
    const api = new Function(...names, 'window', 'CFG', 'L', '(' + benchMain.toString() + ')(CFG, L); return window.__cosmicBench;')(...names.map((n) => g[n]), win, { ...BC, version: VERSION }, { createSink, sinkLayout, sinkStep, sinkDraw });
    const card = await api.run({ nodes: 60, waves: 12, morphFrames: 5, waveFrames: 5 });
    expect(card.round1.verdict).toMatch(/^(tie on mean frame time|cosmic faster|DOM faster)/);
    expect(card.round1.verdict).toContain('(cosmic vs DOM)');
    expect(card.env.ua).toBe('bun');
  });
});

// ---------- 3D WebGL2 engine (inline on /) ----------
import { engine3dMain, createField, fieldStep, mat4Persp, mat4LookAt, mat4Mul, projectPoint, E3D_CONFIG, E3D_LIB, E3D_MODES } from '../src/engine3d.js';

// Minimal DOM + rAF stub for engine3dMain. gl: null → no WebGL2; otherwise a recording WebGL2 mock.
function fake3d(gl) {
  const els = {};
  const mk = (id) => ({
    id, style: {}, textContent: '', value: id === 'card3d-in' ? 'cosmic in 3D' : '', hidden: id === 'fallback3d', width: 400, height: 72, tagName: 'DIV',
    _l: {}, addEventListener(t, f) { (this._l[t] = this._l[t] || []).push(f); }, dispatchEvent(e) { for (const f of this._l[e.type] || []) f(e); },
    setAttribute(k, v) { this['attr_' + k] = v; }, getAttribute(k) { return this['attr_' + k]; },
    getBoundingClientRect: () => ({ width: 1000, height: 600, left: 0, top: 0 }), setPointerCapture() {},
    getContext(kind) { if (kind === 'webgl2') return gl; return new Proxy({}, { get: () => () => {}, set: () => true }); },
  });
  const buttons = E3D_MODES.map((m) => { const b = mk('b-' + m); b.attr_data_mode3d = m; b.getAttribute = (k) => (k === 'data-mode3d' ? m : b['attr_' + k]); return b; });
  const doc = { getElementById: (id) => (els[id] = els[id] || mk(id)), querySelectorAll: (q) => (q === '[data-mode3d]' ? buttons : []) };
  const raf = [];
  const win = {};
  const g = { document: doc, window: win, location: { search: '' }, requestAnimationFrame: (f) => raf.push(f), addEventListener() {}, performance: { now: () => Date.now() }, devicePixelRatio: 1, Event: class { constructor(t) { this.type = t; } }, setTimeout, clearTimeout };
  return { g, els, raf, win, buttons };
}
function run3d(gl) {
  const f = fake3d(gl); const names = Object.keys(f.g);
  const api = new Function(...names, 'CFG', 'L', '(' + engine3dMain.toString() + ')(CFG, L); return window.__cosmic3d;')(...names.map((n) => f.g[n]), { ...E3D_CONFIG, version: VERSION }, E3D_LIB);
  const tick = (n, t0 = 1000) => { for (let k = 0; k < n; k++) { const q = f.raf.splice(0); for (const fn of q) fn(t0 + k * 16.7); } };
  return { api, tick, ...f };
}
function mockGL() {
  const calls = [];
  const C = { VERTEX_SHADER: 1, FRAGMENT_SHADER: 2, COMPILE_STATUS: 3, LINK_STATUS: 4, ARRAY_BUFFER: 5, ELEMENT_ARRAY_BUFFER: 6, STATIC_DRAW: 7, DYNAMIC_DRAW: 8, FLOAT: 9, TRIANGLES: 10, UNSIGNED_SHORT: 11, DEPTH_TEST: 12, CULL_FACE: 13, COLOR_BUFFER_BIT: 14, DEPTH_BUFFER_BIT: 15, RENDERER: 16 };
  return { calls, gl: new Proxy(C, { get(t, k) {
    if (k in t) return t[k];
    if (k === 'getShaderParameter' || k === 'getProgramParameter') return () => true;
    if (k === 'getExtension') return () => null;
    if (k === 'getParameter') return () => 'MockGPU';
    if (k === 'canvas') return {};
    return (...a) => { calls.push([k, a]); return { k }; };
  } }) };
}

describe('3d (inline on /)', () => {
  test('/ has the stage, profiler HUD, every mode, AGENT ORBIT, projected input card and fallback', async () => {
    const { html, js } = await homeWithShowcase();
    for (const n of ['id="gl3d"', 'id="hud3d"', 'DRAW CALLS', 'INSTANCES', 'TRIS', 'STEP ms', 'FPS', 'id="hud-spark"', '2D GRID', 'TERRAIN', 'GALAXY', 'BOIDS 3D', 'COCKPIT', 'SDF RAYMARCH', 'AGENT ORBIT', 'id="card3d-in"', 'id="fallback3d"', 'WEBGL2 UNAVAILABLE', 'window.__cosmic3d', '50,000', '600,000']) expect(html).toContain(n);
    for (const s of ['drawElementsInstanced', 'vertexAttribDivisor', 'smin', 'shadow(', 'fres', 'translate3d']) expect(js).toContain(s);
    expect(js).toMatch(/pointerEvents = ["']none["']/);
  });
  test('llms.txt documents the inline 3D engine', async () => {
    const llms = await (await get('/llms.txt')).text();
    for (const n of ['/#showcase-3d', 'window.__cosmic3d', 'drawElementsInstanced', 'SDF RAYMARCH', '600,000']) expect(llms).toContain(n);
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
  test('engine3dMain is self-contained (no free references to the module-scope helpers)', () => {
    const src = engine3dMain.toString();
    expect(src).toMatch(/projectPoint \} = L\b/);
    expect(src).not.toMatch(/(createField2|fieldStep2|mat4Mul2)\b/);
  });
});

describe('3d engine in a stub browser', () => {
  test('no WebGL2 → graceful fallback, zero exceptions, API still answers', () => {
    const { api, tick, els } = run3d(null);
    expect(() => tick(5)).not.toThrow();
    expect(api.supported).toBe(false);
    expect(els.fallback3d.hidden).toBe(false);
    expect(api.stats().reason).toContain('WebGL2');
    expect(api.setMode('galaxy')).toEqual({ ok: false, mode: 'galaxy' });
    expect(api.stats().errors).toBe(0);
  });
  test('WebGL2 path: exactly 1 drawElementsInstanced of 50,000 instances per frame; SDF is 1 fullscreen draw', () => {
    const { gl, calls } = mockGL();
    const { api, tick } = run3d(gl);
    expect(api.supported).toBe(true);
    calls.length = 0; tick(1);
    const draws = calls.filter((c) => c[0].startsWith('draw'));
    expect(draws.length).toBe(1);
    expect(draws[0][0]).toBe('drawElementsInstanced');
    expect(draws[0][1][1]).toBe(36); expect(draws[0][1][4]).toBe(50000);
    const st = api.stats();
    expect(st).toMatchObject({ drawCalls: 1, instances: 50000, tris: 600000, errors: 0 });
    for (const m of ['terrain', 'galaxy', 'boids', 'cockpit']) { expect(api.setMode(m).ok).toBe(true); tick(2); expect(api.stats().drawCalls).toBe(1); }
    api.setMode('sdf'); calls.length = 0; tick(1);
    expect(calls.filter((c) => c[0].startsWith('draw')).map((c) => c[0])).toEqual(['drawArrays']);
    expect(api.stats().errors).toBe(0);
  });
  test('AGENT ORBIT advances yaw; card goes pointer-events:none while dragging; card text is a real input', () => {
    const { gl } = mockGL();
    const { api, tick, els } = run3d(gl);
    const y0 = api.camera().yaw; expect(api.orbit(true)).toBe(true); tick(10); expect(api.camera().yaw).toBeGreaterThan(y0);
    els.gl3d.dispatchEvent({ type: 'pointerdown', pointerId: 1, clientX: 10, clientY: 10 });
    expect(api.state.cardPointerEvents).toBe('none');
    els.gl3d.dispatchEvent({ type: 'pointerup', pointerId: 1 });
    expect(api.state.cardPointerEvents).toBe('auto');
    expect(api.setCardText('hello')).toBe('hello');
    expect(api.setMode('nope').ok).toBe(false);
  });
});


// ---------------------------------------------------------------- homepage: one giant showcase ----------------------------------------------------------------
import { showcaseMain, showcaseScript, SHOWCASE_CONFIG, SHOWCASE_SECTIONS } from '../src/showcase.js';
import { kitchenBody } from '../src/pages.js';
import { e3dBody } from '../src/engine3d.js';
import { SECTIONS as HOME_SECTIONS } from '../src/index.js';

describe('nav labels', () => {
  test('no nav label says HERO — canvas tabs, ARIA mirror, DOM top nav, llms.txt', async () => {
    // canvas tabs are SECTIONS + route tabs, uppercased (client.js build())
    const canvasLabels = HOME_SECTIONS.concat(['bench', 'kit', '3d']).map((s) => s.toUpperCase());
    expect(canvasLabels[0]).toBe('START');
    expect(canvasLabels).not.toContain('HERO');
    expect(CLIENT_SRC).toContain("const SECTIONS = ['start', 'demo', 'docs', 'sink', 'board', 'eval'];");
    expect(CLIENT_SRC).not.toMatch(/SECTIONS = \[[^\]]*'hero'/);
    expect(CLIENT_SRC).toContain("if (id === 'hero') id = 'start';"); // old deep links / agent calls still work
    const nav = SCENE.byTool.cosmic_navigate;
    expect(JSON.stringify(nav)).not.toContain('"hero"');
    for (const p of ['/']) {
      const html = await (await get(p)).text();
      expect(html).not.toMatch(/>\s*HERO\s*<\/(button|a)>/);
      expect(html).not.toContain('/ HERO');
    }
    const home = await (await get('/')).text();
    expect(home).toContain('data-arg="start" aria-current="true">START</button>');
    expect(home).toContain('01 / START');
    const llms = await (await get('/llms.txt')).text();
    expect(llms).toContain('START · DEMO · DOCS');
    expect(llms).not.toMatch(/\bHERO\b/);
  });
});

describe('homepage showcase', () => {
  const idsOf = (html) => [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
  test('/ embeds the live bench, the full kitchen sink, then the full 3D WebGL2 engine as the footer showcase', async () => {
    const res = await get('/');
    expect(res.status).toBe(200);
    const html = await res.text();
    // bench: the head-to-head race, reused verbatim
    expect(html).toContain(benchBody());
    for (const n of ['id="showcase-bench"', 'data-showcase="bench"', 'id="bench-run"', 'id="bench-stage"']) expect(html).toContain(n);
    // kitchen sink: every module, reused verbatim
    expect(html).toContain(kitchenBody());
    for (const n of ['id="showcase-kit"', 'data-showcase="kit"', 'id="tbl-canvas"', 'id="tbl-filter"', 'id="tbl-sort"', 'id="au-toggle"', 'id="au-canvas"', 'id="f-region"', 'type="color"', 'type="date"', 'type="checkbox"', 'id="f-drop"', 'dir="rtl"', '🧑‍🚀', 'id="bsp"', 'CMUX-style BSP tiling', '1,000-row virtualized table']) expect(html).toContain(n);
    // 3D engine: every mode, HUD, projected card, AGENT ORBIT, fallback, reused verbatim
    expect(html).toContain(e3dBody());
    for (const n of ['id="showcase-3d"', 'data-showcase="e3d"', 'id="stage3d"', 'id="gl3d"', 'id="hud3d"', 'ENGINE PROFILER', 'id="card3d-in"', 'id="fallback3d" hidden', 'AGENT ORBIT', '50,000 instances. One draw call.', '600,000']) expect(html).toContain(n);
    for (const m of E3D_MODES) expect(html).toContain(`data-mode3d="${m}"`);
    for (const l of ['2D GRID', 'TERRAIN', 'GALAXY', 'BOIDS 3D', 'COCKPIT', 'SDF RAYMARCH']) expect(html).toContain(l);
    // order: canvas site (spacer) → ARIA mirror → bench → kitchen sink → 3D footer showcase
    const at = (s) => html.indexOf(s);
    expect(at('id="spacer"')).toBeGreaterThan(0);
    expect(at('</main>')).toBeGreaterThan(at('id="spacer"'));
    expect(at('id="showcase-bench"')).toBeGreaterThan(at('</main>'));
    expect(at('id="showcase-kit"')).toBeGreaterThan(at('id="showcase-bench"'));
    expect(at('id="showcase-3d"')).toBeGreaterThan(at('id="showcase-kit"'));
    // the showcase paints above the fixed canvas, and the hidden WebGL2 fallback really is hidden
    expect(html).toMatch(/\.showcase\{position:relative;z-index:5;isolation:isolate;background:var\(--bg\)/);
    expect(html).toContain('#fallback3d[hidden]{display:none}');
    expect(html.indexOf('#fallback3d[hidden]{display:none}')).toBeLessThan(html.indexOf('</style>'));
    // the canvas site is still all there
    for (const n of ['id="c"', 'id="f-name"', 'id="f-message"', 'id="sel-layer"', 'id="portal-frame"', 'id="s-eval"', 'id="s-sink"']) expect(html).toContain(n);
  });
  test('one document, zero duplicate ids (canvas site + bench + kitchen sink + 3D engine + eval)', async () => {
    const ids = idsOf(await (await get('/')).text());
    expect(ids.length).toBeGreaterThan(80);
    for (const id of ['showcase-bench', 'showcase-kit', 'showcase-3d', 's-eval', 'bench-run', 'tbl-canvas', 'gl3d', 'portal-frame']) expect(ids).toContain(id);
    expect(ids.filter((id, i) => ids.indexOf(id) !== i)).toEqual([]);
  });
  test('initial load stays light: lazy IntersectionObserver loader, no eager showcase script, hashed immutable bundle', async () => {
    const html = await (await get('/')).text();
    expect(html).not.toContain('var kitchenMain');
    expect(html).not.toContain('var benchMain');
    expect(html).not.toContain('var engine3dMain');
    expect(html).not.toMatch(/<script[^>]+src="\/showcase\./); // fetched on scroll, never by the parser
    const m = html.match(/e\.src='(\/showcase\.[0-9a-f]{8}\.js)'/);
    expect(m).not.toBeNull();
    expect(html).toContain('IntersectionObserver');
    expect(html).toContain("rootMargin:'" + SHOWCASE_CONFIG.loadMargin + "'");
    expect(html).toContain("addEventListener('load',ready)");
    const res = await get(m[1]);
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('javascript');
    expect(res.headers.get('cache-control')).toContain('immutable');
    const js = await res.text();
    expect(js).toBe(showcaseScript());
    expect(() => new Function(js)).not.toThrow();
    for (const n of ['var benchMain = (', 'var kitchenMain = (', 'var engine3dMain = (', 'var createField = (', 'var projectPoint = (', 'IntersectionObserver', '__cosmicShowcase', '"gate":"showcase-kit"', '"gate":"stage3d"', '"wheel":"modifier"']) expect(js).toContain(n);
    expect((await get('/showcase.js')).status).toBe(200);
    expect(html.length).toBeLessThan(80000);
  });
  test('/eval, /kitchen-sink, /3d, /bench no longer serve pages: 301 to the inline sections; status lists the showcase', async () => {
    for (const p of ['/kitchen-sink', '/3d', '/bench', '/eval', '/kitchen-sink/', '/3d/', '/bench/', '/eval/']) {
      const r = await get(p);
      expect(r.status).toBe(301);
      expect(r.headers.get('location')).toMatch(/^\/#(showcase-(bench|kit|3d)|eval)$/);
      expect(r.headers.get('content-type')).toBeNull();
    }
    const st = await (await get('/status.json')).json();
    expect(st.showcase.api).toBe('window.__cosmicShowcase');
    expect(st.showcase.sections).toEqual(SHOWCASE_SECTIONS);
    expect(SHOWCASE_SECTIONS).toEqual({ bench: 'showcase-bench', kit: 'showcase-kit', e3d: 'showcase-3d' });
  });
  test('showcaseMain boots each module only when it scrolls near (IntersectionObserver)', () => {
    const els = {}; const mk = (id, key) => ({ id, attrs: { 'data-showcase': key }, setAttribute(k, v) { this.attrs[k] = v; }, getAttribute(k) { return this.attrs[k]; } });
    els['showcase-bench'] = mk('showcase-bench', 'bench'); els['showcase-kit'] = mk('showcase-kit', 'kit'); els['showcase-3d'] = mk('showcase-3d', 'e3d');
    let obs = null; const opts = [];
    class IO { constructor(cb, o) { this.cb = cb; obs = this; opts.push(o); this.seen = []; } observe(el) { this.seen.push(el); } unobserve() {} disconnect() {} }
    const win = {}; const calls = { bench: 0, kit: 0, e3d: 0 };
    const M = { benchMain: (c, L) => { calls.bench++; expect(c.nodes).toBe(2400); expect(typeof L.createSink).toBe('function'); win.__cosmicBench = { running: false }; }, benchLib: { createSink, sinkLayout, sinkStep, sinkDraw }, kitchenMain: (k) => { calls.kit++; expect(k.gate).toBe('showcase-kit'); win.__cosmicSink = { running: true }; }, engine3dMain: (c, L) => { calls.e3d++; expect(c.gate).toBe('stage3d'); expect(c.wheel).toBe('modifier'); expect(typeof L.createField).toBe('function'); return { running: true }; }, lib: E3D_LIB };
    const g = { document: { getElementById: (id) => els[id] || null }, window: win, IntersectionObserver: IO, addEventListener() {} };
    const names = Object.keys(g);
    const api = new Function(...names, 'CFG', 'M', 'return (' + showcaseMain.toString() + ')(CFG, M);')(...names.map((n) => g[n]), SHOWCASE_CONFIG, M);
    expect(opts[0].rootMargin).toBe(SHOWCASE_CONFIG.bootMargin);
    expect(obs.seen.map((e) => e.id)).toEqual(['showcase-bench', 'showcase-kit', 'showcase-3d']);
    expect(calls).toEqual({ bench: 0, kit: 0, e3d: 0 }); // nothing boots at load
    obs.cb([{ isIntersecting: false, target: els['showcase-kit'] }]);
    expect(calls).toEqual({ bench: 0, kit: 0, e3d: 0 });
    obs.cb([{ isIntersecting: true, target: els['showcase-bench'] }]);
    expect(calls).toEqual({ bench: 1, kit: 0, e3d: 0 });
    expect(els['showcase-bench'].attrs['data-mounted']).toBe('true');
    obs.cb([{ isIntersecting: true, target: els['showcase-kit'] }]);
    expect(calls).toEqual({ bench: 1, kit: 1, e3d: 0 });
    expect(els['showcase-kit'].attrs['data-mounted']).toBe('true');
    obs.cb([{ isIntersecting: true, target: els['showcase-3d'] }, { isIntersecting: true, target: els['showcase-kit'] }]);
    expect(calls).toEqual({ bench: 1, kit: 1, e3d: 1 }); // idempotent
    expect(els['showcase-3d'].attrs['data-mounted']).toBe('true');
    expect(api.state()).toEqual({ booted: { bench: true, kit: true, e3d: true }, running: { bench: false, kit: true, e3d: true }, errors: [] });
    expect(api.bench).toBe(win.__cosmicBench);
    expect(win.__cosmicShowcase).toBe(api);
  });
  test('3D engine rAF only spins while its gate is on screen; keys are ignored while parked', () => {
    const f = fake3d(mockGL().gl);
    let io = null; f.g.IntersectionObserver = class { constructor(cb, o) { this.cb = cb; this.o = o; io = this; } observe(el) { this.el = el; } };
    const names = Object.keys(f.g);
    const api = new Function(...names, 'CFG', 'L', '(' + engine3dMain.toString() + ')(CFG, L); return window.__cosmic3d;')(...names.map((n) => f.g[n]), { ...E3D_CONFIG, version: VERSION, gate: 'stage3d', wheel: 'modifier' }, E3D_LIB);
    expect(io.el.id).toBe('stage3d');
    expect(f.raf.length).toBe(1);
    io.cb([{ isIntersecting: false }]);
    expect(api.running).toBe(false);
    const q = f.raf.splice(0); for (const fn of q) fn(1000);
    expect(f.raf.length).toBe(0); // parked: no further frames requested
    expect(api.stats().running).toBe(false);
    io.cb([{ isIntersecting: true }]);
    expect(api.running).toBe(true);
    expect(f.raf.length).toBe(1);
    const before = api.stats().frames; const q2 = f.raf.splice(0); for (const fn of q2) fn(1016);
    expect(api.stats().frames).toBe(before + 1);
    expect(f.raf.length).toBe(1);
    expect(api.setActive(true)).toBe(true);
    expect(f.raf.length).toBe(1); // never double-schedules
  });
  test('kitchen sink rAF is gated too (setActive + IntersectionObserver), and redraws on cosmic-theme', () => {
    const all = readFileSync(new URL('../src/pages.js', import.meta.url), 'utf8');
    const src = all.slice(all.indexOf('export function kitchenMain('), all.indexOf('/* ------------------------------------------------------------------ HTML'));
    expect(src.length).toBeGreaterThan(1000);
    expect(src).toContain('RUN.raf = requestAnimationFrame(frame)');
    expect(src).toContain('if (!RUN.on) return;');
    expect(src).toContain('new IntersectionObserver((es) => setActive(es[es.length - 1].isIntersecting)');
    expect(src).toContain("addEventListener('cosmic-theme'");
    expect(src).toContain('setActive, get running()');
    expect(CLIENT_SRC).toContain("document.documentElement.dataset.theme = S.theme;");
    expect(CLIENT_SRC).toContain("dispatchEvent(new Event('cosmic-theme'))");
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
  test('each source stylesheet carries its own [hidden] guard', async () => {
    const { SHOWCASE_CSS } = await import('../src/showcase.js');
    const { E3D_CSS } = await import('../src/engine3d.js');
    const { KITCHEN_CSS } = await import('../src/pages.js');
    for (const css of [SHOWCASE_CSS, E3D_CSS, KITCHEN_CSS]) expect(css).toContain('[hidden]{display:none!important}');
    expect(E3D_CSS).toContain('#card3d input{width:100%;font:500 16px');
    // grid items may not be widened past the viewport by wide content (the 1,210px virtual table spacer)
    expect(KITCHEN_CSS).toContain('.mods>*{min-width:0}');
    expect(KITCHEN_CSS).toContain('@media (max-width:820px){.mods{grid-template-columns:minmax(0,1fr)}}');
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
  test('homepage: showcase stacks above canvas layers, which hide when scrolled into it', async () => {
    const html = await (await get('/')).text();
    expect(html).toContain('.in-showcase #portal-clip,.in-showcase #sel-layer,.in-showcase .promo{visibility:hidden!important;pointer-events:none!important}');
    expect(html).toContain('.in-showcase #c{pointer-events:none}');
    expect(html).toContain("r.classList.toggle('in-showcase',on)");
    expect(html).toContain('.showcase #bsp{touch-action:pan-y}');
    expect(html).toContain('.showcase #stage3d{touch-action:pan-y}');
    expect(html).toMatch(/\.js #c\{[^}]*touch-action:pan-y/);
    // the focused ARIA mirror must still float above the z-index:5 showcase
    expect(html).toMatch(/\.js #mirror:focus-within\{[^}]*z-index:10\}/);
  });
  test('package.json wires the real-Chrome e2e geometry gate', () => {
    expect(pkg.scripts['test:e2e']).toContain('test/e2e.mjs');
  });
});
