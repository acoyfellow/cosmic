import { page } from '../shell.js';
import { expandCosmComponents, cosmToJson, jsonToCosm } from '../../cosm.js';
import KUMO_UI from '../client/kumo-ui.str.js';
import LAYOUT from '../client/cosmic-layout.str.js';
import INTENT from '../client/intent.str.js';

const CSS = `
.in-stats{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:12px;margin-bottom:16px}
.in-stats .lab-card{padding:12px 14px}
.in-grid{display:grid;grid-template-columns:minmax(0,1fr) 400px;gap:16px;align-items:start}
.in-grid > *{min-width:0;max-width:100%;overflow-x:clip}
.in-stats > *{min-width:0}
.in-view-h{display:flex;align-items:center;gap:8px;min-height:50px;padding:8px 10px;border-bottom:1px solid var(--color-kumo-hairline);flex-wrap:wrap}
#in-canvas-host{padding:16px}
#in-canvas{display:block;touch-action:manipulation}
.in-side{position:sticky;top:68px;display:grid;grid-template-columns:minmax(0,1fr);gap:12px}
.in-actions{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
#in-doc{max-height:56vh}
.in-log{display:grid;gap:6px;max-height:56vh;overflow:auto}
.in-log-row{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:8px;align-items:center;font-size:12.5px;padding:6px 0;border-bottom:1px solid var(--color-kumo-hairline)}
.in-log-int{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.in-src{padding:8px 0;border-bottom:1px solid var(--color-kumo-hairline)}
.sr-mirror{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
#in-flash{font-size:12px;color:var(--text-color-kumo-subtle)}
@media (max-width:1100px){.in-grid{grid-template-columns:minmax(0,1fr)}.in-side{position:static}.in-stats{grid-template-columns:repeat(3,minmax(0,1fr))}}
@media (max-width:600px){.in-stats{grid-template-columns:repeat(2,minmax(0,1fr))}}
`;

const stat = (id, label) => `<div class="lab-card lab-stat"><b id="${id}">0</b><span>${label}</span></div>`;

export function renderIntent({ version }) {
  const body = `<main class="lab-wrap">
<p class="lab-eyebrow">INTENT</p>
<h1 class="lab-h1">Intent UI</h1>
<p class="lab-sub">COSM wire + Intent UI: first click generates and caches a compact COSM view (~2x smaller than JSON); repeat clicks replay from COSM in 0ms / 0 tokens; live sources refresh on a timer with plain fetches.</p>
<section class="in-stats">
  ${stat('st-model', 'Generator runs')}
  ${stat('st-hits', 'Cache hits')}
  ${stat('st-tokens', 'Est. tokens')}
  ${stat('st-refresh', 'Refreshes')}
  ${stat('st-views', 'Cached views')}
  <div class="lab-card lab-stat"><b id="st-last" style="font-size:15px;line-height:28px">—</b><span>Last intent</span></div>
</section>
<div class="in-grid">
  <section>
    <div id="in-status" style="margin-bottom:12px"></div>
    <div class="lab-card">
      <div class="in-view-h" id="in-crumb"></div>
      <div id="in-canvas-host"><canvas id="in-canvas" aria-describedby="in-aria"></canvas></div>
      <div id="in-aria" class="sr-mirror"></div>
    </div>
  </section>
  <aside class="in-side">
    <div class="in-actions" id="in-actions"></div>
    <div id="in-flash" aria-live="polite"></div>
    <div id="in-tabs-slot"></div>
    <section id="in-p-doc" class="lab-card">
      <div class="lab-card-h"><h2 class="lab-h2" id="in-doc-title">Cached COSM</h2><span id="in-doc-size" class="lab-mono lab-muted"></span></div>
      <div class="lab-card-b"><pre id="in-doc" class="lab-pre"></pre></div>
    </section>
    <section id="in-p-log" class="lab-card" hidden>
      <div class="lab-card-h"><h2 class="lab-h2">Intent log</h2><span class="lab-mono lab-muted">newest first</span></div>
      <div class="lab-card-b in-log" id="in-log"></div>
    </section>
    <section id="in-p-sources" class="lab-card" hidden>
      <div class="lab-card-h"><h2 class="lab-h2">Sources</h2><span class="lab-mono lab-muted">live fetch</span></div>
      <div class="lab-card-b" id="in-sources"></div>
    </section>
  </aside>
</div>
</main>`;
  return page({ title: 'cosmic · Intent UI', path: '/intent', body, css: CSS, scripts: [[expandCosmComponents.toString(), cosmToJson.toString(), jsonToCosm.toString()].join("\n"), LAYOUT, KUMO_UI, INTENT], version });
}
