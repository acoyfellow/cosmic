import { page } from '../shell.js';

const PRIMARY = 'group flex w-max shrink-0 items-center font-medium select-none border-0 shadow-xs focus:ring-kumo-focus/50 focus:outline-hidden focus-visible:ring-2 focus-visible:ring-kumo-brand cursor-pointer h-9 gap-1.5 rounded-lg px-3 text-base leading-5 relative overflow-hidden bg-(--kumo-button-emphasis-bg) !text-white ring ring-(--kumo-button-emphasis-ring) focus:ring-(--kumo-button-emphasis-ring) focus-visible:ring-(--kumo-button-emphasis-ring) active:ring-(--kumo-button-emphasis-ring) no-underline';
const EMPH_STYLE = '--kumo-button-emphasis-ring:color-mix(in oklch, var(--color-kumo-brand), black 10%);--kumo-button-emphasis-bg:color-mix(in oklch, var(--color-kumo-brand), white 30%);--kumo-button-emphasis-gradient-start:color-mix(in oklch, var(--color-kumo-brand), white 15%);--kumo-button-emphasis-gradient-end:var(--color-kumo-brand)';
const GRAD = 'absolute inset-0 rounded-[inherit] bg-linear-to-b from-(--kumo-button-emphasis-gradient-start) to-(--kumo-button-emphasis-gradient-end) shadow-[inset_0_1px_0_0_var(--kumo-button-emphasis-bg)] group-hover:from-(--kumo-button-emphasis-bg)';

const PROTOS = [
  {
    href: '/hybrid', tag: 'CANVAS + KUMO', title: 'Hybrid Portal',
    what: 'One layout pass drives the 2D canvas, a WebGL2 scene, and real Kumo DOM controls pinned to the same rects.',
  },
  {
    href: '/kumo', tag: '@cloudflare/kumo', title: 'Kumo DOM',
    what: 'Compiles the same compact cosmic JSON spec directly to real Kumo components with live payload size counts.',
  },
  {
    href: '/intent', tag: 'LAZY CACHE', title: 'Intent UI',
    what: 'Live edge fetches on a timer. First click generates and caches a view; repeat clicks replay in 0ms.',
  },
];

const DEMO_SPEC = {
  type: 'col',
  gap: 14,
  children: [
    {
      type: 'row',
      gap: 12,
      stackBelow: 560,
      children: [
        { type: 'metric', label: 'Est. monthly cost', value: '15.00', unit: 'USD', expr: 'fixed($req * 0.30, 2)', grow: 1 },
        { type: 'metric', label: 'Requests / mo', value: '50', unit: 'M', expr: 'str($req)', grow: 1 },
        {
          type: 'col', card: true, gap: 6, grow: 1,
          children: [
            { type: 'text', text: 'Plan tier', tone: 'mut' },
            { type: 'badge', text: 'WORKERS PAID', tone: 'brand', expr: "$req <= 10 ? 'FREE TIER' : ($req <= 100 ? 'WORKERS PAID' : 'ENTERPRISE')" },
          ],
        },
      ],
    },
    { type: 'slider', id: 'req', label: 'Monthly requests (millions)', min: 1, max: 200, step: 1, value: 50, unit: 'M' },
    { type: 'progress', label: 'Paid tier headroom', value: 25, max: 200, tone: 'brand', expr: '$req' },
    {
      type: 'row',
      gap: 12,
      stackBelow: 520,
      children: [
        { type: 'select', id: 'sort', label: 'Sort runtimes by', options: ['Price ($/50M)', 'Cold start (ms)', 'Score'], value: 'Price ($/50M)', sortTable: 'runtimes', grow: 1 },
        { type: 'field', id: 'q', label: 'Filter', placeholder: 'Type Cloudflare, AWS, Fly…', filterTable: 'runtimes', grow: 1 },
      ],
    },
    {
      type: 'table',
      id: 'runtimes',
      columns: ['Runtime', 'Price ($/50M)', 'Cold start (ms)', 'Score'],
      rows: [
        ['Cloudflare Workers', 15, 0, 99],
        ['Fly Machines', 28, 180, 88],
        ['Vercel Edge', 42, 12, 91],
        ['AWS Lambda', 58, 240, 84],
      ],
    },
  ],
};

const CSS = `
.wc-card{margin-bottom:20px;overflow:hidden}
.wc-bar{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:12px 16px;border-bottom:1px solid var(--line)}
.wc-title{display:flex;align-items:center;gap:6px 10px;flex-wrap:wrap;font-size:14px;font-weight:600}
.wc-title>span:first-child{white-space:nowrap}
.wc-pill{font-family:var(--font-mono);font-size:11px;color:var(--brand);padding:2px 8px;border:1px solid color-mix(in srgb,var(--brand) 38%,transparent);border-radius:999px;white-space:nowrap}
.wc-seg{display:inline-flex;gap:4px;padding:3px;border-radius:9px;background:var(--bg);border:1px solid var(--line)}
.wc-seg button{border:0;background:transparent;color:var(--mut);font-family:var(--font-mono);font-size:12px;font-weight:600;padding:5px 12px;border-radius:6px;cursor:pointer;transition:background .15s,color .15s}
.wc-seg button[aria-pressed="true"]{background:var(--brand);color:#141312}
.wc-stage{padding:16px}
.drop-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;margin-bottom:22px}
.drop-grid > *,.home-grid > *{min-width:0;max-width:100%}
.drop-card pre,.drop-card code{max-width:100%;overflow-x:auto;word-break:break-all}
.drop-box{padding:14px 16px;display:flex;flex-direction:column;gap:8px}
.drop-head{display:flex;align-items:center;justify-content:space-between;gap:8px}
.drop-lbl{font-family:var(--font-mono);font-size:11px;letter-spacing:.08em;color:var(--brand);text-transform:uppercase}
.drop-copy{border:1px solid var(--line);background:transparent;color:var(--mut);font-family:var(--font-mono);font-size:11px;padding:3px 9px;border-radius:6px;cursor:pointer}
.drop-copy:hover{color:var(--fg);border-color:var(--brand)}
.drop-code{margin:0;font-family:var(--font-mono);font-size:12px;line-height:1.5;color:var(--fg);overflow-x:auto;white-space:pre}
.home-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px}
.home-card{display:flex;flex-direction:column;gap:12px;padding:20px}
.home-tag{font-family:var(--font-mono);font-size:11px;letter-spacing:.1em;color:var(--brand)}
.home-title{font-size:18px;font-weight:600;margin:0;letter-spacing:-.01em}
.home-what{margin:0;color:var(--mut);font-size:14px;line-height:1.55;flex:1}
.home-act{display:flex;align-items:center;justify-content:space-between;gap:10px;padding-top:6px}
.home-path{font-family:var(--font-mono);font-size:12px;color:var(--mut)}
@media (max-width:920px){.home-grid,.drop-grid{grid-template-columns:1fr}}
`;

const DEMO_SCRIPT = `
import '/embed.js';
const el = document.getElementById('lab-wc');
const bKumo = document.getElementById('wc-kumo');
const bCanvas = document.getElementById('wc-canvas');
const getTheme = () => document.documentElement.getAttribute('data-mode') === 'light' ? 'light' : 'dark';
function setRenderer(r) {
  el.setAttribute('renderer', r);
  bKumo.setAttribute('aria-pressed', String(r === 'kumo'));
  bCanvas.setAttribute('aria-pressed', String(r === 'canvas'));
}
bKumo.addEventListener('click', () => setRenderer('kumo'));
bCanvas.addEventListener('click', () => setRenderer('canvas'));
el.setAttribute('theme', getTheme());
new MutationObserver(() => el.setAttribute('theme', getTheme()))
  .observe(document.documentElement, { attributes: true, attributeFilter: ['data-mode'] });
for (const btn of document.querySelectorAll('.drop-copy')) {
  btn.addEventListener('click', () => {
    const t = btn.getAttribute('data-copy') || '';
    navigator.clipboard?.writeText(t).catch(() => {});
    btn.textContent = 'Copied';
    setTimeout(() => { btn.textContent = 'Copy'; }, 1400);
  });
}
`;

export function renderHome({ version }) {
  const cards = PROTOS.map((p) => `
<article class="lab-card home-card">
  <div class="home-tag">${p.tag}</div>
  <h2 class="home-title">${p.title}</h2>
  <p class="home-what">${p.what}</p>
  <div class="home-act">
    <span class="home-path">${p.href}</span>
    <a class="${PRIMARY}" style="${EMPH_STYLE}" href="${p.href}" data-kumo-component="Button"><span class="${GRAD}" aria-hidden="true"></span><span class="relative flex items-center gap-1.5"><span class="contents">Open ↗</span></span></a>
  </div>
</article>`).join('');

  const mcpSnippet = 'https://cosmic.customer0.dev/mcp';
  const wcSnippet = '<script type="module" src="https://cosmic.customer0.dev/embed.js"></script>\n<cosmic-app renderer="kumo" spec=\'{"type":"col","children":[...]}\'></cosmic-app>';
  const escAttr = (v) => v.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');

  const body = `<main class="lab-wrap">
<p class="lab-eyebrow">LAB</p>
<h1 class="lab-h1">One spec, any target</h1>
<p class="lab-sub">1 URL for MCP, 1 tag for your app, 0 untrusted code. Flip the live widget below between real Kumo DOM and 60 FPS Canvas — no iframe.</p>

<section class="lab-card wc-card">
  <div class="wc-bar">
    <div class="wc-title"><span>Live &lt;cosmic-app&gt;</span><span class="wc-pill">ZERO IFRAME · REACTIVE JSON</span></div>
    <div class="wc-seg" role="group" aria-label="Renderer">
      <button id="wc-kumo" type="button" aria-pressed="true">Kumo DOM</button>
      <button id="wc-canvas" type="button" aria-pressed="false">60 FPS Canvas</button>
    </div>
  </div>
  <div class="wc-stage">
    <cosmic-app id="lab-wc" renderer="kumo" theme="dark">
      <script type="application/json">${JSON.stringify(DEMO_SPEC).replace(/</g, '\\u003c')}</script>
    </cosmic-app>
  </div>
</section>

<section class="drop-grid">
  <div class="lab-card drop-box">
    <div class="drop-head"><span class="drop-lbl">1 URL · ANY MCP HOST</span><button class="drop-copy" type="button" data-copy="${escAttr(mcpSnippet)}">Copy</button></div>
    <pre class="drop-code">${mcpSnippet}</pre>
  </div>
  <div class="lab-card drop-box">
    <div class="drop-head"><span class="drop-lbl">1 TAG · YOUR OWN APP (NO IFRAME)</span><button class="drop-copy" type="button" data-copy="${escAttr(wcSnippet)}">Copy</button></div>
    <pre class="drop-code">${escAttr(wcSnippet)}</pre>
  </div>
</section>

<section class="home-grid">${cards}</section>
<script type="module">${DEMO_SCRIPT}</script>
</main>`;
  return page({ title: 'cosmic · lab', path: '/lab', body, css: CSS, version });
}
