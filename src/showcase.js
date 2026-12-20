// cosmic homepage showcase — the full /kitchen-sink and the full /3d WebGL2 engine, embedded below the canvas.
// Reuses kitchenBody()/kitchenMain() and e3dBody()/engine3dMain() verbatim. Perf gating, three layers deep:
//   1. the HTML ships only a ~400-byte loader; the showcase script is fetched when the visitor scrolls within
//      SHOWCASE_CONFIG.loadMargin of it (IntersectionObserver),
//   2. each module boots (DOM wiring, 50,000-instance buffers, shaders) only when it comes within bootMargin,
//   3. once booted, each module's requestAnimationFrame loop only spins while its stage is on screen (gate).
// showcaseMain is serialized via Function.prototype.toString(): it may only touch its arguments and browser globals.
import { kitchenMain, kitchenBody, KITCHEN_CSS, KITCHEN_MODULES, NAME_SHIM, jsonScript } from './pages.js';
import { engine3dMain, e3dBody, E3D_CSS, E3D_CONFIG, E3D_LIB } from './engine3d.js';

export const SHOWCASE_CONFIG = {
  loadMargin: '1200px 0px', bootMargin: '400px 0px',
  kit: { rows: 1000, modules: KITCHEN_MODULES, gate: 'showcase-kit' },
  e3d: Object.assign({ version: '0.1.0', gate: 'stage3d', wheel: 'modifier' }, E3D_CONFIG),
};
export const SHOWCASE_SECTIONS = { kit: 'showcase-kit', e3d: 'showcase-3d' };

export function showcaseMain(CFG, M) {
  const SEC = { kit: 'showcase-kit', e3d: 'showcase-3d' };
  const errors = [];
  addEventListener('error', (e) => errors.push(String((e && e.message) || e)));
  const booted = { kit: false, e3d: false }, apis = { kit: null, e3d: null };
  function boot(key) {
    if (!(key in booted)) return null;
    if (booted[key]) return apis[key];
    booted[key] = true;
    const sec = document.getElementById(SEC[key]);
    try {
      if (key === 'kit') { M.kitchenMain(CFG.kit); apis.kit = window.__cosmicSink || null; }
      else apis.e3d = M.engine3dMain(CFG.e3d, M.lib) || window.__cosmic3d || null;
      if (sec) sec.setAttribute('data-mounted', 'true');
    } catch (e) {
      errors.push(key + ': ' + String((e && e.message) || e));
      if (sec) sec.setAttribute('data-mounted', 'error');
    }
    return apis[key];
  }
  const keys = Object.keys(SEC);
  if (typeof IntersectionObserver === 'function') {
    const io = new IntersectionObserver((es) => {
      for (const e of es) if (e.isIntersecting) { io.unobserve(e.target); boot(e.target.getAttribute('data-showcase')); }
    }, { rootMargin: CFG.bootMargin });
    for (const k of keys) { const el = document.getElementById(SEC[k]); if (el) io.observe(el); }
  } else keys.forEach(boot);
  window.__cosmicShowcase = {
    errors, boot, mountAll: () => keys.map(boot),
    get booted() { return Object.assign({}, booted); },
    get kit() { return apis.kit; },
    get e3d() { return apis.e3d; },
    state() { return { booted: Object.assign({}, booted), running: { kit: !!(apis.kit && apis.kit.running), e3d: !!(apis.e3d && apis.e3d.running) }, errors: errors.slice() }; },
  };
  return window.__cosmicShowcase;
}

export function showcaseScript() {
  const lib = Object.entries(E3D_LIB);
  return NAME_SHIM + '\n(function () {\n'
    + 'var kitchenMain = (' + kitchenMain.toString() + ');\n\n'
    + 'var engine3dMain = (' + engine3dMain.toString() + ');\n\n'
    + lib.map(([k, f]) => 'var ' + k + ' = (' + f.toString() + ');').join('\n\n') + '\n\n'
    + '(' + showcaseMain.toString() + ')(' + jsonScript(SHOWCASE_CONFIG) + ', { kitchenMain: kitchenMain, engine3dMain: engine3dMain, lib: { ' + lib.map(([k]) => k + ': ' + k).join(', ') + ' } });\n'
    + '})();\n';
}

export const SHOWCASE_CSS = `:root{--card:#1b1a18;--stage:#171614;--line:#2c2a27;--zebra:rgba(250,249,247,0.03);--soft:rgba(243,128,32,0.14)}
@media (prefers-color-scheme:light){:root{--card:#ffffff;--stage:#f3f1ee;--line:#e6e1db;--zebra:rgba(20,19,18,0.035)}}
:root[data-theme=dark]{--bg:#141312;--fg:#faf9f7;--mut:#a29d97;--card:#1b1a18;--stage:#171614;--line:#2c2a27;--zebra:rgba(250,249,247,0.03);color-scheme:dark}
:root[data-theme=light]{--bg:#faf9f7;--fg:#141312;--mut:#6b655f;--card:#ffffff;--stage:#f3f1ee;--line:#e6e1db;--zebra:rgba(20,19,18,0.035);color-scheme:light}
[hidden]{display:none!important}
html,body{overflow-x:clip}
/* the inline showcase always stacks above the fixed canvas layers (#c, #sel-layer z1, #portal-clip z1, .promo z2) */
.showcase{position:relative;z-index:5;isolation:isolate;background:var(--bg);color:var(--fg);font:15px/1.55 "Google Sans Flex","Google Sans",system-ui,-apple-system,sans-serif;border-top:1px solid var(--line)}
.showcase .wrap{max-width:1120px;margin:0 auto;padding:80px 20px 24px}
.showcase a{color:var(--brand)}
.showcase .k{font:500 12px/1.4 "Google Sans Code",ui-monospace,Menlo,monospace;letter-spacing:.12em;color:var(--brand);margin:0 0 10px}
.showcase h2{font-size:22px;line-height:1.2;margin:0 0 6px;font-weight:600}
.showcase h2.sc-h{font-size:clamp(32px,5.5vw,56px);line-height:1.04;margin:0 0 16px;letter-spacing:-.01em}
.showcase .lede{color:var(--mut);max-width:720px;font-size:17px;margin:0 0 28px}
.showcase .card{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:18px}
.showcase .mono,.showcase code,.showcase pre{font-family:"Google Sans Code",ui-monospace,Menlo,monospace}
.showcase .mut{color:var(--mut)}
.showcase .sc-open{font:500 12px/1 "Google Sans Code",ui-monospace,monospace;letter-spacing:.1em;white-space:nowrap}
.showcase #stage3d{touch-action:pan-y}
.showcase #bsp{touch-action:pan-y}
.showcase #tbl-scroll{overscroll-behavior-y:auto}
.showcase input,.showcase select,.showcase textarea{font-size:16px}
/* scrolled into the showcase: canvas layers can neither paint over nor intercept it */
.in-showcase #portal-clip,.in-showcase #sel-layer,.in-showcase .promo{visibility:hidden!important;pointer-events:none!important}
.in-showcase #portal-clip{clip-path:inset(50%)!important}
.in-showcase #c{pointer-events:none}
.showcase footer{margin:48px 0 0;padding:0 0 56px;color:var(--mut);font-size:13px}
${KITCHEN_CSS}
${E3D_CSS}`;

export function showcaseHTML(scriptPath) {
  const C = E3D_CONFIG;
  const n = C.instances.toLocaleString('en-US'), tris = (C.instances * C.trisPerInstance).toLocaleString('en-US');
  return `<div id="showcase" class="showcase">
<section id="showcase-kit" data-showcase="kit" data-mounted="false" aria-labelledby="sc-kit-h">
<div class="wrap">
<p class="k">07 / KITCHEN SINK · ALL THE WEB TECH</p>
<h2 class="sc-h" id="sc-kit-h">Everything the web does, on one page.</h2>
<p class="lede">Canvas where it is faster, native DOM where it is better: a virtualized 1,000-row table, a Web Audio synth with a real FFT, every native form control, the hard parts of Unicode, and a drag-and-drop tiling window manager. It boots when you scroll here and its render loop sleeps when you scroll away. <a class="sc-open" href="/kitchen-sink">OPEN STANDALONE →</a></p>
${kitchenBody()}
</div>
</section>
<section id="showcase-3d" data-showcase="e3d" data-mounted="false" aria-labelledby="sc-3d-h">
<div class="wrap">
<p class="k">08 / 3D · ZERO-DEP WEBGL2 · 1 DRAW CALL</p>
<h2 class="sc-h" id="sc-3d-h">${n} instances. One draw call.</h2>
<p class="lede">${n} lit cubes (${tris} triangles) stream from flat <code>Float32Array</code> SoA buffers into a single <code>gl.drawElementsInstanced</code> call, plus a real-time raymarched SDF. The floating card is a real DOM node projected with the same MVP matrix — type in it. Drag to orbit; ⌘/ctrl + scroll or pinch to zoom. <a class="sc-open" href="/3d">OPEN STANDALONE →</a></p>
${e3dBody()}
<footer>cosmic · customer0 · MIT · <a href="https://github.com/acoyfellow/cosmic">github.com/acoyfellow/cosmic</a> · <a href="/bench">bench</a> · <a href="/kitchen-sink">kitchen sink</a> · <a href="/3d">3d</a> · <a href="/eval">eval</a></footer>
</div>
</section>
</div>
<script>(function(){var s=document.getElementById('showcase'),d=0;function go(){if(d)return;d=1;var e=document.createElement('script');e.src='${scriptPath}';e.async=true;document.body.appendChild(e);}
function watch(){if(!('IntersectionObserver' in window))return go();var io=new IntersectionObserver(function(es){for(var i=0;i<es.length;i++)if(es[i].isIntersecting){io.disconnect();go();}},{rootMargin:'${SHOWCASE_CONFIG.loadMargin}'});io.observe(s);}
/* wait for the canvas layout to size #spacer, otherwise the showcase starts at y=0 and would load eagerly */
function ready(){requestAnimationFrame(function(){requestAnimationFrame(watch);});}
if(document.readyState==='complete')ready();else addEventListener('load',ready);
/* past the canvas section (showcase top at/above the viewport top) => html.in-showcase hides the canvas overlays */
var r=document.documentElement,q=0;function mark(){q=0;var on=s.getBoundingClientRect().top<=1;if(r.classList.contains('in-showcase')!==on)r.classList.toggle('in-showcase',on);}
function qm(){if(!q){q=1;requestAnimationFrame(mark);}}addEventListener('scroll',qm,{passive:true});addEventListener('resize',qm);addEventListener('load',qm);
/* the canvas client sizes #spacer after boot, which moves the showcase without a scroll event */
if('ResizeObserver' in window)new ResizeObserver(qm).observe(document.getElementById('spacer')||document.body);mark();})();</script>`;
}
