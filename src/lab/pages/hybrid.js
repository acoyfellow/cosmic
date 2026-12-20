import { page } from '../shell.js';
import KUMO_UI from '../client/kumo-ui.str.js';
import LAYOUT from '../client/cosmic-layout.str.js';
import HYBRID from '../client/hybrid.str.js';

const CSS = `
#hy-stage{position:relative;width:100%;contain:layout}
#hy-cv{position:absolute;left:0;top:0;display:block}
#hy-portals{position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none}
.hy-portal{position:absolute;left:0;top:0;pointer-events:auto;will-change:transform;display:flex;align-items:center}
.hy-portal > *{width:100%}
.hy-portal > label{width:auto}
#hy-gl{display:block;border-radius:12px;cursor:grab;touch-action:none}
#hy-gl:active{cursor:grabbing}
.hy-actions{display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px}
.hy-actions > button{padding-left:6px;padding-right:6px}
.hy-debug .hy-portal{outline:1px solid #f6821f;outline-offset:0}
`;

export function renderHybrid({ version }) {
  const body = `<main class="lab-wrap">
<p class="lab-eyebrow">HYBRID</p>
<h1 class="lab-h1">Canvas + Kumo portals</h1>
<p class="lab-sub">One layout pass drives the 2D canvas, the WebGL2 scene, and real Kumo DOM controls on top. Drag the galaxy to rotate.</p>
<div id="hy-stage">
  <canvas id="hy-cv" aria-label="cosmic canvas layer"></canvas>
  <div id="hy-portals"><canvas id="hy-gl" aria-label="WebGL2 galaxy, drag to rotate"></canvas></div>
</div>
<section class="lab-card" style="margin-top:16px" hidden>
  <div class="lab-card-h"><h2 class="lab-h2">Layout rects</h2><span class="lab-mono lab-muted">solveLayout()</span></div>
  <div class="lab-card-b"><pre id="hy-export" class="lab-pre" style="max-height:360px"></pre></div>
</section>
</main>`;
  return page({ title: 'cosmic · Hybrid portal', path: '/hybrid', body, css: CSS, scripts: [LAYOUT, KUMO_UI, HYBRID], version });
}
