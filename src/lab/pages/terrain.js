import { page } from '../shell.js';
import TERRAIN from '../client/terrain.str.js';

const CSS = `
html,body{height:100%}
body{overflow:hidden;overscroll-behavior:none}
#tr-stage{position:fixed;left:0;right:0;top:52px;bottom:0;background:#0d0f14;overflow:hidden}
#tr-gl{position:absolute;inset:0;width:100%;height:100%;display:block;cursor:grab;touch-action:none;image-rendering:auto}
#tr-gl:active{cursor:grabbing}
.tr-fallback #tr-gl{cursor:default}
.tr-panel{position:absolute;left:14px;bottom:14px;width:268px;padding:12px 14px 10px;border-radius:10px;background:rgba(14,15,18,.72);color:#e9e6e1;border:1px solid rgba(255,255,255,.09);-webkit-backdrop-filter:blur(10px) saturate(1.3);backdrop-filter:blur(10px) saturate(1.3);font-size:12.5px;display:grid;gap:9px;z-index:2}
.tr-h{display:flex;align-items:baseline;justify-content:space-between;gap:10px}
.tr-h b{font-size:13px;font-weight:600}
.tr-stats{font-family:var(--font-mono);font-size:11px;color:#b9b3ab;font-variant-numeric:tabular-nums;white-space:nowrap}
.tr-row{display:grid;grid-template-columns:1fr auto;align-items:center;gap:2px 8px}
.tr-row output{font-family:var(--font-mono);font-size:11px;color:#b9b3ab;font-variant-numeric:tabular-nums}
.tr-row input{grid-column:1 / -1;width:100%;margin:2px 0 0;accent-color:#f6821f;height:18px}
.tr-check{display:flex;align-items:center;gap:8px;cursor:pointer;user-select:none}
.tr-check input{accent-color:#f6821f;width:15px;height:15px;margin:0}
.tr-help{margin:0;color:#9a948c;font-size:11.5px;line-height:1.45}
.tr-note{position:absolute;right:14px;bottom:14px;max-width:360px;margin:0;padding:8px 11px;border-radius:8px;background:rgba(14,15,18,.55);color:#bdb7af;font-size:11.5px;line-height:1.45;border:1px solid rgba(255,255,255,.06);z-index:1}
@media (max-width:760px){.tr-note{display:none}}
@media (max-width:520px){.tr-panel{left:10px;right:10px;bottom:10px;width:auto;padding:10px 12px 8px;gap:7px}.tr-help{display:none}}
`;

export function renderTerrain({ version }) {
  const body = `<main id="tr-stage">
<canvas id="tr-gl" aria-label="Raymarched mountain terrain. Drag to look, WASD or arrow keys to move, scroll to dolly."></canvas>
<section class="tr-panel" aria-label="Terrain controls">
  <div class="tr-h"><b>3D terrain</b><span id="tr-stats" class="tr-stats" aria-live="off">starting</span></div>
  <label class="tr-row"><span>Sun elevation</span><output id="tr-sun-v"></output><input id="tr-sun" type="range" min="-2" max="40" step="0.5" value="6"></label>
  <label class="tr-row"><span>Snow line</span><output id="tr-snow-v"></output><input id="tr-snow" type="range" min="0.3" max="2.8" step="0.01" value="1.25"></label>
  <label class="tr-row"><span>Fog / haze</span><output id="tr-fog-v"></output><input id="tr-fog" type="range" min="0" max="1" step="0.01" value="0.35"></label>
  <label class="tr-check"><input id="tr-orbit" type="checkbox" checked> Auto-orbit</label>
  <p class="tr-help">Drag to look. WASD or arrows to move, Q and E for height, Shift to move faster, scroll to dolly.</p>
</section>
<p class="tr-note">One fragment shader, no meshes or textures. Ridged fBM height field: 8 octaves for ray intersection, 13 for normals. 56-step soft shadows toward the sun. Sky is single-scattering Rayleigh and Mie, also used for aerial perspective. Render scale adjusts to hold frame rate. Version <span class="lab-mono">${version || 'local'}</span>.</p>
</main>`;
  return page({ title: 'cosmic-lab · 3D terrain', path: '/terrain', body, css: CSS, scripts: [TERRAIN], version });
}
