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

const CSS = `
.home-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px}
.home-card{display:flex;flex-direction:column;gap:12px;padding:20px}
.home-tag{font-family:var(--font-mono);font-size:11px;letter-spacing:.1em;color:var(--brand)}
.home-title{font-size:18px;font-weight:600;margin:0;letter-spacing:-.01em}
.home-what{margin:0;color:var(--mut);font-size:14px;line-height:1.55;flex:1}
.home-act{display:flex;align-items:center;justify-content:space-between;gap:10px;padding-top:6px}
.home-path{font-family:var(--font-mono);font-size:12px;color:var(--mut)}
@media (max-width:920px){.home-grid{grid-template-columns:1fr}}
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
  const body = `<main class="lab-wrap">
<p class="lab-eyebrow">LAB</p>
<h1 class="lab-h1">Render targets</h1>
<p class="lab-sub">Three ways to render the same cosmic JSON spec.</p>
<section class="home-grid">${cards}</section>
</main>`;
  return page({ title: 'cosmic · lab', path: '/lab', body, css: CSS, version });
}
