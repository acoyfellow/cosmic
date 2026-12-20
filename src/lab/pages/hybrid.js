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
.hy-notes{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px;margin-top:20px}
.hy-notes .lab-card{padding:14px 16px;font-size:13px;color:var(--text-color-kumo-subtle)}
.hy-notes b{display:block;color:var(--text-color-kumo-default);margin-bottom:4px}
@media (max-width:900px){.hy-notes{grid-template-columns:1fr}}
`;

export function renderHybrid({ version }) {
  const body = `<main class="lab-wrap">
<p class="lab-eyebrow">Prototype 3</p>
<h1 class="lab-h1">Hybrid portal: cosmic canvas + Kumo DOM</h1>
<p class="lab-sub">Every box below comes from a single solveLayout() call. The canvas paints cards, labels, the sparkline, the swarm and the readouts. The WebGL2 galaxy and the Kumo controls are DOM elements placed at <code class="lab-mono">transform: translate3d(x, y, 0)</code> using the same rects. Both layers live in one positioned container, so scrolling moves them together; resizing re-runs the layout once and updates both in the same frame. Drag the galaxy to rotate it.</p>
<div id="hy-stage">
  <canvas id="hy-cv" aria-label="cosmic canvas layer"></canvas>
  <div id="hy-portals"><canvas id="hy-gl" aria-label="WebGL2 galaxy, drag to rotate"></canvas></div>
</div>
<section class="lab-card" style="margin-top:16px" hidden>
  <div class="lab-card-h"><h2 class="lab-h2">Exported rects</h2><span class="lab-mono lab-muted">solveLayout() output, ids only</span></div>
  <div class="lab-card-b"><pre id="hy-export" class="lab-pre" style="max-height:360px"></pre></div>
</section>
<section class="hy-notes">
  <div class="lab-card"><b>Canvas layer</b>Cards, labels, frame-time sparkline, 2,400-particle swarm (Float32Array, one fillRect per particle) and readouts. Only the part of the stage inside the viewport is repainted.</div>
  <div class="lab-card"><b>DOM portals</b>Kumo Tabs, Select, Switch, Input and Button, plus the WebGL2 canvas. Each wrapper is absolutely positioned at 0,0 and moved with translate3d to its rect. Focus, keyboard and screen readers work as normal DOM.</div>
  <div class="lab-card"><b>Drift check</b>Every 500 ms and on every scroll event the page compares each portal's getBoundingClientRect() with stage origin + rect. The readout shows the maximum difference in px.</div>
</section>
<footer class="lab-foot"><span>Layout: cosmic solveLayout()</span><span>Controls: Kumo classes on real DOM</span><span>Version: <span class="lab-mono">${version || 'local'}</span></span></footer>
</main>`;
  return page({ title: 'cosmic-lab · Hybrid portal', path: '/hybrid', body, css: CSS, scripts: [LAYOUT, KUMO_UI, HYBRID], version });
}
