// cosmic — Cloudflare Worker serving the self-rendered cosmic site, PWA shell and indexing files.
import { row, col, solveLayout, drawTextWrap, parseInline, layoutRich, drawRich, createCosmic, tokenize, drawCode, syntaxTheme, defineModule, compileScene, ariaHTML, ariaMount, ariaSync, createTileCache, projectRect, createPromoter } from './cosmic.js';
import { createSink, sinkLayout, sinkStep, sinkDraw, sinkGuides } from './sink.js';
import { clientMain } from './client.js';
import { ICONS } from './icons.js';
import { SAMPLES, REFLOW_TEXT } from './samples.js';
import { renderBench, renderKitchen, BENCH_CONFIG, BENCH_ROUNDS, KITCHEN_MODULES } from './pages.js';
import { render3d, E3D_CONFIG } from './engine3d.js';
import { DIAG_CSS, DIAG_SCRIPT } from './diag.js';
import { showcaseScript, showcaseHTML, SHOWCASE_CSS, SHOWCASE_CONFIG, SHOWCASE_SECTIONS } from './showcase.js';
export { SHOWCASE_CONFIG, SHOWCASE_SECTIONS };
export { BENCH_CONFIG, BENCH_ROUNDS, KITCHEN_MODULES, E3D_CONFIG };
export const PAGE_ROUTES = ['/bench', '/kitchen-sink', '/3d'];

export const ORIGIN = 'https://cosmic.customer0.dev';
export const VERSION = '0.1.0';
export const SECTIONS = ['start', 'demo', 'docs', 'sink', 'board', 'eval'];
export const EVAL_BADGES = ['SYNTAX', 'REFLOW', 'WEBGL', 'IFRAME', 'ARIA', '2400-SOA'];
export const EVAL_LANGS = ['js', 'ts', 'json', 'rust'];
export const SINK_MODES = ['snap', 'grid', 'ring', 'wave'];
const REPO = 'https://github.com/acoyfellow/cosmic';
const FONTS_CSS = 'https://fonts.googleapis.com/css2?family=Google+Sans+Flex:wght@400;500;600&family=Google+Sans+Code:wght@400;500&display=swap';
const TITLE = 'cosmic — canvas-native layout for the web';
const DESCRIPTION = 'cosmic is a tiny zero-dependency canvas layout kit: row/col flex layout with mobile auto-stacking, word-wrapped text, and a DPR-aware render loop — with a 2-way ARIA mirror and agent tools built in.';
// Explicit names: bundlers may rename functions (row → row2) or wrap them with __name(),
// so the browser source is emitted as `var <name> = (<fn source>);` with a no-op __name shim.
const LIB = { row, col, solveLayout, drawTextWrap, parseInline, layoutRich, drawRich, createCosmic, tokenize, drawCode, syntaxTheme, defineModule, compileScene, ariaHTML, ariaMount, ariaSync, createTileCache, projectRect, createPromoter };
const NAME_SHIM = 'var __name = (f) => f;';
const libDecls = (kw) => Object.entries(LIB).map(([n, f]) => kw + ' ' + n + ' = (' + f.toString() + ');').join('\n\n');
// Float32Array SoA kitchen-sink engine, inlined into the page the same way.
export const SINK_LIB = { createSink, sinkLayout, sinkStep, sinkDraw, sinkGuides };
const sinkDecls = () => Object.entries(SINK_LIB).map(([n, f]) => 'var ' + n + ' = (' + f.toString() + ');').join('\n\n');

export const MODULE_SPECS = [
  { id: 'nav', role: 'navigation', label: 'Sections', actions: {
    navigate: { label: 'Go to section', description: 'Scroll to a section of the cosmic site.', params: { section: { type: 'string', enum: SECTIONS, default: 'start' } } },
  } },
  { id: 'theme', role: 'group', label: 'Colour theme', actions: {
    set_theme: { label: 'Theme', description: 'Switch between dark (obsidian) and light (paper) themes.', params: { theme: { type: 'string', enum: ['dark', 'light'] } } },
  } },
  { id: 'hero', role: 'group', label: 'Sentinel-2 orbit illustration', actions: {
    get_state: { read: true, label: 'Page state', description: 'Read the current cosmic page state (section, theme, limiter, form, board notes, sink, idle sleep).' },
  } },
  { id: 'limiter', role: 'group', label: 'Rate limiter', actions: {
    set_limit: { label: 'Rate limit (requests per second)', description: 'Set the demo rate limiter (0-100 req/s).', domId: 'm-limit', params: { value: { type: 'number', minimum: 0, maximum: 100, default: 64 } } },
    toggle_morph: { label: 'Morph limiter orientation', description: 'Morph the limiter between vertical and horizontal.', domId: 'm-morph' },
  } },
  { id: 'docs', role: 'group', label: 'Code samples', actions: {
    get_docs: { read: true, label: 'Code samples', description: 'Read the four cosmic API code samples (title, language, source).' },
  } },
  { id: 'sink', role: 'group', label: 'Kitchen sink layout', actions: {
    sink_layout: { label: 'Layout', description: 'Spring-morph all 2400 kitchen-sink nodes into a sub-layout.', params: { mode: { type: 'string', enum: SINK_MODES, default: 'snap' } } },
    reset_camera: { label: 'Fit camera', description: 'Reset the node-field camera (zoom 1, centred).' },
  } },
  { id: 'board', role: 'group', label: 'Leave a note', actions: {
    post_note: { label: 'Post note', description: 'Post a note to the local board.', domId: 'm-form', params: {
      name: { type: 'string', maxLength: 40, optional: true, label: 'Name', domId: 'm-name', autocomplete: 'nickname' },
      message: { type: 'string', maxLength: 280, label: 'Message', domId: 'm-message', multiline: true },
    } },
  } },
  { id: 'eval', role: 'group', label: 'Eval gate', actions: {
    eval_lang: { label: 'Sample language', description: 'Switch the EVAL syntax-highlighter sample language.', params: { lang: { type: 'string', enum: EVAL_LANGS, default: 'js' } } },
    copy_sample: { label: 'Copy code sample', description: 'Copy the current EVAL code sample to the clipboard.', domId: 'm-eval-copy' },
    eval: { read: true, label: 'Eval report', description: 'Read the live EVAL gate: SYNTAX, REFLOW, WEBGL, IFRAME, ARIA and 2400-SOA badges with benchmark numbers.' },
  } },
  { id: 'hud', role: 'group', label: 'Render HUD', actions: {
    perf: { read: true, label: 'Render stats', description: 'Read the live render HUD: ACTIVE/IDLE, FPS, frame ms, SoA step ms, visible nodes, tile-cache hit rate and saved fillText calls.' },
    set_sleep: { label: 'Idle sleep', description: 'Idle-sleep mode: auto stops the render loop (0 FPS) once nothing on screen moves and wakes on any input; off keeps rendering every frame.', params: { mode: { type: 'string', enum: ['auto', 'off'], default: 'auto' } } },
  } },
];
// Server-side compile of the same specs (no run/render bound): drives the prerendered ARIA mirror,
// llms.txt and status.json, so the HTML, the agent manifest and the client can never disagree.
export const SCENE = compileScene(MODULE_SPECS.map(defineModule));
const aria = (id) => ariaHTML(SCENE.byId[id].aria);

export const CONTENT = {
  version: VERSION,
  repo: REPO,
  hero: {
    eyebrow: '01 / START · CUSTOMER0',
    title: 'cosmic',
    tagline: 'Spatial canvas interfaces that still feel like the web. Zoom out to 2,400 live morphing nodes, tap into native text and inputs, and let agents drive the same surface via ARIA + WebMCP.',
  },
  demo: {
    title: 'A limiter that changes its mind.',
    body: 'Drag the knob. The control morphs between horizontal and vertical as its box narrows — same state, re-solved layout, one canvas.',
    points: [
      'Layout is solved every frame from a row/col tree — no DOM reflow.',
      'Narrow boxes flip the limiter vertical; wide boxes lay it flat.',
      'The sr-only range input mirrors the value both ways.',
    ],
  },
  docs: {
    title: 'Four functions. Zero dependencies.',
    body: 'Import from /cosmic.js or copy src/cosmic.js. Everything is plain ESM.',
    code: [
      { title: 'row + col', code: "import { row, col } from '/cosmic.js'\n\nconst tree = row({ gap: 16, stackBelow: 820 },\n  col({ grow: 1 }, { id: 'copy', h: 120 }),\n  { id: 'chart', grow: 2, h: 320 })" },
      { title: 'solveLayout', code: "const { rects, byId, height } =\n  solveLayout(tree, { x: 0, y: 0, w: 1024 })\n\n// byId.chart → { x, y, w, h, dir }\n// rows below stackBelow become columns" },
      { title: 'drawTextWrap', code: "ctx.font = '400 16px \"Google Sans Flex\"'\nconst { lines, height } =\n  drawTextWrap(ctx, copy, x, y, maxW, 22)\n\n// draw:false measures without painting" },
      { title: 'createCosmic', code: "createCosmic(canvas, {\n  render(ctx, { w, h, t, dt }, api) {\n    api.region({ x, y, w, h, onTap })\n  }\n})" },
    ],
  },
  sink: {
    title: 'Kitchen sink: 2,400 live nodes.',
    body: 'A Sentinel-2-density instrument wall: 23 modules over one Float32Array engine. Every node springs between SNAP, GRID, RING and WAVE with dashed trajectory guides. Drag or pinch the field; the HUD shows the exact render cost.',
    nodes: 2400,
  },
  board: {
    title: 'Leave a note.',
    body: 'A canvas-native form. Tapping a field focuses a 16px proxy input so iOS never zooms, and the ARIA mirror keeps a real form in sync.',
  },
  eval: {
    title: 'Edge cases, graded live.',
    body: 'Four stress modules on one canvas: a zero-dep syntax highlighter, mid-morph word reflow with unbroken SHA-256 hashes, a nested WebGL shader composited with drawImage(), and a camera-synced <iframe> portal. The badge strip re-grades every half second.',
    badges: EVAL_BADGES,
    langs: EVAL_LANGS,
    samples: SAMPLES,
    reflow: REFLOW_TEXT,
  },
  footer: 'cosmic v' + VERSION + ' · customer0 · MIT',
  // Single source of truth for every interactive surface: defineModule() compiles each spec into the
  // canvas leaf + hit regions, the sr-only ARIA mirror controls and the WebMCP / window.__cosmic tools.
  modules: MODULE_SPECS,
  seedNotes: [
    { name: 'sentinel-2', message: 'Ground track nominal. Footprint morphing on schedule.', at: Date.UTC(2026, 11, 19, 12) },
    { name: 'jordan', message: 'Everything on this page is drawn on one canvas. Turn on VoiceOver — it still reads.', at: Date.UTC(2026, 11, 19, 9) },
  ],
};

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const jsonScript = (v) => JSON.stringify(v).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');

export function librarySource() {
  return '// cosmic v' + VERSION + ' — ' + REPO + '\n' + NAME_SHIM + '\n' + libDecls('export const') + '\n';
}

// The client (inlined LIB + SoA engine + clientMain(CONTENT)) ships as one content-hashed, immutable,
// deferred script: the HTML stays small so the SSR hero paints first, and repeat visits hit the cache.
export function clientScript() {
  return CLIENT.js || (CLIENT.js = NAME_SHIM + '\n' + libDecls('var') + '\n' + sinkDecls() + '\n(' + clientMain.toString() + ')(' + jsonScript(CONTENT) + ');\n');
}
const CLIENT = { js: null, hash: null };
function fnv1a(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return (h >>> 0).toString(16).padStart(8, '0');
}
// homepage showcase (full kitchen sink + full 3D engine): its own content-hashed script, fetched lazily by an
// IntersectionObserver loader so the canvas page's first paint never pays for it.
const SHOWCASE = { js: null, hash: null };
export function showcaseJs() { return SHOWCASE.js || (SHOWCASE.js = showcaseScript()); }
export function showcasePath() { return '/showcase.' + (SHOWCASE.hash || (SHOWCASE.hash = fnv1a(showcaseJs()))) + '.js'; }
export function clientPath() { return '/client.' + (CLIENT.hash || (CLIENT.hash = fnv1a(clientScript()))) + '.js'; }

export function renderPage(path) {
  const C = CONTENT;
  const canon = ORIGIN + (path === '/eval' ? '/eval' : '/');
  const home = path !== '/eval'; // `/` = one giant showcase: canvas site, then the full kitchen sink, then the full 3D engine
  const ld = {
    '@context': 'https://schema.org',
    '@type': 'SoftwareSourceCode',
    name: 'cosmic',
    description: DESCRIPTION,
    url: ORIGIN + '/',
    codeRepository: REPO,
    programmingLanguage: 'JavaScript',
    runtimePlatform: 'Web browsers, Cloudflare Workers',
    license: 'https://opensource.org/licenses/MIT',
    version: VERSION,
    author: { '@type': 'Person', name: 'Jordan Coeyman', url: 'https://github.com/acoyfellow' },
    publisher: { '@type': 'Organization', name: 'Customer0', url: 'https://customer0.dev' },
  };
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(TITLE)}</title>
<meta name="description" content="${esc(DESCRIPTION)}">
<link rel="canonical" href="${canon}">
<meta name="robots" content="index, follow">
<meta name="theme-color" content="#141312">
<meta name="color-scheme" content="dark light">
<link rel="manifest" href="/manifest.webmanifest">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="icon" href="/icon-192.png" type="image/png" sizes="192x192">
<link rel="apple-touch-icon" href="/icon-180.png">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="apple-mobile-web-app-title" content="cosmic">
<meta name="application-name" content="cosmic">
<meta property="og:type" content="website">
<meta property="og:site_name" content="cosmic">
<meta property="og:title" content="${esc(TITLE)}">
<meta property="og:description" content="${esc(DESCRIPTION)}">
<meta property="og:url" content="${canon}">
<meta property="og:image" content="${ORIGIN}/icon-512.png">
<meta name="twitter:card" content="summary">
<meta name="twitter:title" content="${esc(TITLE)}">
<meta name="twitter:description" content="${esc(DESCRIPTION)}">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="alternate" type="text/plain" href="/llms.txt" title="llms.txt">
<link rel="alternate" type="application/json" href="/status.json" title="status.json">
<!-- non-render-blocking webfonts: preload the CSS, apply it on load, <noscript> fallback -->
<link rel="preload" as="style" href="${FONTS_CSS}">
<link rel="stylesheet" href="${FONTS_CSS}" media="print" onload="this.media='all'">
<noscript><link rel="stylesheet" href="${FONTS_CSS}"></noscript>
<script type="application/ld+json">${jsonScript(ld)}</script>
<script>document.documentElement.classList.add('js');</script>
<script defer src="${clientPath()}"></script>
<style>
:root{--bg:#141312;--fg:#faf9f7;--mut:#a29d97;--brand:#f38020;color-scheme:dark light}
@media (prefers-color-scheme:light){:root{--bg:#faf9f7;--fg:#141312;--mut:#6b655f}}
*{box-sizing:border-box}
[hidden]{display:none!important}
html,body{overflow-x:clip}
html,body{margin:0;background:var(--bg);color:var(--fg);font-family:"Google Sans Flex","Google Sans",system-ui,-apple-system,sans-serif;-webkit-text-size-adjust:100%}
body{min-height:100vh;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)}
.js body{padding:0}
#c{display:none}
.js #c{display:block;position:fixed;inset:0;width:100%;height:100%;touch-action:pan-y;-webkit-tap-highlight-color:transparent;outline:none}
#spacer{width:1px;pointer-events:none}
.promo{display:none}
.js .promo{display:block;position:fixed;left:0;top:0;width:1px;height:1px;margin:0;box-sizing:border-box;font:400 16px/22px "Google Sans Flex","Google Sans",system-ui,-apple-system,sans-serif;font-size:16px;padding:0 10px;border:2px solid var(--brand);border-radius:12px;background:var(--bg);color:var(--fg);caret-color:var(--brand);outline:none;resize:none;-webkit-appearance:none;appearance:none;visibility:hidden;transform:translate3d(-9999px,0,0);will-change:transform;z-index:2}
.js textarea.promo{padding:10px;overflow:auto}
#safe{position:fixed;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)}
.sr-only,.js #mirror{position:absolute!important;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);clip-path:inset(50%);white-space:nowrap;border:0}
.js #mirror:focus-within{position:fixed!important;left:12px;right:12px;bottom:12px;width:auto;height:auto;clip:auto;clip-path:none;white-space:normal;overflow:auto;max-height:50vh;padding:16px;margin:0;background:var(--bg);border:1px solid var(--brand);border-radius:12px;z-index:10}
#mirror{max-width:760px;margin:0 auto;padding:24px;line-height:1.55}
#mirror a{color:var(--brand)}
#mirror pre{font-family:"Google Sans Code",ui-monospace,monospace;font-size:13px;overflow:auto;padding:12px;border:1px solid #2c2a27;border-radius:10px}
#mirror input,#mirror textarea,#mirror button{font:inherit;font-size:16px}
#ssr-lcp{display:none}
.js #ssr-lcp{display:block;position:absolute;left:0;right:0;top:0;z-index:0;max-width:1200px;margin:0 auto;padding:192px 28px 0;pointer-events:none;-webkit-user-select:none;user-select:none}
#ssr-lcp .ssr-eyebrow{margin:0 0 18px;font:500 12px/17px "Google Sans Code",ui-monospace,monospace;letter-spacing:.12em;color:var(--brand)}
#ssr-lcp .ssr-title{margin:0 0 18px;font:600 84px/84px "Google Sans Flex","Google Sans",system-ui,-apple-system,sans-serif;color:var(--fg)}
#ssr-lcp .ssr-tagline{margin:0;max-width:560px;font:400 22px/32px "Google Sans Flex","Google Sans",system-ui,-apple-system,sans-serif;color:var(--mut)}
@media (max-width:639px){#ssr-lcp{padding:168px 18px 0}#ssr-lcp .ssr-title{font-size:56px;line-height:56px}#ssr-lcp .ssr-tagline{font-size:19px;line-height:28px}}
#sel-layer{display:none}
.js #sel-layer{display:block;position:absolute;left:0;top:0;width:100%;height:0;overflow:visible;z-index:1;pointer-events:none}
#sel-layer .sel{position:absolute;margin:0;padding:0;color:transparent;-webkit-text-fill-color:transparent;-webkit-user-select:text;user-select:text;-webkit-touch-callout:default;cursor:text;pointer-events:none;-webkit-tap-highlight-color:transparent;white-space:pre;overflow:visible}
#sel-layer.live .sel{pointer-events:auto}
#sel-layer .ln{display:block;white-space:pre}
#sel-layer .run{position:absolute;white-space:pre}
#sel-layer .sel-code{overflow:auto;scrollbar-width:none;overscroll-behavior:auto}
#sel-layer .sel-code::-webkit-scrollbar{display:none}
#sel-layer .sel-code pre{display:inline-block;min-width:100%;margin:0;box-sizing:border-box;white-space:pre;font:inherit;line-height:inherit;color:transparent}
#sel-layer ::selection{background:rgba(243,128,32,0.35);color:transparent}
#sel-layer::selection{background:rgba(243,128,32,0.35)}
#portal-clip{display:none}
.js #portal-clip{display:block;position:fixed;inset:0;pointer-events:none;z-index:1;visibility:hidden}
#portal{position:absolute;left:0;top:0;width:380px;height:230px;transform-origin:0 0;will-change:transform;pointer-events:none;border-radius:8px;overflow:hidden;box-shadow:0 0 0 1px var(--brand)}
#portal iframe{display:block;width:100%;height:100%;border:0;background:var(--bg)}
@media (prefers-reduced-motion:reduce){#portal{will-change:auto}}
${home ? SHOWCASE_CSS : ''}
${DIAG_CSS}
</style>
${DIAG_SCRIPT}
</head>
<body>
<section id="ssr-lcp" aria-hidden="true"><p class="ssr-eyebrow">${esc(C.hero.eyebrow)}</p><p class="ssr-title">${esc(C.hero.title)}</p><p class="ssr-tagline">${esc(C.hero.tagline)}</p></section>
<canvas id="c" aria-hidden="true"></canvas>
<div id="sel-layer" aria-hidden="true"></div>
<div id="spacer" aria-hidden="true"></div>
<input id="f-name" class="promo" type="text" maxlength="40" autocomplete="nickname" autocapitalize="words" enterkeyhint="next" aria-label="Name" tabindex="-1">
<textarea id="f-message" class="promo" maxlength="280" autocapitalize="sentences" enterkeyhint="send" aria-label="Message" tabindex="-1"></textarea>
<div id="safe" aria-hidden="true"></div>
<div id="portal-clip"><div id="portal"><iframe id="portal-frame" title="cosmic embed: a same-origin interactive mini-page mounted in a canvas card" referrerpolicy="same-origin"></iframe></div></div>
<main id="mirror" aria-label="cosmic">
  ${aria('nav')}
  ${aria('theme')}
  <section id="s-hero" aria-labelledby="h-hero">
    <p>${esc(C.hero.eyebrow)}</p>
    <h1 id="h-hero">${esc(C.hero.title)}</h1>
    <p>${esc(C.hero.tagline)}</p>
    <p><a href="${REPO}">Source on GitHub</a> · <a href="/cosmic.js">cosmic.js</a> · <a href="/llms.txt">llms.txt</a> · <a href="/bench">Live benchmark: cosmic vs GPU-composited DOM</a> · <a href="/kitchen-sink">Kitchen sink: all the web tech</a> · <a href="/3d">3D: 50,000 WebGL2 instances in 1 draw call</a></p>
    <p>Animated illustration: a Sentinel-2 satellite on a dashed orbit casts dashed trajectory lines onto a ground footprint that morphs between circle, square, triangle and hexagon.</p>
    ${aria('hero')}
  </section>
  <section id="s-demo" aria-labelledby="h-demo">
    <h2 id="h-demo">${esc(C.demo.title)}</h2>
    <p>${esc(C.demo.body)}</p>
    <ul>${C.demo.points.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>
    ${aria('limiter')}
  </section>
  <section id="s-docs" aria-labelledby="h-docs">
    <h2 id="h-docs">${esc(C.docs.title)}</h2>
    <p>${esc(C.docs.body)}</p>
    ${C.docs.code.map((c) => `<h3>${esc(c.title)}</h3>\n    <pre><code>${esc(c.code)}</code></pre>`).join('\n    ')}
    ${aria('docs')}
  </section>
  <section id="s-sink" aria-labelledby="h-sink">
    <h2 id="h-sink">${esc(C.sink.title)}</h2>
    <p>${esc(C.sink.body)}</p>
    ${aria('sink')}
    <p>Animated illustration: ${C.sink.nodes} nodes stored in Float32Array buffers morph between layouts, surrounded by FFT spectrums, oscilloscopes, a waterfall, step matrix, rotary knobs, vertical and horizontal limiters, a vector table and an orthogonal signal bus with traveling data pulses. A live HUD reports FPS, frame time and visible nodes.</p>
  </section>
  <section id="s-board" aria-labelledby="h-board">
    <h2 id="h-board">${esc(C.board.title)}</h2>
    <p>${esc(C.board.body)}</p>
    ${aria('board')}
    <p id="m-status" role="status" aria-live="polite"></p>
    <ul id="m-notes" aria-label="Board notes">${C.seedNotes.map((n) => `<li data-at="${n.at}">${esc(n.name)}: ${esc(n.message)}</li>`).join('')}</ul>
  </section>
  <section id="s-eval" aria-labelledby="h-eval">
    <h2 id="h-eval">${esc(C.eval.title)}</h2>
    <p>${esc(C.eval.body)}</p>
    <ul id="m-eval-badges" aria-label="Eval gate badges">${EVAL_BADGES.map((b) => `<li data-eval-badge="${b}">${b}: pending</li>`).join('')}</ul>
    <h3 data-eval-module="syntax">Syntax highlighter</h3>
    <p>Single-pass tokenizer for JavaScript, TypeScript, JSON and Rust with a line-number gutter, inner scroll and a copy button.</p>
    <pre><code id="m-eval-code">${esc(C.eval.samples.js)}</code></pre>
    ${aria('eval')}
    <h3 data-eval-module="reflow">Reflow stress</h3>
    <p>${esc(C.eval.reflow.replace(/[*\u0060]/g, ''))}</p>
    <h3 data-eval-module="webgl">Nested WebGL canvas</h3>
    <p>An orbital reticle fragment shader renders on a child WebGL canvas and is composited into a morphing card with drawImage(); without WebGL it falls back to Canvas 2D.</p>
    <h3 data-eval-module="iframe">Live iframe portal</h3>
    <p>A same-origin page is mounted in an iframe that tracks the card's projected rect every frame. <a href="/embed">Open the embed page</a>.</p>
  </section>
  <section id="s-hud" aria-label="Render HUD">${aria('hud')}</section>
  <footer><p>${esc(C.footer)} · <a href="${REPO}">github.com/acoyfellow/cosmic</a></p></footer>
</main>
${home ? showcaseHTML(showcasePath()) + '\n' : ''}</body>
</html>`;
}

export function manifest() {
  return {
    id: '/',
    name: 'cosmic',
    short_name: 'cosmic',
    description: DESCRIPTION,
    start_url: '/',
    scope: '/',
    display: 'standalone',
    display_override: ['standalone', 'minimal-ui'],
    orientation: 'any',
    background_color: '#141312',
    theme_color: '#141312',
    lang: 'en',
    dir: 'ltr',
    categories: ['developer', 'productivity', 'utilities'],
    icons: [
      { src: '/favicon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}

export const SW = `// cosmic service worker — network-first with offline fallback.
const CACHE = 'cosmic-${VERSION}-3d';
const PRECACHE = ['/', '/eval', '/embed', '/bench', '/kitchen-sink', '/3d', '/manifest.webmanifest', '/favicon.svg', '/icon-192.png'];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(
    fetch(req).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req).then((hit) => hit || (req.mode === 'navigate' ? caches.match('/') : Response.error())))
  );
});
`;

export const FAVICON = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#141312"/><circle cx="32" cy="32" r="20" fill="none" stroke="#5e5a55" stroke-width="3"/><circle cx="32" cy="32" r="9" fill="#f38020"/><circle cx="46.1" cy="17.9" r="6" fill="#141312"/><circle cx="46.1" cy="17.9" r="3.8" fill="#faf9f7"/></svg>`;

export const EMBED = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<meta name="color-scheme" content="dark light">
<title>cosmic embed</title>
<style>
:root{--bg:#141312;--card:#1b1a18;--fg:#faf9f7;--mut:#a29d97;--line:#2c2a27;--brand:#f38020;color-scheme:dark}
:root[data-theme=light]{--bg:#ffffff;--card:#faf9f7;--fg:#141312;--mut:#6b655f;--line:#e6e1db;color-scheme:light}
*{box-sizing:border-box}
html,body{margin:0;height:100%;background:var(--bg);color:var(--fg);font:14px/1.45 "Google Sans Flex","Google Sans",system-ui,-apple-system,sans-serif;overflow:hidden}
main{height:100%;padding:14px 16px;display:flex;flex-direction:column;gap:10px}
.k{font:500 10px/1 "Google Sans Code",ui-monospace,Menlo,monospace;letter-spacing:.12em;color:var(--brand)}
h1{margin:0;font-size:18px;font-weight:600;line-height:1.2}
.row{display:flex;align-items:center;gap:10px}
button{font:600 13px/1 inherit;font-family:inherit;background:var(--brand);color:#141312;border:0;border-radius:999px;padding:9px 14px;cursor:pointer}
button:active{transform:scale(.97)}
output,.m{font:500 11px/1.3 "Google Sans Code",ui-monospace,Menlo,monospace;color:var(--mut)}
label{display:flex;align-items:center;gap:8px;font-size:12px;color:var(--mut)}
input[type=range]{flex:1;accent-color:var(--brand)}
</style>
</head>
<body>
<main>
<div class="k">IFRAME · SAME-ORIGIN · /embed</div>
<h1>Live DOM inside a canvas card.</h1>
<div class="row"><button id="b" type="button">ping canvas</button><output id="n">0 pings</output></div>
<label for="r">gain <input id="r" type="range" min="0" max="100" value="62"> <output id="rv">62</output></label>
<p class="m" id="t"></p>
</main>
<script>
(function () {
  var n = 0, root = document.documentElement, q = new URLSearchParams(location.search);
  function theme(t) { root.dataset.theme = t === 'light' ? 'light' : 'dark'; }
  theme(q.get('theme') || (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark'));
  function send(m) { m.type = 'cosmic-embed'; if (parent !== window) parent.postMessage(m, location.origin); }
  document.getElementById('b').addEventListener('click', function () { n++; document.getElementById('n').textContent = n + (n === 1 ? ' ping' : ' pings'); send({ kind: 'ping', n: n }); });
  document.getElementById('r').addEventListener('input', function (e) { document.getElementById('rv').textContent = e.target.value; send({ kind: 'gain', value: Number(e.target.value) }); });
  addEventListener('message', function (e) { if (e.origin === location.origin && e.data && e.data.type === 'cosmic-theme') theme(e.data.theme); });
  var t = document.getElementById('t');
  function tick() { t.textContent = 'DOM clock ' + new Date().toISOString().slice(11, 19) + ' UTC · pointer-events follow the canvas camera'; }
  tick(); setInterval(tick, 1000);
  send({ kind: 'ready' });
})();
</script>
</body>
</html>
`;

export const AI_AGENTS = ['GPTBot', 'ChatGPT-User', 'OAI-SearchBot', 'ClaudeBot', 'Claude-User', 'Claude-SearchBot', 'anthropic-ai', 'PerplexityBot', 'Perplexity-User', 'Google-Extended', 'Applebot-Extended', 'CCBot', 'Meta-ExternalAgent', 'Amazonbot', 'DuckAssistBot', 'MistralAI-User'];
const ROBOTS = `# cosmic welcomes search engines and AI agents. Agent guide: ${ORIGIN}/llms.txt\nUser-agent: *\nAllow: /\n\n${AI_AGENTS.map((a) => 'User-agent: ' + a).join('\n')}\nAllow: /\n\nSitemap: ${ORIGIN}/sitemap.xml\n`;

const SITEMAP = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>${ORIGIN}/</loc><changefreq>weekly</changefreq><priority>1.0</priority></url>
  <url><loc>${ORIGIN}/eval</loc><changefreq>weekly</changefreq><priority>0.8</priority></url>
  <url><loc>${ORIGIN}/bench</loc><changefreq>weekly</changefreq><priority>0.8</priority></url>
  <url><loc>${ORIGIN}/kitchen-sink</loc><changefreq>weekly</changefreq><priority>0.8</priority></url>
  <url><loc>${ORIGIN}/3d</loc><changefreq>weekly</changefreq><priority>0.8</priority></url>
  <url><loc>${ORIGIN}/llms.txt</loc><changefreq>weekly</changefreq><priority>0.5</priority></url>
  <url><loc>${ORIGIN}/cosmic.js</loc><changefreq>weekly</changefreq><priority>0.5</priority></url>
</urlset>
`;

const LLMS = `# cosmic

> ${DESCRIPTION}

Live: ${ORIGIN}/
Source: ${REPO}
Library (ESM): ${ORIGIN}/cosmic.js
Status: ${ORIGIN}/status.json

## API
- row(props?, ...children) — horizontal container. props: gap, pad, h, grow, align ('start'), stackBelow (px; auto-stacks to a column below this width).
- col(props?, ...children) — vertical container. props: gap, pad, w, h, grow, align ('center').
- Leaves are plain objects: { id, w?, h? (number or (w) => number), grow?, draw?, onTap? }.
- solveLayout(tree, { x, y, w, h? }) → { rects: [{ id, x, y, w, h, dir, node }], byId, width, height }.
- drawTextWrap(ctx, text, x, y, maxW, lineH, { draw?, maxLines? }) → { lines, height, width }.
- createCosmic(canvas, { render(ctx, state, api), onResize?, idle?(state), settleFrames? }) → { ctx, state, resize, hit, region, wake, setAutoSleep, stop }. With idle() the loop sleeps at 0 FPS once settled and wakes on any input or api.wake().
- defineModule({ id, role, label, value?, render?, actions }) → { node(), tag(), regions(), aria, tools, run() }; compileScene(modules) → { tools, act(), byId }; ariaHTML / ariaMount / ariaSync render the sr-only mirror.
- createTileCache({ max }) → draw(ctx, id, rect, theme, version, dpr, paint): static cards paint once into an OffscreenCanvas and composite with one drawImage (0 fillText per frame).
- createPromoter({ elements, read, write }) → promote(key, rect, scrollY) / place() / demote(reason): native <input>/<textarea> overlay aligned with translate3d over a canvas field; projectRect(rect, scrollY).
- parseInline('regular **bold** \`code\`') → spans; layoutRich(ctx, spans, maxW, { fonts, lineH, codePad, cache }) → { lines, height } (hard-breaks unbroken SHA-256 / URLs); drawRich(ctx, layout, x, y, { colors }).
- tokenize(src, 'js'|'ts'|'json'|'rust') → lines of { k, s } tokens (keyword, string, number, comment, fn, type, punct, plain); drawCode(ctx, lines, box, { font, lineH, pal, scrollY, scrollX }); syntaxTheme('dark'|'light').

## Agent surfaces on the live site
- window.__cosmic: state, layout(), navigate(section), setLimit(n), setTheme(t), toggleMorph(), fill(key, value), submit(), postNote(name, message).
- window.__cosmic.sinkLayout('snap'|'grid'|'ring'|'wave'), window.__cosmic.perf → { fps, frameMs, stepMs, visible, total }.
- window.__cosmic.eval → live EVAL gate report (badges SYNTAX, REFLOW, WEBGL, IFRAME, ARIA, 2400-SOA + benchmark numbers); window.__cosmic.evalLang('rust').
- window.__cosmic.act(name, args) runs any module action by tool name or "<module>.<action>" (and wakes the render loop).
- WebMCP (navigator.modelContext), compiled from defineModule() specs: ${SCENE.tools.map((t) => t.name).join(', ')}.
- Modules: ${SCENE.modules.map((m) => m.id + ' [' + m.actions.map((a) => a.name).join(', ') + ']').join(' · ')}.

## Kitchen sink engine (Float32Array SoA)
- createSink(n, { w, h }) → engine with flat x/y/vx/vy/tx/ty/ox/oy/ph Float32Array buffers (zero per-frame allocation).
- sinkLayout(engine, 'snap'|'grid'|'ring'|'wave') retargets every node; sinkStep(engine, dt, t) advances the springs.
- sinkDraw(engine, ctx, view, size, pass) batches visible nodes into one path with frustum culling; sinkGuides draws dashed trajectories.
- Every canvas section is mirrored by a real sr-only DOM tree (headings, range input, form) that syncs both ways.
- 1:1 native text selection: prose, code and reflow text have a transparent-ink DOM twin (#sel-layer) with the exact canvas font, line-height, tracking and line breaks, so drag / double-click / triple-click / Cmd+C / iOS long-press select like plain HTML. window.__cosmic.selection → { live, blocks, copies, reflowHold, text }.

## EVAL view (${ORIGIN}/eval)
- Syntax highlighter: JS/TS/JSON/Rust, gutter, inner scroll, COPY.
- Reflow stress: mixed regular/bold/code spans + 64-char SHA-256 + long URL, width morphing 220–640px every frame.
- Nested WebGL: SDF orbital reticle shader on a child canvas, composited via drawImage(), Canvas 2D fallback (?webgl=0).
- iframe portal: same-origin ${ORIGIN}/embed synced to the card's projected rect with translate3d + scale; pointer-events none while panning, pinching, scrolling or morphing.

## BENCH view (${ORIGIN}/bench)
- Live head-to-head on the visitor's own device: cosmic Canvas2D SoA vs GPU-composited DOM (transform: translate3d, will-change: transform, contain: layout style paint).
- Round 1: ${BENCH_CONFIG.nodes}-node simultaneous spring morph, ${BENCH_CONFIG.morphFrames} measured frames per engine (+${BENCH_CONFIG.warmup} warm-up), identical Float32Array spring math.
- Round 2: ${BENCH_CONFIG.waves} live 60 Hz waveforms (${BENCH_CONFIG.samples} samples each), ${BENCH_CONFIG.waveFrames} measured frames: one Canvas2D path vs ${BENCH_CONFIG.waves} <svg><polyline> elements.
- Metrics: requestAnimationFrame delta P50 / P95 / P99 ms, dropped frames (> ${BENCH_CONFIG.budgetMs} ms), JS ms inside the rAF callback, DOM node count.
- Headless: await window.__cosmicBench.run({ nodes?, waves?, morphFrames?, waveFrames? }) resolves to the JSON scorecard (also window.__cosmicBench.last); ?autorun=1 starts it on load.

## KITCHEN SINK view (${ORIGIN}/kitchen-sink)
- 1,000-row canvas-virtualized table: inner scroll, header-click sort, live filter, only visible rows painted.
- Web Audio synth (AudioContext + BiquadFilter + AnalyserNode) with live FFT bars; synthetic fallback when audio is blocked.
- Native form controls (select, color, date, checkboxes, range, file dropzone) driving a canvas preview.
- Unicode / emoji ZWJ / CJK / RTL Arabic + Hebrew / clickable links in DOM, mirrored on canvas with ctx.direction.
- CMUX-style BSP tiling: drag pane headers to split (edge) or swap (centre), drag gutters or arrow keys to resize.
- window.__cosmicSink: table.sort(i) / table.filter(q) / table.state, audio.toggle() / audio.state, form.state, bsp.move(id, target, zone) / swap / split / close / resize(path, ratio) / tree.

## 3D view (${ORIGIN}/3d)
- Zero-dependency WebGL2 engine: ${E3D_CONFIG.instances.toLocaleString('en-US')} lit cube instances (${(E3D_CONFIG.instances * E3D_CONFIG.trisPerInstance).toLocaleString('en-US')} triangles) in ${E3D_CONFIG.drawCalls} gl.drawElementsInstanced call, simulated in Float32Array SoA and uploaded with one bufferSubData per frame.
- Modes: 2D GRID, TERRAIN, GALAXY, BOIDS 3D, COCKPIT, SDF RAYMARCH (fullscreen raymarch: smin CSG, soft penumbra shadows, #f38020 Fresnel rim).
- 3D-projected live native DOM card: world anchor → MVP → translate3d/scale, real editable <input>, pointer-events: none while orbiting.
- Engine profiler HUD: DRAW CALLS, INSTANCES, TRIS, STEP ms, FPS, rolling frame-time sparkline.
- Agent API: window.__cosmic3d.setMode('grid'|'terrain'|'galaxy'|'boids'|'cockpit'|'sdf') / orbit(on) / camera({ yaw, pitch, dist }) / setCardText(s) / stats() / state. AGENT ORBIT button, keys 1–6 and O, ?mode=sdf&orbit=1.
- Graceful fallback message when WebGL2 is unavailable; the API still answers with supported: false.

## Sections
START · DEMO · DOCS · SINK · BOARD · EVAL · BENCH (/bench) · KITCHEN SINK (/kitchen-sink) · 3D (/3d)

## Homepage showcase (${ORIGIN}/)
- / is one page: the canvas site (START → EVAL), then the full KITCHEN SINK (#showcase-kit), then the full 3D WebGL2 engine (#showcase-3d) as the footer showcase.
- Perf gating: the showcase script is fetched lazily by IntersectionObserver, each module boots only when scrolled near, and each requestAnimationFrame loop only runs while on screen.
- window.__cosmicShowcase: state() / booted / mountAll() / boot('kit'|'e3d') / kit (= window.__cosmicSink) / e3d (= window.__cosmic3d).
`;

export function status() {
  return {
    name: 'cosmic',
    version: VERSION,
    ok: true,
    url: ORIGIN + '/',
    repo: REPO,
    exports: Object.keys(LIB),
    modules: SCENE.modules.map((m) => ({ id: m.id, role: m.role, label: m.label, actions: m.actions.map((a) => a.name) })),
    tools: SCENE.tools.map((t) => t.name),
    sections: SECTIONS,
    sink: { nodes: CONTENT.sink.nodes, layouts: SINK_MODES, engine: Object.keys(SINK_LIB), storage: 'Float32Array SoA' },
    eval: { url: ORIGIN + '/eval', embed: '/embed', badges: EVAL_BADGES, languages: EVAL_LANGS },
    bench: { url: ORIGIN + '/bench', api: 'window.__cosmicBench.run()', rounds: BENCH_ROUNDS.map((r) => r.id), config: BENCH_CONFIG },
    kitchenSink: { url: ORIGIN + '/kitchen-sink', api: 'window.__cosmicSink', modules: KITCHEN_MODULES },
    showcase: { url: ORIGIN + '/', api: 'window.__cosmicShowcase', sections: SHOWCASE_SECTIONS, embeds: ['kitchen-sink', '3d'] },
    engine3d: { url: ORIGIN + '/3d', api: 'window.__cosmic3d', instances: E3D_CONFIG.instances, tris: E3D_CONFIG.instances * E3D_CONFIG.trisPerInstance, drawCalls: E3D_CONFIG.drawCalls, modes: E3D_CONFIG.modes },
    pwa: { manifest: '/manifest.webmanifest', serviceWorker: '/sw.js' },
    indexing: { robots: '/robots.txt', sitemap: '/sitemap.xml', llms: '/llms.txt' },
  };
}

const SEC = {
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'strict-origin-when-cross-origin',
  'permissions-policy': 'camera=(), microphone=(), geolocation=()',
};
function send(body, type, extra) {
  return new Response(body, { headers: { 'content-type': type, ...SEC, ...(extra || {}) } });
}
function b64(s) {
  const bin = atob(s); const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

// static, content-addressed-by-release assets: favicon + PNG icons never change under the same URL
export const IMMUTABLE = { 'cache-control': 'public, max-age=31536000, immutable' };
const PAGES = {};
export default {
  async fetch(request) {
    const url = new URL(request.url);
    const p = url.pathname;
    if (request.method !== 'GET' && request.method !== 'HEAD') return new Response('method not allowed', { status: 405, headers: { 'content-type': 'text/plain; charset=utf-8', allow: 'GET, HEAD', ...SEC } });
    const short = { 'cache-control': 'public, max-age=300' };
    switch (p) {
      case '/':
      case '/index.html':
      case '/eval':
      case '/eval/': {
        const key = p.startsWith('/eval') ? '/eval' : '/';
        PAGES[key] = PAGES[key] || renderPage(key);
        return send(PAGES[key], 'text/html; charset=utf-8', { 'cache-control': 'public, max-age=60', link: `<${ORIGIN}${key}>; rel="canonical"` });
      }
      case '/bench':
      case '/bench/':
        PAGES.bench = PAGES.bench || renderBench();
        return send(PAGES.bench, 'text/html; charset=utf-8', { 'cache-control': 'public, max-age=60', link: `<${ORIGIN}/bench>; rel="canonical"` });
      case '/kitchen-sink':
      case '/kitchen-sink/':
        PAGES.kitchen = PAGES.kitchen || renderKitchen();
        return send(PAGES.kitchen, 'text/html; charset=utf-8', { 'cache-control': 'public, max-age=60', link: `<${ORIGIN}/kitchen-sink>; rel="canonical"` });
      case '/3d':
      case '/3d/':
        PAGES.e3d = PAGES.e3d || render3d();
        return send(PAGES.e3d, 'text/html; charset=utf-8', { 'cache-control': 'public, max-age=60', link: `<${ORIGIN}/3d>; rel="canonical"` });
      case '/embed':
        return send(EMBED, 'text/html; charset=utf-8', { 'cache-control': 'public, max-age=300', 'content-security-policy': "frame-ancestors 'self'", 'x-frame-options': 'SAMEORIGIN' });
      case '/manifest.webmanifest':
        return send(JSON.stringify(manifest(), null, 2), 'application/manifest+json; charset=utf-8', short);
      case '/sw.js':
        return send(SW, 'text/javascript; charset=utf-8', { 'cache-control': 'no-cache', 'service-worker-allowed': '/' });
      case '/favicon.svg':
        return send(FAVICON, 'image/svg+xml', IMMUTABLE);
      case '/favicon.ico':
        return Response.redirect(url.origin + '/favicon.svg', 301);
      case '/robots.txt':
        return send(ROBOTS, 'text/plain; charset=utf-8', short);
      case '/sitemap.xml':
        return send(SITEMAP, 'application/xml; charset=utf-8', short);
      case '/llms.txt':
        return send(LLMS, 'text/plain; charset=utf-8', short);
      case '/status.json':
        return send(JSON.stringify(status(), null, 2), 'application/json; charset=utf-8', { 'cache-control': 'no-cache', 'access-control-allow-origin': '*' });
      case '/client.js':
        return send(clientScript(), 'text/javascript; charset=utf-8', short);
      case '/cosmic.js':
        return send(librarySource(), 'text/javascript; charset=utf-8', { ...short, 'access-control-allow-origin': '*' });
    }
    if (p === clientPath()) return send(clientScript(), 'text/javascript; charset=utf-8', IMMUTABLE);
    if (p === showcasePath()) return send(showcaseJs(), 'text/javascript; charset=utf-8', IMMUTABLE);
    if (p === '/showcase.js') return send(showcaseJs(), 'text/javascript; charset=utf-8', short);
    const icon = p.slice(1);
    if (ICONS[icon]) return send(b64(ICONS[icon]), 'image/png', IMMUTABLE);
    return new Response('not found', { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8', ...SEC } });
  },
};
