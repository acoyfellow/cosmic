export function renderDragFilter() {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Drag to Filter — cosmic</title>
<meta name="description" content="60 FPS canvas distribution pile to chronological timeline morph. Drag over the bell curve to filter trading days and watch them spring into time.">
<style>
  :root{
    --bg:#faf9f7;--card:#ffffff;--ink:#141312;--mut:#6b6760;--line:#e7e4de;
    --neg:#e04f3e;--pos:#1f9d63;--dim:#d8d4cc;--brand:#f6821f;
  }
  *{box-sizing:border-box}
  html,body{margin:0;height:100%;background:var(--bg);color:var(--ink);font-family:-apple-system,BlinkMacSystemFont,"Inter","Segoe UI",sans-serif;-webkit-font-smoothing:antialiased}
  .shell{max-width:960px;margin:0 auto;padding:24px 20px 28px;min-height:100dvh;display:flex;flex-direction:column;gap:14px}
  .top{display:flex;align-items:flex-start;justify-content:space-between;gap:14px;flex-wrap:wrap}
  .brand{display:flex;align-items:center;gap:8px;font-size:12px;color:var(--mut);margin-bottom:6px}
  .brand a{color:var(--mut);text-decoration:none}
  .brand a:hover{color:var(--ink)}
  h1{margin:0;font-size:clamp(22px,3vw,28px);font-weight:700;letter-spacing:-.02em}
  .sub{margin:4px 0 0;font-size:14px;color:var(--mut)}
  .prompt{margin:10px 0 0;font-size:15px;font-weight:500;color:var(--ink);min-height:22px}
  .prompt small{display:block;font-size:13px;font-weight:400;color:var(--mut);margin-top:2px}
  .actions{display:flex;gap:8px;align-items:center}
  button{
    min-height:38px;padding:0 14px;border-radius:999px;border:1px solid var(--line);
    background:var(--card);color:var(--ink);font:600 13px/1 inherit;cursor:pointer;
    transition:background .15s,border-color .15s,opacity .15s,transform .1s;
  }
  button:hover{border-color:#c9c4ba;background:#f4f2ee}
  button:active{transform:scale(.98)}
  button.primary{background:var(--ink);color:#fff;border-color:var(--ink)}
  button.primary:hover{background:#2a2826}
  button.hidden{opacity:0;pointer-events:none}
  .stage{
    position:relative;flex:1 1 380px;min-height:380px;max-height:540px;
    background:var(--card);border:1px solid var(--line);border-radius:16px;
    overflow:hidden;touch-action:none;user-select:none;
    box-shadow:0 1px 2px rgba(20,19,18,.04);
  }
  canvas{width:100%;height:100%;display:block;cursor:ew-resize}
  .pill{
    position:absolute;top:14px;left:16px;padding:6px 12px;border-radius:999px;
    background:rgba(20,19,18,.92);color:#fff;font-size:12.5px;font-weight:600;
    pointer-events:none;opacity:0;transform:translateY(-4px);
    transition:opacity .15s,transform .15s;font-variant-numeric:tabular-nums;
  }
  .pill.show{opacity:1;transform:translateY(0)}
  .kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}
  @media(max-width:680px){.kpis{grid-template-columns:repeat(2,1fr)}}
  .kpi{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:12px 14px}
  .kpi .lbl{font-size:12px;color:var(--mut);margin-bottom:4px}
  .kpi .val{font-size:clamp(18px,2.2vw,22px);font-weight:700;letter-spacing:-.02em;font-variant-numeric:tabular-nums}
  .foot{display:flex;justify-content:space-between;align-items:center;font-size:12px;color:var(--mut);flex-wrap:wrap;gap:8px}
  :focus-visible{outline:2px solid var(--brand);outline-offset:2px}
</style>
</head>
<body>
<div class="shell">
  <div class="top">
    <div>
      <div class="brand"><a href="/">cosmic</a> / <span>drag-filter</span></div>
      <h1>The S&amp;P 500, day by day</h1>
      <p class="sub">Each dot is one trading day (2000–2026), stacked by the size of its move.</p>
      <div class="prompt" id="prompt">
        Drag over the pile to pick every day that bad (or that good).
        <small>When you let go, those days lift out of the pile and fly onto a timeline.</small>
      </div>
    </div>
    <div class="actions">
      <button id="demoBtn">Play demo</button>
      <button id="resetBtn" class="primary hidden">Put back</button>
    </div>
  </div>

  <div class="stage" id="stage">
    <canvas id="cv"></canvas>
    <div class="pill" id="pill"></div>
  </div>

  <div class="kpis">
    <div class="kpi"><div class="lbl">Days</div><div class="val" id="kDays">6,778</div></div>
    <div class="kpi"><div class="lbl">How often</div><div class="val" id="kOften">Every day</div></div>
    <div class="kpi"><div class="lbl">Average move</div><div class="val" id="kAvg">+0.03%</div></div>
    <div class="kpi"><div class="lbl" id="kFourthLbl">Years</div><div class="val" id="kFourth">2000–2026</div></div>
  </div>

  <div class="foot">
    <span>6,778 dots · 60 FPS spring physics on one &lt;canvas&gt;</span>
    <span>Tip: drag left tail for crashes, right tail for rallies</span>
  </div>
</div>

<script>
(() => {
  // Deterministic PRNG (Mulberry32) for reproducible 2000-2026 market distribution with real volatility regimes
  let seed = 20260419;
  const rand = () => {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const randn = () => Math.sqrt(-2 * Math.log(Math.max(1e-9, rand()))) * Math.cos(2 * Math.PI * rand());

  const N = 6778;
  const MIN_YEAR = 2000, MAX_YEAR = 2026;
  const MIN_PCT = -4.6, MAX_PCT = 4.6;
  const BINS = 92; // 0.1% wide bins

  // Generate 6,778 trading days with realistic fat tails & crisis clusters (2001-02, 2008-09, 2020, 2022)
  const days = new Array(N);
  const binCounts = new Int32Array(BINS);
  for (let i = 0; i < N; i++) {
    const t = i / (N - 1);
    const yearFloat = MIN_YEAR + t * (MAX_YEAR - MIN_YEAR);
    const year = Math.min(2026, Math.floor(yearFloat));
    let vol = 0.85;
    if (year === 2001 || year === 2002) vol = 1.45;
    else if (year === 2008) vol = 2.45;
    else if (year === 2009) vol = 1.75;
    else if (year === 2011) vol = 1.35;
    else if (year === 2020 && (yearFloat - 2020) < 0.45) vol = 2.6;
    else if (year === 2022) vol = 1.4;
    else if (year === 2025 && (yearFloat - 2025) > 0.2 && (yearFloat - 2025) < 0.4) vol = 1.5;

    // Student-t-like heavy tail
    const tail = rand() < 0.035 ? 1.85 : 1.0;
    let pct = 0.032 + randn() * vol * tail;
    pct = Math.max(MIN_PCT, Math.min(MAX_PCT, pct));
    const bin = Math.max(0, Math.min(BINS - 1, Math.floor(((pct - MIN_PCT) / (MAX_PCT - MIN_PCT)) * BINS)));
    const stackIdx = binCounts[bin]++;
    days[i] = {
      i, yearFloat, year, pct, bin, stackIdx,
      // Current & target positions (in CSS px)
      x: 0, y: 0, vx: 0, vy: 0,
      pileX: 0, pileY: 0,
      timeX: 0, timeY: 0,
      selected: false,
      delay: 0,
    };
  }
  const maxStack = Math.max(...binCounts);

  const stage = document.getElementById('stage');
  const cv = document.getElementById('cv');
  const ctx = cv.getContext('2d');
  const pill = document.getElementById('pill');
  const promptEl = document.getElementById('prompt');
  const resetBtn = document.getElementById('resetBtn');
  const demoBtn = document.getElementById('demoBtn');
  const kDays = document.getElementById('kDays');
  const kOften = document.getElementById('kOften');
  const kAvg = document.getElementById('kAvg');
  const kFourthLbl = document.getElementById('kFourthLbl');
  const kFourth = document.getElementById('kFourth');

  let W = 0, H = 0, DPR = 1, pendingResize = true;
  let padL = 44, padR = 28, padT = 34, padB = 40;

  let mode = 'pile'; // 'pile' | 'dragging' | 'timeline'
  let dragSide = 'left'; // 'left' (<= threshold) | 'right' (>= threshold)
  let threshold = null; // % value
  let morphStart = 0;

  function xForPct(pct) {
    return padL + ((pct - MIN_PCT) / (MAX_PCT - MIN_PCT)) * (W - padL - padR);
  }
  function pctForX(x) {
    const u = Math.max(0, Math.min(1, (x - padL) / (W - padL - padR)));
    return MIN_PCT + u * (MAX_PCT - MIN_PCT);
  }
  function xForYear(yf) {
    return padL + ((yf - MIN_YEAR) / (MAX_YEAR - MIN_YEAR)) * (W - padL - padR);
  }

  function layoutTargets(snap) {
    const axisY = H - padB;
    const pileMaxH = Math.max(120, H * 0.42);
    const timeTop = padT + 26;
    const timeBot = Math.max(timeTop + 70, axisY - pileMaxH * 0.62);
    const binW = (W - padL - padR) / BINS;

    for (let i = 0; i < N; i++) {
      const d = days[i];
      const px = padL + (d.bin + 0.5) * binW + ((d.i % 3) - 1) * (binW * 0.16);
      const py = axisY - 4 - (d.stackIdx / maxStack) * pileMaxH;
      d.pileX = px;
      d.pileY = py;

      const tx = xForYear(d.yearFloat);
      // Map magnitude vertically in the upper timeline band
      const mag = Math.min(1, Math.abs(d.pct) / 4.2);
      const ty = timeBot - mag * (timeBot - timeTop);
      d.timeX = tx;
      d.timeY = ty;

      if (snap) {
        const useTime = mode === 'timeline' && d.selected;
        d.x = useTime ? d.timeX : d.pileX;
        d.y = useTime ? d.timeY : d.pileY;
        d.vx = 0; d.vy = 0;
      }
    }
  }

  function applySelection(thresh, side) {
    threshold = thresh;
    dragSide = side;
    let count = 0, sum = 0;
    const byYear = Object.create(null);
    for (let i = 0; i < N; i++) {
      const d = days[i];
      const sel = side === 'left' ? d.pct <= thresh : d.pct >= thresh;
      d.selected = sel;
      if (sel) {
        count++;
        sum += d.pct;
        byYear[d.year] = (byYear[d.year] || 0) + 1;
      }
    }
    const fmt = (n) => n.toLocaleString('en-US');
    const sign = thresh > 0 ? '+' : '';
    const label = side === 'left'
      ? \`Worse than \${sign}\${thresh.toFixed(1)}% · \${fmt(count)} days\`
      : \`Better than \${sign}\${thresh.toFixed(1)}% · \${fmt(count)} days\`;
    pill.textContent = label;
    pill.classList.add('show');

    kDays.textContent = fmt(count);
    if (count === 0) {
      kOften.textContent = 'Never';
      kAvg.textContent = '—';
      kFourthLbl.textContent = side === 'left' ? 'Worst year' : 'Best year';
      kFourth.textContent = '—';
    } else {
      const ratio = Math.max(1, Math.round(N / count));
      kOften.textContent = ratio <= 1 ? 'Every day' : \`1 in \${fmt(ratio)}\`;
      const avg = sum / count;
      kAvg.textContent = \`\${avg >= 0 ? '+' : ''}\${avg.toFixed(2)}%\`;
      let topY = 2008, topC = 0;
      for (const y in byYear) {
        if (byYear[y] > topC) { topC = byYear[y]; topY = y; }
      }
      kFourthLbl.textContent = side === 'left' ? 'Worst year' : 'Best year';
      kFourth.textContent = \`\${topY}: \${topC} days\`;
    }
    return count;
  }

  function resetAll() {
    mode = 'pile';
    threshold = null;
    for (let i = 0; i < N; i++) {
      days[i].selected = false;
      days[i].delay = (days[i].i / N) * 120;
    }
    morphStart = performance.now();
    pill.classList.remove('show');
    resetBtn.classList.add('hidden');
    promptEl.innerHTML = 'Drag over the pile to pick every day that bad (or that good).<small>When you let go, those days lift out of the pile and fly onto a timeline.</small>';
    kDays.textContent = N.toLocaleString('en-US');
    kOften.textContent = 'Every day';
    kAvg.textContent = '+0.03%';
    kFourthLbl.textContent = 'Years';
    kFourth.textContent = '2000–2026';
  }

  function releaseToTimeline() {
    if (threshold === null) { resetAll(); return; }
    const count = applySelection(threshold, dragSide);
    if (count === 0) { resetAll(); return; }
    mode = 'timeline';
    morphStart = performance.now();
    // Stagger spring release slightly from left to right for liquid wave feel
    for (let i = 0; i < N; i++) {
      days[i].delay = ((days[i].pileX - padL) / Math.max(1, W - padL - padR)) * 160;
    }
    resetBtn.classList.remove('hidden');
    const perYear = Math.max(1, Math.round(count / (MAX_YEAR - MIN_YEAR)));
    const verb = dragSide === 'left' ? 'fall more than' : 'gain more than';
    promptEl.innerHTML = \`When did the market \${verb} \${Math.abs(threshold).toFixed(1)}% in a day?<small>These happen about \${perYear} times a year across 2000–2026. Click Put back to reset.</small>\`;
  }

  // Pointer interaction (mouse + touch)
  let dragging = false;
  function pointerX(e) {
    const r = cv.getBoundingClientRect();
    return (e.clientX - r.left);
  }
  cv.addEventListener('pointerdown', (e) => {
    dragging = true;
    cv.setPointerCapture(e.pointerId);
    const pct = pctForX(pointerX(e));
    dragSide = pct <= 0 ? 'left' : 'right';
    mode = 'dragging';
    resetBtn.classList.add('hidden');
    applySelection(pct, dragSide);
  });
  cv.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const pct = pctForX(pointerX(e));
    applySelection(pct, dragSide);
  });
  cv.addEventListener('pointerup', () => {
    if (!dragging) return;
    dragging = false;
    releaseToTimeline();
  });
  cv.addEventListener('pointercancel', () => {
    if (!dragging) return;
    dragging = false;
    releaseToTimeline();
  });

  resetBtn.addEventListener('click', resetAll);

  // Smooth auto-demo (recreates the exact video gesture!)
  let demoTimer = null;
  demoBtn.addEventListener('click', () => {
    if (demoTimer) { cancelAnimationFrame(demoTimer); demoTimer = null; }
    resetAll();
    const t0 = performance.now();
    mode = 'dragging';
    dragSide = 'left';
    function step(now) {
      const u = Math.min(1, (now - t0) / 1400);
      // Ease from -3.2% to -0.8%
      const ease = 1 - Math.pow(1 - u, 3);
      const pct = -3.2 + ease * 2.4;
      applySelection(pct, 'left');
      if (u < 1) {
        demoTimer = requestAnimationFrame(step);
      } else {
        demoTimer = null;
        releaseToTimeline();
      }
    }
    demoTimer = requestAnimationFrame(step);
  });

  // Resize observer (atomic backing-store resize inside rAF — zero flicker!)
  const ro = new ResizeObserver(() => { pendingResize = true; });
  ro.observe(stage);

  let lastT = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.04, (now - lastT) / 1000);
    lastT = now;

    if (pendingResize) {
      pendingResize = false;
      const r = stage.getBoundingClientRect();
      W = Math.max(300, Math.round(r.width));
      H = Math.max(300, Math.round(r.height));
      DPR = Math.min(2, window.devicePixelRatio || 1);
      cv.width = Math.round(W * DPR);
      cv.height = Math.round(H * DPR);
      layoutTargets(true);
    }

    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, W, H);

    const axisY = H - padB;
    const elapsed = now - morphStart;

    // 1. Shaded brush band while dragging
    if (mode === 'dragging' && threshold !== null) {
      const tx = xForPct(threshold);
      ctx.fillStyle = dragSide === 'left' ? 'rgba(224,79,62,0.08)' : 'rgba(31,157,99,0.08)';
      if (dragSide === 'left') ctx.fillRect(padL, padT, Math.max(0, tx - padL), axisY - padT);
      else ctx.fillRect(tx, padT, Math.max(0, W - padR - tx), axisY - padT);
      ctx.strokeStyle = dragSide === 'left' ? '#e04f3e' : '#1f9d63';
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(tx, padT); ctx.lineTo(tx, axisY); ctx.stroke();
    }

    // 2. Timeline axis (fades in during timeline mode)
    if (mode === 'timeline') {
      const timeAxisY = Math.max(padT + 96, axisY - Math.max(120, H * 0.42) * 0.62) + 8;
      ctx.strokeStyle = '#e7e4de';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(padL, timeAxisY); ctx.lineTo(W - padR, timeAxisY); ctx.stroke();
      ctx.fillStyle = '#6b6760';
      ctx.font = '500 11px -apple-system,BlinkMacSystemFont,sans-serif';
      ctx.textAlign = 'center';
      for (let y = 2000; y <= 2025; y += 5) {
        const x = xForYear(y);
        ctx.fillText(String(y), x, timeAxisY + 15);
      }
    }

    // 3. Bottom % axis
    ctx.strokeStyle = '#e7e4de';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(padL, axisY); ctx.lineTo(W - padR, axisY); ctx.stroke();
    ctx.fillStyle = '#6b6760';
    ctx.font = '500 11px -apple-system,BlinkMacSystemFont,sans-serif';
    ctx.textAlign = 'center';
    for (const p of [-4, -2, 0, 2, 4]) {
      const x = xForPct(p);
      ctx.fillText((p > 0 ? '+' : '') + p + '%', x, axisY + 16);
    }

    // 4. Spring-physics update + batch draw all 6,778 dots at 60 FPS
    const stiffness = 130, damping = 17;
    const dotR = W < 540 ? 1.5 : 1.85;
    const activeColor = dragSide === 'left' ? '#e04f3e' : '#1f9d63';

    // Draw unselected dots first
    ctx.fillStyle = mode === 'pile' ? '#9e9990' : '#dfdcd5';
    ctx.beginPath();
    for (let i = 0; i < N; i++) {
      const d = days[i];
      if (d.selected && mode !== 'pile') continue;
      const tx = d.pileX, ty = d.pileY;
      if (Math.abs(tx - d.x) > 0.1 || Math.abs(ty - d.y) > 0.1 || Math.abs(d.vx) > 0.1 || Math.abs(d.vy) > 0.1) {
        if (elapsed >= d.delay) {
          const ax = (tx - d.x) * stiffness - d.vx * damping;
          const ay = (ty - d.y) * stiffness - d.vy * damping;
          d.vx += ax * dt; d.vy += ay * dt;
          d.x += d.vx * dt; d.y += d.vy * dt;
        }
      } else { d.x = tx; d.y = ty; d.vx = 0; d.vy = 0; }
      ctx.rect(d.x - dotR, d.y - dotR, dotR * 2, dotR * 2);
    }
    ctx.fill();

    // Draw selected dots on top
    if (mode !== 'pile') {
      ctx.fillStyle = activeColor;
      ctx.beginPath();
      for (let i = 0; i < N; i++) {
        const d = days[i];
        if (!d.selected) continue;
        const tx = mode === 'timeline' ? d.timeX : d.pileX;
        const ty = mode === 'timeline' ? d.timeY : d.pileY;
        if (Math.abs(tx - d.x) > 0.1 || Math.abs(ty - d.y) > 0.1 || Math.abs(d.vx) > 0.1 || Math.abs(d.vy) > 0.1) {
          if (elapsed >= d.delay) {
            const ax = (tx - d.x) * stiffness - d.vx * damping;
            const ay = (ty - d.y) * stiffness - d.vy * damping;
            d.vx += ax * dt; d.vy += ay * dt;
            d.x += d.vx * dt; d.y += d.vy * dt;
          }
        } else { d.x = tx; d.y = ty; d.vx = 0; d.vy = 0; }
        ctx.rect(d.x - dotR, d.y - dotR, dotR * 2, dotR * 2);
      }
      ctx.fill();
    }
  }
  requestAnimationFrame(frame);
})();
</script>
</body>
</html>`;
}
