import { mcpToolsToCosm } from './mcp2cosm.js';
import { lintCosm, diffCosm } from './cosm-check.js';
import { htmlToCosm } from './html2cosm.js';
import { appRuntimeModuleSource, COSMIC_SKILL_MD } from './app-runtime.js';
import { MARKS, COSMIC_FAVICON_SVG, COSMIC_MARK_SVG, COSMIC_WORDMARK_SVG } from './lab/pages/brand.js';
export { TransfusionRoom } from './transfusion-room.js';
import { expandCosmComponents, cosmToJson, jsonToCosm, applyCosmPatch, cosmToHtml, COSM_PALETTES, resolveThemeTokens, applyCosmOps, __cosmicHydrate, cosmicHydrationScript, cosmicApp } from './cosm.js';
import { LOCK_AURA_MOODS, LOCK_AURA_PALETTE, clamp01, hexToRgb, rgba, normalizeRadii, offsetRectRadii, superellipsePoint, roundedRectPath, createPerimSampler, perimSample, strokePerimArc, paintLockAuraFrame, tintPalette, buildWorkerSource, normalizeLockAuraState, mountLockAura } from './lock-aura.js';
import { handleLab } from './lab/index.js';
import { AURA_BRIDGE_JS, EMITTERS_JS, REFLEX_JS, WORLD3D_GENOME_JS, WORLD3D_GLTF_JS, WORLD3D_JS } from './served-modules.js';
import { HOME_CSP, renderHomeCss, renderHomeJs, renderHomePage } from './home.js';
import { renderComponentsCss, renderComponentsJs, renderComponentsPage } from './components-page.js';
import { renderDocsCss, renderDocsJs, renderDocsMarkdown, renderDocsPage } from './docs-page.js';
import { renderBenchCss, renderBenchJs, renderBenchJson, renderBenchPage } from './bench-page.js';
import { FLEX_CSS, FLEX_INIT, FLEX_JS, flexNav } from './flex-nav.js';
import { embedWcJS, embedKumoCSS } from './embed-wc.js';
// cosmic — Cloudflare Worker serving the self-rendered cosmic site, PWA shell and indexing files.
import { row, col, solveLayout, drawTextWrap, parseInline, layoutRich, drawRich, createCosmic, tokenize, drawCode, syntaxTheme, defineModule, compileScene, ariaHTML, ariaMount, ariaSync, createTileCache, projectRect, createPromoter } from './cosmic.js';
import { createSink, sinkLayout, sinkStep, sinkDraw, sinkGuides } from './sink.js';
import { clientMain } from './client.js';
import { ICONS } from './icons.js';
import { SAMPLES, REFLOW_TEXT } from './samples.js';
import { E3D_CONFIG, E3D_CAMS, E3D_LIB, E3D_MODES } from './engine3d.js';
import { ALIEN_LANDMARKS, ALIEN_LIB } from './alien.js';
import { DIAG_CSS, DIAG_SCRIPT } from './diag.js';
import { handleMcp, cosmicSpecSchema, MCP_PATH, MCP_UI_URI, MCP_UI_MIME, MCP_PROTOCOL, MCP_NODE_TYPES, COSMIC_RENDER_TOOL, COSMIC_EMIT_EVENT_TOOL, MCP_TOOLS, SCENE_MODES, FIELD_INPUTS, DEFAULT_EVENT_HOSTS, parseEventHosts, RENDERERS } from './mcp.js';
export { E3D_CONFIG };
// ONE page, 100% cosmic dogfood: every visible section on `/` is laid out by row()/col()/solveLayout() and painted by
// createCosmic() on <canvas id="c">. The old standalone routes 301 to their canvas sections so links never 404.
export const PAGES_LIST = ['/'];
export const REDIRECTS = { '/kitchen-sink': '/#sink', '/3d': '/#3d', '/eval': '/#eval' };
export const PAGE_ROUTES = Object.keys(REDIRECTS);

export const ORIGIN = 'https://cosmic.customer0.dev';
export const VERSION = '0.1.0';
export const SECTIONS = ['start', 'demo', 'docs', 'sink', 'board', 'eval', 'slides', '3d', 'cost', 'lab'];
export const MCP_URL = 'https://cosmic.customer0.dev/mcp';
export const SLIDE_MOVEMENTS = ['monolith', 'velvet', 'subway'];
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
// zero-dep WebGL2 engine (pure SoA field + matrices + gl3dCreate renderer) for the canvas 3D section, inlined the same way.
const e3dDecls = () => Object.entries({ ...E3D_LIB, ...ALIEN_LIB }).map(([n, f]) => 'var ' + n + ' = (' + f.toString() + ');').join('\n\n');

// 100% real measured receipts: claude-opus-5-6 (thinking=off, 0-shot, avg across 3 UI tasks).
// Every surface that quotes a number (canvas, ARIA mirror, tools, status.json, llms.txt) reads it from here.
const COST_RECEIPTS = {
  title: 'COSM wire token cost',
  body: 'Measured on claude-opus-5-6 (thinking=off, 0-shot, avg across 3 UI tasks): COSM agent wire (compiles losslessly to Cosmic JSON) vs raw HTML, CSS, and JS. Full 4-format benchmark at /cosm.',
  model: 'claude-opus-5-6',
  a: 'COSM wire', b: 'Raw HTML+CSS+JS',
  metrics: [
    { key: 'tokens', label: 'OUTPUT TOKENS', a: 269, b: 2204, fa: '269', fb: '2,204', win: '8.2× fewer' },
    { key: 'latency', label: 'LATENCY', a: 4.12, b: 15.59, fa: '4.12 s', fb: '15.59 s', win: '3.78× faster' },
    { key: 'cost', label: 'OUTPUT COST', a: 0.0067, b: 0.0551, fa: '$0.0067', fb: '$0.0551', win: '88% cheaper' },
    { key: 'payload', label: 'PAYLOAD', a: 0.474, b: 4.976, fa: '474 B', fb: '4.98 KB', win: '10.5× smaller', na: 'COSM', nb: 'raw HTML/CSS/JS' },
  ],
  mcp: MCP_URL, tool: 'cosmic_render', uri: 'ui://cosmic/app',
};
const COST_RACE = (([tok, lat, usd]) => ({
  a: `${tok.fa} tokens at ${lat.fa} (${usd.fa})`, b: `${tok.fb} tokens at ${lat.fb} (${usd.fb})`,
  doneA: lat.fa, doneB: lat.fb, pctB: Math.floor((lat.a / lat.b) * 100), wasted: (lat.b - lat.a).toFixed(1),
  fast: +(lat.b / 3).toFixed(1), taller: (tok.b / tok.a).toFixed(1) + '×', finish: { cosmic_render: lat.a, raw: lat.b },
}))(COST_RECEIPTS.metrics);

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
  { id: 'slides', role: 'group', label: 'Zero-text benchmark slideshow', actions: {
    slide_go: { label: 'Movement', description: 'Jump the zero-text 3-movement slideshow to a movement: monolith (Obsidian Monolith & 8-Point Crown), velvet (Velvet Parallax & Silk Ribbons) or subway (Brooklyn Subway Mosaic).', params: { movement: { type: 'string', enum: SLIDE_MOVEMENTS, default: 'monolith' } } },
  } },
  { id: 'e3d', role: 'group', label: '3D engine', actions: {
    e3d_mode: { label: 'Engine mode', description: 'Switch the 50,000-instance WebGL2 engine mode (grid, terrain, galaxy, boids, cockpit, sdf).', params: { mode: { type: 'string', enum: E3D_MODES, default: 'grid' } } },
    e3d_orbit: { label: 'Agent orbit', description: 'Toggle AGENT ORBIT: the camera auto-orbits the scene.', domId: 'm-e3d-orbit' },
    e3d_stats: { read: true, label: '3D profiler', description: 'Read the live 3D profiler: draw calls, instances, tris, step ms, FPS, WebGL2 support and GPU.' },
  } },
  { id: 'cost', role: 'group', label: 'Agent cost benchmark', actions: {
    cost_replay: { label: 'Replay race', description: `Replay the live token-streaming race from 0 s: ${COST_RECEIPTS.a} (${COST_RACE.a}) vs ${COST_RECEIPTS.b} (${COST_RACE.b}), painted on the canvas.`, domId: 'm-cost-replay' },
    cost_speed: { label: 'Race speed', description: `Set the race speed: 3 = 3× FAST (the ${COST_RACE.doneB} race in ≈${COST_RACE.fast} s), 1 = 1× REAL TIME (the full ${COST_RACE.doneB} wait). Omit to toggle.`, params: { speed: { type: 'string', enum: ['3', '1'], default: '3' } } },
    copy_mcp_url: { label: 'Copy MCP URL', description: 'Copy the live cosmic MCP Apps endpoint (https://cosmic.customer0.dev/mcp) to the clipboard.', domId: 'm-cost-copy' },
    cost: { read: true, label: 'Cost benchmark', description: 'Read the measured claude-opus-5-6 cost receipts: COSM wire vs raw HTML+CSS+JS output tokens, latency, output cost and payload.' },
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
    tagline: 'Canvas layout and rendering for the web. Plain ESM, native text and inputs, ARIA mirror, and MCP Apps.',
  },
  demo: {
    title: 'Responsive canvas layout',
    body: 'Drag the knob or resize the window. When the container narrows, the limiter switches from horizontal to vertical using the same state and layout pass.',
    points: [
      'Layout is solved every frame from a row/col tree — no DOM reflow.',
      'Narrow boxes flip the limiter vertical; wide boxes lay it flat.',
      'The sr-only range input mirrors the value both ways.',
    ],
  },
  docs: {
    title: 'API',
    body: 'Four exports in plain ESM. Import from /cosmic.js or copy src/cosmic.js directly.',
    code: [
      { title: 'row + col', code: "import { row, col } from '/cosmic.js'\n\nconst tree = row({ gap: 16, stackBelow: 820 },\n  col({ grow: 1 }, { id: 'copy', h: 120 }),\n  { id: 'chart', grow: 2, h: 320 })" },
      { title: 'solveLayout', code: "const { rects, byId, height } =\n  solveLayout(tree, { x: 0, y: 0, w: 1024 })\n\n// byId.chart → { x, y, w, h, dir }\n// rows below stackBelow become columns" },
      { title: 'drawTextWrap', code: "ctx.font = '400 16px \"Google Sans Flex\"'\nconst { lines, height } =\n  drawTextWrap(ctx, copy, x, y, maxW, 22)\n\n// draw:false measures without painting" },
      { title: 'createCosmic', code: "createCosmic(canvas, {\n  render(ctx, { w, h, t, dt }, api) {\n    api.region({ x, y, w, h, onTap })\n  }\n})" },
    ],
  },
  sink: {
    title: '2,400-node stress test',
    body: '23 modules backed by a single Float32Array particle buffer. Switch between SNAP, GRID, RING, and WAVE or drag the field; the HUD reports frame time and cache hits.',
    nodes: 2400,
  },
  board: {
    title: 'Notes',
    body: 'Canvas fields focus a 16px native input so iOS does not zoom, and the sr-only form stays synced with canvas state.',
  },
  eval: {
    title: 'Edge-case checks',
    body: 'Four tests on one canvas: syntax highlighting, live word reflow with unbroken SHA-256 strings, a nested WebGL pass composited with drawImage(), and an iframe portal synced to its layout rect.',
    badges: EVAL_BADGES,
    langs: EVAL_LANGS,
    samples: SAMPLES,
    reflow: REFLOW_TEXT,
  },
  slides: {
    title: 'Particle studies',
    body: 'Three canvas scenes (4,500 orbital shards, 2,400 parallax motes, and 6,000 mosaic tiles) that only animate while in view. Click the dots to switch scenes or hold to speed up.',
    movements: SLIDE_MOVEMENTS,
    period: 6.5,
  },
  e3d: Object.assign({
    title: 'WebGL2 instancing and SDF',
    body: '50,000 lit cubes (600,000 triangles) rendered from a Float32Array via gl.drawElementsInstanced, alongside a raymarched SDF. Controls and profiler paint on the 2D canvas; only the WebGL2 viewport uses a DOM canvas. Drag to orbit.',
    cams: E3D_CAMS,
  }, E3D_CONFIG),
  cost: COST_RECEIPTS,
  lab: {
    title: 'Live 3D world',
    body: 'Raymarched WebGL2 scene with floating beacons into the three render targets. Drag to orbit, flip the breaker for anomalies, or switch 2D/3D.',
    cards: ALIEN_LANDMARKS,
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
  return '// cosmic v' + VERSION + ' — ' + REPO + '\n' + NAME_SHIM + '\n' + libDecls('export const') + '\nexport const COSM_PALETTES = ' + JSON.stringify(COSM_PALETTES) + ';\nexport ' + expandCosmComponents.toString() + '\nexport ' + cosmToJson.toString() + '\nexport ' + jsonToCosm.toString() + '\nexport ' + applyCosmPatch.toString() + '\nexport ' + applyCosmOps.toString() + '\nexport ' + resolveThemeTokens.toString() + '\nexport ' + cosmToHtml.toString() + '\nexport ' + __cosmicHydrate.toString() + '\nexport ' + cosmicHydrationScript.toString() + '\nexport ' + cosmicApp.toString() + '\n';
}

// The client (inlined LIB + SoA engine + clientMain(CONTENT)) ships as one content-hashed, immutable,
// deferred script: the HTML stays small so the SSR hero paints first, and repeat visits hit the cache.
export function clientScript() {
  return CLIENT.js || (CLIENT.js = NAME_SHIM + '\n' + libDecls('var') + '\n' + sinkDecls() + '\n' + e3dDecls() + '\n(' + clientMain.toString() + ')(' + jsonScript(CONTENT) + ');\n');
}
const CLIENT = { js: null, hash: null };
function fnv1a(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return (h >>> 0).toString(16).padStart(8, '0');
}
export function clientPath() { return '/client.' + (CLIENT.hash || (CLIENT.hash = fnv1a(clientScript()))) + '.js'; }

export function renderPage() {
  const C = CONTENT;
  const canon = ORIGIN + '/';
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
<script>document.documentElement.classList.add('js');${FLEX_INIT}</script>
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
.js #c{display:block;position:fixed;left:var(--fx-l);top:var(--fx-t);width:calc(100% - var(--fx-l));height:calc(100% - var(--fx-t));touch-action:pan-y;-webkit-tap-highlight-color:transparent;outline:none}
#spacer{width:1px;margin-top:var(--fx-t);pointer-events:none}
.promo{display:none}
.js .promo{display:block;position:fixed;left:var(--fx-l);top:var(--fx-t);width:1px;height:1px;margin:0;box-sizing:border-box;font:400 16px/22px "Google Sans Flex","Google Sans",system-ui,-apple-system,sans-serif;font-size:16px;padding:0 10px;border:2px solid var(--brand);border-radius:12px;background:var(--bg);color:var(--fg);caret-color:var(--brand);outline:none;resize:none;-webkit-appearance:none;appearance:none;visibility:hidden;transform:translate3d(-9999px,0,0);will-change:transform;z-index:2}
.js textarea.promo{padding:10px;overflow:auto}
#safe{position:fixed;visibility:hidden;pointer-events:none;padding:0 env(safe-area-inset-right) env(safe-area-inset-bottom) 0}
.sr-only,.js #mirror{position:absolute!important;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);clip-path:inset(50%);white-space:nowrap;border:0}
.js #mirror:focus-within{position:fixed!important;left:12px;right:12px;bottom:12px;width:auto;height:auto;clip:auto;clip-path:none;white-space:normal;overflow:auto;max-height:50vh;padding:16px;margin:0;background:var(--bg);border:1px solid var(--brand);border-radius:12px;z-index:10}
#mirror{max-width:760px;margin:0 auto;padding:24px;line-height:1.55}
#mirror a{color:var(--brand)}
#mirror pre{font-family:"Google Sans Code",ui-monospace,monospace;font-size:13px;overflow:auto;padding:12px;border:1px solid #2c2a27;border-radius:10px}
#mirror input,#mirror textarea,#mirror button{font:inherit;font-size:16px}
#ssr-lcp{display:none}
.js #ssr-lcp{display:block;position:absolute;left:var(--fx-l);right:0;top:var(--fx-t);z-index:0;max-width:1200px;margin:0 auto;padding:60px 28px 0;pointer-events:none;-webkit-user-select:none;user-select:none}
#ssr-lcp .ssr-eyebrow{margin:0 0 18px;font:500 12px/17px "Google Sans Code",ui-monospace,monospace;letter-spacing:.12em;color:var(--brand)}
#ssr-lcp .ssr-title{margin:0 0 18px;font:600 84px/84px "Google Sans Flex","Google Sans",system-ui,-apple-system,sans-serif;color:var(--fg)}
#ssr-lcp .ssr-tagline{margin:0;max-width:560px;font:400 22px/32px "Google Sans Flex","Google Sans",system-ui,-apple-system,sans-serif;color:var(--mut)}
@media (max-width:639px),(min-width:680px) and (max-width:699px){#ssr-lcp{padding:28px 18px 0}#ssr-lcp .ssr-title{font-size:56px;line-height:56px}#ssr-lcp .ssr-tagline{font-size:19px;line-height:28px}}
#sel-layer{display:none}
.js #sel-layer{display:block;position:absolute;left:var(--fx-l);top:var(--fx-t);width:calc(100% - var(--fx-l));height:0;overflow:clip visible;z-index:1;pointer-events:none}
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
.js #portal-clip{display:block;position:fixed;inset:var(--fx-t) 0 0 var(--fx-l);pointer-events:none;z-index:1;visibility:hidden}
#portal{position:absolute;left:0;top:0;width:380px;height:230px;transform-origin:0 0;will-change:transform;pointer-events:none;border-radius:8px;overflow:hidden;box-shadow:0 0 0 1px var(--brand)}
#portal iframe{display:block;width:100%;height:100%;border:0;background:var(--bg)}
@media (prefers-reduced-motion:reduce){#portal{will-change:auto}}
#gl3d-portal{display:none}
.js #gl3d-portal{display:block;position:fixed;left:var(--fx-l);top:var(--fx-t);width:1px;height:1px;margin:0;z-index:1;visibility:hidden;transform:translate3d(-9999px,0,0);transform-origin:0 0;will-change:transform;border-radius:10px;background:#141312;touch-action:pan-y;cursor:grab;outline:none;-webkit-tap-highlight-color:transparent}
.js #gl3d-portal:active{cursor:grabbing}
${FLEX_CSS}${DIAG_CSS}
</style>
${DIAG_SCRIPT}
</head>
<body>
${flexNav({ path: '/', theme: true })}
<section id="ssr-lcp" aria-hidden="true"><p class="ssr-eyebrow">${esc(C.hero.eyebrow)}</p><p class="ssr-title">${esc(C.hero.title)}</p><p class="ssr-tagline">${esc(C.hero.tagline)}</p></section>
<canvas id="c" aria-hidden="true"></canvas>
<div id="sel-layer" aria-hidden="true"></div>
<div id="spacer" aria-hidden="true"></div>
<input id="f-name" class="promo" type="text" maxlength="40" autocomplete="nickname" autocapitalize="words" enterkeyhint="next" aria-label="Name" tabindex="-1">
<textarea id="f-message" class="promo" maxlength="280" autocapitalize="sentences" enterkeyhint="send" aria-label="Message" tabindex="-1"></textarea>
<div id="safe" aria-hidden="true"></div>
<canvas id="gl3d-portal" aria-hidden="true"></canvas>
<div id="portal-clip"><div id="portal"><iframe id="portal-frame" title="cosmic embed: a same-origin interactive mini-page mounted in a canvas card" referrerpolicy="same-origin"></iframe></div></div>
<main id="mirror" aria-label="cosmic">
  ${aria('nav')}
  ${aria('theme')}
  <section id="s-hero" aria-labelledby="h-hero">
    <p>${esc(C.hero.eyebrow)}</p>
    <h1 id="h-hero">${esc(C.hero.title)}</h1>
    <p>${esc(C.hero.tagline)}</p>
    <p><a href="${REPO}">Source on GitHub</a> · <a href="/cosmic.js">cosmic.js</a> · <a href="/llms.txt">llms.txt</a> · <a href="#sink">2,400-node stress test</a> · <a href="#eval">Edge-case checks</a> · <a href="#slides">Particle studies</a> · <a href="#3d">WebGL2 instancing and SDF</a> · <a href="#cost">${esc(C.cost.title)}</a></p>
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
  <section id="s-slides" aria-labelledby="h-slides">
    <h2 id="h-slides">${esc(C.slides.title)}</h2>
    <p>${esc(C.slides.body)}</p>
    <p>Animated illustration in three movements, auto-cycling every ${C.slides.period} seconds: 1. Obsidian Monolith and 8-Point Crown — a 4,500-shard orbital swarm, three concentric segmented ember rings and a breathing diamond monolith. 2. Velvet Parallax and Silk Ribbons — 2,400 golden-ember 3D dust motes, five iridescent silk ribbons and four geometric level-up bars. 3. Brooklyn Subway Mosaic — a cream ceramic subway-tile wall under a walnut rail, four transit ribbons, 6,000 ceramic mosaic shards, a cobalt mosaic plate and six pulsing route circles.</p>
    ${aria('slides')}
  </section>
  <section id="s-3d" aria-labelledby="h-3d">
    <h2 id="h-3d">${esc(C.e3d.title)}</h2>
    <p>${esc(C.e3d.body)}</p>
    <p>Modes: ${E3D_MODES.map((m) => esc(C.e3d.labels[m])).join(', ')}. Live profiler: DRAW CALLS, INSTANCES, TRIS, STEP ms, FPS.</p>
    ${aria('e3d')}
  </section>
  <section id="s-cost" aria-labelledby="h-cost">
    <h2 id="h-cost">${esc(C.cost.title)}</h2>
    <p>${esc(C.cost.body)}</p>
    <ul id="m-cost-metrics" aria-label="Cost benchmark: ${esc(C.cost.a)} vs ${esc(C.cost.b)}">${C.cost.metrics.map((m) => `<li data-cost-metric="${m.key}">${esc(m.label.charAt(0) + m.label.slice(1).toLowerCase())}: ${esc(C.cost.a)} ${esc(m.fa)}${m.na ? ' ' + esc(m.na) : ''} vs ${esc(C.cost.b)} ${esc(m.fb)}${m.nb ? ' ' + esc(m.nb) : ''} (${esc(m.win)})</li>`).join('')}</ul>
    <p id="m-cost-race">Live token-streaming race (3× FAST by default, 1× REAL TIME on demand): ${esc(C.cost.a)} finishes ${COST_RACE.a} and boots a live rate-limiter while ${esc(C.cost.b)} is ${COST_RACE.pctB}% done; it crawls to ${COST_RACE.b}, +${COST_RACE.wasted} s wasted.</p>
    <p>Live MCP Apps endpoint: <a href="${esc(C.cost.mcp)}">cosmic MCP Apps endpoint</a> (${esc(C.cost.tool)} → ${esc(C.cost.uri)})</p>
    ${aria('cost')}
  </section>
  <section id="s-hud" aria-label="Render HUD">${aria('hud')}</section>
  <section aria-labelledby="m-lab">
    <h2 id="m-lab">${esc(C.lab.title)}</h2>
    <p>${esc(C.lab.body)}</p>
    <ul>${C.lab.cards.map((c) => `<li><a href="${esc(c.href)}">${esc(c.title)}</a> — ${esc(c.body)}</li>`).join('')}<li><a href="/lab">Lab index</a></li></ul>
  </section>
  <footer><p>${esc(C.footer)} · <a href="${REPO}">github.com/acoyfellow/cosmic</a></p></footer>
</main>
<script>${FLEX_JS}</script>
<!-- cosmic-xray-bar -->
<style>
  #cx-bar{position:fixed;right:14px;bottom:14px;z-index:9999;display:inline-flex;align-items:center;gap:4px;padding:4px;border-radius:999px;background:rgba(20,19,18,.94);border:1px solid #35322e;box-shadow:0 10px 28px rgba(0,0,0,.45);backdrop-filter:blur(10px);font-family:-apple-system,BlinkMacSystemFont,"Inter",sans-serif}
  #cx-bar button{border:0;background:transparent;color:#c9c4bc;font:600 12px/1 inherit;padding:8px 11px;border-radius:999px;cursor:pointer;min-height:32px;white-space:nowrap}
  #cx-bar button:hover{color:#faf9f7}
  #cx-bar button[aria-pressed="true"]{background:#f38020;color:#141312}
  #cx-bar button:focus-visible{outline:2px solid #f38020;outline-offset:2px}
  #cx-drawer{position:fixed;right:14px;bottom:62px;z-index:9998;width:min(460px,calc(100vw - 28px));max-height:min(62vh,520px);background:#171614;color:#faf9f7;border:1px solid #35322e;border-radius:14px;box-shadow:0 18px 48px rgba(0,0,0,.6);display:none;flex-direction:column;overflow:hidden;font-family:-apple-system,BlinkMacSystemFont,"Inter",sans-serif}
  #cx-drawer.open{display:flex}
  #cx-head{display:flex;align-items:center;justify-content:space-between;padding:10px 14px;border-bottom:1px solid #2c2a27;font-size:12.5px}
  #cx-head strong{color:#f38020;font-weight:700;letter-spacing:.03em;text-transform:uppercase;font-size:11px}
  #cx-close{border:1px solid #35322e;background:#24221f;color:#faf9f7;border-radius:6px;padding:4px 9px;font:600 11.5px/1 inherit;cursor:pointer}
  #cx-body{padding:12px 14px;overflow:auto;font-size:12.5px;line-height:1.5;display:flex;flex-direction:column;gap:8px}
  #cx-body pre{margin:0;padding:10px;background:#0f0e0d;border:1px solid #2c2a27;border-radius:8px;font:11.5px/1.45 ui-monospace,SFMono-Regular,Menlo,monospace;color:#e6e1db;overflow:auto;white-space:pre-wrap;word-break:break-word}
  #cx-body .cx-pill{display:inline-block;padding:2px 7px;border-radius:999px;background:#262320;color:#34d399;font:600 11px/1.3 inherit;margin-right:5px}
  #cx-body .cx-row{padding:7px 9px;background:#0f0e0d;border:1px solid #262421;border-radius:8px;display:flex;justify-content:space-between;gap:8px;font-size:12px}
  #cx-body .cx-row code{color:#f38020;font-family:ui-monospace,Menlo,monospace}
  @media(max-width:520px){#cx-bar{left:10px;right:10px;justify-content:space-between}#cx-bar button{padding:7px 8px;font-size:11px}}
</style>
<nav id="cx-bar" aria-label="View surface as">
  <button type="button" data-cx="human" aria-pressed="true">Human</button>
  <button type="button" data-cx="aria" aria-pressed="false">Screen Reader</button>
  <button type="button" data-cx="seo" aria-pressed="false">Google SEO</button>
  <button type="button" data-cx="agent" aria-pressed="false">Agent MCP</button>
</nav>
<aside id="cx-drawer" role="dialog" aria-label="Surface inspector">
  <div id="cx-head"><strong id="cx-title">Inspector</strong><button type="button" id="cx-close">Close</button></div>
  <div id="cx-body" tabindex="0"></div>
</aside>
<script>
(() => {
  const bar = document.getElementById('cx-bar');
  const drawer = document.getElementById('cx-drawer');
  const titleEl = document.getElementById('cx-title');
  const bodyEl = document.getElementById('cx-body');
  let mode = 'human', timer = 0;

  const esc = s => String(s ?? '').replace(/[&<>]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));

  function renderAria() {
    titleEl.textContent = 'Screen Reader · Live ARIA Mirror';
    const root = document.querySelector('main') || document.body;
    const nodes = [...root.querySelectorAll('h1,h2,button,input,select,a,[role]')].filter(el => !el.closest('#cx-bar,#cx-drawer')).slice(0, 28);
    const items = nodes.map(el => {
      const tag = el.getAttribute('role') || el.tagName.toLowerCase();
      const lbl = el.getAttribute('aria-label') || el.textContent.trim().slice(0, 48) || el.id || '';
      const val = el.tagName === 'INPUT' ? ' = ' + (el.type === 'checkbox' ? el.checked : el.value) : '';
      return '<div class="cx-row"><code>' + esc(tag) + '</code><span>' + esc(lbl + val) + '</span></div>';
    }).join('');
    bodyEl.innerHTML = '<div><span class="cx-pill">Live DOM mirror</span><span class="cx-pill">Keyboard &amp; VoiceOver synced</span></div>' +
      '<div style="color:#b5b0a9">Drag any canvas control — these real sr-only controls update live:</div>' + items;
  }

  function renderSeo() {
    titleEl.textContent = 'Google Crawler · Live SSR & Schema.org';
    const title = document.title;
    const desc = document.querySelector('meta[name="description"]')?.content || '';
    const canon = document.querySelector('link[rel="canonical"]')?.href || '';
    const h1 = document.querySelector('h1')?.textContent?.trim() || '';
    const ldRaw = document.querySelector('script[type="application/ld+json"]')?.textContent || '{}';
    let ldPretty = ldRaw;
    try { ldPretty = JSON.stringify(JSON.parse(ldRaw), null, 2); } catch {}
    bodyEl.innerHTML = '<div><span class="cx-pill">100/100 Lighthouse SEO</span><span class="cx-pill">100/100 A11y</span><span class="cx-pill">100/100 Perf</span></div>' +
      '<div class="cx-row"><code>&lt;title&gt;</code><span>' + esc(title) + '</span></div>' +
      '<div class="cx-row"><code>&lt;h1&gt;</code><span>' + esc(h1) + '</span></div>' +
      '<div class="cx-row"><code>canonical</code><span>' + esc(canon) + '</span></div>' +
      '<div class="cx-row"><code>description</code><span>' + esc(desc.slice(0, 96)) + '</span></div>' +
      '<div style="color:#b5b0a9">Embedded JSON-LD (Schema.org):</div><pre>' + esc(ldPretty) + '</pre>';
  }

  function renderAgent() {
    titleEl.textContent = 'AI Agent · WebMCP + COSM Wire';
    const tools = window.__cosmic ? Object.keys(window.__cosmic).slice(0, 14) : ['cosmic_render', 'cosmic_emit_event'];
    const cosmSample = ['col gap=12', '  h "Edge Telemetry"', '  row', '    m "RPS" 1420 req/s +8.4%', '    m "p99" 11.2 ms -4.1%', '  btn #apply "Apply" primary'].join(String.fromCharCode(10));
    bodyEl.innerHTML = '<div><span class="cx-pill">POST /mcp</span><span class="cx-pill">8.2× fewer tok (COSM)</span><span class="cx-pill">11% first paint</span></div>' +
      '<div class="cx-row"><code>llms.txt</code><span><a href="/llms.txt" style="color:#faf9f7">/llms.txt</a> · <a href="/cosm" style="color:#f38020">/cosm bench</a></span></div>' +
      '<div class="cx-row"><code>window.__cosmic</code><span>' + esc(tools.join(', ')) + '</span></div>' +
      '<div style="color:#b5b0a9">Send COSM wire straight to POST /mcp (cosmic_render):</div><pre>' + esc(cosmSample) + '</pre>';
  }

  function setMode(next) {
    mode = next;
    clearInterval(timer);
    bar.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.cx === mode)));
    if (mode === 'human') { drawer.classList.remove('open'); return; }
    drawer.classList.add('open');
    if (mode === 'aria') { renderAria(); timer = setInterval(renderAria, 600); }
    else if (mode === 'seo') renderSeo();
    else if (mode === 'agent') renderAgent();
  }

  bar.addEventListener('click', e => {
    const b = e.target.closest('button[data-cx]');
    if (b) setMode(b.dataset.cx === mode && mode !== 'human' ? 'human' : b.dataset.cx);
  });
  document.getElementById('cx-close').addEventListener('click', () => setMode('human'));
  window.addEventListener('keydown', e => { if (e.key === 'Escape' && mode !== 'human') setMode('human'); });
})();
</script>
</body>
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
const CACHE = 'cosmic-${VERSION}-one';
const PRECACHE = ['/', '/embed', '/manifest.webmanifest', '/favicon.svg', '/icon-192.png'];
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

export const FAVICON = COSMIC_FAVICON_SVG;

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
  <url><loc>${ORIGIN}/components</loc><changefreq>weekly</changefreq><priority>0.95</priority></url>
  <url><loc>${ORIGIN}/docs</loc><changefreq>weekly</changefreq><priority>0.95</priority></url>
  <url><loc>${ORIGIN}/bench</loc><changefreq>weekly</changefreq><priority>0.95</priority></url>
  <url><loc>${ORIGIN}/docs.md</loc><changefreq>weekly</changefreq><priority>0.7</priority></url>
  <url><loc>${ORIGIN}/skill.md</loc><changefreq>weekly</changefreq><priority>0.8</priority></url>
  <url><loc>${ORIGIN}/app.js</loc><changefreq>weekly</changefreq><priority>0.8</priority></url>
  <url><loc>${ORIGIN}/bench.json</loc><changefreq>weekly</changefreq><priority>0.7</priority></url>
  <url><loc>${ORIGIN}/cosm</loc><changefreq>weekly</changefreq><priority>0.9</priority></url>
  <url><loc>${ORIGIN}/reflex</loc><changefreq>weekly</changefreq><priority>0.9</priority></url>
  <url><loc>${ORIGIN}/world3d</loc><changefreq>weekly</changefreq><priority>0.9</priority></url>
  <url><loc>${ORIGIN}/browser</loc><changefreq>weekly</changefreq><priority>0.9</priority></url>
  <url><loc>${ORIGIN}/snapbench</loc><changefreq>weekly</changefreq><priority>0.9</priority></url>
  <url><loc>${ORIGIN}/drag-filter</loc><changefreq>weekly</changefreq><priority>0.9</priority></url>
  <url><loc>${ORIGIN}/realm</loc><changefreq>weekly</changefreq><priority>0.9</priority></url>
  <url><loc>${ORIGIN}/llms.txt</loc><changefreq>weekly</changefreq><priority>0.5</priority></url>
  <url><loc>${ORIGIN}/cosmic.js</loc><changefreq>weekly</changefreq><priority>0.5</priority></url>
</urlset>
`;

const LLMS = `# cosmic

> ${DESCRIPTION}

## Live Pages & Endpoints
- [Agent App Skill](${ORIGIN}/skill.md): Single-URL contract to build a full production Cosmic app (createCosmicApp from ${ORIGIN}/app.js)
- [Components](${ORIGIN}/components): Live catalog of all 23 Cosmic primitives (Canvas 2D + Kumo DOM, Dark + Light, live .patch())
- [Docs](${ORIGIN}/docs): Unified 4-section reference (Markdown twin: ${ORIGIN}/docs.md)
- [Open Hillclimb Benchmarks](${ORIGIN}/bench): 5-track reproducible benchmark suite (JSON contract: ${ORIGIN}/bench.json)
- [cosmic Home](${ORIGIN}/): 60 FPS canvas engine, ARIA mirror, WebGL2, and live Surface Inspector
- [COSM Wire Benchmark](${ORIGIN}/cosm): Live 4-lane Sonnet 5.6 and Opus 5.6 token-streaming race and interactive COSM compiler
- [Drag to Filter](${ORIGIN}/drag-filter): 20,000-grain fine-sand histogram to timeline morph
- [3D Store](/realm): Walkable 3D e-commerce demo with 100/100 SEO and A11y (${ORIGIN}/realm)
- [MCP Apps Endpoint](${ORIGIN}/mcp): Streamable HTTP JSON-RPC 2.0 server (cosmic_render + cosmic_emit_event)
- [COSM Browser](${ORIGIN}/browser): Plain-text cosm:// browser, live editor, security proof, 3D Studio, and COSM OS demo
- [3D Engine](${ORIGIN}/world3d.js): Plain ESM WebGL2/WebGL1 engine (createWorld3D, Frame) with shadows, bloom, day and night, terrain, sea and grass. Demo: ${ORIGIN}/world3d
- [ESM Library](${ORIGIN}/cosmic.js): Plain ESM module exporting row, col, solveLayout, cosmToJson, and SEO primitives
- [Source Repository](${REPO}): MIT-licensed source code and benchmarks

Live: ${ORIGIN}/
Source: ${REPO}
Library (ESM): ${ORIGIN}/cosmic.js
Embed Web Component (zero-iframe): ${ORIGIN}/embed.js (<cosmic-app renderer="canvas|kumo">)
JSON Schema (Draft 2020-12): ${ORIGIN}/schema.json
Public Benchmarks & Ecosystem Matrix: ${ORIGIN}/benchmarks (JSON: ${ORIGIN}/benchmarks.json)
Status: ${ORIGIN}/status.json
MCP server (Streamable HTTP, JSON-RPC 2.0): ${ORIGIN}/mcp
MCP App resource: ui://cosmic/app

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

## MCP server + MCP Apps (${ORIGIN}/mcp)
- Streamable HTTP endpoint: POST ${ORIGIN}/mcp (JSON-RPC 2.0, single or batch; stateless; CORS open). GET /mcp returns a JSON discovery summary with example curl calls.
- Methods: initialize (protocolVersion ${MCP_PROTOCOL}; capabilities tools, resources, extensions["io.modelcontextprotocol/ui"].mimeTypes ["${MCP_UI_MIME}"]), ping, tools/list, tools/call, resources/list, resources/read.
- Tools (tools/list): ${MCP_TOOLS.map((t) => t.name).join(', ')}.
- Tool ${COSMIC_RENDER_TOOL.name}({ title?, theme?: "dark"|"light", height?, renderer?: "canvas"|"kumo", spec }) → content + structuredContent { title, theme, height, renderer, spec } + _meta.ui.resourceUri "${MCP_UI_URI}". Omit spec for a live telemetry dashboard.
- renderer: "canvas" | "kumo" (default "canvas"). canvas = 60 FPS Canvas2D + WebGL2; kumo = the same spec compiled by ui://cosmic/app to real @cloudflare/kumo 2.19.0 DOM components (Button, Badge, Switch, Checkbox, Input, InputArea, Select, Tabs, Table, Meter, CodeBlock, Surface; data-kumo-component on every node) with the identical local bindings (tabs, field.filterTable, sortable headers, button.submit), ui/update-model-context, ui/message and tools/call events, and size-changed from the measured #kumo-root height.
- spec nodes: ${MCP_NODE_TYPES.join(', ')}. col/row take children (gap, pad, card, stackBelow); metric { label, value, unit, delta }; sparkline { data[], live }; slider { id, min, max, step, value, event? }; button { id, label, variant, event? }; swarm { count, h }.
- field { id, label?, placeholder?, value?, input?: ${FIELD_INPUTS.join('|')}, event? } — canvas-painted input box that promotes a real native <input> (16px font, no iOS zoom) on focus; syncs back on blur/Enter; Enter submits as ui/message and/or tools/call.
- table { columns: string[], rows: (string|number)[][], h?, sortable? } — canvas-painted, virtualized (only visible rows paint), click headers to sort asc/desc, mouse-wheel / touch scroll.
- scene3d { mode: ${SCENE_MODES.join('|')}, h?, count?, speed? } — zero-dep WebGL2 viewport pinned over its solveLayout() rect, drag to orbit; Canvas2D fallback when WebGL2 is unavailable.
- v3 controls: toggle { id, label, value: boolean, event? } (animated pill switch); select { id, label?, options: string[], value?, event? } (segmented control); checkbox { id, label, checked?, event? }; textarea { id, label?, placeholder?, value?, h?, event? } (canvas box → native 16px <textarea> on focus; Ctrl/Cmd+Enter submits); tabs { id, tabs: [{ id, label, child }], active?, event? } (switches the active panel locally at 60 FPS, zero round-trips).
- v3 display: bar { label?, items: [{ label, value, max?, tone? }], h? }; progress { label?, value, max?, tone?: brand|good|warn|bad }; badge { text, tone?: brand|good|warn|bad|mut }; code { code, lang?: js|ts|json|rust|diff|text, label?, h? } (syntax/diff colors + copy button); kv { items: [{ k, v, tone? }] }; divider {}.
- Local bindings (pure JSON, zero arbitrary JS): field.filterTable: "<tableId>" filters that table's rows on every keystroke; button.submit: ["id", ...] collects the current values of the listed field/textarea/toggle/select/checkbox/slider controls into ONE JSON payload { cosmic: "submit", id, label, values } sent via ui/message (and tools/call when event is set); tab/select/toggle/checkbox/filter changes send a silent ui/update-model-context notification.
- Two-way events: button / slider / field accept event { webhookUrl?, eventType?, tool?, args?, message? }. On tap / slider release / field submit the app sends an MCP Apps tools/call back to the host — ${COSMIC_EMIT_EVENT_TOOL.name} when webhookUrl is set, or the custom tool — and (unless message: false) a ui/message.
- Tool ${COSMIC_EMIT_EVENT_TOOL.name}({ webhookUrl, eventType, payload, secret? }) POSTs an MCP Events (SEP-3415) event { type, source: "cosmic", timestamp, data } to an HTTPS my-ax MCP Events webhook (allowed hosts: ${DEFAULT_EVENT_HOSTS.join(', ')}). SSRF guard: https:// on port 443 only, no credentials, private / loopback / link-local / CGNAT IPs and localhost names rejected, redirects not followed; secret (the my-ax subscription event token) adds X-MCP-Event-Signature / x-cosmic-signature: sha256=HMAC-SHA256(secret, rawBody).
- Resource ${MCP_UI_URI} (${MCP_UI_MIME}): a self-contained HTML MCP App with cosmic row()/col()/solveLayout()/drawTextWrap() inlined; paints the spec on <canvas> at 60 FPS with idle sleep; speaks the MCP Apps postMessage bridge (ui/initialize, ui/notifications/tool-input, ui/notifications/tool-result, ui/notifications/size-changed) and sends button taps / slider commits / field submits back as ui/message (+ my-ax:artifact-submit) and event-configured controls as tools/call.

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

## One page, 100% cosmic dogfood
- The whole site is ONE page: ${ORIGIN}/ . Every visible section is laid out by row()/col()/solveLayout() and painted by createCosmic() on <canvas id="c"> — zero visible HTML cards, headings, buttons or tables.
- Old routes 301 to canvas sections: /bench → /#slides, /kitchen-sink → /#sink, /3d → /#3d, /eval → /#eval.

## EVAL section (${ORIGIN}/#eval)
- Syntax highlighter: JS/TS/JSON/Rust, gutter, inner scroll, COPY.
- Reflow stress: mixed regular/bold/code spans + 64-char SHA-256 + long URL, width morphing 220–640px every frame.
- Nested WebGL: SDF orbital reticle shader on a child canvas, composited via drawImage(), Canvas 2D fallback (?webgl=0).
- iframe portal: same-origin ${ORIGIN}/embed synced to the card's projected rect with translate3d + scale; pointer-events none while panning, pinching, scrolling or morphing.

## SLIDES section (${ORIGIN}/#slides)
- Zero-text 3-movement benchmark slideshow painted directly on <canvas id="c"> inside a cosmic card; auto-cycles every ${CONTENT.slides.period}s; 3 geometric progress pips (tap to jump), tap/hold the stage to boost.
- 1. Obsidian Monolith & 8-Point Crown: 4,500-shard orbital swarm, 3 concentric segmented ember rings, breathing diamond monolith.
- 2. Velvet Parallax & Silk Ribbons: 2,400 golden-ember 3D dust motes, 5 iridescent silk ribbons, 4 geometric level-up bars.
- 3. Brooklyn Subway Mosaic: #F6F2EB ceramic subway tiles, #784D2D walnut rail, 4 transit ribbons (#C25338 #DDA126 #4E6347 #4C7285), 6,000 mosaic shards, #1E3A5F cobalt plate, 6 pulsing blank route circles.
- Only animates while its solveLayout() rect is in the viewport, so damage-tracked idle sleep still reaches 0 FPS. window.__cosmic.slides → { movement, index, boost }; window.__cosmic.act('cosmic_slide_go', { movement: 'subway' }).

## 3D section (${ORIGIN}/#3d)
- Zero-dependency WebGL2 engine: ${E3D_CONFIG.instances.toLocaleString('en-US')} lit cube instances (${(E3D_CONFIG.instances * E3D_CONFIG.trisPerInstance).toLocaleString('en-US')} triangles) in ${E3D_CONFIG.drawCalls} gl.drawElementsInstanced call, simulated in Float32Array SoA and uploaded with one bufferSubData per frame.
- Modes: 2D GRID, TERRAIN, GALAXY, BOIDS 3D, COCKPIT, SDF RAYMARCH (fullscreen raymarch: smin CSG, soft penumbra shadows, #f38020 Fresnel rim).
- Heading, mode tabs, AGENT ORBIT and the profiler (DRAW CALLS, INSTANCES, TRIS, STEP ms, FPS + frame-time sparkline) are painted on <canvas id="c"> with cosmic row()/col()/button()/card(). Only the WebGL2 viewport <canvas id="gl3d-portal"> is DOM: translate3d'd over its exact solveLayout() rect every frame, hidden when scrolled away.
- Graceful Canvas2D fallback (projected SoA point cloud) when WebGL2 is unavailable (or ?webgl=0).
- Agent API: window.__cosmic.e3d → { mode, orbit, supported, stats }; window.__cosmic.e3dMode('galaxy'), window.__cosmic.e3dOrbit(true); tools cosmic_e3d_mode, cosmic_e3d_orbit, cosmic_e3d_stats. Keys 1–6 and O while the 3D section is current.

## COST section (${ORIGIN}/#cost)
- ${CONTENT.cost.title} ${CONTENT.cost.body}
${CONTENT.cost.metrics.map((m) => '- ' + m.label + ': ' + CONTENT.cost.a + ' ' + m.fa + (m.na ? ' ' + m.na : '') + ' vs ' + CONTENT.cost.b + ' ' + m.fb + (m.nb ? ' ' + m.nb : '') + ' (' + m.win + ')').join('\n')}
- Live MCP Apps endpoint: ${MCP_URL} (${CONTENT.cost.tool} → ${CONTENT.cost.uri}). A live animated token-streaming race (Canvas2D, 60 FPS only while #cost is on screen): both lanes stream token sparks + code lines at the measured ${COST_RACE.doneA} vs ${COST_RACE.doneB} pace (3× FAST default, 1× REAL TIME toggle) with ticking TOKENS / ELAPSED (s) / COST odometers; at ${COST_RACE.doneA} ${CONTENT.cost.a} slams the finish line and boots a live rate-limiter waveform + particle swarm while ${CONTENT.cost.b} is ${COST_RACE.pctB}% done (WAITING… +${COST_RACE.wasted}s WASTED, ${COST_RACE.taller} taller token stack). REPLAY RACE, 3× FAST / 1× REAL TIME and COPY MCP URL are canvas buttons.
- Agent API: window.__cosmic.cost → receipts; window.__cosmic.race → live race state; window.__cosmic.act('cosmic_cost_replay'); tools cosmic_cost_replay, cosmic_cost_speed, cosmic_copy_mcp_url, cosmic_cost.

## Sections
START · DEMO · DOCS · SINK · BOARD · EVAL · SLIDES · 3D · COST — every tab is a cosmic canvas tab that smooth-scrolls to its solveLayout() section on /.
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
    pages: PAGES_LIST,
    redirects: REDIRECTS,
    sections: SECTIONS,
    sink: { nodes: CONTENT.sink.nodes, layouts: SINK_MODES, engine: Object.keys(SINK_LIB), storage: 'Float32Array SoA' },
    eval: { url: ORIGIN + '/#eval', embed: '/embed', badges: EVAL_BADGES, languages: EVAL_LANGS },
    dogfood: { canvas: '#c', htmlShowcase: false, sections: SECTIONS, portals: ['#portal-clip (iframe)', '#gl3d-portal (WebGL2)', '.promo (focused native fields)'] },
    slides: { url: ORIGIN + '/#slides', movements: SLIDE_MOVEMENTS, period: CONTENT.slides.period, shards: { monolith: 4500, velvet: 2400, subway: 6000 }, api: 'window.__cosmic.slides' },
    engine3d: { url: ORIGIN + '/#3d', api: 'window.__cosmic.e3d', viewport: '#gl3d-portal', instances: E3D_CONFIG.instances, tris: E3D_CONFIG.instances * E3D_CONFIG.trisPerInstance, drawCalls: E3D_CONFIG.drawCalls, modes: E3D_CONFIG.modes, engine: Object.keys(E3D_LIB) },
    cost: { url: ORIGIN + '/#cost', model: CONTENT.cost.model, a: CONTENT.cost.a, b: CONTENT.cost.b, metrics: CONTENT.cost.metrics, mcp: MCP_URL, api: 'window.__cosmic.cost', race: { api: 'window.__cosmic.race', speeds: [3, 1], defaultSpeed: 3, durationS: { fast: COST_RACE.fast, real: COST_RACE.finish.raw }, finishS: COST_RACE.finish } },
    pwa: { manifest: '/manifest.webmanifest', serviceWorker: '/sw.js' },
    embed: { script: ORIGIN + '/embed.js', tag: '<cosmic-app renderer="canvas|kumo">', zeroIframe: true, schema: ORIGIN + '/schema.json' },
    indexing: { robots: '/robots.txt', sitemap: '/sitemap.xml', llms: '/llms.txt' },
    mcp: { endpoint: ORIGIN + MCP_PATH, transport: 'streamable-http', protocolVersion: MCP_PROTOCOL, tools: MCP_TOOLS.map((t) => t.name), resources: [MCP_UI_URI], uiMimeType: MCP_UI_MIME, nodeTypes: MCP_NODE_TYPES, sceneModes: SCENE_MODES, renderers: RENDERERS, defaultRenderer: 'canvas', events: { tool: COSMIC_EMIT_EVENT_TOOL.name, spec: 'SEP-3415', allowedHosts: DEFAULT_EVENT_HOSTS, ssrfGuard: true } },
  };
}

const DOC_CSP = "default-src 'self'; script-src 'self' 'unsafe-inline' https://static.cloudflareinsights.com; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: blob:; media-src 'self'; connect-src 'self' https://cloudflareinsights.com; frame-ancestors 'self'; base-uri 'self'";
const SEC = {
  'strict-transport-security': 'max-age=31536000; includeSubDomains; preload',
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'strict-origin-when-cross-origin',
  'permissions-policy': 'camera=(), microphone=(), geolocation=()',
};
function send(body, type, extra) {
  const isHtml = typeof type === 'string' && type.startsWith('text/html');
  return new Response(body, { headers: { 'content-type': type, ...SEC, ...(isHtml ? { 'content-security-policy': DOC_CSP } : {}), ...(extra || {}) } });
}
function b64(s) {
  const bin = atob(s); const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

// static, content-addressed-by-release assets: favicon + PNG icons never change under the same URL
export const IMMUTABLE = { 'cache-control': 'public, max-age=31536000, immutable' };
const PAGES = {};

function renderNotFound(pathname) {
  const safePath = String(pathname || '/').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<title>404 — cosmic</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Google+Sans+Code:wght@400;500&family=Google+Sans+Flex:wght@400;500;600;700&display=swap" rel="stylesheet">
<style>
:root{--bg:#141312;--card:#1b1a18;--fg:#faf9f7;--mut:#a29d97;--line:#2c2a27;--brand:#f38020;--gold:#e8b959}
*{box-sizing:border-box}
html,body{margin:0;min-height:100%;background:var(--bg);color:var(--fg);font-family:'Google Sans Flex',system-ui,sans-serif;display:grid;place-items:center;padding:24px;-webkit-font-smoothing:antialiased}
main{width:min(520px,100%);background:var(--card);border:1px solid var(--line);border-radius:16px;padding:28px;display:grid;gap:14px}
.kicker{font-family:'Google Sans Code',monospace;font-size:12px;color:var(--brand);letter-spacing:.06em;text-transform:uppercase;display:flex;align-items:center;gap:8px}
.dot{width:8px;height:8px;border-radius:50%;background:var(--brand);box-shadow:0 0 10px var(--brand)}
h1{margin:0;font-size:28px;letter-spacing:-.02em}
p{margin:0;color:var(--mut);font-size:14px;line-height:1.55}
code{font-family:'Google Sans Code',monospace;color:var(--gold);background:rgba(0,0,0,.32);padding:2px 6px;border-radius:6px;font-size:12.5px;word-break:break-all}
nav{display:flex;flex-wrap:wrap;gap:8px;margin-top:4px}
a{color:var(--fg);text-decoration:none;font-size:13px;padding:7px 12px;border-radius:9px;border:1px solid var(--line);background:#141312;transition:border-color .15s}
a:hover{border-color:var(--brand)}
a.pri{background:var(--brand);color:#141312;border-color:var(--brand);font-weight:600}
</style>
</head>
<body>
<main>
  <div class="kicker"><svg width="20" height="20" viewBox="0 0 64 64"><path d="M6 30A22 22 0 0 1 50 30H37A9 9 0 0 0 19 30Z" fill="#faf9f7"/><path d="M58 34A22 22 0 0 1 14 34H27A9 9 0 0 0 45 34Z" fill="#f38020"/></svg>404 · cosmic</div>
  <h1>Route not found</h1>
  <p>Nothing is mounted at <code>${safePath}</code>. Pick a live surface below:</p>
  <nav>
    <a class="pri" href="/">Home</a>
    <a href="/cosm">COSM</a>
    <a href="/intent">Intent UI</a>
    <a href="/4d">4D Engine</a>
    <a href="/attack">Security</a>
    <a href="/lab">Lab</a>
  </nav>
</main>
</body>
</html>`;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const p = url.pathname;
    // MCP Streamable HTTP + MCP Apps (ui://cosmic/app): POST JSON-RPC, GET discovery, OPTIONS CORS preflight
    if (p === MCP_PATH || p === MCP_PATH + '/') return handleMcp(request, ORIGIN, { allowHosts: parseEventHosts(env && env.COSMIC_EVENT_HOSTS) });
    if (p === '/transfusion/ws' || p === '/transfusion/state' || p === '/transfusion/push') {
      if (env && env.TRANSFUSION_ROOM) {
        const room = env.TRANSFUSION_ROOM.get(env.TRANSFUSION_ROOM.idFromName('global'));
        return room.fetch(request);
      }
      return new Response('room unavailable', { status: 503 });
    }
    if (request.method === 'POST' && (p === '/attack/probe' || p === '/lab/attack/probe' || p === '/intent/generate' || p === '/lab/cosm/action' || p === '/lab/action')) return handleLab(request, env);
    if (p === '/api/mcp2cosm' && request.method === 'POST') {
      const body = await request.json().catch(() => ({}));
      const tools = Array.isArray(body.tools) ? body.tools : Array.isArray(body?.result?.tools) ? body.result.tools : [];
      if (!tools.length) return new Response(JSON.stringify({ ok: false, error: 'empty_tools' }), { status: 400, headers: { 'content-type': 'application/json; charset=utf-8', 'access-control-allow-origin': '*' } });
      const out = mcpToolsToCosm(tools, { title: body.title ? String(body.title) : '' });
      const spec = cosmToJson(out.cosm);
      const lint = lintCosm(out.cosm);
      return new Response(JSON.stringify({ ok: true, cosm: out.cosm, spec, lint, stats: out.stats }), {
        headers: { 'content-type': 'application/json; charset=utf-8', 'access-control-allow-origin': '*', 'cache-control': 'no-store' },
      });
    }
    if (p === '/api/cosm/lint' && request.method === 'POST') {
      const ct = request.headers.get('content-type') || '';
      const src = ct.includes('application/json') ? String((await request.json().catch(() => ({}))).cosm || '') : await request.text();
      return new Response(JSON.stringify(lintCosm(src)), {
        headers: { 'content-type': 'application/json; charset=utf-8', 'access-control-allow-origin': '*', 'cache-control': 'no-store' },
      });
    }
    if (p === '/api/cosm/diff' && request.method === 'POST') {
      const body = await request.json().catch(() => ({}));
      return new Response(JSON.stringify({ ok: true, ...diffCosm(String(body.before || ''), String(body.after || '')) }), {
        headers: { 'content-type': 'application/json; charset=utf-8', 'access-control-allow-origin': '*', 'cache-control': 'no-store' },
      });
    }
    if (p === '/api/html2cosm' && request.method === 'POST') {
      const ct = request.headers.get('content-type') || '';
      let html = '', title = '', maxNodes = 120;
      if (ct.includes('application/json')) {
        const body = await request.json().catch(() => ({}));
        html = String(body.html || '');
        title = body.title ? String(body.title) : '';
        if (Number.isFinite(Number(body.maxNodes))) maxNodes = Math.max(1, Math.min(300, Number(body.maxNodes)));
      } else {
        html = await request.text();
      }
      if (!html.trim()) return new Response(JSON.stringify({ ok: false, error: 'empty_html' }), { status: 400, headers: { 'content-type': 'application/json; charset=utf-8', 'access-control-allow-origin': '*' } });
      const out = htmlToCosm(html.slice(0, 512 * 1024), { title, maxNodes });
      const spec = cosmToJson(out.cosm);
      return new Response(JSON.stringify({ ok: true, cosm: out.cosm, spec, stats: out.stats }), {
        headers: { 'content-type': 'application/json; charset=utf-8', 'access-control-allow-origin': '*', 'cache-control': 'no-store' },
      });
    }
    if (request.method !== 'GET' && request.method !== 'HEAD') return new Response('method not allowed', { status: 405, headers: { 'content-type': 'text/plain; charset=utf-8', allow: 'GET, HEAD', ...SEC } });
    const short = { 'cache-control': 'public, max-age=300' };
    // one page: the old standalone routes are clean 301s to their inline section on /
    const old = REDIRECTS[p.length > 1 ? p.replace(/\/+$/, '') : p];
    if (old) return new Response(null, { status: 301, headers: { location: url.search ? '/' + url.search + old.slice(1) : old, 'cache-control': 'public, max-age=3600', ...SEC } });
    switch (p) {
      case '/':
      case '/index.html':
        PAGES.home = PAGES.home || renderHomePage({ origin: ORIGIN, version: VERSION });
        return send(PAGES.home, 'text/html; charset=utf-8', { 'cache-control': 'public, max-age=60', 'content-security-policy': HOME_CSP, link: `<${ORIGIN}/>; rel="canonical"` });
      case '/home.css':
        PAGES.homeCss = PAGES.homeCss || renderHomeCss();
        return send(PAGES.homeCss, 'text/css; charset=utf-8', { 'cache-control': 'public, max-age=300' });
      case '/docs':
        PAGES.docs = PAGES.docs || renderDocsPage({ origin: ORIGIN });
        return send(PAGES.docs, 'text/html; charset=utf-8', { 'cache-control': 'public, max-age=60', 'content-security-policy': "default-src 'self'; script-src 'self' https://static.cloudflareinsights.com; style-src 'self' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data:; connect-src 'self' https://cloudflareinsights.com", link: `<${ORIGIN}/docs>; rel="canonical"` });
      case '/docs.css':
        PAGES.docsCss = PAGES.docsCss || renderDocsCss();
        return send(PAGES.docsCss, 'text/css; charset=utf-8', { 'cache-control': 'public, max-age=300' });
      case '/docs.js':
        PAGES.docsJs = PAGES.docsJs || renderDocsJs();
        return send(PAGES.docsJs, 'text/javascript; charset=utf-8', { 'cache-control': 'public, max-age=300' });
      case '/docs.md':
        return send(renderDocsMarkdown(ORIGIN), 'text/markdown; charset=utf-8', { 'cache-control': 'public, max-age=60' });
      case '/skill.md':
        return send(COSMIC_SKILL_MD, 'text/markdown; charset=utf-8', { 'cache-control': 'public, max-age=300', 'access-control-allow-origin': '*' });
      case '/app.js':
        return send(appRuntimeModuleSource(), 'text/javascript; charset=utf-8', { 'cache-control': 'public, max-age=300', 'access-control-allow-origin': '*' });
      case '/bench':
        PAGES.bench = PAGES.bench || renderBenchPage({ origin: ORIGIN });
        return send(PAGES.bench, 'text/html; charset=utf-8', { 'cache-control': 'public, max-age=60', 'content-security-policy': "default-src 'self'; script-src 'self' https://static.cloudflareinsights.com; style-src 'self' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data:; connect-src 'self' https://cloudflareinsights.com", link: `<${ORIGIN}/bench>; rel="canonical"` });
      case '/bench.css':
        PAGES.benchCss = PAGES.benchCss || renderBenchCss();
        return send(PAGES.benchCss, 'text/css; charset=utf-8', { 'cache-control': 'public, max-age=300' });
      case '/bench.js':
        PAGES.benchJs = PAGES.benchJs || renderBenchJs();
        return send(PAGES.benchJs, 'text/javascript; charset=utf-8', { 'cache-control': 'public, max-age=300' });
      case '/bench.json':
        return send(renderBenchJson(), 'application/json; charset=utf-8', { 'cache-control': 'public, max-age=60', 'access-control-allow-origin': '*' });
      case '/components':
        PAGES.components = PAGES.components || renderComponentsPage({ origin: ORIGIN });
        return send(PAGES.components, 'text/html; charset=utf-8', { 'cache-control': 'public, max-age=60', 'content-security-policy': "default-src 'self'; script-src 'self' https://static.cloudflareinsights.com; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data:; connect-src 'self' https://cloudflareinsights.com", link: `<${ORIGIN}/components>; rel="canonical"` });
      case '/components.css':
        PAGES.componentsCss = PAGES.componentsCss || renderComponentsCss();
        return send(PAGES.componentsCss, 'text/css; charset=utf-8', { 'cache-control': 'public, max-age=300' });
      case '/components.js':
        PAGES.componentsJs = PAGES.componentsJs || renderComponentsJs();
        return send(PAGES.componentsJs, 'text/javascript; charset=utf-8', { 'cache-control': 'public, max-age=300' });
      case '/home.js':
        PAGES.homeJs = PAGES.homeJs || renderHomeJs();
        return send(PAGES.homeJs, 'text/javascript; charset=utf-8', { 'cache-control': 'public, max-age=300' });
      case '/canvas':
        PAGES.canvas = PAGES.canvas || renderPage();
        return send(PAGES.canvas, 'text/html; charset=utf-8', { 'cache-control': 'public, max-age=60', link: `<${ORIGIN}/canvas>; rel="canonical"` });
      case '/embed':
        return send(EMBED, 'text/html; charset=utf-8', { 'cache-control': 'public, max-age=300', 'content-security-policy': "frame-ancestors 'self'", 'x-frame-options': 'SAMEORIGIN' });
      case '/manifest.webmanifest':
        return send(JSON.stringify(manifest(), null, 2), 'application/manifest+json; charset=utf-8', short);
      case '/sw.js':
        return send(SW, 'text/javascript; charset=utf-8', { 'cache-control': 'no-cache', 'service-worker-allowed': '/' });
      case '/favicon.svg':
      case '/brand/cosmic-favicon.svg':
        return send(FAVICON, 'image/svg+xml', p === '/favicon.svg' ? IMMUTABLE : short);
      case '/brand/cosmic-mark.svg':
        return send(COSMIC_MARK_SVG, 'image/svg+xml', { 'cache-control': 'public, max-age=300' });
      case '/brand/cosmic-wordmark.svg':
        return send(COSMIC_WORDMARK_SVG, 'image/svg+xml', { 'cache-control': 'public, max-age=300' });
      case '/brand/eclipse-c.svg':
        return send(MARKS['eclipse-c'].svg, 'image/svg+xml', { 'cache-control': 'public, max-age=300' });
      case '/brand/quasar-fold.svg':
        return send(MARKS['quasar-fold'].svg, 'image/svg+xml', { 'cache-control': 'public, max-age=300' });
      case '/brand/impact.svg':
        return send(MARKS['impact'].svg, 'image/svg+xml', { 'cache-control': 'public, max-age=300' });
      case '/brand/wormhole-shift.svg':
        return send(MARKS['wormhole-shift'].svg, 'image/svg+xml', { 'cache-control': 'public, max-age=300' });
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
      case '/lock-aura.js':
        return send(
          '// cosmic lock-aura v' + VERSION + '\n'
          + 'export const LOCK_AURA_MOODS = ' + JSON.stringify(LOCK_AURA_MOODS) + ';\n'
          + 'export const LOCK_AURA_PALETTE = ' + JSON.stringify(LOCK_AURA_PALETTE) + ';\n'
          + [clamp01, hexToRgb, rgba, normalizeRadii, offsetRectRadii, superellipsePoint, roundedRectPath, createPerimSampler, perimSample, strokePerimArc, tintPalette, paintLockAuraFrame, buildWorkerSource].map((f) => f.toString()).join('\n') + '\nexport { tintPalette, normalizeRadii, offsetRectRadii, superellipsePoint, createPerimSampler, perimSample };' + '\n'
          + 'export ' + normalizeLockAuraState.toString() + '\n'
          + 'export ' + mountLockAura.toString() + '\n',
          'application/javascript; charset=utf-8',
          { 'cache-control': 'public, max-age=300', 'access-control-allow-origin': '*' }
        );
      case '/cosm2-parser.js':
        return send("export function parseCOSM(s){let ln=1;const F=m=>{throw SyntaxError('L'+ln+':'+m)};typeof s!='string'&&F('ty');const K='col row win h t m tgl btn'.split(' '),VK='primary danger secondary ghost'.split(' '),C=new Set(K.slice(0,3)),q=[];let i=0,n=s.length,rt=0;const sk=()=>q[q.length-1],ws=c=>c==' '||c=='\\t',nl=c=>c=='\\r'||c=='\\n',skw=()=>{while(ws(s[i]))i++},sknl=()=>{i+=s[i]+s[i+1]=='\\r\\n'?2:1;ln++},u=a=>a[1]?'':a[0];while(i<n){const ib=q.length&&sk()[2];let ind=0,t0='';if((!i||s[i-1]=='\\n')&&!ib)while(ws(s[i])){t0=t0||s[i];s[i]!=t0&&F('tb');ind++;i++;}else skw();if(i>=n)break;if(nl(s[i])){sknl();continue;}if(s[i]==']'){!ib&&F(']');i++;q.pop();skw();s[i]==';'&&i++;continue;}if(s[i]==';'){!ib&&F(';');i++;continue;}const tk=[];let op=0;while(i<n){const c=s[i];if(nl(c)||c==';'||c==']')break;if(ws(c)){i++;continue;}if(c=='['){op=1;i++;break;}if(c=='\"'){i++;let v='';while(i<n&&s[i]!='\"'){nl(s[i])&&F('s');if(s[i]=='\\\\'){i++;const e=s[i];v+=e=='n'?'\\n':e=='t'?'\\t':e=='\"'||e=='\\\\'?e:F('e');}else v+=s[i];i++;}s[i]!='\"'&&F('s');i++;tk.push([v,1]);}else{let v='';while(s[i]&&!' \\t\\r\\n[];\"'.includes(s[i]))v+=s[i++];tk.push([v,0]);}}op&&skw();!tk.length&&F('em');tk[0][1]&&F('op');const k=tk[0][0],ty=K.find((v,j)=>v==k||'crwhtmgb'[j]==k);!ty&&F(k);const ic=C.has(ty);op&&!ic&&F('l[');let p=1;const nd={type:ty};if(ic)nd.children=[];if(p<tk.length&&u(tk[p])[0]=='#'){!/^#[A-Za-z_][A-Za-z0-9_-]*$/.test(tk[p][0])&&F('id');nd.id=tk[p++][0].slice(1);}const r=tk.slice(p);if(ty=='col'||ty=='row')r.length&&F('ar');else if(ty=='win'){if(r.length<1||r.length>2)F('wn');nd.title=r[0][0];if(r[1]){!/^\\d+x\\d+$/.test(u(r[1]))&&F('sz');nd.size=r[1][0];}}else if(ty=='h'||ty=='t'){r.length-1&&F('ar');nd.text=r[0][0];}else if(ty=='m'){r.length-2&&F('ar');nd.label=r[0][0];nd.value=r[1][0];}else if(ty=='tgl'){(!nd.id||r.length-2)&&F('tg');nd.label=r[0][0];const st=u(r[1]);if(st=='on'||st=='1')nd.on=true;else if(st=='off'||st=='0')nd.on=false;else F('st');}else{(!nd.id||r.length<1||r.length>2)&&F('bt');nd.label=r[0][0];if(r[1]){const x=u(r[1]),vr=VK.find(v=>v==x||v[0]==x);!vr&&F('vr');nd.variant=vr;}}if(!ib){while(q.length&&!sk()[2]&&ind<=sk()[1])q.pop();q.length&&!sk()[2]&&ind>sk()[1]&&!C.has(sk()[0].type)&&F('lf');}if(!q.length){rt&&F('rt');rt=nd;}else{const pr=sk()[0];!C.has(pr.type)&&F('lf');pr.children.push(nd);}(!ib||op)&&q.push([nd,ind,op]);if(s[i]==';'){!ib&&!op&&F(';');i++;}else nl(s[i])&&sknl();}for(const f of q)f[2]&&F('[');!rt&&F('em');return{v:1,root:rt};}", 'application/javascript; charset=utf-8', { 'cache-control': 'public, max-age=300', 'access-control-allow-origin': '*' });
      case '/cosm-emitters.js':
      case '/cosm-reflex.js':
      case '/cosm-aura-bridge.js':
        return send({ '/cosm-emitters.js': EMITTERS_JS, '/cosm-reflex.js': REFLEX_JS, '/cosm-aura-bridge.js': AURA_BRIDGE_JS }[p], 'application/javascript; charset=utf-8', { 'cache-control': 'public, max-age=300', 'access-control-allow-origin': '*' });
      case '/world3d.js':
        return send(WORLD3D_JS, 'text/javascript; charset=utf-8', { 'cache-control': 'public, max-age=300', 'access-control-allow-origin': '*' });
      case '/world3d-gltf.js':
        return send(WORLD3D_GLTF_JS, 'text/javascript; charset=utf-8', { 'cache-control': 'public, max-age=300', 'access-control-allow-origin': '*' });
      case '/world3d-genome.js':
        return send(WORLD3D_GENOME_JS, 'text/javascript; charset=utf-8', { 'cache-control': 'public, max-age=300', 'access-control-allow-origin': '*' });
      case '/cosmic.js':
        return send(librarySource(), 'text/javascript; charset=utf-8', { ...short, 'access-control-allow-origin': '*' });
      case '/embed.js':
        return send(embedWcJS(), 'text/javascript; charset=utf-8', { ...short, 'access-control-allow-origin': '*' });
      case '/kumo.css':
        return send(embedKumoCSS(), 'text/css; charset=utf-8', { 'cache-control': 'public, max-age=86400', 'access-control-allow-origin': '*' });
      case '/schema.json':
        return send(JSON.stringify(cosmicSpecSchema(ORIGIN), null, 2), 'application/schema+json; charset=utf-8', { ...short, 'access-control-allow-origin': '*' });
    }
    if (p === clientPath()) return send(clientScript(), 'text/javascript; charset=utf-8', IMMUTABLE);
    const icon = p.slice(1);
    if (ICONS[icon]) return send(b64(ICONS[icon]), 'image/png', IMMUTABLE);
    const labRes = await handleLab(request, env);
    if (labRes) return labRes;
    const accept = request.headers.get('accept') || '';
    if (accept.includes('text/html') && !/\.(js|css|json|svg|png|ico|wasm|txt|xml)$/i.test(p)) {
      return new Response(renderNotFound(p), {
        status: 404,
        headers: {
          'content-type': 'text/html; charset=utf-8',
          'cache-control': 'no-store',
          ...SEC,
        },
      });
    }
    return new Response('not found', { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store', ...SEC } });
  },
};
