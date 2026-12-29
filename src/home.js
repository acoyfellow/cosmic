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
  <header class="hm-top">
    <a class="hm-brand" href="/">
      <span class="hm-spin" title="Wormhole Shift Mark — #07 Turbine Spin">${WORMHOLE_MARK}</span>
      <span class="hm-name">cosmic</span>
      <span class="hm-tag">COSM/2</span>
    </a>
    <nav class="hm-links" aria-label="Primary sections">
      <a href="#bench">Bench</a>
      <a href="#moonclimb">Moonclimb</a>
      <a href="#how">How to use</a>
      <a href="#modules">Modules</a>
      <a href="/browser">COSM OS</a>
      <a href="/brand">Brand</a>
    </nav>
    <div class="hm-actions">
      <button type="button" id="hm-theme" class="hm-btn" aria-label="Switch color theme">Light</button>
    </div>
  </header>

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

    <section id="bench" class="hm-bench" aria-label="Interactive COSM/2 bench">
      <div class="hm-bench-bar">
        <div class="hm-tabs" role="tablist" aria-label="Bench views">
          <button type="button" class="hm-tab" role="tab" data-tab="hello" aria-selected="true">Hello World</button>
          <button type="button" class="hm-tab" role="tab" data-tab="world3d" aria-selected="false">3D World</button>
          <button type="button" class="hm-tab" role="tab" data-tab="os" aria-selected="false">COSM OS</button>
        </div>
        <div class="hm-bench-ctrl">
          <a class="hm-btn hm-btn-link" href="/browser">Full COSM OS</a>
          <button type="button" id="hb-fmt" class="hm-btn">Compact</button>
          <span id="hb-bytes" class="hm-meta" aria-live="polite">0 B</span>
        </div>
      </div>

      <div class="hm-stage-wrap">
        <canvas id="hb-canvas" class="hm-canvas" aria-label="Live COSM/2 canvas preview"></canvas>
        <div id="hb-os-bar" class="hm-os-bar" hidden>
          <button type="button" id="hb-tile" class="hm-btn hm-btn-sm">Tile 2x2</button>
          <button type="button" id="hb-apps" class="hm-btn hm-btn-sm" aria-expanded="false">Apps</button>
          <div id="hb-apps-menu" class="hm-apps-menu" hidden>
            <button type="button" data-win="term">Term</button>
            <button type="button" data-win="3d">3D</button>
            <button type="button" data-win="reflex">Reflex</button>
            <button type="button" data-win="browser">Browser</button>
          </div>
        </div>
        <div id="hb-dock" class="hm-dock" role="group" aria-label="Window switcher" hidden>
          <button type="button" data-win="term" aria-pressed="true">Term</button>
          <button type="button" data-win="3d" aria-pressed="false">3D</button>
          <button type="button" data-win="reflex" aria-pressed="false">Reflex</button>
          <button type="button" data-win="browser" aria-pressed="false">Browser</button>
        </div>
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

    <section id="moonclimb" class="hm-sec" aria-labelledby="h-moonclimb">
      <h2 id="h-moonclimb">Moonclimb</h2>
      <div class="hm-table-wrap">
        <table class="hm-table">
          <thead>
            <tr>
              <th scope="col">Rung</th>
              <th scope="col">Layer</th>
              <th scope="col">Artifact</th>
              <th scope="col">Verified gate</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>01</td>
              <td>Wire grammar</td>
              <td><code>/cosm2-parser.js</code></td>
              <td>2,471 B parser, 10,400/10,400 fuzz cases</td>
            </tr>
            <tr>
              <td>02</td>
              <td>Canvas layout</td>
              <td><code>/cosmic.js</code></td>
              <td>Zero-dep flex solver, 16px native inputs, ARIA mirror</td>
            </tr>
            <tr>
              <td>03</td>
              <td>Reflex guard</td>
              <td><code>/cosm-reflex.js</code></td>
              <td>Sub-50 us fail-closed quarantine, caution, drift, verified</td>
            </tr>
            <tr>
              <td>04</td>
              <td>3D engine + glTF</td>
              <td><code>/world3d.js</code> + <code>/world3d-gltf.js</code></td>
              <td>WebGL2/WebGL1 shadows, raycast picking, 4.1 KB gz GLB loader</td>
            </tr>
            <tr>
              <td>05</td>
              <td>Plain-text OS</td>
              <td><code>/browser</code></td>
              <td>Zero-script <code>cosm://</code> browser and 2x2 desktop</td>
            </tr>
            <tr>
              <td>06</td>
              <td>MCP Apps + proofs</td>
              <td><code>/mcp</code></td>
              <td>Streamable HTTP, <code>ui://cosmic/app</code>, signed edge receipts</td>
            </tr>
          </tbody>
        </table>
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
.hm-wrap{max-width:1080px;margin:0 auto;padding:calc(var(--fx-t,0px) + 16px) 20px 64px calc(var(--fx-l,0px) + 20px)}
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
.hm-canvas{display:block;width:100%;height:380px;touch-action:none;cursor:default}
.hm-os-bar{position:absolute;top:10px;right:10px;display:flex;gap:6px;align-items:center;z-index:2}
.hm-apps-menu{position:absolute;top:34px;right:0;background:var(--surf);border:1px solid var(--line);border-radius:8px;padding:4px;display:flex;flex-direction:column;gap:2px;min-width:110px;z-index:3}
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
@media (max-width:539px){.hm-wrap{padding:calc(var(--fx-t,0px) + 12px) 14px 48px 14px}.hm-canvas{height:300px}}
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

  var PRESETS = {
    hello: {
      pretty: [
        'col',
        '  h "Edge Status"',
        '  row',
        '    m "RPS" "1420"',
        '    m "p99" "11ms"',
        '    m "Errors" "0"',
        '  tgl #live "Auto-refresh" on',
        '  btn #deploy "Deploy" primary',
      ].join('\\n'),
      compact: 'c[h "Edge Status";r[m "RPS" "1420";m "p99" "11ms";m "Errors" "0"];g #live "Auto-refresh" on;b #deploy "Deploy" p]',
    },
    world3d: {
      pretty: [
        'col',
        '  h "World3D Terrain"',
        '  row',
        '    m "DrawCalls" "1"',
        '    m "Pick" "terrain"',
        '    m "glTF" "4.1KB"',
        '  tgl #orbit "Auto-orbit" on',
        '  btn #reset "Reset Camera" secondary',
      ].join('\\n'),
      compact: 'c[h "World3D Terrain";r[m "DrawCalls" "1";m "Pick" "terrain";m "glTF" "4.1KB"];g #orbit "Auto-orbit" on;b #reset "Reset Camera" s]',
    },
    os: {
      pretty: [
        'col',
        '  win #term "Term" 4x4',
        '    t "$ bun test -> 351 pass"',
        '  win #w3d "3D" 4x4',
        '    m "FPS" "60"',
        '  win #reflex "Reflex" 4x4',
        '    m "State" "verified"',
        '  win #browser "Browser" 4x4',
        '    h "cosm://home"',
      ].join('\\n'),
      compact: 'c[w #term "Term" 4x4[t "$ bun test -> 351 pass"];w #w3d "3D" 4x4[m "FPS" "60"];w #reflex "Reflex" 4x4[m "State" "verified"];w #browser "Browser" 4x4[h "cosm://home"]]',
    },
  };

  var canvas = document.getElementById('hb-canvas');
  var codeEl = document.getElementById('hb-code');
  var hlEl = document.getElementById('hb-hl');
  var bytesEl = document.getElementById('hb-bytes');
  var statusEl = document.getElementById('hb-status');
  var fmtBtn = document.getElementById('hb-fmt');
  var osBar = document.getElementById('hb-os-bar');
  var tileBtn = document.getElementById('hb-tile');
  var appsBtn = document.getElementById('hb-apps');
  var appsMenu = document.getElementById('hb-apps-menu');
  var dockEl = document.getElementById('hb-dock');
  if (!canvas || !codeEl || !hlEl) return;
  var ctx = canvas.getContext('2d');

  var state = {
    tab: 'hello',
    compact: false,
    source: PRESETS.hello.pretty,
    toggleOn: true,
    yaw: 0.65,
    pitch: 0.42,
    dragging3d: false,
    lastX: 0,
    lastY: 0,
    focusedWin: 'term',
    dragWin: null,
    dragOffX: 0,
    dragOffY: 0,
    wins: [
      { id: 'term', title: 'Term', x: 16, y: 46, w: 260, h: 150, z: 1 },
      { id: '3d', title: '3D', x: 292, y: 46, w: 260, h: 150, z: 2 },
      { id: 'reflex', title: 'Reflex', x: 16, y: 208, w: 260, h: 150, z: 3 },
      { id: 'browser', title: 'Browser', x: 292, y: 208, w: 260, h: 150, z: 4 },
    ],
  };

  function escHtml(s) {
    return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function highlightCosm(src) {
    var re = /"(?:\\\\.|[^"\\\\])*"|#[A-Za-z_][A-Za-z0-9_-]*|\\b(?:col|row|win|h|t|m|tgl|btn|primary|secondary|danger|ghost|on|off)\\b|\\b\\d+(?:x\\d+)?\\b|[\\[\\];]/g;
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

  function tileWindows() {
    var w = canvas.clientWidth || 640, h = canvas.clientHeight || 380;
    var pad = 14, top = 46, gap = 12;
    var cw = Math.max(180, Math.floor((w - pad * 2 - gap) / 2));
    var ch = Math.max(110, Math.floor((h - top - pad - gap) / 2));
    var pos = [
      [pad, top],
      [pad + cw + gap, top],
      [pad, top + ch + gap],
      [pad + cw + gap, top + ch + gap],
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
      ? { bg: '#faf9f7', surf: '#f1eee9', card: '#ffffff', line: '#d5cfc6', fg: '#141312', mut: '#5e5852', brand: '#d96b10', good: '#059669' }
      : { bg: '#141312', surf: '#1b1917', card: '#221f1d', line: '#2d2926', fg: '#faf9f7', mut: '#a29d97', brand: '#f38020', good: '#34d399' };
  }

  function parseMetrics(src) {
    var heading = 'Edge Status', metrics = [], btn = 'Deploy';
    var hm = /\\b(?:h)\\s+"([^"]+)"/.exec(src);
    if (hm) heading = hm[1];
    var mm, mre = /\\b(?:m)\\s+"([^"]+)"\\s+"([^"]+)"/g;
    while ((mm = mre.exec(src))) metrics.push([mm[1], mm[2]]);
    var bm = /\\b(?:btn|b)\\s+#[A-Za-z0-9_-]+\\s+"([^"]+)"/.exec(src);
    if (bm) btn = bm[1];
    return { heading: heading, metrics: metrics.length ? metrics : [['RPS', '1420'], ['p99', '11ms']], btn: btn };
  }

  function drawHello(w, h, c) {
    var parsed = parseMetrics(state.source);
    ctx.fillStyle = c.bg;
    ctx.fillRect(0, 0, w, h);
    var pad = 24;
    ctx.fillStyle = c.fg;
    ctx.font = '600 22px "Google Sans Flex", system-ui, sans-serif';
    ctx.fillText(parsed.heading, pad, pad + 24);
    var cols = Math.min(parsed.metrics.length, w < 460 ? 2 : 3);
    var cw = (w - pad * 2 - (cols - 1) * 12) / cols;
    for (var i = 0; i < cols; i++) {
      var x = pad + i * (cw + 12), y = pad + 48;
      ctx.fillStyle = c.card;
      ctx.strokeStyle = c.line;
      ctx.lineWidth = 1;
      ctx.fillRect(x, y, cw, 78);
      ctx.strokeRect(x + 0.5, y + 0.5, cw - 1, 77);
      ctx.fillStyle = c.mut;
      ctx.font = '500 12px "Google Sans Code", monospace';
      ctx.fillText(parsed.metrics[i][0], x + 14, y + 26);
      ctx.fillStyle = c.fg;
      ctx.font = '600 24px "Google Sans Flex", system-ui, sans-serif';
      ctx.fillText(parsed.metrics[i][1], x + 14, y + 60);
    }
    var ty = pad + 150;
    ctx.fillStyle = c.mut;
    ctx.font = '500 14px "Google Sans Flex", system-ui, sans-serif';
    ctx.fillText('Auto-refresh: ' + (state.toggleOn ? 'ON' : 'OFF'), pad, ty + 18);
    ctx.fillStyle = c.brand;
    ctx.fillRect(pad, ty + 36, 124, 36);
    ctx.fillStyle = '#ffffff';
    ctx.font = '600 14px "Google Sans Flex", system-ui, sans-serif';
    ctx.fillText(parsed.btn, pad + 18, ty + 59);
  }

  function draw3DScene(ox, oy, w, h, c) {
    ctx.fillStyle = c.bg;
    ctx.fillRect(ox, oy, w, h);
    var cx = ox + w * 0.5, cy = oy + h * 0.54;
    var scale = Math.min(w, h) * 0.34;
    var cyaw = Math.cos(state.yaw), syaw = Math.sin(state.yaw);
    var cp = Math.cos(state.pitch), sp = Math.sin(state.pitch);
    function proj(x, y, z) {
      var rx = x * cyaw - z * syaw, rz = x * syaw + z * cyaw;
      var ry = y * cp - rz * sp, rz2 = y * sp + rz * cp + 4.2;
      var k = scale * 2.2 / Math.max(0.8, rz2);
      return [cx + rx * k, cy - ry * k];
    }
    ctx.strokeStyle = c.line;
    ctx.lineWidth = 1;
    for (var gx = -3; gx <= 3; gx++) {
      ctx.beginPath();
      for (var gz = -3; gz <= 3; gz++) {
        var gy = Math.cos(gx * 0.7) * Math.cos(gz * 0.7) * 0.45 - 0.5;
        var pt = proj(gx * 0.55, gy, gz * 0.55);
        if (gz === -3) ctx.moveTo(pt[0], pt[1]); else ctx.lineTo(pt[0], pt[1]);
      }
      ctx.stroke();
    }
    var verts = [[-0.5,-0.5,-0.5],[0.5,-0.5,-0.5],[0.5,0.5,-0.5],[-0.5,0.5,-0.5],[-0.5,-0.5,0.5],[0.5,-0.5,0.5],[0.5,0.5,0.5],[-0.5,0.5,0.5]];
    var edges = [[0,1],[1,2],[2,3],[3,0],[4,5],[5,6],[6,7],[7,4],[0,4],[1,5],[2,6],[3,7]];
    ctx.strokeStyle = c.brand;
    ctx.lineWidth = 1.6;
    for (var e = 0; e < edges.length; e++) {
      var a = verts[edges[e][0]], b = verts[edges[e][1]];
      var pa = proj(a[0], a[1] + 0.35, a[2]), pb = proj(b[0], b[1] + 0.35, b[2]);
      ctx.beginPath(); ctx.moveTo(pa[0], pa[1]); ctx.lineTo(pb[0], pb[1]); ctx.stroke();
    }
  }

  function drawWindowBody(win, x, y, w, h, c) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    if (win.id === 'term') {
      ctx.fillStyle = c.fg;
      ctx.font = '400 12px "Google Sans Code", monospace';
      ctx.fillText('$ cosm parse world3d.cosm', x + 10, y + 22);
      ctx.fillStyle = c.good;
      ctx.fillText('ok 2471 B · 0 errors', x + 10, y + 42);
      ctx.fillStyle = c.mut;
      ctx.fillText('$ bun test -> 351 pass', x + 10, y + 62);
    } else if (win.id === '3d') {
      draw3DScene(x, y, w, h, c);
    } else if (win.id === 'reflex') {
      ctx.fillStyle = c.good;
      ctx.font = '600 13px "Google Sans Code", monospace';
      ctx.fillText('VERIFIED', x + 10, y + 26);
      ctx.fillStyle = c.mut;
      ctx.font = '400 12px "Google Sans Code", monospace';
      ctx.fillText('p50 11 us · 0 quarantined', x + 10, y + 48);
      ctx.fillText('strict CSP · 0 unsafe-inline', x + 10, y + 68);
    } else {
      ctx.fillStyle = c.brand;
      ctx.font = '600 13px "Google Sans Code", monospace';
      ctx.fillText('cosm://home', x + 10, y + 24);
      ctx.fillStyle = c.fg;
      ctx.font = '500 14px "Google Sans Flex", system-ui, sans-serif';
      ctx.fillText('One syntax. Every screen.', x + 10, y + 48);
      ctx.fillStyle = c.mut;
      ctx.font = '400 12px "Google Sans Flex", system-ui, sans-serif';
      ctx.fillText('Zero page scripts. Plain text UI.', x + 10, y + 68);
    }
    ctx.restore();
  }

  function drawOS(w, h, c) {
    ctx.fillStyle = c.bg;
    ctx.fillRect(0, 0, w, h);
    var mobile = w < 540;
    if (osBar) osBar.hidden = mobile;
    if (dockEl) dockEl.hidden = !mobile;
    if (mobile) {
      var active = state.wins[0];
      for (var i = 0; i < state.wins.length; i++) if (state.wins[i].id === state.focusedWin) active = state.wins[i];
      var pad = 12, th = 28;
      ctx.fillStyle = c.card;
      ctx.strokeStyle = c.brand;
      ctx.fillRect(pad, pad, w - pad * 2, h - pad * 2);
      ctx.strokeRect(pad + 0.5, pad + 0.5, w - pad * 2 - 1, h - pad * 2 - 1);
      ctx.fillStyle = c.surf;
      ctx.fillRect(pad + 1, pad + 1, w - pad * 2 - 2, th);
      ctx.fillStyle = c.fg;
      ctx.font = '600 12px "Google Sans Code", monospace';
      ctx.fillText(active.title, pad + 10, pad + 19);
      drawWindowBody(active, pad + 1, pad + th + 1, w - pad * 2 - 2, h - pad * 2 - th - 2, c);
      return;
    }
    ctx.fillStyle = c.mut;
    ctx.font = '500 12px "Google Sans Code", monospace';
    ctx.fillText('COSM OS · 2x2 draggable desktop (12px snap)', 14, 26);
    var ordered = state.wins.slice().sort(function (a, b) { return a.z - b.z; });
    for (var j = 0; j < ordered.length; j++) {
      var win = ordered[j], titleH = 26;
      ctx.fillStyle = c.card;
      ctx.strokeStyle = win.id === state.focusedWin ? c.brand : c.line;
      ctx.lineWidth = 1;
      ctx.fillRect(win.x, win.y, win.w, win.h);
      ctx.strokeRect(win.x + 0.5, win.y + 0.5, win.w - 1, win.h - 1);
      ctx.fillStyle = c.surf;
      ctx.fillRect(win.x + 1, win.y + 1, win.w - 2, titleH);
      ctx.fillStyle = c.fg;
      ctx.font = '600 12px "Google Sans Code", monospace';
      ctx.fillText(win.title, win.x + 10, win.y + 17);
      drawWindowBody(win, win.x + 1, win.y + titleH + 1, win.w - 2, win.h - titleH - 2, c);
    }
  }

  function draw() {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var w = canvas.clientWidth || 640, h = canvas.clientHeight || 380;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var c = colors();
    if (state.tab !== 'os') {
      if (osBar) osBar.hidden = true;
      if (dockEl) dockEl.hidden = true;
    }
    if (state.tab === 'hello') drawHello(w, h, c);
    else if (state.tab === 'world3d') draw3DScene(0, 0, w, h, c);
    else drawOS(w, h, c);
  }

  function setTab(next) {
    state.tab = next;
    state.source = state.compact ? PRESETS[next].compact : PRESETS[next].pretty;
    var tabs = document.querySelectorAll('.hm-tab');
    for (var i = 0; i < tabs.length; i++) {
      tabs[i].setAttribute('aria-selected', String(tabs[i].getAttribute('data-tab') === next));
    }
    if (next === 'os') tileWindows();
    syncEditor();
    draw();
  }

  var tabBtns = document.querySelectorAll('.hm-tab');
  for (var i = 0; i < tabBtns.length; i++) {
    tabBtns[i].addEventListener('click', function () { setTab(this.getAttribute('data-tab')); });
  }
  if (fmtBtn) {
    fmtBtn.addEventListener('click', function () {
      state.compact = !state.compact;
      state.source = state.compact ? PRESETS[state.tab].compact : PRESETS[state.tab].pretty;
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
    if (state.tab === 'world3d') {
      state.dragging3d = true; state.lastX = px; state.lastY = py;
    } else if (state.tab === 'os' && rect.width >= 540) {
      var ordered = state.wins.slice().sort(function (a, b) { return b.z - a.z; });
      for (var j = 0; j < ordered.length; j++) {
        var win = ordered[j];
        if (px >= win.x && px <= win.x + win.w && py >= win.y && py <= win.y + win.h) {
          focusWin(win.id);
          if (py <= win.y + 26) {
            state.dragWin = win;
            state.dragOffX = px - win.x;
            state.dragOffY = py - win.y;
          }
          break;
        }
      }
    } else if (state.tab === 'hello') {
      state.toggleOn = !state.toggleOn;
      draw();
    }
  });

  window.addEventListener('pointermove', function (e) {
    var rect = canvas.getBoundingClientRect();
    var px = e.clientX - rect.left, py = e.clientY - rect.top;
    if (state.dragging3d) {
      state.yaw += (px - state.lastX) * 0.01;
      state.pitch = Math.max(-1.2, Math.min(1.2, state.pitch + (py - state.lastY) * 0.01));
      state.lastX = px; state.lastY = py;
      draw();
    } else if (state.dragWin) {
      var snap = 12;
      state.dragWin.x = Math.max(8, Math.min(rect.width - state.dragWin.w - 8, Math.round((px - state.dragOffX) / snap) * snap));
      state.dragWin.y = Math.max(40, Math.min(rect.height - state.dragWin.h - 8, Math.round((py - state.dragOffY) / snap) * snap));
      draw();
    }
  });

  window.addEventListener('pointerup', function () {
    state.dragging3d = false;
    state.dragWin = null;
  });

  window.addEventListener('resize', function () {
    if (state.tab === 'os') tileWindows();
    draw();
  });

  syncEditor();
  draw();
})();
`;
}
