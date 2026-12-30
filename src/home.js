// Decluttered, responsive, zero-emoji homepage for cosmic.customer0.dev with strict CSP (zero 'unsafe-inline').
import { tokenize } from './syntax.js';
import { FLEX_CSS, FLEX_INIT, FLEX_JS, flexNav } from './flex-nav.js';

const FONTS_CSS = 'https://fonts.googleapis.com/css2?family=Google+Sans+Flex:wght@400;500;600&family=Google+Sans+Code:wght@400;500&display=swap';

export const HOME_CSP = [
  "default-src 'self'",
  "script-src 'self' https://static.cloudflareinsights.com",
  "style-src 'self' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com",
  "img-src 'self' data: blob:",
  "media-src 'self'",
  "connect-src 'self'",
  "frame-ancestors 'self'",
  "base-uri 'self'",
].join('; ');

const WORMHOLE_MARK = '<svg class="hm-mark" width="28" height="28" viewBox="0 0 64 64" aria-hidden="true"><rect class="hm-mark-bg" width="64" height="64" rx="14"/><path class="hm-half-a" d="M6 30A22 22 0 0 1 50 30H37A9 9 0 0 0 19 30Z"/><path class="hm-half-b" d="M58 34A22 22 0 0 1 14 34H27A9 9 0 0 0 45 34Z"/></svg>';

const escCode = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const span = (cls, s) => (cls ? '<span class="' + cls + '">' + escCode(s) + '</span>' : escCode(s));
const JS_CLASS = { keyword: 'tk-kw', string: 'tk-str', number: 'tk-num', fn: 'tk-fn', type: 'tk-fn', punct: 'tk-punc', comment: 'tk-punc' };
export const highlightJs = (src) => tokenize(src, 'js').map((line) => line.map((t) => span(JS_CLASS[t.k], t.s)).join('')).join('\n');
// The first word on a line is the node type; bare words after it are flags such as "primary" or "on"
export const highlightCosmHtml = (src) => src.replace(/("(?:\\.|[^"\\])*")|(#[\w-]+)|(\b\d+\b)|(\b[a-z]\w*\b)|([^"#\w]+|.)/g,
  (m, str, id, num, word) => span(str ? 'tk-str' : id ? 'tk-id' : num ? 'tk-num' : word ? 'tk-kw' : '', m));

export function renderHomePage({ origin = 'https://cosmic.customer0.dev', version = '0.1.0' } = {}) {
  const ld = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'SoftwareSourceCode',
    name: 'cosmic',
    description: 'Plain-ESM canvas layout, native inputs, ARIA mirror, 3D worlds, and MCP Apps from COSM/2 plain text.',
    url: origin + '/',
    codeRepository: 'https://github.com/acoyfellow/cosmic',
    programmingLanguage: 'JavaScript',
    runtimePlatform: 'Web browsers, Cloudflare Workers',
    license: 'https://opensource.org/licenses/MIT',
    version,
  }).replace(/</g, '\\u003c');

  return `<!doctype html>
<html lang="en" data-theme="dark" data-mode="dark">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>cosmic — One syntax. Every screen.</title>
<meta name="description" content="Plain-ESM canvas layout, native inputs, ARIA mirror, 3D worlds, and MCP Apps from COSM/2 plain text.">
<link rel="canonical" href="${origin}/">
<meta name="robots" content="index, follow">
<meta name="theme-color" content="#141312">
<meta name="color-scheme" content="dark light">
<link rel="manifest" href="/manifest.webmanifest">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="icon" href="/icon-192.png" type="image/png" sizes="192x192">
<link rel="apple-touch-icon" href="/icon-180.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="${FONTS_CSS}">
<link rel="stylesheet" href="/home.css">
<link rel="alternate" type="text/plain" href="/llms.txt" title="llms.txt">
<link rel="alternate" type="application/json" href="/status.json" title="status.json">
<script type="application/ld+json">${ld}</script>
<script defer src="/home.js"></script>
</head>
<body>
${flexNav({ path: '/', theme: true })}
<div class="hm-wrap">
  <main id="main">
    <section class="hm-hero" aria-labelledby="hm-h1">
      <h1 id="hm-h1">One syntax. Every screen.</h1>
      <p class="hm-lead">Build full-stack SSR + 60 FPS Canvas/Kumo apps, 3D worlds, and MCP Apps from COSM/2 plain text.</p>
      <div class="hm-skill-bar" aria-label="Build with any agent">
        <code id="hm-skill-cmd" class="hm-skill-cmd">Read https://cosmic.customer0.dev/skill.md and build this as a Cosmic app.</code>
        <div class="hm-skill-btns">
          <button type="button" id="hm-copy-skill" class="hm-btn hm-btn-pri">Copy agent prompt</button>
          <a class="hm-btn hm-btn-link" href="/skill.md">/skill.md</a>
          <a class="hm-btn hm-btn-link" href="/components">Components</a>
        </div>
      </div>
    </section>

    <section id="bench" class="hm-bench" aria-label="Interactive COSM OS desktop">
      <div class="hm-bench-bar">
        <div class="hm-os-title">
          <span class="hm-os-name">COSM OS</span>
          <span class="hm-meta">4 live windows · 60 FPS canvas · 0 DOM</span>
        </div>
        <div class="hm-bench-ctrl">
          <div id="hb-os-bar" class="hm-os-bar-inline">
            <button type="button" id="hb-inspect" class="hm-btn hm-btn-sm" aria-pressed="false">Inspect</button>
            <button type="button" id="hb-undo" class="hm-btn hm-btn-sm" disabled>Undo</button>
            <button type="button" id="hb-tile" class="hm-btn hm-btn-sm">Tile 2x2</button>
            <div class="hm-apps-wrap">
              <button type="button" id="hb-apps" class="hm-btn hm-btn-sm" aria-expanded="false">Windows</button>
              <div id="hb-apps-menu" class="hm-apps-menu" hidden>
                <button type="button" data-win="telemetry">Edge Telemetry</button>
                <button type="button" data-win="services">Services</button>
                <button type="button" data-win="controls">Controls</button>
                <button type="button" data-win="term">Terminal · Reflex</button>
              </div>
            </div>
          </div>
          <button type="button" id="hb-fmt" class="hm-btn hm-btn-sm">Compact</button>
          <span id="hb-bytes" class="hm-meta" aria-live="polite">0 B</span>
          <a class="hm-btn hm-btn-sm hm-btn-link" href="/browser">Full COSM OS</a>
        </div>
      </div>

      <div class="hm-stage-wrap">
        <canvas id="hb-canvas" class="hm-canvas" aria-label="Live COSM OS interactive desktop canvas"></canvas>
        <div id="hb-dock" class="hm-dock" role="group" aria-label="Window switcher" hidden>
          <button type="button" data-win="telemetry" aria-pressed="true">Telemetry</button>
          <button type="button" data-win="services" aria-pressed="false">Services</button>
          <button type="button" data-win="controls" aria-pressed="false">Controls</button>
          <button type="button" data-win="term" aria-pressed="false">Terminal</button>
        </div>
      </div>

      <div id="hb-insp-bar" class="hm-insp-bar" hidden>
        <span id="hb-insp-id" class="hm-insp-id">#deploy</span>
        <span id="hb-insp-kind" class="hm-meta">btn</span>
        <input id="hb-insp-val" class="hm-insp-in" type="text" aria-label="Edit selected component label" placeholder="Label...">
        <button type="button" id="hb-insp-apply" class="hm-btn hm-btn-sm hm-btn-pri">Apply patch</button>
        <button type="button" id="hb-insp-close" class="hm-btn hm-btn-sm">Done</button>
      </div>

      <div class="hm-editor">
        <div class="hm-editor-head">
          <span class="hm-code-label">COSM/2 source</span>
          <span id="hb-status" class="hm-meta" role="status">valid</span>
        </div>
        <div class="hm-code-stack">
          <pre id="hb-hl" class="hm-hl" aria-hidden="true"></pre>
          <textarea id="hb-code" class="hm-code" spellcheck="false" autocapitalize="off" autocomplete="off" aria-label="COSM/2 plain text source"></textarea>
        </div>
      </div>
    </section>


    <section id="how" class="hm-sec" aria-labelledby="h-how">
      <h2 id="h-how">How to use</h2>
      <div class="hm-grid3">
        <article class="hm-card">
          <h3>Hello World (COSM/2)</h3>
          <pre><code>${highlightCosmHtml("col\n  h \"Edge Status\"\n  row\n    m \"RPS\" \"1420\"\n    m \"p99\" \"11ms\"\n  tgl #live \"Auto-refresh\" on\n  btn #deploy \"Deploy\" primary")}</code></pre>
        </article>
        <article class="hm-card">
          <h3>Full Cosmic App (/app.js)</h3>
          <pre><code>${highlightJs("import { createCosmicApp } from 'https://cosmic.customer0.dev/app.js';\n\nexport default createCosmicApp({\n  title: 'Lobe',\n  renderer: 'canvas',\n  routes: { '/': () => 'col\\n  h #t \"Lobe\"\\n  btn #go \"Sync\" primary' },\n  onAction: ({ id }) => id === 'go' && 'set #t text=\"Synced\"',\n});")}</code></pre>
        </article>
        <article class="hm-card">
          <h3>World3D + glTF</h3>
          <pre><code>${highlightJs("import { createWorld3D } from 'https://cosmic.customer0.dev/world3d.js';\nimport { loadGlb } from 'https://cosmic.customer0.dev/world3d-gltf.js';\n\nconst w = createWorld3D(canvas, { sea: true });\nconst glb = await loadGlb('/model.glb');\nconst mesh = w.createMesh({ ...glb, solid: true });\nconst hit = w.pick(mx, my);")}</code></pre>
        </article>
      </div>
    </section>

    <section id="when" class="hm-sec" aria-labelledby="h-when">
      <h2 id="h-when">When to use</h2>
      <div class="hm-grid2">
        <article class="hm-card">
          <h3>Use cosmic</h3>
          <ul class="hm-list">
            <li>Agent-generated UI where compact plain text cuts token cost and latency.</li>
            <li>Dense telemetry, multi-window desktops, and 3D worlds needing 60 FPS canvas or WebGL.</li>
            <li>Untrusted remote layouts that must render without executing page JavaScript.</li>
            <li>Zero-build Cloudflare Workers and standalone ESM apps.</li>
          </ul>
        </article>
        <article class="hm-card">
          <h3>Skip cosmic</h3>
          <ul class="hm-list">
            <li>Long-form editorial blogs or static marketing sites where plain HTML is simpler.</li>
            <li>Existing React/Svelte apps that already depend on large third-party DOM widget libraries.</li>
            <li>Pages requiring arbitrary custom CSS animations on every paragraph.</li>
          </ul>
        </article>
      </div>
    </section>

    <section id="modules" class="hm-sec" aria-labelledby="h-modules">
      <h2 id="h-modules">Modules</h2>
      <div class="hm-mods">
        <a class="hm-mod" href="/browser"><code>/os</code><span>Plain-text COSM Browser and desktop</span></a>
        <a class="hm-mod" href="https://cosm-ui.customer0.dev/"><code>/ui</code><span>Native &amp; WASM renderer (Metal, Vulkan, /dev/fb0, Blood)</span></a>
        <a class="hm-mod" href="/world3d"><code>/3d</code><span>Zero-dep WebGL2/WebGL1 engine and glTF</span></a>
        <a class="hm-mod" href="https://cloudterm.customer0.dev/"><code>/term</code><span>Edge terminal with OSC 9999 frames</span></a>
        <a class="hm-mod" href="/reflex"><code>/reflex</code><span>Fail-closed agent UI immune layer</span></a>
      </div>
    </section>
  </main>

  <footer class="hm-foot">
    <nav class="hm-ring" aria-label="Ecosystem Ring">
      <a href="https://cosmic.customer0.dev/">cosmic</a>
      <a href="/browser">browser</a>
      <a href="https://cosm-ui.customer0.dev/">cosm-ui</a>
      <a href="https://cloudterm.customer0.dev/">cloudterm</a>
      <a href="https://spore.customer0.dev/">spore</a>
      <a href="https://coey.dev/cosm">coey.dev/cosm</a>
    </nav>
    <div class="hm-foot-meta">
      <a href="/skill.md">/skill.md</a>
      <a href="/app.js">/app.js</a>
      <a href="/world3d.js">/world3d.js</a>
      <a href="/world3d-gltf.js">/world3d-gltf.js</a>
      <a href="/brand">/brand</a>
      <a href="/canvas">/canvas</a>
      <a href="/llms.txt">/llms.txt</a>
    </div>
  </footer>
</div>
</body>
</html>`;
}

export function renderHomeCss() {
  return `${FLEX_CSS}
:root{--bg:#141312;--surf:#1b1917;--surf2:#221f1d;--line:#2d2926;--fg:#faf9f7;--mut:#a29d97;--brand:#f38020;--good:#34d399;--warn:#f59e0b;--bad:#ef4444;color-scheme:dark light}
html[data-theme="light"]{--bg:#faf9f7;--surf:#f1eee9;--surf2:#e7e2da;--line:#d5cfc6;--fg:#141312;--mut:#5e5852;--brand:#b55206;--good:#059669;--warn:#b45309;--bad:#dc2626}
*{box-sizing:border-box}
a:focus-visible,button:focus-visible,textarea:focus-visible{outline:2px solid var(--brand);outline-offset:2px}
[hidden]{display:none!important}
html,body{margin:0;padding:0;background:var(--bg);color:var(--fg);font-family:"Google Sans Flex","Google Sans",system-ui,-apple-system,sans-serif;overflow-x:clip;-webkit-font-smoothing:antialiased}
code,pre,textarea{font-family:"Google Sans Code",ui-monospace,SFMono-Regular,Menlo,monospace}
a{color:inherit}
.hm-wrap{max-width:var(--page-max,1080px);margin:0 auto;padding:28px 20px 72px}
.hm-top{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:8px 0 20px;border-bottom:1px solid var(--line);flex-wrap:wrap}
.hm-brand{display:inline-flex;align-items:center;gap:10px;text-decoration:none;font-weight:600;font-size:16px;letter-spacing:-.01em}
.hm-spin{display:inline-flex;width:28px;height:28px;animation:hm-turbine 9s linear infinite}
@keyframes hm-turbine{from{transform:rotate(0deg)}to{transform:rotate(360deg)}}
@media (prefers-reduced-motion:reduce){.hm-spin{animation:none}}
.hm-mark-bg{fill:var(--surf2)}
.hm-half-a,.hm-half-b{transform-origin:32px 32px}
.hm-half-a{fill:var(--fg);animation:hm-ct 11s cubic-bezier(.45,0,.2,1) infinite}
.hm-half-b{fill:var(--brand);animation:hm-cb 11s cubic-bezier(.45,0,.2,1) infinite}
@keyframes hm-ct{0%,52%{transform:rotate(0deg) translate(0,0)}60%{transform:rotate(12deg) translate(2px,-1.5px)}74%{transform:rotate(180deg) translate(0,-2.4px)}82%,90%{transform:rotate(180deg) translate(0,0)}98%,100%{transform:rotate(360deg) translate(0,0)}}
@keyframes hm-cb{0%,52%{transform:rotate(0deg) translate(0,0)}60%{transform:rotate(12deg) translate(-2px,1.5px)}74%{transform:rotate(180deg) translate(0,2.4px)}82%,90%{transform:rotate(180deg) translate(0,0)}98%,100%{transform:rotate(360deg) translate(0,0)}}
@media (prefers-reduced-motion:reduce){.hm-half-a,.hm-half-b{animation:none}}
.hm-tag{font:500 11px/1 "Google Sans Code",monospace;padding:3px 6px;border:1px solid var(--line);border-radius:4px;color:var(--mut)}
.hm-links{display:flex;gap:16px;flex-wrap:wrap;font-size:14px;color:var(--mut)}
.hm-links a{text-decoration:none}
.hm-links a:hover{color:var(--fg)}
.hm-actions{display:flex;align-items:center;gap:8px}
.hm-btn{background:var(--surf);color:var(--fg);border:1px solid var(--line);border-radius:6px;padding:6px 11px;font:500 13px/1.2 inherit;cursor:pointer;text-decoration:none;display:inline-flex;align-items:center;gap:6px}
.hm-btn:hover{border-color:var(--brand)}
.hm-btn-sm{padding:4px 9px;font-size:12px}
.hm-hero{padding:40px 0 28px}
.hm-hero h1{margin:0 0 12px;font-size:clamp(32px,5.2vw,54px);line-height:1.05;letter-spacing:-.03em;font-weight:600}
.hm-lead{margin:0;max-width:680px;font-size:clamp(16px,2vw,19px);line-height:1.5;color:var(--mut)}
.hm-skill-bar{margin-top:18px;display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:12px 14px;border:1px solid var(--line);border-radius:12px;background:var(--surf)}
.hm-skill-cmd{font-size:13px;line-height:1.45;color:var(--fg);overflow-wrap:anywhere;flex:1;min-width:220px}
.hm-skill-btns{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.hm-btn-pri{background:var(--brand)!important;color:#141312!important;border-color:var(--brand)!important;font-weight:600}
html[data-theme="light"] .hm-btn-pri{color:#ffffff!important}
@media (max-width:780px){.hm-skill-btns .hm-btn{min-height:44px;padding-inline:14px}}
.hm-bench{border:1px solid var(--line);border-radius:12px;background:var(--surf);overflow:hidden}
.hm-bench-bar{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 12px;border-bottom:1px solid var(--line);flex-wrap:wrap}
.hm-tabs{display:flex;gap:4px;background:var(--bg);padding:3px;border-radius:8px;border:1px solid var(--line)}
.hm-tab{background:transparent;color:var(--mut);border:0;border-radius:6px;padding:6px 12px;font:500 13px/1.2 inherit;cursor:pointer}
.hm-tab[aria-selected="true"]{background:var(--surf2);color:var(--fg)}
.hm-bench-ctrl{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.hm-meta{font:500 12px/1 "Google Sans Code",monospace;color:var(--mut)}
.hm-stage-wrap{position:relative;background:var(--bg);border-bottom:1px solid var(--line)}
.hm-os-title{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.hm-os-name{font:600 13px/1 "Google Sans Code",monospace;color:var(--fg);padding:4px 8px;border:1px solid var(--line);border-radius:6px;background:var(--bg)}
.hm-os-bar-inline{display:inline-flex;align-items:center;gap:6px}
.hm-apps-wrap{position:relative;display:inline-flex}
.hm-canvas{display:block;width:100%;height:468px;touch-action:none;cursor:default}
@media (max-width:539px){.hm-canvas{height:340px}}
.hm-btn[aria-pressed="true"]{background:var(--brand);color:#141312;border-color:var(--brand);font-weight:600}
.hm-btn:disabled{opacity:.42;cursor:default}
.hm-insp-bar{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:8px 12px;border-bottom:1px solid var(--line);background:var(--surf2)}
.hm-insp-id{font:600 12px/1 "Google Sans Code",monospace;color:var(--brand);padding:4px 7px;border-radius:5px;background:var(--bg);border:1px solid var(--line)}
.hm-insp-in{flex:1;min-width:160px;background:var(--bg);color:var(--fg);border:1px solid var(--line);border-radius:6px;padding:5px 9px;font:500 13px/1.2 "Google Sans Code",monospace;outline:none}
.hm-insp-in:focus{border-color:var(--brand)}
.hm-apps-menu{position:absolute;top:34px;right:0;background:var(--surf);border:1px solid var(--line);border-radius:8px;padding:4px;display:flex;flex-direction:column;gap:2px;min-width:150px;z-index:5;box-shadow:0 10px 24px rgba(0,0,0,.32)}
.hm-apps-menu button{background:transparent;border:0;color:var(--fg);text-align:left;padding:6px 10px;border-radius:5px;font:500 12px/1.2 inherit;cursor:pointer}
.hm-apps-menu button:hover{background:var(--surf2)}
.hm-dock{display:flex;justify-content:center;gap:6px;padding:8px;border-top:1px solid var(--line);background:var(--surf)}
.hm-dock button{flex:1;max-width:110px;background:var(--bg);color:var(--mut);border:1px solid var(--line);border-radius:6px;padding:7px 8px;font:500 12px/1.2 inherit;cursor:pointer}
.hm-dock button[aria-pressed="true"]{color:var(--fg);border-color:var(--brand)}
.hm-editor{background:var(--surf)}
.hm-editor-head{display:flex;justify-content:space-between;align-items:center;padding:8px 12px;border-bottom:1px solid var(--line)}
.hm-code-label{font:500 12px/1 "Google Sans Code",monospace;color:var(--mut)}
.hm-code-stack{position:relative;min-height:132px;max-height:220px;overflow:auto}
.hm-hl,.hm-code{margin:0;padding:12px;font:400 13px/1.5 "Google Sans Code",monospace;white-space:pre;tab-size:2;width:100%;min-height:132px;border:0;outline:none}
.hm-hl{pointer-events:none;color:var(--fg)}
.hm-code{position:absolute;inset:0;background:transparent;color:transparent;caret-color:var(--brand);resize:none;overflow:hidden}
.tk-kw{color:var(--brand);font-weight:500}
.tk-id{color:var(--good)}
.tk-str{color:#93c5fd}
html[data-theme="light"] .tk-str{color:#1d4ed8}
.tk-fn{color:var(--good)}
html[data-theme="light"] :is(.tk-id,.tk-fn){color:#047857}
.tk-num{color:var(--warn)}
.tk-punc{color:var(--mut)}
.hm-sec{padding:44px 0 0}
.hm-sec h2{margin:0 0 16px;font-size:22px;font-weight:600;letter-spacing:-.02em}
.hm-table-wrap{overflow-x:auto;border:1px solid var(--line);border-radius:10px}
.hm-table{width:100%;border-collapse:collapse;font-size:14px}
.hm-table th,.hm-table td{padding:11px 14px;text-align:left;border-bottom:1px solid var(--line)}
.hm-table tr:last-child td{border-bottom:0}
.hm-table th{color:var(--mut);font-weight:500;background:var(--surf)}
.hm-grid3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px}
.hm-grid2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}
.hm-card{background:var(--surf);border:1px solid var(--line);border-radius:10px;padding:16px}
.hm-card h3{margin:0 0 10px;font-size:15px;font-weight:600}
.hm-card pre{margin:0;white-space:pre-wrap;overflow-wrap:anywhere;font-size:12px;line-height:1.5;color:var(--fg);background:var(--bg);padding:12px;border-radius:8px;border:1px solid var(--line)}
.hm-list{margin:0;padding-left:18px;color:var(--mut);font-size:14px;line-height:1.65}
.hm-list li{margin-bottom:6px}
.hm-mods{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}
.hm-mod{display:flex;flex-direction:column;gap:4px;padding:14px;border:1px solid var(--line);border-radius:10px;background:var(--surf);text-decoration:none}
.hm-mod:hover{border-color:var(--brand)}
.hm-mod code{color:var(--brand);font-size:14px;font-weight:500}
.hm-mod span{color:var(--mut);font-size:13px}
.hm-foot{margin-top:52px;padding-top:20px;border-top:1px solid var(--line);display:flex;flex-direction:column;gap:12px}
.hm-ring,.hm-foot-meta{display:flex;flex-wrap:wrap;gap:14px;font-size:13px;color:var(--mut)}
.hm-ring a,.hm-foot-meta a{text-decoration:none}
.hm-ring a:hover,.hm-foot-meta a:hover{color:var(--fg)}
@media (max-width:820px){.hm-grid3,.hm-grid2,.hm-mods{grid-template-columns:minmax(0,1fr)}.hm-canvas{height:340px}}
@media (max-width:539px){.hm-wrap{padding:20px 16px 56px}.hm-canvas{height:300px}}
`;
}

export function renderHomeJs() {
  return `${FLEX_INIT}
${FLEX_JS}
(function () {
  var doc = document.documentElement;
  var themeBtn = document.getElementById('hm-theme');
  var copySkill = document.getElementById('hm-copy-skill');
  if (copySkill) copySkill.addEventListener('click', function () {
    var el = document.getElementById('hm-skill-cmd');
    var txt = el ? el.textContent : 'Read https://cosmic.customer0.dev/skill.md and build this as a Cosmic app.';
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).catch(function () {});
    copySkill.textContent = 'Copied';
    setTimeout(function () { copySkill.textContent = 'Copy agent prompt'; }, 1400);
  });
  var labThemeBtn = document.getElementById('lab-theme');
  function applyTheme(t) {
    doc.setAttribute('data-theme', t);
    doc.setAttribute('data-mode', t);
    if (themeBtn) themeBtn.textContent = t === 'dark' ? 'Light' : 'Dark';
    try { localStorage.setItem('cosmic-theme', t); localStorage.setItem('cosmic-lab-mode', t); } catch (e) {}
  }
  var saved = '';
  try { saved = localStorage.getItem('cosmic-theme') || localStorage.getItem('cosmic-lab-mode') || ''; } catch (e) {}
  if (saved !== 'light' && saved !== 'dark') {
    saved = window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
  }
  applyTheme(saved);
  function toggleTheme() { applyTheme(doc.getAttribute('data-theme') === 'light' ? 'dark' : 'light'); draw(); }
  if (themeBtn) themeBtn.addEventListener('click', toggleTheme);
  if (labThemeBtn) labThemeBtn.addEventListener('click', toggleTheme);

  var PRESET = {
    pretty: [
      'os "COSM OS"',
      '  win #telemetry "Edge Telemetry"',
      '    row',
      '      m "RPS" "1,420" +12',
      '      m "p99" "11ms" -8',
      '      m "Errors" "0"',
      '    spark #rps live',
      '    tgl #live "Auto-refresh" on',
      '    btn #deploy "Deploy" primary',
      '  win #services "Services"',
      '    tbl #svc "Service|p99|Status"',
      '      | edge-api | 11ms | live',
      '      | reflex | 0.4ms | live',
      '      | spore-do | 19ms | live',
      '      | worker-kv | 4ms | warm',
      '  win #controls "Controls"',
      '    sl #conc "Concurrency" 1..128 64',
      '    prog #head "Headroom" 50',
      '    sel #target "Canvas|Kumo|Metal|Vulkan"',
      '  win #term "Terminal · Reflex"',
      '    b #guard "ALLOW" good',
      '    t "$ cosm parse os.cosm -> 19 us"',
    ].join('\\n'),
    compact: 'os[w #telemetry[m RPS 1420;m p99 11ms;m Errors 0;spark #rps;g #live on;b #deploy Deploy p];w #services[tbl #svc edge-api,reflex,spore-do,worker-kv];w #controls[sl #conc 64;prog #head 50;sel #target Canvas|Kumo|Metal|Vulkan];w #term[b ALLOW good]]',
  };

  var canvas = document.getElementById('hb-canvas');
  var codeEl = document.getElementById('hb-code');
  var hlEl = document.getElementById('hb-hl');
  var bytesEl = document.getElementById('hb-bytes');
  var statusEl = document.getElementById('hb-status');
  var fmtBtn = document.getElementById('hb-fmt');
  var osBar = document.getElementById('hb-os-bar');
  var inspectBtn = document.getElementById('hb-inspect');
  var undoBtn = document.getElementById('hb-undo');
  var inspBar = document.getElementById('hb-insp-bar');
  var inspIdEl = document.getElementById('hb-insp-id');
  var inspKindEl = document.getElementById('hb-insp-kind');
  var inspValEl = document.getElementById('hb-insp-val');
  var inspApplyBtn = document.getElementById('hb-insp-apply');
  var inspCloseBtn = document.getElementById('hb-insp-close');
  var tileBtn = document.getElementById('hb-tile');
  var appsBtn = document.getElementById('hb-apps');
  var appsMenu = document.getElementById('hb-apps-menu');
  var dockEl = document.getElementById('hb-dock');
  if (!canvas || !codeEl || !hlEl) return;
  var ctx = canvas.getContext('2d');

  var state = {
    compact: false,
    source: PRESET.pretty,
    live: true,
    deployVer: 4,
    concurrency: 64,
    target: 'Canvas',
    targets: ['Canvas', 'Kumo', 'Metal', 'Vulkan'],
    sortCol: 1,
    sortDir: 1,
    selectedSvc: 0,
    services: [
      { name: 'edge-api', ms: 11, status: 'live', tone: 'good' },
      { name: 'reflex', ms: 0.4, status: 'live', tone: 'good' },
      { name: 'spore-do', ms: 19, status: 'live', tone: 'good' },
      { name: 'worker-kv', ms: 4, status: 'warm', tone: 'warn' },
    ],
    spark: [42, 46, 44, 51, 58, 55, 62, 69, 64, 71, 68, 76, 73, 79, 74, 82, 78, 84, 81, 86],
    logs: [
      { kind: 'cmd', text: '$ cosm parse os.cosm' },
      { kind: 'ok', text: 'ok · 4 windows · 19 us · 0 errors' },
      { kind: 'cmd', text: '$ reflex check --strict' },
      { kind: 'ok', text: 'ALLOW · 0 XSS · 0 unsafe-inline' },
    ],
    inspect: false,
    hoverNode: null,
    selectedNode: null,
    undoStack: [],
    nodes: [],
    focusedWin: 'telemetry',
    dragWin: null,
    dragSlider: false,
    sliderRect: null,
    dragOffX: 0,
    dragOffY: 0,
    hits: [],
    wins: [
      { id: 'telemetry', title: 'Edge Telemetry', x: 14, y: 14, w: 300, h: 210, z: 4 },
      { id: 'services', title: 'Services', x: 326, y: 14, w: 300, h: 210, z: 3 },
      { id: 'controls', title: 'Controls', x: 14, y: 236, w: 300, h: 210, z: 2 },
      { id: 'term', title: 'Terminal · Reflex', x: 326, y: 236, w: 300, h: 210, z: 1 },
    ],
  };

  function escHtml(s) {
    return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function highlightCosm(src) {
    var re = /"(?:\\\\.|[^"\\\\])*"|#[A-Za-z_][A-Za-z0-9_-]*|\\b(?:os|col|row|win|h|t|m|b|tgl|btn|spark|tbl|sl|prog|sel|primary|secondary|danger|ghost|good|warn|live|on|off)\\b|\\b\\d+(?:\\.\\d+)?(?:\\.\\.\\d+)?\\b|[\\[\\];|]/g;
    var out = '', last = 0, m;
    while ((m = re.exec(src))) {
      out += escHtml(src.slice(last, m.index));
      var tok = m[0], cls = 'tk-punc';
      if (tok[0] === '"') cls = 'tk-str';
      else if (tok[0] === '#') cls = 'tk-id';
      else if (/^\\d/.test(tok)) cls = 'tk-num';
      else if (/^[a-z]/.test(tok)) cls = 'tk-kw';
      out += '<span class="' + cls + '">' + escHtml(tok) + '</span>';
      last = m.index + tok.length;
    }
    out += escHtml(src.slice(last));
    return out + '\\n';
  }

  function syncEditor() {
    codeEl.value = state.source;
    hlEl.innerHTML = highlightCosm(state.source);
    var n = new TextEncoder().encode(state.source).length;
    if (bytesEl) bytesEl.textContent = n + ' B';
    if (statusEl) statusEl.textContent = state.source.trim() ? 'valid' : 'empty';
    if (fmtBtn) fmtBtn.textContent = state.compact ? 'Format' : 'Compact';
  }

  function parseLiveOverrides(src) {
    var metrics = [], mm, mre = /\\bm\\s+"([^"]+)"\\s+"([^"]+)"(?:\\s+([+-]\\d+))?/g;
    while ((mm = mre.exec(src))) metrics.push({ k: mm[1], v: mm[2], d: mm[3] || '' });
    var bm = /\\b(?:btn|b)\\s+#deploy\\s+"([^"]+)"/.exec(src);
    var wm, wre = /\\bwin\\s+#([a-z0-9_-]+)\\s+"([^"]+)"/g, titles = {};
    while ((wm = wre.exec(src))) titles[wm[1]] = wm[2];
    return {
      metrics: metrics.length ? metrics.slice(0, 3) : [{ k: 'RPS', v: '1,420', d: '+12' }, { k: 'p99', v: '11ms', d: '-8' }, { k: 'Errors', v: '0', d: '' }],
      deployLabel: bm ? bm[1] : 'Deploy',
      titles: titles,
    };
  }

  function tileWindows() {
    var w = canvas.clientWidth || 640, h = canvas.clientHeight || 468;
    var pad = 14, gap = 12;
    var cw = Math.max(220, Math.floor((w - pad * 2 - gap) / 2));
    var ch = Math.max(150, Math.floor((h - pad * 2 - gap) / 2));
    var pos = [
      [pad, pad],
      [pad + cw + gap, pad],
      [pad, pad + ch + gap],
      [pad + cw + gap, pad + ch + gap],
    ];
    for (var i = 0; i < state.wins.length; i++) {
      state.wins[i].x = pos[i][0];
      state.wins[i].y = pos[i][1];
      state.wins[i].w = cw;
      state.wins[i].h = ch;
    }
  }

  function focusWin(id) {
    state.focusedWin = id;
    var maxZ = 1;
    for (var i = 0; i < state.wins.length; i++) if (state.wins[i].z > maxZ) maxZ = state.wins[i].z;
    for (var j = 0; j < state.wins.length; j++) if (state.wins[j].id === id) state.wins[j].z = maxZ + 1;
    if (dockEl) {
      var btns = dockEl.querySelectorAll('button[data-win]');
      for (var k = 0; k < btns.length; k++) btns[k].setAttribute('aria-pressed', String(btns[k].getAttribute('data-win') === id));
    }
    draw();
  }

  function colors() {
    var light = doc.getAttribute('data-theme') === 'light';
    return light
      ? { bg: '#f4f1ec', surf: '#ebe6de', card: '#ffffff', sub: '#f7f5f1', line: '#ddd7ce', track: '#d4cfc7', fg: '#141312', mut: '#655f58', brand: '#f38020', good: '#16a34a', warn: '#d97706', bad: '#dc2626' }
      : { bg: '#121110', surf: '#1b1917', card: '#181614', sub: '#211e1b', line: '#2d2926', track: '#33302c', fg: '#f5f2ec', mut: '#9a928a', brand: '#f38020', good: '#34d399', warn: '#f59e0b', bad: '#ef4444' };
  }

  function rr(x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function addHit(x, y, w, h, winId, act, val, nodeId, kind, label) {
    state.hits.push({ x: x, y: y, w: w, h: h, winId: winId, act: act, val: val });
    if (nodeId) state.nodes.push({ x: x, y: y, w: w, h: h, winId: winId, id: nodeId, kind: kind || 'node', label: label || '' });
  }
  function addNode(x, y, w, h, winId, nodeId, kind, label) {
    state.nodes.push({ x: x, y: y, w: w, h: h, winId: winId, id: nodeId, kind: kind, label: label });
  }

  function drawPill(x, y, text, bg, fg) {
    ctx.font = '600 10.5px "Google Sans Code", monospace';
    var pw = Math.ceil(ctx.measureText(text).width) + 14;
    rr(x, y, pw, 18, 9);
    ctx.fillStyle = bg;
    ctx.fill();
    ctx.fillStyle = fg;
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x + 7, y + 9.5);
    return pw;
  }

  function drawTelemetryBody(x, y, w, h, c, ov) {
    var pad = 12, ix = x + pad, iw = w - pad * 2;
    var ms = ov.metrics, gap = 8, cw = (iw - gap * (ms.length - 1)) / ms.length;
    for (var i = 0; i < ms.length; i++) {
      var mx = ix + i * (cw + gap), my = y + 10;
      addNode(mx, my, cw, 50, 'telemetry', 'm' + i, 'metric', ms[i].k + ' = ' + ms[i].v);
      rr(mx, my, cw, 50, 8);
      ctx.fillStyle = c.sub; ctx.fill();
      ctx.strokeStyle = c.line; ctx.lineWidth = 1; ctx.stroke();
      ctx.textBaseline = 'top';
      ctx.fillStyle = c.mut;
      ctx.font = '500 10.5px "Google Sans Code", monospace';
      ctx.fillText(ms[i].k, mx + 9, my + 7);
      ctx.fillStyle = c.fg;
      ctx.font = '600 17px "Google Sans Flex", system-ui, sans-serif';
      ctx.fillText(ms[i].v, mx + 9, my + 24);
      if (ms[i].d && cw > 92) {
        ctx.fillStyle = ms[i].d[0] === '-' ? c.good : c.good;
        ctx.font = '600 10px "Google Sans Code", monospace';
        var dw = ctx.measureText(ms[i].d + '%').width;
        ctx.fillText(ms[i].d + '%', mx + cw - dw - 8, my + 8);
      }
    }
    // Live sparkline
    var sy = y + 68, sh = Math.max(36, h - 116);
    rr(ix, sy, iw, sh, 8);
    ctx.fillStyle = c.sub; ctx.fill();
    ctx.strokeStyle = c.line; ctx.stroke();
    var pts = state.spark, n = pts.length;
    if (n > 1) {
      ctx.save();
      rr(ix + 1, sy + 1, iw - 2, sh - 2, 7);
      ctx.clip();
      var grad = ctx.createLinearGradient(0, sy, 0, sy + sh);
      grad.addColorStop(0, 'rgba(243,128,32,0.28)');
      grad.addColorStop(1, 'rgba(243,128,32,0.0)');
      ctx.beginPath();
      for (var p = 0; p < n; p++) {
        var px = ix + 6 + (iw - 12) * (p / (n - 1));
        var py = sy + sh - 6 - ((pts[p] - 25) / 75) * (sh - 14);
        if (p === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.lineWidth = 2; ctx.strokeStyle = c.brand; ctx.stroke();
      ctx.lineTo(ix + iw - 6, sy + sh);
      ctx.lineTo(ix + 6, sy + sh);
      ctx.closePath();
      ctx.fillStyle = grad; ctx.fill();
      ctx.restore();
    }
    // Bottom interactive row: real pill toggle + Deploy button + live badge
    var by = y + h - 38;
    var tx = ix, ty = by + 6;
    rr(tx, ty, 36, 20, 10);
    ctx.fillStyle = state.live ? c.brand : c.track; ctx.fill();
    ctx.beginPath();
    ctx.arc(state.live ? tx + 26 : tx + 10, ty + 10, 7, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff'; ctx.fill();
    ctx.fillStyle = c.fg;
    ctx.font = '500 12px "Google Sans Flex", system-ui, sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillText('Live', tx + 44, ty + 10);
    addHit(tx, by, 84, 32, 'telemetry', 'toggle', null, 'live', 'tgl', 'Auto-refresh');

    ctx.font = '600 12px "Google Sans Flex", system-ui, sans-serif';
    var bl = ov.deployLabel + ' v2.' + state.deployVer;
    var bw = ctx.measureText(bl).width;
    var btnW = Math.min(iw - 96, Math.max(86, Math.ceil(bw) + 22));
    var bx = ix + iw - btnW;
    rr(bx, by + 2, btnW, 28, 7);
    ctx.fillStyle = c.brand; ctx.fill();
    ctx.fillStyle = '#141312';
    ctx.textBaseline = 'middle';
    ctx.fillText(bl, bx + Math.max(8, (btnW - bw) / 2), by + 16);
    addHit(bx, by + 2, btnW, 28, 'telemetry', 'deploy', null, 'deploy', 'btn', ov.deployLabel);
  }

  function drawServicesBody(x, y, w, h, c) {
    var pad = 12, ix = x + pad, iw = w - pad * 2, ty = y + 10, th = h - 20;
    addNode(ix, ty, iw, th, 'services', 'svc', 'tbl', 'Services');
    rr(ix, ty, iw, th, 8);
    ctx.fillStyle = c.sub; ctx.fill();
    ctx.strokeStyle = c.line; ctx.lineWidth = 1; ctx.stroke();
    var cols = [
      { label: 'Service', w: iw * 0.46, align: 'left' },
      { label: 'p99', w: iw * 0.24, align: 'right' },
      { label: 'Status', w: iw * 0.30, align: 'right' },
    ];
    var headH = 28, rowH = Math.max(26, Math.floor((th - headH) / 4));
    ctx.fillStyle = c.mut;
    ctx.font = '600 11px "Google Sans Code", monospace';
    ctx.textBaseline = 'middle';
    var cx = ix;
    for (var ci = 0; ci < cols.length; ci++) {
      var col = cols[ci];
      var lbl = col.label + (state.sortCol === ci ? (state.sortDir > 0 ? ' +' : ' -') : '');
      var lw = ctx.measureText(lbl).width;
      ctx.fillText(lbl, col.align === 'right' ? cx + col.w - lw - 10 : cx + 10, ty + headH / 2);
      addHit(cx, ty, col.w, headH, 'services', 'sort', ci);
      cx += col.w;
    }
    ctx.fillStyle = c.line;
    ctx.fillRect(ix + 1, ty + headH, iw - 2, 1);

    var rows = state.services.slice().sort(function (a, b) {
      if (state.sortCol === 0) return a.name.localeCompare(b.name) * state.sortDir;
      if (state.sortCol === 1) return (a.ms - b.ms) * state.sortDir;
      return a.status.localeCompare(b.status) * state.sortDir;
    });
    for (var ri = 0; ri < rows.length; ri++) {
      var ry = ty + headH + ri * rowH;
      if (ri === state.selectedSvc) {
        ctx.fillStyle = 'rgba(243,128,32,0.12)';
        ctx.fillRect(ix + 1, ry + 1, iw - 2, rowH - 1);
      }
      if (ri > 0) {
        ctx.fillStyle = c.line; ctx.globalAlpha = 0.45;
        ctx.fillRect(ix + 1, ry, iw - 2, 1);
        ctx.globalAlpha = 1;
      }
      var r = rows[ri];
      ctx.textBaseline = 'middle';
      ctx.fillStyle = c.fg;
      ctx.font = '500 12px "Google Sans Code", monospace';
      ctx.fillText(r.name, ix + 10, ry + rowH / 2);
      ctx.fillStyle = c.mut;
      var msStr = r.ms + 'ms';
      ctx.fillText(msStr, ix + cols[0].w + cols[1].w - ctx.measureText(msStr).width - 10, ry + rowH / 2);
      var pBg = r.tone === 'good' ? c.good : c.warn;
      drawPill(ix + iw - 52, ry + (rowH - 18) / 2, r.status, pBg, '#141312');
      addHit(ix, ry, iw, rowH, 'services', 'selectRow', ri);
    }
  }

  function drawControlsBody(x, y, w, h, c) {
    var pad = 14, ix = x + pad, iw = w - pad * 2;
    // Interactive slider
    var sy = y + 14;
    ctx.textBaseline = 'top';
    ctx.fillStyle = c.fg;
    ctx.font = '500 12.5px "Google Sans Flex", system-ui, sans-serif';
    ctx.fillText('Concurrency', ix, sy);
    var vStr = state.concurrency + ' workers';
    ctx.fillStyle = c.mut;
    ctx.font = '500 11.5px "Google Sans Code", monospace';
    ctx.fillText(vStr, ix + iw - ctx.measureText(vStr).width, sy + 1);
    var trackY = sy + 26, frac = (state.concurrency - 1) / 127;
    rr(ix, trackY, iw, 6, 3);
    ctx.fillStyle = c.track; ctx.fill();
    rr(ix, trackY, Math.max(6, iw * frac), 6, 3);
    ctx.fillStyle = c.brand; ctx.fill();
    ctx.beginPath();
    ctx.arc(ix + iw * frac, trackY + 3, state.dragSlider ? 8 : 6.5, 0, Math.PI * 2);
    ctx.fillStyle = c.brand; ctx.fill();
    state.sliderRect = { x: ix, y: trackY - 12, w: iw, h: 30 };
    addHit(ix, trackY - 12, iw, 30, 'controls', 'slider', null, 'conc', 'sl', String(state.concurrency));

    // Reactive progress bar
    var py = sy + 48, pct = Math.round((state.concurrency / 128) * 100);
    ctx.fillStyle = c.fg;
    ctx.font = '500 12.5px "Google Sans Flex", system-ui, sans-serif';
    ctx.fillText('Headroom', ix, py);
    ctx.fillStyle = c.mut;
    ctx.font = '500 11.5px "Google Sans Code", monospace';
    var pStr = pct + '%';
    ctx.fillText(pStr, ix + iw - ctx.measureText(pStr).width, py + 1);
    rr(ix, py + 22, iw, 8, 4);
    ctx.fillStyle = c.track; ctx.fill();
    addNode(ix, py, iw, 32, 'controls', 'head', 'prog', pct + '%');
    var pTone = pct < 65 ? c.good : pct < 85 ? c.warn : c.bad;
    rr(ix, py + 22, Math.max(8, iw * (pct / 100)), 8, 4);
    ctx.fillStyle = pTone; ctx.fill();

    // Segmented render target picker
    var segY = py + 48;
    ctx.fillStyle = c.fg;
    ctx.font = '500 12.5px "Google Sans Flex", system-ui, sans-serif';
    ctx.fillText('Target', ix, segY);
    var boxY = segY + 20, segH = 30;
    addNode(ix, boxY, iw, segH, 'controls', 'target', 'sel', state.target);
    rr(ix, boxY, iw, segH, 8);
    ctx.fillStyle = c.sub; ctx.fill();
    ctx.strokeStyle = c.line; ctx.stroke();
    var ts = state.targets, sw = iw / ts.length;
    for (var ti = 0; ti < ts.length; ti++) {
      var tx = ix + ti * sw, active = ts[ti] === state.target;
      if (active) {
        rr(tx + 3, boxY + 3, sw - 6, segH - 6, 6);
        ctx.fillStyle = c.brand; ctx.fill();
      }
      ctx.fillStyle = active ? '#141312' : c.fg;
      ctx.font = (active ? '600' : '500') + ' 11.5px "Google Sans Flex", system-ui, sans-serif';
      ctx.textBaseline = 'middle';
      var tw = ctx.measureText(ts[ti]).width;
      ctx.fillText(ts[ti], tx + (sw - tw) / 2, boxY + segH / 2);
      addHit(tx, boxY, sw, segH, 'controls', 'target', ts[ti]);
    }
  }

  function drawTermBody(x, y, w, h, c) {
    var pad = 12, ix = x + pad, iw = w - pad * 2;
    var lines = state.logs.slice(-5);
    ctx.textBaseline = 'top';
    ctx.font = '400 11.5px "Google Sans Code", monospace';
    for (var i = 0; i < lines.length; i++) {
      ctx.fillStyle = lines[i].kind === 'ok' ? c.good : lines[i].kind === 'cmd' ? c.fg : c.mut;
      ctx.fillText(lines[i].text, ix, y + 12 + i * 20);
    }
    var cy = y + h - 34, cx = ix;
    var cmds = ['deploy', 'bench', 'audit'];
    for (var k = 0; k < cmds.length; k++) {
      ctx.font = '500 11px "Google Sans Code", monospace';
      var cw = Math.ceil(ctx.measureText('$ ' + cmds[k]).width) + 16;
      rr(cx, cy, cw, 24, 6);
      ctx.fillStyle = c.sub; ctx.fill();
      ctx.strokeStyle = c.line; ctx.stroke();
      ctx.fillStyle = c.fg;
      ctx.textBaseline = 'middle';
      ctx.fillText('$ ' + cmds[k], cx + 8, cy + 12);
      addHit(cx, cy, cw, 24, 'term', 'cmd', cmds[k]);
      cx += cw + 8;
    }
  }

  function drawWindowBody(win, x, y, w, h, c, ov) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    if (win.id === 'telemetry') drawTelemetryBody(x, y, w, h, c, ov);
    else if (win.id === 'services') drawServicesBody(x, y, w, h, c);
    else if (win.id === 'controls') drawControlsBody(x, y, w, h, c);
    else drawTermBody(x, y, w, h, c);
    ctx.restore();
  }

  function drawWindow(win, x, y, w, h, c, ov, focused) {
    var titleH = 30;
    rr(x, y, w, h, 10);
    ctx.fillStyle = c.card; ctx.fill();
    ctx.strokeStyle = focused ? c.brand : c.line;
    ctx.lineWidth = 1; ctx.stroke();
    ctx.save();
    rr(x + 1, y + 1, w - 2, h - 2, 9);
    ctx.clip();
    ctx.fillStyle = c.surf;
    ctx.fillRect(x + 1, y + 1, w - 2, titleH);
    ctx.fillStyle = c.line;
    ctx.fillRect(x + 1, y + titleH, w - 2, 1);
    ctx.fillStyle = focused ? c.brand : c.mut;
    ctx.beginPath(); ctx.arc(x + 14, y + 15.5, 3.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = c.fg;
    ctx.font = '600 12px "Google Sans Code", monospace';
    ctx.textBaseline = 'middle';
    ctx.fillText(ov.titles[win.id] || win.title, x + 25, y + 15.5);
    addNode(x, y, w, titleH, win.id, win.id, 'win', ov.titles[win.id] || win.title);
    if (win.id === 'term') drawPill(x + w - 58, y + 6, 'ALLOW', c.good, '#141312');
    if (win.id === 'telemetry') drawPill(x + w - 58, y + 6, state.live ? '60fps' : 'paused', state.live ? c.sub : c.track, c.mut);
    drawWindowBody(win, x + 1, y + titleH + 1, w - 2, h - titleH - 2, c, ov);
    ctx.restore();
  }

  function draw() {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var w = canvas.clientWidth || 640, h = canvas.clientHeight || 468;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    state.hits = [];
    state.nodes = [];
    var c = colors(), ov = parseLiveOverrides(state.source);
    ctx.fillStyle = c.bg;
    ctx.fillRect(0, 0, w, h);
    var mobile = w < 540;
    if (osBar) osBar.hidden = mobile;
    if (dockEl) dockEl.hidden = !mobile;
    if (mobile) {
      var active = state.wins[0];
      for (var i = 0; i < state.wins.length; i++) if (state.wins[i].id === state.focusedWin) active = state.wins[i];
      drawWindow(active, 10, 10, w - 20, h - 20, c, ov, true);
      return;
    }
    var ordered = state.wins.slice().sort(function (a, b) { return a.z - b.z; });
    for (var j = 0; j < ordered.length; j++) {
      var win = ordered[j];
      drawWindow(win, win.x, win.y, win.w, win.h, c, ov, win.id === state.focusedWin);
    }
    if (state.inspect) {
      var targets = [];
      if (state.selectedNode) targets.push({ n: state.selectedNode, active: true });
      if (state.hoverNode && (!state.selectedNode || state.hoverNode.id !== state.selectedNode.id)) targets.push({ n: state.hoverNode, active: false });
      for (var oi = 0; oi < targets.length; oi++) {
        var nd = targets[oi].n, act = targets[oi].active;
        var liveN = null;
        for (var ni = 0; ni < state.nodes.length; ni++) if (state.nodes[ni].id === nd.id) liveN = state.nodes[ni];
        if (!liveN) continue;
        ctx.save();
        rr(liveN.x - 2, liveN.y - 2, liveN.w + 4, liveN.h + 4, 8);
        ctx.strokeStyle = act ? c.brand : 'rgba(243,128,32,0.72)';
        ctx.lineWidth = act ? 2 : 1.5;
        if (!act) ctx.setLineDash([4, 3]);
        ctx.stroke();
        ctx.setLineDash([]);
        var tag = '#' + liveN.id + ' · ' + liveN.kind;
        ctx.font = '600 10.5px "Google Sans Code", monospace';
        var tw = Math.ceil(ctx.measureText(tag).width) + 12;
        var ty = Math.max(4, liveN.y - 22);
        var tx = Math.min(w - tw - 4, Math.max(4, liveN.x));
        rr(tx, ty, tw, 18, 5);
        ctx.fillStyle = c.brand; ctx.fill();
        ctx.fillStyle = '#141312';
        ctx.textBaseline = 'middle';
        ctx.fillText(tag, tx + 6, ty + 9.5);
        ctx.restore();
      }
    }
  }

  function runHit(hit, px) {
    if (hit.act === 'toggle') {
      state.live = !state.live;
      state.logs.push({ kind: 'ok', text: 'telemetry: ' + (state.live ? 'live 60fps' : 'paused') });
    } else if (hit.act === 'deploy') {
      state.deployVer++;
      state.logs.push({ kind: 'cmd', text: '$ deploy edge-api v2.' + state.deployVer });
      state.logs.push({ kind: 'ok', text: 'deployed in 11ms · target=' + state.target });
    } else if (hit.act === 'sort') {
      if (state.sortCol === hit.val) state.sortDir = -state.sortDir;
      else { state.sortCol = hit.val; state.sortDir = 1; }
    } else if (hit.act === 'selectRow') {
      state.selectedSvc = hit.val;
    } else if (hit.act === 'slider' && state.sliderRect) {
      state.dragSlider = true;
      var f = Math.max(0, Math.min(1, (px - state.sliderRect.x) / state.sliderRect.w));
      state.concurrency = Math.max(1, Math.min(128, Math.round(1 + f * 127)));
    } else if (hit.act === 'target') {
      state.target = hit.val;
      state.logs.push({ kind: 'ok', text: 'renderer switched -> ' + hit.val });
    } else if (hit.act === 'cmd') {
      state.logs.push({ kind: 'cmd', text: '$ ' + hit.val });
      if (hit.val === 'deploy') { state.deployVer++; state.logs.push({ kind: 'ok', text: 'v2.' + state.deployVer + ' live on edge' }); }
      else if (hit.val === 'bench') state.logs.push({ kind: 'ok', text: 'parse 19 us · paint 0.4 ms · 60 fps' });
      else state.logs.push({ kind: 'ok', text: 'reflex ALLOW · 0 XSS · 0 unsafe-inline' });
    }
    draw();
  }

  function pushUndo() {
    state.undoStack.push(state.source);
    if (state.undoStack.length > 25) state.undoStack.shift();
    if (undoBtn) undoBtn.disabled = state.undoStack.length === 0;
  }

  function openInspector(node) {
    state.selectedNode = node;
    if (!inspBar) return;
    inspBar.hidden = false;
    if (inspIdEl) inspIdEl.textContent = '#' + node.id;
    if (inspKindEl) inspKindEl.textContent = node.kind;
    if (inspValEl) { inspValEl.value = node.label; inspValEl.focus(); inspValEl.select(); }
    draw();
  }

  function applyInspectorPatch() {
    var node = state.selectedNode;
    if (!node || !inspValEl) return;
    var nextVal = inspValEl.value.trim();
    if (!nextVal) return;
    pushUndo();
    var src = state.source;
    if (node.kind === 'win') {
      src = src.replace(new RegExp('(\\bwin\\s+#' + node.id + '\\s+)"[^"]*"'), '$1"' + nextVal.replace(/"/g, '') + '"');
    } else if (node.id === 'deploy') {
      src = src.replace(/(\\b(?:btn|b)\\s+#deploy\\s+)"[^"]*"/, '$1"' + nextVal.replace(/"/g, '') + '"');
    } else if (node.kind === 'metric') {
      var idx = parseInt(node.id.slice(1), 10) || 0, parts = nextVal.split('='), k = (parts[0] || 'Metric').trim(), v = (parts[1] || nextVal).trim();
      var seen = 0;
      src = src.replace(/\\bm\\s+"[^"]*"\\s+"[^"]*"/g, function (match) {
        return (seen++ === idx) ? 'm "' + k.replace(/"/g, '') + '" "' + v.replace(/"/g, '') + '"' : match;
      });
    } else if (node.id === 'conc') {
      var num = Math.max(1, Math.min(128, parseInt(nextVal, 10) || state.concurrency));
      state.concurrency = num;
      src = src.replace(/(\\bsl\\s+#conc\\s+"[^"]*"\\s+1\\.\\.128\\s+)\\d+/, '$1' + num);
    } else if (node.id === 'target' && state.targets.indexOf(nextVal) >= 0) {
      state.target = nextVal;
    }
    state.source = src;
    state.selectedNode.label = nextVal;
    state.logs.push({ kind: 'ok', text: 'patch #' + node.id + ' -> "' + nextVal + '" (0ms)' });
    syncEditor();
    draw();
  }

  if (inspectBtn) {
    inspectBtn.addEventListener('click', function () {
      state.inspect = !state.inspect;
      inspectBtn.setAttribute('aria-pressed', String(state.inspect));
      canvas.style.cursor = state.inspect ? 'crosshair' : 'default';
      if (!state.inspect) {
        state.hoverNode = null;
        state.selectedNode = null;
        if (inspBar) inspBar.hidden = true;
      }
      draw();
    });
  }
  if (undoBtn) {
    undoBtn.addEventListener('click', function () {
      if (!state.undoStack.length) return;
      state.source = state.undoStack.pop();
      undoBtn.disabled = state.undoStack.length === 0;
      syncEditor();
      draw();
    });
  }
  if (inspApplyBtn) inspApplyBtn.addEventListener('click', applyInspectorPatch);
  if (inspValEl) inspValEl.addEventListener('keydown', function (e) { if (e.key === 'Enter') applyInspectorPatch(); });
  if (inspCloseBtn) inspCloseBtn.addEventListener('click', function () {
    state.inspect = false;
    state.hoverNode = null;
    state.selectedNode = null;
    if (inspectBtn) inspectBtn.setAttribute('aria-pressed', 'false');
    if (inspBar) inspBar.hidden = true;
    canvas.style.cursor = 'default';
    draw();
  });

  if (fmtBtn) {
    fmtBtn.addEventListener('click', function () {
      state.compact = !state.compact;
      state.source = state.compact ? PRESET.compact : PRESET.pretty;
      syncEditor();
      draw();
    });
  }
  codeEl.addEventListener('input', function () {
    state.source = codeEl.value;
    syncEditor();
    draw();
  });
  if (tileBtn) tileBtn.addEventListener('click', function () { tileWindows(); draw(); });
  if (appsBtn && appsMenu) {
    appsBtn.addEventListener('click', function () {
      var open = !appsMenu.hidden;
      appsMenu.hidden = open;
      appsBtn.setAttribute('aria-expanded', String(!open));
    });
    appsMenu.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-win]');
      if (!b) return;
      focusWin(b.getAttribute('data-win'));
      appsMenu.hidden = true;
      appsBtn.setAttribute('aria-expanded', 'false');
    });
  }
  if (dockEl) {
    dockEl.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-win]');
      if (b) focusWin(b.getAttribute('data-win'));
    });
  }

  canvas.addEventListener('pointerdown', function (e) {
    var rect = canvas.getBoundingClientRect();
    var px = e.clientX - rect.left, py = e.clientY - rect.top;
    if (state.inspect) {
      for (var ni = state.nodes.length - 1; ni >= 0; ni--) {
        var nd = state.nodes[ni];
        if (px >= nd.x && px <= nd.x + nd.w && py >= nd.y && py <= nd.y + nd.h) {
          focusWin(nd.winId);
          openInspector(nd);
          return;
        }
      }
      return;
    }
    // Interactive controls inside windows take priority (top-most first)
    for (var hi = state.hits.length - 1; hi >= 0; hi--) {
      var h = state.hits[hi];
      if (px >= h.x && px <= h.x + h.w && py >= h.y && py <= h.y + h.h) {
        focusWin(h.winId);
        runHit(h, px);
        return;
      }
    }
    if (rect.width >= 540) {
      var ordered = state.wins.slice().sort(function (a, b) { return b.z - a.z; });
      for (var j = 0; j < ordered.length; j++) {
        var win = ordered[j];
        if (px >= win.x && px <= win.x + win.w && py >= win.y && py <= win.y + win.h) {
          focusWin(win.id);
          if (py <= win.y + 30) {
            state.dragWin = win;
            state.dragOffX = px - win.x;
            state.dragOffY = py - win.y;
          }
          break;
        }
      }
    }
  });

  window.addEventListener('pointermove', function (e) {
    var rect = canvas.getBoundingClientRect();
    var px = e.clientX - rect.left, py = e.clientY - rect.top;
    if (state.inspect) {
      var found = null;
      for (var ni = state.nodes.length - 1; ni >= 0; ni--) {
        var nd = state.nodes[ni];
        if (px >= nd.x && px <= nd.x + nd.w && py >= nd.y && py <= nd.y + nd.h) { found = nd; break; }
      }
      if ((found && (!state.hoverNode || found.id !== state.hoverNode.id)) || (!found && state.hoverNode)) {
        state.hoverNode = found;
        draw();
      }
      return;
    }
    if (state.dragSlider && state.sliderRect) {
      var f = Math.max(0, Math.min(1, (px - state.sliderRect.x) / state.sliderRect.w));
      state.concurrency = Math.max(1, Math.min(128, Math.round(1 + f * 127)));
      draw();
      return;
    }
    if (state.dragWin) {
      var snap = 12;
      state.dragWin.x = Math.max(8, Math.min(rect.width - state.dragWin.w - 8, Math.round((px - state.dragOffX) / snap) * snap));
      state.dragWin.y = Math.max(8, Math.min(rect.height - state.dragWin.h - 8, Math.round((py - state.dragOffY) / snap) * snap));
      draw();
    }
  });

  window.addEventListener('pointerup', function () {
    state.dragWin = null;
    state.dragSlider = false;
  });

  window.addEventListener('resize', function () {
    tileWindows();
    draw();
  });

  setInterval(function () {
    if (!state.live || document.hidden) return;
    var last = state.spark[state.spark.length - 1];
    var next = Math.max(32, Math.min(94, last + Math.round((Math.sin(Date.now() / 700) * 4) + (Math.random() - 0.48) * 6)));
    state.spark.push(next);
    if (state.spark.length > 24) state.spark.shift();
    draw();
  }, 650);

  tileWindows();
  syncEditor();
  draw();
})();
`;
}
