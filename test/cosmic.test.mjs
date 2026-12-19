import { describe, test, expect } from 'bun:test';
import { row, col, solveLayout, drawTextWrap, createCosmic } from '../src/cosmic.js';
import worker, { ORIGIN, librarySource } from '../src/index.js';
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
    for (const s of ['HERO', 'DEMO', 'DOCS', 'BRAND', 'BOARD']) expect(html).toContain(`>${s}</button>`);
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
