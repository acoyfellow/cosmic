import { compileMetaTags } from '../../cosmic.js';

export function renderDragFilter() {
  const meta = compileMetaTags({
    origin: 'https://cosmic.customer0.dev',
    canonical: 'https://cosmic.customer0.dev/drag-filter',
    title: 'Drag to Filter — Fine Sand 60 FPS Canvas — cosmic',
    description: 'Interactive 60 FPS falling-sand histogram to chronological timeline morph. Drag over 20,000 S&P 500 trading days and watch them fly onto a timeline.',
    ogImage: 'https://cosmic.customer0.dev/realm/og/home.svg',
    org: { name: 'cosmic', url: 'https://cosmic.customer0.dev' },
    site: { name: 'cosmic', url: 'https://cosmic.customer0.dev' },
    breadcrumbs: [
      { name: 'cosmic', url: 'https://cosmic.customer0.dev/' },
      { name: 'Drag to Filter', url: 'https://cosmic.customer0.dev/drag-filter' },
    ],
  });

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
${meta}
<style>
  :root{--bg:#141312;--card:#1b1a18;--stage:#0c0d10;--fg:#faf9f7;--mut:#a29d97;--line:#2c2a27;--brand:#f38020}
  *{box-sizing:border-box}
  html,body{margin:0;min-height:100%;background:var(--bg);color:var(--fg);font-family:-apple-system,BlinkMacSystemFont,"Inter","Segoe UI",sans-serif;-webkit-font-smoothing:antialiased}
  a{color:var(--mut);text-decoration:none}
  a:hover{color:var(--fg)}
  :focus-visible{outline:2px solid var(--brand);outline-offset:2px}
  .shell{max-width:980px;margin:0 auto;padding:18px 18px 28px;display:flex;flex-direction:column;gap:12px}
  .brand-row{display:flex;align-items:center;justify-content:space-between;font-size:12.5px;color:var(--mut)}
  .brand-row a strong{color:var(--fg);font-weight:600}
  .card{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:14px;display:flex;flex-direction:column;gap:12px}
  .head{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}
  .title-wrap{display:flex;align-items:center;gap:10px}
  .icon{width:34px;height:34px;border-radius:9px;background:#24211e;border:1px solid var(--line);display:grid;place-items:center;color:var(--brand);font-size:17px}
  h1{margin:0;font-size:17px;font-weight:600;color:var(--fg);letter-spacing:-.01em}
  .sub{margin:2px 0 0;font-size:12.5px;color:var(--mut)}
  .controls{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
  .seg{display:inline-flex;background:#121110;border:1px solid var(--line);border-radius:8px;padding:2px}
  .seg button{border:0;background:transparent;color:var(--mut);padding:5px 8px;border-radius:6px;font-size:11.5px;min-height:28px}
  .seg button.on{background:#2c2926;color:#fff}
  button{background:#24211e;color:var(--fg);border:1px solid var(--line);border-radius:8px;padding:6px 11px;font:600 12px/1 inherit;cursor:pointer;min-height:34px;transition:background .15s,border-color .15s,opacity .15s}
  button:hover{background:#2e2b27;border-color:#443f3a}
  button.putback{opacity:.35;pointer-events:none}
  button.putback.show{opacity:1;pointer-events:auto;background:var(--fg);color:#141312;border-color:var(--fg)}
  .stage{position:relative;height:min(460px,56vh);min-height:360px;background:var(--stage);border:1px solid var(--line);border-radius:12px;overflow:hidden;touch-action:none;user-select:none}
  canvas{width:100%;height:100%;display:block;cursor:ew-resize}
  .overlay-copy{position:absolute;top:14px;left:18px;pointer-events:none;z-index:2}
  .o-sub{font-size:12.5px;color:#8a857e}
  .o-big{font-size:19px;font-weight:600;color:var(--fg);margin-top:2px;letter-spacing:-.015em}
  .pill{position:absolute;z-index:3;padding:6px 11px;border-radius:8px;background:#1f1d1b;border:1px solid #3a3632;color:var(--fg);font-size:12px;font-weight:600;pointer-events:none;font-variant-numeric:tabular-nums;box-shadow:0 8px 20px rgba(0,0,0,.45);white-space:nowrap;display:none}
  .pill.show{display:block}
  .kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}
  @media(max-width:600px){.kpis{grid-template-columns:repeat(2,1fr)}}
  .kpi{background:#141312;border:1px solid var(--line);border-radius:10px;padding:10px 12px}
  .kpi .l{font-size:11.5px;color:var(--mut);margin-bottom:3px}
  .kpi .v{font-size:18px;font-weight:700;color:var(--fg);letter-spacing:-.02em;font-variant-numeric:tabular-nums}
</style>
</head>
<body>
<main class="shell" id="c-main">
  <div class="brand-row">
    <div><a href="/"><strong>cosmic</strong></a> / drag-filter</div>
    <div><a href="/realm">3D Store (/realm)</a></div>
  </div>

  <div class="card">
    <div class="head">
      <div class="title-wrap">
        <div class="icon">∿</div>
        <div>
          <h1>The S&amp;P 500, day by day</h1>
          <p class="sub">Each grain of sand is one trading day, stacked by the size of its move</p>
        </div>
      </div>
      <div class="controls">
        <div class="seg" role="group" aria-label="Particle count">
          <button data-n="6778">6.7k</button>
          <button data-n="12000" class="on">12k</button>
          <button data-n="20000">20k</button>
        </div>
        <button id="pourBtn">Pour sand</button>
        <button id="demoBtn">Play demo</button>
        <button id="resetBtn" class="putback" disabled>Put back</button>
      </div>
    </div>

    <div class="stage" id="stage">
      <div class="overlay-copy">
        <div class="o-sub" id="oSub">Drag over the pile: you take every day that bad, or worse.</div>
        <div class="o-big" id="oBig">When did days like this happen?</div>
      </div>
      <canvas id="cv"></canvas>
      <div class="pill" id="pill"></div>
    </div>

    <div class="kpis">
      <div class="kpi"><div class="l">Days</div><div class="v" id="kDays">12,000</div></div>
      <div class="kpi"><div class="l">How often</div><div class="v" id="kOften">Every day</div></div>
      <div class="kpi"><div class="l">Average move</div><div class="v" id="kAvg">+0.03%</div></div>
      <div class="kpi"><div class="l" id="kFourthLbl">Years</div><div class="v" id="kFourth">2000–2026</div></div>
    </div>
  </div>
</main>

<script>
(() => {
  const stageEl = document.getElementById('stage');
  const cv = document.getElementById('cv');
  const ctx = cv.getContext('2d', { alpha: false });
  const pill = document.getElementById('pill');
  const oSub = document.getElementById('oSub');
  const oBig = document.getElementById('oBig');
  const kDays = document.getElementById('kDays');
  const kOften = document.getElementById('kOften');
  const kAvg = document.getElementById('kAvg');
  const kFourthLbl = document.getElementById('kFourthLbl');
  const kFourth = document.getElementById('kFourth');
  const resetBtn = document.getElementById('resetBtn');

  const MIN_Y = 2000, MAX_Y = 2026, MIN_P = -4.8, MAX_P = 4.8;
  const BINS = 46, SUB_COLS = 5, TIME_BINS = 130, TIME_SUB = 2;

  let W = 760, H = 430, DPR = 1, needResize = true;
  let padL = 28, padR = 28, padT = 70, padB = 38;
  let N = 12000, curMode = 'falling', curSide = 'left', curThresh = null;
  let pct, yearF, yearI, binI, subI, stackI;
  let x, y, vx, vy, px, py, tx, ty, delay, sel, settled, shade;
  let binTotals = new Int32Array(BINS), maxSubStack = 1;
  let animStart = 0, dragging = false, demoRaf = 0;
  let selBox = { x0: 0, x1: 0, y0: 0, y1: 0, active: false };

  function makeRng(seed) {
    let s = seed | 0;
    return () => {
      s = (s + 0x6D2B79F5) | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function buildData(count) {
    N = count;
    const r = makeRng(20260419 + count);
    const rn = () => Math.sqrt(-2 * Math.log(Math.max(1e-9, r()))) * Math.cos(2 * Math.PI * r());
    pct = new Float32Array(N); yearF = new Float32Array(N); yearI = new Int16Array(N);
    binI = new Uint16Array(N); subI = new Uint8Array(N); stackI = new Uint16Array(N);
    x = new Float32Array(N); y = new Float32Array(N); vx = new Float32Array(N); vy = new Float32Array(N);
    px = new Float32Array(N); py = new Float32Array(N); tx = new Float32Array(N); ty = new Float32Array(N);
    delay = new Float32Array(N); sel = new Uint8Array(N); settled = new Uint8Array(N); shade = new Uint8Array(N);
    binTotals.fill(0);
    const subCounts = new Int32Array(BINS * SUB_COLS);
    for (let i = 0; i < N; i++) {
      const u = i / (N - 1), yf = MIN_Y + u * (MAX_Y - MIN_Y), yr = Math.min(2025, Math.floor(yf));
      let vol = 0.72;
      if (yr === 2001 || yr === 2002) vol = 1.32;
      else if (yr === 2008) vol = 2.15;
      else if (yr === 2009) vol = 1.55;
      else if (yr === 2011) vol = 1.25;
      else if (yr === 2020 && (yf - 2020) < 0.45) vol = 2.3;
      else if (yr === 2022) vol = 1.28;
      let p = 0.03 + rn() * vol * (r() < 0.03 ? 1.8 : 1.0);
      if (p < MIN_P) p = MIN_P + r() * 0.12;
      if (p > MAX_P) p = MAX_P - r() * 0.12;
      const b = Math.max(0, Math.min(BINS - 1, Math.floor(((p - MIN_P) / (MAX_P - MIN_P)) * BINS)));
      const c = binTotals[b]++, sc = c % SUB_COLS, row = (c / SUB_COLS) | 0;
      subCounts[b * SUB_COLS + sc] = row + 1;
      pct[i] = p; yearF[i] = yf; yearI[i] = yr; binI[i] = b; subI[i] = sc; stackI[i] = row; shade[i] = (r() * 3) | 0;
    }
    maxSubStack = 1;
    for (let k = 0; k < subCounts.length; k++) if (subCounts[k] > maxSubStack) maxSubStack = subCounts[k];
  }

  function xForPct(p) { return padL + ((p - MIN_P) / (MAX_P - MIN_P)) * (W - padL - padR); }
  function pctForX(cx) { return MIN_P + Math.max(0, Math.min(1, (cx - padL) / (W - padL - padR))) * (MAX_P - MIN_P); }
  function xForYear(yf) { return padL + ((yf - MIN_Y) / (MAX_Y - MIN_Y)) * (W - padL - padR); }

  function layoutPile(miniBottom) {
    const axisY = H - padB, timeAxisY = Math.round(H * 0.56);
    const binW = (W - padL - padR) / BINS, subStep = Math.max(1, binW - 2) / SUB_COLS;
    const maxH = miniBottom ? Math.max(44, Math.min(92, (axisY - timeAxisY) - 36)) : Math.max(120, axisY - padT - 14);
    const rowStep = Math.min(3.0, maxH / Math.max(1, maxSubStack));
    for (let i = 0; i < N; i++) {
      px[i] = Math.round(padL + binI[i] * binW + 1 + subI[i] * subStep);
      py[i] = Math.round(axisY - 3 - stackI[i] * rowStep);
    }
  }

  function layoutTimeline() {
    const timeAxisY = Math.round(H * 0.56), colW = (W - padL - padR) / TIME_BINS, subStep = Math.max(1.2, (colW - 1) / TIME_SUB);
    const tCounts = new Int32Array(TIME_BINS);
    let maxT = 1;
    for (let i = 0; i < N; i++) {
      if (!sel[i]) continue;
      const tb = Math.max(0, Math.min(TIME_BINS - 1, Math.floor(((yearF[i] - MIN_Y) / (MAX_Y - MIN_Y)) * TIME_BINS)));
      const c = ++tCounts[tb]; if (c > maxT) maxT = c;
    }
    const maxH = Math.max(70, timeAxisY - padT - 12), rowStep = Math.min(3.0, maxH / Math.max(1, Math.ceil(maxT / TIME_SUB)));
    tCounts.fill(0);
    for (let i = 0; i < N; i++) {
      if (!sel[i]) continue;
      const tb = Math.max(0, Math.min(TIME_BINS - 1, Math.floor(((yearF[i] - MIN_Y) / (MAX_Y - MIN_Y)) * TIME_BINS)));
      const c = tCounts[tb]++, sc = c % TIME_SUB, row = (c / TIME_SUB) | 0;
      tx[i] = Math.round(padL + tb * colW + sc * subStep);
      ty[i] = Math.round(timeAxisY - 4 - row * rowStep);
    }
  }

  function startPour(count) {
    if (demoRaf) { cancelAnimationFrame(demoRaf); demoRaf = 0; }
    buildData(count); layoutPile(false);
    curMode = 'falling'; curThresh = null; selBox.active = false;
    pill.classList.remove('show'); resetBtn.classList.remove('show'); resetBtn.disabled = true;
    kDays.textContent = N.toLocaleString('en-US'); kOften.textContent = 'Every day'; kAvg.textContent = '+0.03%';
    kFourthLbl.textContent = 'Years'; kFourth.textContent = '2000–2026';
    oSub.textContent = 'Drag over the pile: you take every day that bad, or worse.';
    oBig.textContent = 'When did days like this happen?';
    const r = makeRng(9911 + count);
    for (let i = 0; i < N; i++) {
      sel[i] = 0; settled[i] = 0;
      x[i] = px[i] + (r() - 0.5) * 44;
      y[i] = -10 - r() * (H * 0.95) - stackI[i] * 1.1;
      vx[i] = (r() - 0.5) * 18; vy[i] = 40 + r() * 140;
      delay[i] = (stackI[i] / Math.max(1, maxSubStack)) * 380 + r() * 120;
    }
    animStart = performance.now();
  }

  function updateSelection(thresh, side) {
    curThresh = thresh; curSide = side;
    let count = 0, sum = 0, minY = H - padB;
    const byYear = Object.create(null);
    for (let i = 0; i < N; i++) {
      const s = side === 'left' ? (pct[i] <= thresh ? 1 : 0) : (pct[i] >= thresh ? 1 : 0);
      sel[i] = s;
      if (s) { count++; sum += pct[i]; byYear[yearI[i]] = (byYear[yearI[i]] || 0) + 1; if (py[i] < minY) minY = py[i]; }
    }
    const txPx = xForPct(thresh), axisY = H - padB;
    selBox.active = count > 0;
    selBox.x0 = side === 'left' ? padL : txPx;
    selBox.x1 = side === 'left' ? txPx : W - padR;
    selBox.y0 = Math.max(padT + 4, minY - 10);
    selBox.y1 = axisY;
    const fmt = v => v.toLocaleString('en-US'), sign = thresh > 0 ? '+' : '';
    pill.textContent = (side === 'left' ? 'Worse than ' : 'Better than ') + sign + thresh.toFixed(1) + '% · ' + fmt(count) + ' days';
    pill.style.left = Math.max(14, Math.min(W - 230, (selBox.x0 + selBox.x1) * 0.5 - 95)) + 'px';
    pill.style.top = Math.max(12, selBox.y0 - 38) + 'px';
    pill.classList.add('show');
    kDays.textContent = fmt(count);
    if (count === 0) { kOften.textContent = 'Never'; kAvg.textContent = '—'; kFourth.textContent = '—'; }
    else {
      const ratio = Math.max(1, Math.round(N / count));
      kOften.textContent = ratio <= 1 ? 'Every day' : '1 in ' + fmt(ratio);
      const avg = sum / count; kAvg.textContent = (avg >= 0 ? '+' : '') + avg.toFixed(2) + '%';
      let topY = 2008, topC = 0; for (const yr in byYear) if (byYear[yr] > topC) { topC = byYear[yr]; topY = yr; }
      kFourthLbl.textContent = side === 'left' ? 'Worst year' : 'Best year';
      kFourth.textContent = topY + ': ' + topC + ' days';
    }
    return count;
  }

  function releaseToTimeline() {
    if (curThresh === null) { putBack(); return; }
    const count = updateSelection(curThresh, curSide);
    if (count === 0) { putBack(); return; }
    selBox.active = false; pill.classList.remove('show'); resetBtn.classList.add('show'); resetBtn.disabled = false;
    layoutPile(true); layoutTimeline();
    curMode = 'timeline'; animStart = performance.now();
    for (let i = 0; i < N; i++) delay[i] = sel[i] ? ((px[i] - padL) / Math.max(1, W - padL - padR)) * 180 : 0;
    const perYear = Math.max(1, Math.round(count / (MAX_Y - MIN_Y)));
    oSub.textContent = 'When did the market ' + (curSide === 'left' ? 'fall more than ' : 'gain more than ') + Math.abs(curThresh).toFixed(1) + '% in a day?';
    oBig.textContent = 'These happen every year, about ' + perYear + ' times';
  }

  function putBack() {
    if (demoRaf) { cancelAnimationFrame(demoRaf); demoRaf = 0; }
    layoutPile(false); curMode = 'pile'; curThresh = null;
    selBox.active = false; pill.classList.remove('show'); resetBtn.classList.remove('show'); resetBtn.disabled = true;
    animStart = performance.now();
    for (let i = 0; i < N; i++) { sel[i] = 0; settled[i] = 1; delay[i] = (i / N) * 100; }
    kDays.textContent = N.toLocaleString('en-US'); kOften.textContent = 'Every day'; kAvg.textContent = '+0.03%';
    kFourthLbl.textContent = 'Years'; kFourth.textContent = '2000–2026';
    oSub.textContent = 'Drag over the pile: you take every day that bad, or worse.';
    oBig.textContent = 'When did days like this happen?';
  }

  document.querySelectorAll('.seg button').forEach(b => b.addEventListener('click', () => {
    document.querySelectorAll('.seg button').forEach(x => x.classList.remove('on'));
    b.classList.add('on');
    startPour(Number(b.dataset.n));
  }));
  document.getElementById('pourBtn').addEventListener('click', () => startPour(N));
  resetBtn.addEventListener('click', putBack);
  document.getElementById('demoBtn').addEventListener('click', () => {
    if (demoRaf) { cancelAnimationFrame(demoRaf); demoRaf = 0; }
    layoutPile(false);
    for (let i = 0; i < N; i++) { x[i] = px[i]; y[i] = py[i]; vx[i] = 0; vy[i] = 0; settled[i] = 1; sel[i] = 0; }
    curMode = 'dragging'; curSide = 'left';
    const t0 = performance.now();
    function step(now) {
      const u = Math.min(1, (now - t0) / 1450);
      updateSelection(-3.4 + (1 - Math.pow(1 - u, 3)) * 2.6, 'left');
      if (u < 1) demoRaf = requestAnimationFrame(step);
      else { demoRaf = 0; releaseToTimeline(); }
    }
    demoRaf = requestAnimationFrame(step);
  });

  function pointerX(e) { return e.clientX - cv.getBoundingClientRect().left; }
  cv.addEventListener('pointerdown', e => {
    if (demoRaf) { cancelAnimationFrame(demoRaf); demoRaf = 0; }
    dragging = true; cv.setPointerCapture(e.pointerId);
    if (curMode === 'timeline') layoutPile(false);
    for (let i = 0; i < N; i++) settled[i] = 1;
    const p = pctForX(pointerX(e));
    curSide = p <= 0 ? 'left' : 'right'; curMode = 'dragging';
    updateSelection(p, curSide);
  });
  cv.addEventListener('pointermove', e => { if (dragging) updateSelection(pctForX(pointerX(e)), curSide); });
  cv.addEventListener('pointerup', () => { if (dragging) { dragging = false; releaseToTimeline(); } });
  cv.addEventListener('pointercancel', () => { if (dragging) { dragging = false; releaseToTimeline(); } });

  new ResizeObserver(() => { needResize = true; }).observe(stageEl);
  buildData(12000);
  let last = performance.now();

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.033, (now - last) / 1000); last = now;
    if (needResize) {
      needResize = false;
      const r = stageEl.getBoundingClientRect();
      W = Math.max(320, Math.round(r.width)); H = Math.max(340, Math.round(r.height));
      DPR = Math.min(2, window.devicePixelRatio || 1);
      cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
      if (curMode === 'falling' && animStart === 0) startPour(N);
      else {
        layoutPile(curMode === 'timeline');
        if (curMode === 'timeline') layoutTimeline();
        for (let i = 0; i < N; i++) { const u = curMode === 'timeline' && sel[i]; x[i] = u ? tx[i] : px[i]; y[i] = u ? ty[i] : py[i]; vx[i] = 0; vy[i] = 0; }
      }
    }

    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.fillStyle = '#0c0d10'; ctx.fillRect(0, 0, W, H);
    const axisY = H - padB, elapsed = now - animStart;

    if (curMode === 'timeline') {
      const timeAxisY = Math.round(H * 0.56);
      ctx.strokeStyle = '#23262e'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(padL, timeAxisY); ctx.lineTo(W - padR, timeAxisY); ctx.stroke();
      ctx.fillStyle = '#7c7771'; ctx.font = '500 11px -apple-system,BlinkMacSystemFont,sans-serif'; ctx.textAlign = 'center';
      for (let yr = 2000; yr <= 2025; yr += 5) ctx.fillText(String(yr), xForYear(yr), timeAxisY + 18);
    }

    ctx.strokeStyle = '#1d2027'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(padL, axisY); ctx.lineTo(W - padR, axisY); ctx.stroke();
    ctx.fillStyle = '#7c7771'; ctx.font = '500 11px -apple-system,BlinkMacSystemFont,sans-serif'; ctx.textAlign = 'center';
    for (const p of [-4, -2, 0, 2, 4]) ctx.fillText((p > 0 ? '+' : '') + p + '%', xForPct(p), axisY + 18);

    const s = N >= 18000 ? 1.5 : 1.75, stiff = 145, damp = 18;
    if (curMode === 'falling') {
      let any = false;
      for (let i = 0; i < N; i++) {
        if (settled[i]) continue;
        if (elapsed < delay[i]) { any = true; continue; }
        vy[i] += 1650 * dt; x[i] += (px[i] - x[i]) * Math.min(1, dt * 8.5); y[i] += vy[i] * dt;
        if (y[i] >= py[i]) { y[i] = py[i]; x[i] = px[i]; vx[i] = 0; vy[i] = 0; settled[i] = 1; } else any = true;
      }
      if (!any) curMode = 'pile';
    } else {
      for (let i = 0; i < N; i++) {
        const u = curMode === 'timeline' && sel[i], gx = u ? tx[i] : px[i], gy = u ? ty[i] : py[i];
        const dx = gx - x[i], dy = gy - y[i];
        if (Math.abs(dx) > 0.12 || Math.abs(dy) > 0.12 || Math.abs(vx[i]) > 0.12 || Math.abs(vy[i]) > 0.12) {
          if (elapsed >= delay[i]) { vx[i] += (dx * stiff - vx[i] * damp) * dt; vy[i] += (dy * stiff - vy[i] * damp) * dt; x[i] += vx[i] * dt; y[i] += vy[i] * dt; }
        } else { x[i] = gx; y[i] = gy; vx[i] = 0; vy[i] = 0; }
      }
    }

    const basePal = curMode === 'timeline' ? ['#3b404c', '#4a505e', '#585f6f'] : ['#5e6573', '#7a8291', '#9ba3b2'];
    for (let t = 0; t < 3; t++) {
      ctx.fillStyle = basePal[t]; ctx.beginPath();
      for (let i = 0; i < N; i++) {
        if (sel[i] && (curMode === 'dragging' || curMode === 'timeline')) continue;
        if (shade[i] !== t || y[i] < -4) continue;
        ctx.rect(x[i] | 0, y[i] | 0, s, s);
      }
      ctx.fill();
    }
    if (curMode === 'falling') {
      ctx.fillStyle = '#e5e9f0'; ctx.beginPath();
      for (let i = 0; i < N; i++) if (!settled[i] && y[i] >= -4) ctx.rect(x[i] | 0, y[i] | 0, s, s);
      ctx.fill();
    }
    if (curMode === 'dragging' || curMode === 'timeline') {
      const hotPal = curSide === 'left' ? ['#ff4d57', '#ff7b82', '#ffd1d4'] : ['#1fc47a', '#57e3a1', '#c7fae0'];
      for (let t = 0; t < 3; t++) {
        ctx.fillStyle = hotPal[t]; ctx.beginPath();
        for (let i = 0; i < N; i++) if (sel[i] && shade[i] === t) ctx.rect(x[i] | 0, y[i] | 0, s, s);
        ctx.fill();
      }
    }
    if (curMode === 'dragging' && selBox.active) {
      const x0 = Math.round(selBox.x0) + 0.5, x1 = Math.round(selBox.x1) + 0.5, y0 = Math.round(selBox.y0) + 0.5, y1 = Math.round(selBox.y1) + 0.5;
      ctx.save();
      ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 1; ctx.setLineDash([4, 4]);
      ctx.strokeRect(x0, y0, Math.max(1, x1 - x0), Math.max(1, y1 - y0)); ctx.setLineDash([]);
      const c = 10; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.75; ctx.beginPath();
      ctx.moveTo(x0, y0 + c); ctx.lineTo(x0, y0); ctx.lineTo(x0 + c, y0);
      ctx.moveTo(x1 - c, y0); ctx.lineTo(x1, y0); ctx.lineTo(x1, y0 + c);
      ctx.moveTo(x0, y1 - c); ctx.lineTo(x0, y1); ctx.lineTo(x0 + c, y1);
      ctx.moveTo(x1 - c, y1); ctx.lineTo(x1, y1); ctx.lineTo(x1, y1 - c);
      ctx.stroke(); ctx.restore();
    }
  }
  requestAnimationFrame(frame);
})();
</script>
</body>
</html>`;
}
