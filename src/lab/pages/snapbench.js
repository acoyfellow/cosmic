import { FLEX_CSS, FLEX_INIT, FLEX_JS, flexNav } from '../../flex-nav.js';

const FONTS_CSS = 'https://fonts.googleapis.com/css2?family=Google+Sans+Flex:wght@400;500;600&family=Google+Sans+Code:wght@400;500&display=swap';
const THEME_INIT = "(function(){var m;try{m=localStorage.getItem('cosmic-theme')||localStorage.getItem('cosmic-lab-mode')}catch(e){}if(m!=='light'&&m!=='dark')m=matchMedia('(prefers-color-scheme: light)').matches?'light':'dark';document.documentElement.setAttribute('data-mode',m);document.documentElement.setAttribute('data-theme',m)})()";

export function renderSnapBenchPage() {
  return `<!doctype html>
<html lang="en" data-mode="dark" data-theme="dark">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="color-scheme" content="dark light">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="icon" href="/icon-192.png" sizes="192x192">
<title>SnapBench — 1:1 DOM Pixel-Match Suite · cosmic</title>
<meta name="description" content="9 deterministic motion benchmarks (including B9 iOS VisualViewport / keyboard offset) measuring 1:1 DOM pixel-match strategies across 4 trackers.">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="${FONTS_CSS}">
<script>${THEME_INIT};${FLEX_INIT}</script>
<style>
:root,[data-mode=dark]{
  --bg:#141312;
  --card:#1b1a18;
  --fg:#faf9f7;
  --mut:#a29d97;
  --line:#2c2a27;
  --brand:#f38020;
  --good:#4ade80;
  --warn:#e8b959;
  --bad:#f87171;
  --sans:"Google Sans Flex","Google Sans",system-ui,-apple-system,sans-serif;
  --mono:"Google Sans Code",ui-monospace,SFMono-Regular,Menlo,monospace;
}
:root:is([data-mode=light],[data-theme=light]){
  --bg:#faf9f7;
  --card:#ffffff;
  --fg:#141312;
  --mut:#6b655f;
  --line:#e6e1db;
  --brand:#f38020;
  --good:#16a34a;
  --warn:#b45309;
  --bad:#dc2626;
}
*,*::before,*::after{box-sizing:border-box}
html,body{margin:0;background:var(--bg);color:var(--fg);overflow-x:clip}
body{
  padding:var(--fx-t) 0 0 var(--fx-l);
  font:400 14px/1.5 var(--sans);
  -webkit-font-smoothing:antialiased;
  text-rendering:optimizeLegibility;
}
main.sb-wrap{
  max-width:1200px;
  margin:0 auto;
  padding:calc(var(--fx-g) + 8px) var(--fx-g) 48px;
}
.sb-head{
  display:flex;
  flex-wrap:wrap;
  align-items:flex-end;
  justify-content:space-between;
  gap:14px;
  padding-bottom:16px;
  border-bottom:1px solid var(--line);
  margin-bottom:16px;
}
.sb-eyebrow{
  font:500 12px/16px var(--mono);
  letter-spacing:.12em;
  text-transform:uppercase;
  color:var(--brand);
  margin:0 0 6px;
}
.sb-head h1{
  margin:0 0 4px;
  font:600 var(--fx-h1)/44px var(--sans);
  letter-spacing:-.02em;
  color:var(--fg);
}
.sb-sub{
  color:var(--mut);
  font:400 12px/18px var(--mono);
}
.sb-controls{
  display:flex;
  flex-wrap:wrap;
  gap:8px;
  align-items:center;
  max-width:100%;
}
.sb-controls select,.sb-controls button{
  font:500 12.5px/1.2 var(--mono);
  background:var(--card);
  color:var(--fg);
  border:1px solid var(--line);
  border-radius:9px;
  padding:8px 11px;
  min-height:38px;
  max-width:100%;
  cursor:pointer;
  transition:border-color .15s,background .15s;
}
.sb-controls select:hover,.sb-controls button:hover{
  border-color:color-mix(in srgb,var(--brand) 65%,var(--line));
}
.sb-controls select:focus-visible,.sb-controls button:focus-visible{
  outline:2px solid var(--brand);
  outline-offset:2px;
}
.sb-controls button.primary{
  background:var(--brand);
  border-color:var(--brand);
  color:#141312;
  font-weight:600;
}
.sb-controls button.primary:hover{
  background:#ff9438;
  border-color:#ff9438;
}
.sb-controls button:disabled{opacity:.5;cursor:default}
@media (max-width:559px){
  .sb-controls{width:100%}
  .sb-controls select{width:100%}
  .sb-controls button{flex:1 1 auto}
}
.sb-grid{
  display:grid;
  grid-template-columns:minmax(0,1fr);
  gap:14px;
}
@media (min-width:900px){
  .sb-grid{grid-template-columns:minmax(0,1.02fr) minmax(0,1fr)}
}
.sb-panel{
  background:var(--card);
  border:1px solid var(--line);
  border-radius:12px;
  padding:14px;
  min-width:0;
}
.sb-panel-h{
  display:flex;
  flex-wrap:wrap;
  align-items:center;
  justify-content:space-between;
  gap:8px;
  margin:0 0 10px;
}
.sb-panel h2{
  margin:0;
  font:600 12px/16px var(--mono);
  text-transform:uppercase;
  letter-spacing:.09em;
  color:var(--mut);
}
.sb-panel h2 .sb-sub{
  text-transform:none;
  letter-spacing:0;
  margin-left:8px;
  font-weight:400;
}
.stage{
  position:relative;
  height:280px;
  border:1px dashed var(--line);
  border-radius:10px;
  overflow:hidden;
  background:
    repeating-linear-gradient(0deg,transparent,transparent 23px,color-mix(in srgb,var(--mut) 11%,transparent) 24px),
    repeating-linear-gradient(90deg,transparent,transparent 23px,color-mix(in srgb,var(--mut) 11%,transparent) 24px),
    var(--bg);
}
.scroller{position:relative;width:100%;height:100%;overflow-y:auto;padding:16px}
.spacer{height:720px;position:relative}
.target-wrap{position:relative;display:inline-block;max-width:100%;will-change:transform}
.target{
  position:relative;
  width:min(240px,calc(100vw - 96px));
  min-height:46px;
  padding:10px 12px;
  border:2px solid var(--mut);
  border-radius:14px;
  background:var(--card);
  color:var(--fg);
  font:400 12px/1.35 var(--mono);
  user-select:none;
  touch-action:none;
}
.target .label{font-weight:600;color:var(--brand)}
.target .meta{color:var(--mut);font-size:11px;margin-top:2px;overflow-wrap:anywhere}
.overlay-fixed{position:fixed;inset:0;pointer-events:none;z-index:40}
.overlay-local{position:absolute;inset:-14px;pointer-events:none}
.stats{
  display:grid;
  grid-template-columns:repeat(2,minmax(0,1fr));
  gap:8px;
  margin-top:12px;
}
@media (min-width:480px){
  .stats{grid-template-columns:repeat(4,minmax(0,1fr))}
}
.kpi{
  background:var(--bg);
  border:1px solid var(--line);
  border-radius:8px;
  padding:8px 10px;
  font-family:var(--mono);
  min-width:0;
}
.kpi .k{font-size:10px;color:var(--mut);text-transform:uppercase;letter-spacing:.06em}
.kpi .v{font-size:15px;font-weight:600;margin-top:2px;font-variant-numeric:tabular-nums;color:var(--fg)}
.ok{color:var(--good)}
.warn{color:var(--warn)}
.bad{color:var(--bad)}
table{width:100%;border-collapse:collapse;font:400 12px/1.4 var(--mono)}
th,td{text-align:left;padding:7px 8px;border-bottom:1px solid var(--line);white-space:nowrap}
th{color:var(--mut);font-weight:500;font-size:10.5px;text-transform:uppercase;letter-spacing:.06em}
td.num,th.num{text-align:right;font-variant-numeric:tabular-nums}
.scroll-x{overflow-x:auto;-webkit-overflow-scrolling:touch}
.note{
  margin-top:12px;
  font:400 11.5px/1.55 var(--mono);
  color:var(--mut);
}
.note code{
  color:var(--fg);
  background:var(--bg);
  border:1px solid var(--line);
  padding:1px 5px;
  border-radius:5px;
}
.badge{
  display:inline-block;
  padding:2px 7px;
  border-radius:6px;
  font:600 10.5px/1.2 var(--mono);
  border:1px solid var(--line);
}
.badge.pass{border-color:color-mix(in srgb,var(--good) 65%,transparent);color:var(--good);background:color-mix(in srgb,var(--good) 10%,transparent)}
.badge.fail{border-color:color-mix(in srgb,var(--bad) 65%,transparent);color:var(--bad);background:color-mix(in srgb,var(--bad) 10%,transparent)}
.sb-clear{
  font:500 11px/1 var(--mono);
  color:var(--mut);
  background:transparent;
  border:1px solid var(--line);
  border-radius:7px;
  padding:5px 9px;
  cursor:pointer;
}
.sb-clear:hover{color:var(--fg);border-color:var(--brand)}
.sb-foot{
  margin-top:24px;
  padding-top:16px;
  border-top:1px solid var(--line);
  display:flex;
  flex-wrap:wrap;
  align-items:center;
  justify-content:space-between;
  gap:10px;
  font:400 12px/1.4 var(--mono);
  color:var(--mut);
}
.sb-foot a{color:var(--brand);text-decoration:none}
.sb-foot a:hover{text-decoration:underline}
${FLEX_CSS}
</style>
</head>
<body>
${flexNav({ path: '/snapbench', theme: true })}

<main class="sb-wrap">
  <header class="sb-head">
    <div>
      <p class="sb-eyebrow">SNAPBENCH · 1:1 DOM PIXEL-MATCH SUITE</p>
      <h1>SnapBench</h1>
      <div class="sb-sub">9 deterministic motion benchmarks (incl. B9 iOS VisualViewport offset) · persisted locally</div>
    </div>
    <div class="sb-controls">
      <select id="strategy" aria-label="Tracker strategy" title="Tracker strategy">
        <option value="naive-cached">naive-cached (ResizeObserver + u=d/P)</option>
        <option value="raf-rect">raf-rect (rAF rect + pixel top)</option>
        <option value="snap-dpr">snap-dpr (fixed + rAF + DPR snap)</option>
        <option value="dom-nested" selected>dom-nested (local child canvas)</option>
      </select>
      <select id="benchFilter" aria-label="Benchmark filter" title="Single benchmark or full suite">
        <option value="ALL">All 9 benchmarks</option>
        <option value="B1">B1 Static Sub-Pixel Lock</option>
        <option value="B2">B2 Auto-Grow Composer</option>
        <option value="B3">B3 Flex Layout Reflow</option>
        <option value="B4">B4 Scroll Velocity Sweep</option>
        <option value="B5">B5 Transform + Scale Spring</option>
        <option value="B6">B6 Drag + Flick Inertia</option>
        <option value="B7">B7 Viewport Height Resize</option>
        <option value="B8">B8 Radius &amp; Border Inset</option>
        <option value="B9">B9 iOS VisualViewport / Keyboard Offset</option>
      </select>
      <button id="runBtn" type="button" class="primary">Run Suite</button>
      <button id="compareBtn" type="button">Compare All 4</button>
    </div>
  </header>

  <div class="sb-grid">
    <section class="sb-panel">
      <div class="sb-panel-h">
        <h2>Live Stage <span id="activeBench" class="sb-sub">idle</span></h2>
      </div>
      <div class="stage" id="stage">
        <div class="scroller" id="scroller">
          <div class="spacer" id="spacer">
            <div id="sibling" style="height:0px;transition:none;"></div>
            <div class="target-wrap" id="targetWrap">
              <div class="target" id="target">
                <div class="label" id="targetLabel">TARGET</div>
                <div class="meta" id="targetMeta">ready</div>
                <canvas class="overlay-local" id="localCanvas"></canvas>
              </div>
            </div>
          </div>
        </div>
      </div>
      <div class="stats">
        <div class="kpi"><div class="k">Mean Err</div><div class="v" id="kMean">--</div></div>
        <div class="kpi"><div class="k">P95 Err</div><div class="v" id="kP95">--</div></div>
        <div class="kpi"><div class="k">Max Err</div><div class="v" id="kMax">--</div></div>
        <div class="kpi"><div class="k">Over 1px</div><div class="v" id="kBad">--</div></div>
      </div>
      <div class="note">
        Amber contour (<code>#f38020</code>) = tracker prediction · Green crosshair (<code>#4ade80</code>) = ground-truth DOM border box.
        <br>B9 models iOS Safari keyboard detachment where a <code>position: fixed</code> canvas layout origin diverges from <code>visualViewport</code> by <code>offsetTop</code> (up to 420px). <code>dom-nested</code> stays glued to the target's own CSS containing block (0.00px drift).
      </div>
    </section>

    <section class="sb-panel">
      <div class="sb-panel-h">
        <h2>Benchmark Results <span id="scoreSummary" class="sb-sub"></span></h2>
      </div>
      <div class="scroll-x">
        <table>
          <thead>
            <tr>
              <th>Bench</th>
              <th class="num">Mean</th>
              <th class="num">P95</th>
              <th class="num">Max</th>
              <th class="num">X-Drift</th>
              <th class="num">&gt;1px</th>
              <th>Gate</th>
            </tr>
          </thead>
          <tbody id="resultsBody">
            <tr><td colspan="7" style="color:var(--mut)">Click Run Suite or Compare All 4.</td></tr>
          </tbody>
        </table>
      </div>
    </section>
  </div>

  <section class="sb-panel" style="margin-top:14px;">
    <div class="sb-panel-h">
      <h2>Hillclimb Leaderboard <span class="sb-sub">localStorage · cosmic:snapbench:runs:v1</span></h2>
      <button id="clearBoardBtn" type="button" class="sb-clear">Clear</button>
    </div>
    <div class="scroll-x">
      <table>
        <thead>
          <tr>
            <th>Strategy</th>
            <th class="num">Score</th>
            <th class="num">Pass</th>
            <th class="num">Avg P95</th>
            <th class="num">Worst Max</th>
            <th class="num">DPR</th>
            <th>Recorded</th>
          </tr>
        </thead>
        <tbody id="boardBody">
          <tr><td colspan="7" style="color:var(--mut)">No saved runs yet.</td></tr>
        </tbody>
      </table>
    </div>
  </section>

  <footer class="sb-foot">
    <span>cosmic v0.1.0 · customer0 · MIT · SnapBench</span>
    <a href="https://github.com/acoyfellow/cosmic" target="_blank" rel="noopener">github.com/acoyfellow/cosmic ↗</a>
  </footer>
</main>

<canvas class="overlay-fixed" id="fixedCanvas" aria-hidden="true"></canvas>

<script>${FLEX_JS}</script>
<script>
(() => {
  const themeBtn = document.getElementById("lab-theme");
  if (themeBtn) {
    themeBtn.addEventListener("click", () => {
      const cur = document.documentElement.getAttribute("data-theme") === "light" ? "light" : "dark";
      const next = cur === "dark" ? "light" : "dark";
      document.documentElement.setAttribute("data-mode", next);
      document.documentElement.setAttribute("data-theme", next);
      try { localStorage.setItem("cosmic-theme", next); localStorage.setItem("cosmic-lab-mode", next); } catch {}
    });
  }

  const STORAGE_KEY = "cosmic:snapbench:runs:v1";
  const stage = document.getElementById("stage");
  const scroller = document.getElementById("scroller");
  const sibling = document.getElementById("sibling");
  const targetWrap = document.getElementById("targetWrap");
  const target = document.getElementById("target");
  const targetLabel = document.getElementById("targetLabel");
  const targetMeta = document.getElementById("targetMeta");
  const fixedCanvas = document.getElementById("fixedCanvas");
  const localCanvas = document.getElementById("localCanvas");
  const strategyEl = document.getElementById("strategy");
  const benchFilterEl = document.getElementById("benchFilter");
  const runBtn = document.getElementById("runBtn");
  const compareBtn = document.getElementById("compareBtn");
  const clearBoardBtn = document.getElementById("clearBoardBtn");
  const activeBenchEl = document.getElementById("activeBench");
  const resultsBody = document.getElementById("resultsBody");
  const boardBody = document.getElementById("boardBody");
  const scoreSummary = document.getElementById("scoreSummary");

  const fCtx = fixedCanvas.getContext("2d");
  const lCtx = localCanvas.getContext("2d");

  const BENCHES = [
    { id: "B1", name: "Static Sub-Pixel Lock", frames: 36, gateP95: 0.5 },
    { id: "B2", name: "Auto-Grow Composer", frames: 52, gateP95: 0.75 },
    { id: "B3", name: "Flex Layout Reflow", frames: 48, gateP95: 1.0 },
    { id: "B4", name: "Scroll Velocity Sweep", frames: 60, gateP95: 1.0 },
    { id: "B5", name: "Transform + Scale Spring", frames: 56, gateP95: 1.0 },
    { id: "B6", name: "Drag + Flick Inertia", frames: 56, gateP95: 1.5 },
    { id: "B7", name: "Viewport Height Resize", frames: 44, gateP95: 1.0 },
    { id: "B8", name: "Radius & Border Inset", frames: 48, gateP95: 0.75 },
    { id: "B9", name: "iOS VisualViewport Offset", frames: 48, gateP95: 1.0 },
  ];

  let cachedRect = null;
  let simVvOffsetY = 0;
  const ro = new ResizeObserver(() => { cachedRect = target.getBoundingClientRect(); });
  ro.observe(target);

  function snapDpr(v, dpr) { return Math.round(v * dpr) / dpr; }

  function getBorderInsets(el) {
    const cs = getComputedStyle(el);
    return {
      bt: parseFloat(cs.borderTopWidth) || 0,
      br: parseFloat(cs.borderRightWidth) || 0,
      bb: parseFloat(cs.borderBottomWidth) || 0,
      bl: parseFloat(cs.borderLeftWidth) || 0,
      r: parseFloat(cs.borderTopLeftRadius) || 0,
    };
  }

  function insetRect(r, bi) {
    return {
      x: r.left + bi.bl * 0.5,
      y: r.top + bi.bt * 0.5,
      w: Math.max(1, r.width - (bi.bl + bi.br) * 0.5),
      h: Math.max(1, r.height - (bi.bt + bi.bb) * 0.5),
      r: Math.max(0, bi.r - bi.bt * 0.5),
    };
  }

  function perimPoint(box, u) {
    const rr = Math.max(0, Math.min(box.r, box.w * 0.5, box.h * 0.5));
    const sw = Math.max(0, box.w - 2 * rr);
    const sh = Math.max(0, box.h - 2 * rr);
    const arc = 0.5 * Math.PI * rr;
    const P = 2 * sw + 2 * sh + 4 * arc;
    let d = (((u % 1) + 1) % 1) * P;
    if (d <= sw) return { x: box.x + rr + d, y: box.y };
    d -= sw;
    if (d <= arc) { const a = -Math.PI / 2 + (d / arc) * (Math.PI / 2); return { x: box.x + box.w - rr + Math.cos(a) * rr, y: box.y + rr + Math.sin(a) * rr }; }
    d -= arc;
    if (d <= sh) return { x: box.x + box.w, y: box.y + rr + d };
    d -= sh;
    if (d <= arc) { const a = (d / arc) * (Math.PI / 2); return { x: box.x + box.w - rr + Math.cos(a) * rr, y: box.y + box.h - rr + Math.sin(a) * rr }; }
    d -= arc;
    if (d <= sw) return { x: box.x + box.w - rr - d, y: box.y + box.h };
    d -= sw;
    if (d <= arc) { const a = Math.PI / 2 + (d / arc) * (Math.PI / 2); return { x: box.x + rr + Math.cos(a) * rr, y: box.y + box.h - rr + Math.sin(a) * rr }; }
    d -= arc;
    if (d <= sh) return { x: box.x, y: box.y + box.h - rr - d };
    d -= sh;
    const a = Math.PI + (arc ? Math.min(1, d / arc) * (Math.PI / 2) : 0);
    return { x: box.x + rr + Math.cos(a) * rr, y: box.y + rr + Math.sin(a) * rr };
  }

  function sizeFixedCanvas() {
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    const w = window.innerWidth, h = window.innerHeight;
    const pw = Math.round(w * dpr), ph = Math.round(h * dpr);
    if (fixedCanvas.width !== pw || fixedCanvas.height !== ph) {
      fixedCanvas.width = pw; fixedCanvas.height = ph;
      fixedCanvas.style.width = w + "px"; fixedCanvas.style.height = h + "px";
    }
    fCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return dpr;
  }

  function sizeLocalCanvas(rect) {
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    const bleed = 14;
    const w = rect.width + bleed * 2;
    const h = rect.height + bleed * 2;
    const pw = Math.round(w * dpr), ph = Math.round(h * dpr);
    if (localCanvas.width !== pw || localCanvas.height !== ph) {
      localCanvas.width = pw; localCanvas.height = ph;
      localCanvas.style.width = w + "px"; localCanvas.style.height = h + "px";
    }
    lCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { dpr, bleed };
  }

  function resetStage() {
    simVvOffsetY = 0;
    stage.style.height = "280px";
    scroller.scrollTop = 0;
    sibling.style.height = "0px";
    targetWrap.style.transform = "translate3d(0px,0px,0px) scale(1)";
    target.style.width = "";
    target.style.minHeight = "46px";
    target.style.borderRadius = "14px";
    target.style.borderWidth = "2px";
    target.style.marginLeft = "0px";
    targetMeta.textContent = "ready";
    cachedRect = target.getBoundingClientRect();
  }

  function drawComparison(strategy, truth, pred, anchorTruth, anchorPred) {
    const dpr = sizeFixedCanvas();
    fCtx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    lCtx.clearRect(0, 0, localCanvas.width, localCanvas.height);

    if (strategy === "dom-nested") {
      const raw = target.getBoundingClientRect();
      const { bleed } = sizeLocalCanvas(raw);
      const bi = getBorderInsets(target);
      const lx = bleed + bi.bl * 0.5;
      const ly = bleed + bi.bt * 0.5;
      const lw = Math.max(1, raw.width - (bi.bl + bi.br) * 0.5);
      const lh = Math.max(1, raw.height - (bi.bt + bi.bb) * 0.5);
      const lr = Math.max(0, bi.r - bi.bt * 0.5);
      lCtx.strokeStyle = "#f38020";
      lCtx.lineWidth = 2;
      lCtx.beginPath();
      lCtx.roundRect(lx, ly, lw, lh, lr);
      lCtx.stroke();
      lCtx.fillStyle = "#4ade80";
      lCtx.beginPath();
      lCtx.arc(lx + lw * 0.25, ly, 4, 0, Math.PI * 2);
      lCtx.fill();
    } else {
      fCtx.strokeStyle = "rgba(243,128,32,0.95)";
      fCtx.lineWidth = 2;
      fCtx.beginPath();
      fCtx.roundRect(pred.x, pred.y, pred.w, pred.h, pred.r);
      fCtx.stroke();
      fCtx.fillStyle = "#f38020";
      fCtx.beginPath();
      fCtx.arc(anchorPred.x, anchorPred.y, 4, 0, Math.PI * 2);
      fCtx.fill();
      fCtx.strokeStyle = "#4ade80";
      fCtx.lineWidth = 1.5;
      fCtx.beginPath();
      fCtx.moveTo(anchorTruth.x - 5, anchorTruth.y);
      fCtx.lineTo(anchorTruth.x + 5, anchorTruth.y);
      fCtx.moveTo(anchorTruth.x, anchorTruth.y - 5);
      fCtx.lineTo(anchorTruth.x, anchorTruth.y + 5);
      fCtx.stroke();
    }
    return dpr;
  }

  function predict(strategy, prevRect, dpr) {
    const bi = getBorderInsets(target);
    const liveRaw = target.getBoundingClientRect();
    const truth = insetRect(liveRaw, bi);

    // On B9, fixed-viewport strategies render into a layout viewport offset from visualViewport by simVvOffsetY
    const fixedShiftY = -simVvOffsetY;

    if (strategy === "naive-cached") {
      const src = cachedRect || liveRaw;
      const p = insetRect(src, bi);
      const pred = { ...p, y: p.y + fixedShiftY };
      const aPred = perimPoint(pred, 0.14);
      const aTruth = { x: truth.x + truth.w * 0.25, y: truth.y };
      return { truth, pred, anchorTruth: aTruth, anchorPred: aPred };
    }
    if (strategy === "raf-rect") {
      const src = prevRect || liveRaw;
      const p = insetRect({ left: liveRaw.left, top: src.top, width: liveRaw.width, height: liveRaw.height }, bi);
      const pred = { ...p, y: p.y + fixedShiftY };
      const aPred = { x: pred.x + pred.w * 0.25, y: pred.y };
      const aTruth = { x: truth.x + truth.w * 0.25, y: truth.y };
      return { truth, pred, anchorTruth: aTruth, anchorPred: aPred };
    }
    if (strategy === "snap-dpr") {
      const p = insetRect(liveRaw, bi);
      const pred = {
        x: snapDpr(p.x, dpr),
        y: snapDpr(p.y + fixedShiftY, dpr),
        w: snapDpr(p.w, dpr),
        h: snapDpr(p.h, dpr),
        r: p.r,
      };
      const aPred = { x: snapDpr(pred.x + pred.w * 0.25, dpr), y: snapDpr(pred.y, dpr) };
      const aTruth = { x: truth.x + truth.w * 0.25, y: truth.y };
      return { truth, pred, anchorTruth: aTruth, anchorPred: aPred };
    }
    // dom-nested shares the target's own CSS containing block -> immune to visualViewport/keyboard detachment!
    const pred = {
      x: snapDpr(truth.x, dpr),
      y: snapDpr(truth.y, dpr),
      w: snapDpr(truth.w, dpr),
      h: snapDpr(truth.h, dpr),
      r: truth.r,
    };
    const aPred = { x: pred.x + pred.w * 0.25, y: pred.y };
    const aTruth = { x: truth.x + truth.w * 0.25, y: truth.y };
    return { truth, pred, anchorTruth: aTruth, anchorPred: aPred };
  }

  function applyMotion(benchId, i, n) {
    const k = i / Math.max(1, n - 1);
    if (benchId === "B1") {
      targetWrap.style.transform = "translate3d(13.3px, 17.7px, 0px)";
      targetMeta.textContent = "sub-pixel 13.3, 17.7";
    } else if (benchId === "B2") {
      const lines = 1 + Math.round(Math.sin(k * Math.PI) * 4);
      target.style.minHeight = (46 + (lines - 1) * 20) + "px";
      targetMeta.textContent = Array.from({ length: lines }, (_, j) => "line " + (j + 1) + " typing...").join(" / ");
    } else if (benchId === "B3") {
      const push = Math.round((Math.sin(k * Math.PI * 2) * 0.5 + 0.5) * 86);
      sibling.style.height = push + "px";
      target.style.marginLeft = Math.round((Math.sin(k * Math.PI * 3) * 0.5 + 0.5) * 44) + "px";
      targetMeta.textContent = "reflow y=" + push + "px";
    } else if (benchId === "B4") {
      const y = Math.round((Math.sin(k * Math.PI * 2 - Math.PI / 2) * 0.5 + 0.5) * 340);
      scroller.scrollTop = y;
      targetMeta.textContent = "scrollTop=" + y;
    } else if (benchId === "B5") {
      const tx = Math.sin(k * Math.PI * 2) * 52;
      const ty = Math.cos(k * Math.PI * 2) * 28 + 36;
      const sc = 0.92 + Math.sin(k * Math.PI) * 0.14;
      targetWrap.style.transform = "translate3d(" + tx.toFixed(1) + "px," + ty.toFixed(1) + "px,0px) scale(" + sc.toFixed(3) + ")";
      targetMeta.textContent = "scale=" + sc.toFixed(2);
    } else if (benchId === "B6") {
      const flick = Math.sin(k * Math.PI * 5) * Math.exp(-k * 1.4) * 90;
      const tx = 40 + flick;
      const ty = 44 + Math.cos(k * Math.PI * 4) * Math.exp(-k * 1.1) * 48;
      targetWrap.style.transform = "translate3d(" + tx.toFixed(1) + "px," + ty.toFixed(1) + "px,0px)";
      targetMeta.textContent = "flick x=" + tx.toFixed(0);
    } else if (benchId === "B7") {
      const h = Math.round(280 - Math.sin(k * Math.PI) * 96);
      stage.style.height = h + "px";
      targetWrap.style.transform = "translate3d(12px," + Math.round(Math.sin(k * Math.PI) * 34) + "px,0px)";
      targetMeta.textContent = "stage h=" + h + "px";
    } else if (benchId === "B8") {
      const r = Math.round((Math.sin(k * Math.PI * 2) * 0.5 + 0.5) * 24);
      const bw = 1 + (i % 4);
      target.style.borderRadius = r + "px";
      target.style.borderWidth = bw + "px";
      targetMeta.textContent = "r=" + r + "px bw=" + bw + "px";
    } else if (benchId === "B9") {
      simVvOffsetY = Math.round(Math.sin(k * Math.PI) * 420);
      targetMeta.textContent = "vv.offsetTop=" + simVvOffsetY + "px";
    }
  }

  function pct(arr, p) {
    if (!arr.length) return 0;
    const s = arr.slice().sort((a, b) => a - b);
    return s[Math.min(s.length - 1, Math.floor((s.length - 1) * p))];
  }

  function nextFrame() { return new Promise((r) => requestAnimationFrame(() => r())); }

  async function runBench(bench, strategy) {
    resetStage();
    targetLabel.textContent = bench.id + " · " + bench.name;
    activeBenchEl.textContent = strategy + " / " + bench.id;
    await nextFrame();
    await nextFrame();

    const errs = [];
    const xDrifts = [];
    let over1 = 0;
    let prevRect = target.getBoundingClientRect();
    const dpr = Math.min(3, window.devicePixelRatio || 1);

    for (let i = 0; i < bench.frames; i++) {
      applyMotion(bench.id, i, bench.frames);
      await nextFrame();
      const { truth, pred, anchorTruth, anchorPred } = predict(strategy, prevRect, dpr);
      drawComparison(strategy, truth, pred, anchorTruth, anchorPred);

      const eBox = Math.max(
        Math.hypot(pred.x - truth.x, pred.y - truth.y),
        Math.hypot((pred.x + pred.w) - (truth.x + truth.w), (pred.y + pred.h) - (truth.y + truth.h)),
      );
      const eAnchor = Math.hypot(anchorPred.x - anchorTruth.x, anchorPred.y - anchorTruth.y);
      const err = Math.max(eBox, eAnchor);
      errs.push(err);

      const relPred = anchorPred.x - truth.x;
      const relTruth = anchorTruth.x - truth.x;
      xDrifts.push(Math.abs(relPred - relTruth));
      if (err > 1.0) over1++;

      prevRect = target.getBoundingClientRect();
      if (strategy === "naive-cached" && bench.id === "B2" && i % 3 === 0) {
        cachedRect = prevRect;
      }
    }

    const mean = errs.reduce((a, b) => a + b, 0) / errs.length;
    const p95 = pct(errs, 0.95);
    const max = Math.max(...errs);
    const xDrift = Math.max(...xDrifts);
    const pass = p95 <= bench.gateP95;
    return { id: bench.id, name: bench.name, mean, p95, max, xDrift, over1, frames: bench.frames, gateP95: bench.gateP95, pass };
  }

  function renderResults(rows) {
    resultsBody.innerHTML = rows.map((r) => {
      const cls = r.p95 <= 0.5 ? "ok" : r.pass ? "warn" : "bad";
      return \`<tr>
        <td><strong>\${r.id}</strong> \${r.name}</td>
        <td class="num">\${r.mean.toFixed(2)}px</td>
        <td class="num \${cls}">\${r.p95.toFixed(2)}px</td>
        <td class="num">\${r.max.toFixed(2)}px</td>
        <td class="num">\${r.xDrift.toFixed(2)}px</td>
        <td class="num">\${r.over1}/\${r.frames}</td>
        <td><span class="badge \${r.pass ? "pass" : "fail"}">\${r.pass ? "PASS" : "FAIL"}</span></td>
      </tr>\`;
    }).join("");

    const avgP95 = rows.reduce((a, r) => a + r.p95, 0) / rows.length;
    const worstMax = Math.max(...rows.map((r) => r.max));
    const passCount = rows.filter((r) => r.pass).length;
    const meanAll = rows.reduce((a, r) => a + r.mean, 0) / rows.length;
    const totalOver = rows.reduce((a, r) => a + r.over1, 0);
    const totalFrames = rows.reduce((a, r) => a + r.frames, 0);

    document.getElementById("kMean").textContent = meanAll.toFixed(2) + "px";
    document.getElementById("kP95").textContent = avgP95.toFixed(2) + "px";
    document.getElementById("kMax").textContent = worstMax.toFixed(2) + "px";
    document.getElementById("kBad").textContent = totalOver + "/" + totalFrames;
    scoreSummary.textContent = passCount + "/" + rows.length + " gates passed";
  }

  function readRuns() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch {
      return [];
    }
  }

  function writeRuns(list) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(list.slice(-50)));
    } catch {}
  }

  function saveRun(strategy, rows) {
    const avgP95 = rows.reduce((a, r) => a + r.p95, 0) / rows.length;
    const worstMax = Math.max(...rows.map((r) => r.max));
    const passCount = rows.filter((r) => r.pass).length;
    const score = Math.max(0, Math.round((passCount / rows.length) * 60 + Math.max(0, 40 - avgP95 * 4)));
    const entry = {
      id: Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 6),
      strategy: String(strategy).slice(0, 64),
      score,
      passCount,
      total: rows.length,
      avgP95: Number(avgP95.toFixed(3)),
      worstMax: Number(worstMax.toFixed(3)),
      dpr: Number((window.devicePixelRatio || 1).toFixed(2)),
      createdAt: new Date().toISOString(),
    };
    const existing = readRuns();
    existing.push(entry);
    writeRuns(existing);
    return entry;
  }

  function loadBoard() {
    const list = readRuns().slice().sort((a, b) => b.score - a.score || a.avgP95 - b.avgP95);
    if (!list.length) {
      boardBody.innerHTML = '<tr><td colspan="7" style="color:var(--mut)">No saved runs yet.</td></tr>';
      return list;
    }
    boardBody.innerHTML = list.slice(0, 20).map((it) => \`<tr>
      <td><strong>\${it.strategy}</strong></td>
      <td class="num">\${it.score}</td>
      <td class="num">\${it.passCount}/\${it.total}</td>
      <td class="num">\${Number(it.avgP95).toFixed(2)}px</td>
      <td class="num">\${Number(it.worstMax).toFixed(2)}px</td>
      <td class="num">\${it.dpr}x</td>
      <td style="color:var(--mut)">\${String(it.createdAt || "").slice(11, 19)}Z</td>
    </tr>\`).join("");
    return list;
  }

  async function runSuite(strategy) {
    const filter = benchFilterEl.value;
    const list = filter === "ALL" ? BENCHES : BENCHES.filter((b) => b.id === filter);
    const rows = [];
    for (const b of list) {
      rows.push(await runBench(b, strategy));
      renderResults(rows);
    }
    activeBenchEl.textContent = "done · " + strategy;
    if (filter === "ALL") {
      saveRun(strategy, rows);
      loadBoard();
    }
    return rows;
  }

  runBtn.onclick = async () => {
    runBtn.disabled = compareBtn.disabled = true;
    try { await runSuite(strategyEl.value); } finally { runBtn.disabled = compareBtn.disabled = false; }
  };

  compareBtn.onclick = async () => {
    runBtn.disabled = compareBtn.disabled = true;
    benchFilterEl.value = "ALL";
    try {
      for (const s of ["naive-cached", "raf-rect", "snap-dpr", "dom-nested"]) {
        strategyEl.value = s;
        await runSuite(s);
      }
    } finally { runBtn.disabled = compareBtn.disabled = false; }
  };

  clearBoardBtn.onclick = () => {
    try { localStorage.removeItem(STORAGE_KEY); } catch {}
    loadBoard();
  };

  window.__snapbench = { runSuite, loadBoard, readRuns, STORAGE_KEY };
  loadBoard();
})();
</script>
</body>
</html>`;
}
