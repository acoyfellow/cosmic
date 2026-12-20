import { page } from '../shell.js';
import KUMO_UI from '../client/kumo-ui.str.js';
import KUMO_PAGE from '../client/kumo.str.js';

const CSS = `
.kr-grid{display:grid;grid-template-columns:minmax(320px,420px) minmax(0,1fr);gap:16px;align-items:start}
.kr-grid > *{min-width:0}
.kr-side{display:grid;grid-template-columns:minmax(0,1fr);gap:16px;position:sticky;top:68px}
.kr-ta{display:block;width:100%;min-height:340px;max-height:52vh;resize:vertical;padding:12px 14px;border:0;border-radius:0 0 10px 10px;background:var(--color-kumo-recessed);color:var(--text-color-kumo-default);font-family:var(--font-mono);font-size:11.5px;line-height:1.55;outline:none;tab-size:2}
.kr-ta:focus{box-shadow:inset 0 0 0 1.5px color-mix(in oklab,var(--color-kumo-focus) 50%,transparent)}
.kr-meter{display:grid;gap:10px}
.kr-m{display:grid;gap:4px}
.kr-m-h{display:flex;justify-content:space-between;gap:8px;font-size:12.5px}
.kr-m-h b{font-weight:500}
.kr-m-h span{color:var(--text-color-kumo-subtle);font-variant-numeric:tabular-nums}
.kr-track{height:8px;border-radius:99px;background:var(--color-kumo-recessed);overflow:hidden}
.kr-fill{height:100%;border-radius:99px;background:var(--color-kumo-brand);transition:width .25s ease}
.kr-fill.alt{background:var(--color-kumo-fill-hover, var(--color-kumo-fill))}
.kr-fill.c0{background:#f6821f}
.kr-surface{padding:18px}
.kr-out{min-width:0}
.kr-tools{display:flex;gap:10px;align-items:center;justify-content:space-between;flex-wrap:wrap;margin-bottom:12px}
.kr-events{display:grid;gap:8px}
.lab-range{width:100%;accent-color:var(--color-kumo-brand);height:20px;margin:0}
#kr-view-html .lab-pre,#kr-view-jsx .lab-pre{max-height:70vh}
@media (max-width:900px){.kr-grid{grid-template-columns:1fr}.kr-side{position:static}}
`;

export function renderKumo({ version }) {
  const body = `<main class="lab-wrap">
<p class="lab-eyebrow">Prototype 2</p>
<h1 class="lab-h1">Kumo DOM renderer for cosmic_render specs</h1>
<p class="lab-sub">The spec on the left is valid input for the cosmic_render MCP tool. This page compiles it to Kumo components instead of painting it on canvas. Edit it and the output and size counts update. Token estimates use chars / 4.</p>
<div class="kr-grid">
  <aside class="kr-side">
    <section class="lab-card">
      <div class="lab-card-h"><h2 class="lab-h2">Spec</h2><div class="lab-row"><span id="kr-format-slot"></span><span id="kr-reset-slot"></span></div></div>
      <div class="lab-card-b" style="padding-bottom:10px"><div id="kr-preset-slot"></div></div>
      <textarea id="kr-spec" class="kr-ta" spellcheck="false" aria-label="cosmic_render spec JSON"></textarea>
    </section>
    <section class="lab-card">
      <div class="lab-card-h"><h2 class="lab-h2">Payload size</h2><span class="lab-mono lab-muted">chars / 4</span></div>
      <div class="lab-card-b kr-meter">
        <div class="kr-m"><div class="kr-m-h"><b>cosmic_render spec (minified JSON)</b><span><span id="kr-spec-c"></span> · <span id="kr-spec-t"></span></span></div><div class="kr-track"><div id="kr-spec-b" class="kr-fill c0"></div></div></div>
        <div class="kr-m"><div class="kr-m-h"><b>Kumo React JSX</b><span><span id="kr-jsxc-c"></span> · <span id="kr-jsxc-t"></span></span></div><div class="kr-track"><div id="kr-jsxc-b" class="kr-fill"></div></div></div>
        <div class="kr-m"><div class="kr-m-h"><b>Generated Kumo HTML</b><span><span id="kr-htmlc-c"></span> · <span id="kr-htmlc-t"></span></span></div><div class="kr-track"><div id="kr-htmlc-b" class="kr-fill alt"></div></div></div>
        <div id="kr-ratio" class="lab-mono lab-muted"></div>
      </div>
    </section>
  </aside>
  <section class="kr-out">
    <div class="kr-tools"><div id="kr-tabs-slot"></div><div id="kr-live-slot"></div></div>
    <div id="kr-status" style="margin-bottom:12px"></div>
    <div id="kr-view-render" class="lab-card kr-surface"><div id="kr-surface"></div></div>
    <div id="kr-view-html" hidden><pre id="kr-html" class="lab-pre"></pre></div>
    <div id="kr-view-jsx" hidden><pre id="kr-jsx" class="lab-pre"></pre></div>
    <section class="lab-card" style="margin-top:16px">
      <div class="lab-card-h"><h2 class="lab-h2">Events</h2><span class="lab-mono lab-muted">button · slider · field · table</span></div>
      <div id="kr-events" class="lab-card-b kr-events"></div>
    </section>
  </section>
</div>
<footer class="lab-foot"><span>Stylesheet: @cloudflare/kumo 2.19.0 dist/styles/kumo-standalone.css (unmodified, inlined)</span><span>Version: <span class="lab-mono">${version || 'local'}</span></span></footer>
</main>`;
  return page({ title: 'cosmic-lab · Kumo renderer', path: '/kumo', body, css: CSS, scripts: [KUMO_UI, KUMO_PAGE], version });
}
