import { page } from '../shell.js';

const PRIMARY = 'group flex w-max shrink-0 items-center font-medium select-none border-0 shadow-xs focus:ring-kumo-focus/50 focus:outline-hidden focus-visible:ring-2 focus-visible:ring-kumo-brand cursor-pointer h-9 gap-1.5 rounded-lg px-3 text-base leading-5 relative overflow-hidden bg-(--kumo-button-emphasis-bg) !text-white ring ring-(--kumo-button-emphasis-ring) focus:ring-(--kumo-button-emphasis-ring) focus-visible:ring-(--kumo-button-emphasis-ring) active:ring-(--kumo-button-emphasis-ring) no-underline';
const EMPH_STYLE = '--kumo-button-emphasis-ring:color-mix(in oklch, var(--color-kumo-brand), black 10%);--kumo-button-emphasis-bg:color-mix(in oklch, var(--color-kumo-brand), white 30%);--kumo-button-emphasis-gradient-start:color-mix(in oklch, var(--color-kumo-brand), white 15%);--kumo-button-emphasis-gradient-end:var(--color-kumo-brand)';
const GRAD = 'absolute inset-0 rounded-[inherit] bg-linear-to-b from-(--kumo-button-emphasis-gradient-start) to-(--kumo-button-emphasis-gradient-end) shadow-[inset_0_1px_0_0_var(--kumo-button-emphasis-bg)] group-hover:from-(--kumo-button-emphasis-bg)';
const BADGE = 'inline-flex w-fit flex-none shrink-0 items-center justify-self-start gap-1 rounded-full px-2 py-0.5 text-xs/4 font-medium whitespace-nowrap';
const B = {
  info: 'bg-kumo-info-tint text-kumo-info',
  secondary: 'bg-kumo-fill text-kumo-badge-neutral-subtle',
  success: 'bg-kumo-success-tint text-kumo-success',
};

const PROTOS = [
  {
    n: 1, href: '/intent', title: 'Intent UI + cosmic',
    what: 'A page is a JSON document. Data sources are declared in it and refresh on a timer with plain fetches, no model calls. Buttons and table rows carry an intent string; the first click runs the generator and stores the resulting view in the document, later clicks read it back from the cache.',
    check: ['Model calls counter stays at 0 while sources refresh', 'Second click on any row or button: 0 tokens, sub-millisecond', 'Document tab shows the full JSON; Replay re-renders it from scratch'],
    tags: [['info', 'cosmic canvas'], ['secondary', 'lazy intents'], ['secondary', 'live sources']],
  },
  {
    n: 2, href: '/kumo', title: 'Kumo DOM renderer',
    what: 'Takes the same compact JSON spec that the cosmic_render MCP tool accepts and compiles it to Kumo DOM: Button, Badge, Tabs, Input, Select, Table, Banner and Switch. Styles are the unmodified @cloudflare/kumo 2.19.0 standalone stylesheet. Edit the spec and the page re-renders and recounts.',
    check: ['Spec, generated HTML and JSX sizes in characters and estimated tokens', 'Invalid JSON shows an error Banner and keeps the last good render', 'Light and dark mode come from Kumo tokens (data-mode)'],
    tags: [['info', '@cloudflare/kumo 2.19.0'], ['secondary', 'cosmic_render spec'], ['secondary', 'token counts']],
  },
  {
    n: 3, href: '/hybrid', title: 'Hybrid cosmic + Kumo portal',
    what: 'One solveLayout() pass produces every rect on the page. A single canvas paints the sparkline and a 2,400-particle swarm at display refresh rate, a WebGL2 canvas draws the galaxy, and real Kumo DOM controls are placed over their rects with transform: translate3d(x, y, 0). Both layers read the same rects in the same frame.',
    check: ['Turn on "Show rects" and resize or scroll: outlines and controls stay aligned', 'Drift readout compares DOM getBoundingClientRect() to layout rects', 'FPS, frame time and particle count shown live'],
    tags: [['info', 'solveLayout()'], ['secondary', 'Canvas2D + WebGL2'], ['secondary', 'translate3d portals']],
  },
  {
    n: 4, href: '/terrain', title: '3D terrain (WebGL2)',
    what: 'A full-screen fragment shader raymarches a ridged fBM height field: alpine peaks, rock strata, snow placed by altitude and slope, soft shadows toward the sun, and a single-scattering Rayleigh and Mie sky that also drives aerial perspective. No meshes, no textures. Falls back to a static Canvas2D drawing without WebGL2.',
    check: ['Drag to look, WASD or arrows to fly, scroll to dolly', 'Sun elevation, snow line and fog sliders update the next frame', 'FPS and render resolution shown live; render scale adapts to hold frame rate'],
    tags: [['info', 'WebGL2'], ['secondary', 'raymarch'], ['secondary', 'Rayleigh + Mie']],
  },
];

const CSS = `
.home-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}
.home-card{display:flex;flex-direction:column;gap:12px;padding:18px}
.home-n{font-family:var(--font-mono);font-size:12px;color:var(--text-color-kumo-subtle)}
.home-title{font-size:17px;font-weight:600;margin:0;letter-spacing:-.01em}
.home-what{margin:0;color:var(--text-color-kumo-subtle);font-size:13.5px;flex:1}
.home-check{margin:0;padding:10px 12px 10px 28px;background:var(--color-kumo-recessed);border-radius:8px;font-size:12.5px;display:grid;gap:4px}
.home-path{font-family:var(--font-mono);font-size:12px;color:var(--text-color-kumo-subtle)}
.home-tags{display:flex;gap:6px;flex-wrap:wrap}
.home-act{display:flex;align-items:center;justify-content:space-between;gap:10px}
.home-notes{margin-top:22px;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px}
.home-notes div{padding:14px 16px;font-size:13px;color:var(--text-color-kumo-subtle)}
.home-notes b{display:block;color:var(--text-color-kumo-default);font-weight:600;margin-bottom:4px;font-size:13px}
@media (max-width:920px){.home-grid,.home-notes{grid-template-columns:1fr}}
`;

export function renderHome({ version }) {
  const cards = PROTOS.map((p) => `
<article class="lab-card home-card">
  <div class="home-n">Prototype ${p.n}</div>
  <h2 class="home-title">${p.title}</h2>
  <div class="home-tags">${p.tags.map(([v, t]) => `<span class="${BADGE} ${B[v]}" data-kumo-component="Badge">${t}</span>`).join('')}</div>
  <p class="home-what">${p.what}</p>
  <ul class="home-check">${p.check.map((c) => `<li>${c}</li>`).join('')}</ul>
  <div class="home-act">
    <span class="home-path">GET ${p.href}</span>
    <a class="${PRIMARY}" style="${EMPH_STYLE}" href="${p.href}" data-kumo-component="Button"><span class="${GRAD}" aria-hidden="true"></span><span class="relative flex items-center gap-1.5"><span class="contents">Open ${p.href}</span></span></a>
  </div>
</article>`).join('');
  const body = `<main class="lab-wrap">
<p class="lab-eyebrow">cosmic-lab</p>
<h1 class="lab-h1">Rendering prototypes for cosmic</h1>
<p class="lab-sub">Served by the cosmic Worker alongside the canvas homepage. Each page is a single HTML response with its CSS and JS inlined; nothing else is fetched except the live data source on /intent.</p>
<section class="home-grid">${cards}</section>
<section class="home-notes">
  <div class="lab-card"><b>Shared spec</b>The first three pages use the cosmic_render node format: col, row, heading, text, metric, sparkline, slider, button, swarm, field, table, scene3d.</div>
  <div class="lab-card"><b>Styling</b>Component classes come from the Kumo dist variant tables. The stylesheet is kumo-standalone.css, inlined unmodified. Theme toggle sets data-mode on &lt;html&gt;.</div>
  <div class="lab-card"><b>Layout</b>row(), col() and solveLayout() are copied verbatim from cosmic/src/cosmic.js and shipped to the browser as source.</div>
</section>
<footer class="lab-foot"><span>Worker: cosmic-lab</span><span>Version: <span class="lab-mono">${version || 'local'}</span></span><span>Routes: /lab · /intent · /kumo · /hybrid · /terrain</span></footer>
</main>`;
  return page({ title: 'cosmic-lab · prototypes', path: '/', body, css: CSS, version });
}
