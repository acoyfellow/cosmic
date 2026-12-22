import { compileMetaTags } from '../../cosmic.js';

export function renderCosm() {
  const meta = compileMetaTags({
    origin: 'https://cosmic.customer0.dev',
    canonical: 'https://cosmic.customer0.dev/cosm',
    title: 'COSM — Agent-Native Wire Format Benchmark — cosmic',
    description: 'Measured on claude-sonnet-5-6 and claude-opus-5-6: COSM compiles losslessly to Cosmic JSON with 8.2x fewer tokens than HTML, 1.66x fewer than JSON, and 11% first-paint streaming.',
    ogImage: 'https://cosmic.customer0.dev/realm/og/home.svg',
    org: { name: 'cosmic', url: 'https://cosmic.customer0.dev' },
    site: { name: 'cosmic', url: 'https://cosmic.customer0.dev' },
    breadcrumbs: [
      { name: 'cosmic', url: 'https://cosmic.customer0.dev/' },
      { name: 'COSM Wire Benchmark', url: 'https://cosmic.customer0.dev/cosm' },
    ],
  });

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
${meta}
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Google+Sans+Code:wght@400;500;600&family=Google+Sans+Flex:wght@400;500;600;700&display=swap" rel="stylesheet">
<style>
  :root{--bg:#141312;--card:#1b1a18;--panel:#0e0d0c;--fg:#faf9f7;--mut:#b5b0a9;--line:#2c2a27;--brand:#f38020;--gold:#e8b959;--vio:#a78bfa;--red:#ff5c66;--good:#34d399}
  *{box-sizing:border-box}
  html,body{margin:0;min-height:100%;background:var(--bg);color:var(--fg);font-family:"Google Sans Flex","Google Sans",system-ui,-apple-system,sans-serif;-webkit-font-smoothing:antialiased}
  a{color:var(--mut);text-decoration:none}
  a:hover{color:var(--fg)}
  :focus-visible{outline:2px solid var(--brand);outline-offset:2px}
  .shell{max-width:1040px;margin:0 auto;padding:20px 18px 40px;display:flex;flex-direction:column;gap:16px}
  .topbar{display:flex;align-items:center;justify-content:space-between;font-size:13px;color:var(--mut)}
  .topbar strong{color:var(--fg)}
  .nav-links{display:flex;gap:14px}
  .hero{display:flex;flex-direction:column;gap:8px;padding:6px 0}
  .eyebrow{font-size:11.5px;font-weight:600;letter-spacing:.08em;text-transform:uppercase;color:var(--brand)}
  h1{margin:0;font-size:clamp(26px,4vw,38px);line-height:1.1;letter-spacing:-.025em}
  .lead{margin:0;color:var(--mut);font-size:15px;line-height:1.5;max-width:740px}
  .stats{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}
  @media(max-width:700px){.stats{grid-template-columns:repeat(2,1fr)}}
  .stat{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:12px 14px}
  .stat .l{font-size:11.5px;color:var(--mut)}
  .stat .v{font-size:24px;font-weight:700;letter-spacing:-.025em;margin-top:4px;font-variant-numeric:tabular-nums}
  .stat .s{font-size:12px;color:var(--good);margin-top:2px}
  .card{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:16px;display:flex;flex-direction:column;gap:14px}
  .card-head{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}
  .card-head h2{margin:0;font-size:16px;font-weight:600}
  .controls{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
  .seg{display:inline-flex;background:#11100f;border:1px solid var(--line);border-radius:8px;padding:2px}
  .seg button{border:0;background:transparent;color:var(--mut);padding:6px 11px;border-radius:6px;font:600 12px/1 inherit;cursor:pointer;min-height:30px}
  .seg button.on{background:#2d2a26;color:var(--fg)}
  button.btn{background:#262320;color:var(--fg);border:1px solid var(--line);border-radius:8px;padding:7px 12px;font:600 12px/1 inherit;cursor:pointer;min-height:34px}
  button.btn:hover{background:#312d29}
  button.btn.pri{background:var(--brand);color:#141312;border-color:var(--brand)}
  .lanes{display:flex;flex-direction:column;gap:10px}
  .lane{background:var(--panel);border:1px solid var(--line);border-radius:12px;padding:12px 14px;display:flex;flex-direction:column;gap:8px}
  .lane-top{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
  .lane-name{display:flex;align-items:center;gap:8px;font-weight:600;font-size:14px}
  .dot{width:9px;height:9px;border-radius:50%;display:inline-block}
  .badge{font-size:11px;padding:2px 7px;border-radius:999px;background:#24211d;color:var(--mut);font-weight:600}
  .badge.win{background:rgba(243,128,32,.18);color:var(--brand)}
  .badge.paint{background:rgba(52,211,153,.16);color:var(--good)}
  .badge.warn{background:rgba(255,92,102,.15);color:var(--red)}
  .lane-metrics{display:flex;gap:14px;font-size:12.5px;color:var(--mut);font-variant-numeric:tabular-nums}
  .lane-metrics strong{color:var(--fg)}
  .track{height:12px;background:#1b1a18;border-radius:999px;overflow:hidden;position:relative}
  .fill{height:100%;width:0%;border-radius:999px;transition:none}
  .paint-mark{position:absolute;top:0;bottom:0;width:2px;background:var(--good)}
  .grid2{display:grid;grid-template-columns:1fr 1fr;gap:12px}
  @media(max-width:760px){.grid2{grid-template-columns:1fr}}
  textarea,pre{width:100%;min-height:250px;background:var(--panel);color:var(--fg);border:1px solid var(--line);border-radius:10px;padding:12px;font:12.5px/1.5 "Google Sans Code",ui-monospace,SFMono-Regular,Menlo,monospace;margin:0;overflow:auto;resize:vertical}
  .ratio-bar{display:flex;align-items:center;justify-content:space-between;font-size:12.5px;color:var(--mut);flex-wrap:wrap;gap:8px}
  .ratio-bar strong{color:var(--brand)}
  table{width:100%;border-collapse:collapse;font-size:13px;font-variant-numeric:tabular-nums}
  th,td{text-align:left;padding:9px 10px;border-bottom:1px solid var(--line)}
  th{color:var(--mut);font-weight:600;font-size:11.5px;text-transform:uppercase;letter-spacing:.04em}
  td.num,th.num{text-align:right}
  tr.hl td{background:rgba(243,128,32,.07)}
</style>
</head>
<body>
<main class="shell" id="c-main">
  <div class="topbar">
    <a href="/" style="display:inline-flex;align-items:center;gap:9px;color:var(--fg);font-weight:600;font-size:18px;letter-spacing:-.02em">
      <svg width="26" height="26" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="22" fill="none" stroke="#8a857e" stroke-width="3"/><circle cx="32" cy="32" r="9" fill="#f38020"/><circle cx="47.5" cy="16.5" r="5" fill="#faf9f7"/></svg>
      <span>cosmic</span><span style="color:var(--mut);font-weight:400;font-size:14px">/ cosm</span>
    </a>
    <div class="nav-links">
      <a href="/drag-filter">Drag Filter</a>
      <a href="/realm">3D Store</a>
      <a href="/mcp">MCP</a>
    </div>
  </div>

  <section class="hero">
    <div class="eyebrow">Agent-Native Wire Format · Measured on Sonnet 5.6 &amp; Opus 5.6</div>
    <h1>COSM compiles to Cosmic JSON at 8.2× fewer tokens than HTML</h1>
    <p class="lead">Line-oriented, 2-space indented, Markdown pipe tables, zero invented punctuation. Every newline produces a valid partial Cosmic JSON tree, so UI widgets paint at 11% of the stream instead of waiting for closing braces.</p>
  </section>

  <section class="stats" aria-label="Headline benchmark numbers">
    <div class="stat"><div class="l">vs Raw HTML+CSS+JS</div><div class="v" id="sHtml">8.2×</div><div class="s">269 vs 2,204 tok (Opus 5.6)</div></div>
    <div class="stat"><div class="l">vs Cosmic JSON</div><div class="v" id="sJson">1.66×</div><div class="s">269 vs 446 tok · 40% cheaper</div></div>
    <div class="stat"><div class="l">First Paintable Widget</div><div class="v">11%</div><div class="s">~0.30 s on Sonnet 5.6</div></div>
    <div class="stat"><div class="l">0-Shot Accuracy</div><div class="v">100%</div><div class="s">6/6 valid across both 5.6 models</div></div>
  </section>



  <section class="card">
    <div class="card-head">
      <h2>Live Line-by-Line COSM Streaming on Canvas (ui://cosmic/app)</h2>
      <div class="controls">
        <button id="streamPlay" class="btn pri">Stream line-by-line</button>
      </div>
    </div>
    <p style="margin:0;color:var(--mut);font-size:13.5px;line-height:1.45">Every newline compiles through <code>cosmToJson()</code> and paints directly to <code>&lt;canvas&gt;</code> + the live ARIA mirror — no waiting for closing braces. Verified live on <code>POST /mcp</code> (<code>ui/notifications/tool-input-partial</code>).</p>
    <div class="grid2">
      <pre id="streamCode" role="region" tabindex="0" aria-label="Streaming COSM wire lines" style="min-height:210px"></pre>
      <div style="background:var(--panel);border:1px solid var(--line);border-radius:10px;padding:12px;display:flex;flex-direction:column;gap:8px">
        <div style="display:flex;justify-content:space-between;font-size:11.5px;color:var(--mut);font-family:'Google Sans Code',monospace">
          <span id="streamStatus">Line 0 / 7</span>
          <span id="streamAria" style="color:var(--good)">ARIA synced</span>
        </div>
        <canvas id="streamCv" width="440" height="190" style="width:100%;height:190px;display:block;border-radius:8px;background:#141312" role="img" aria-label="Live COSM streaming canvas preview"></canvas>
      </div>
    </div>
  </section>

  <section class="card">
    <div class="card-head">
      <h2>The BPE Floor Proof (Opus 5.6 · Why Shorter Bytes Can Cost More Tokens)</h2>
    </div>
    <p style="margin:0;color:var(--mut);font-size:13.5px;line-height:1.45">We compressed COSM 31% further into 1-letter machine opcodes (<code>COSM-ASM</code>, 298 B). On <code>claude-opus-5-6</code> (0-shot, thinking=off), unfamiliar syntax triggered +47% more tokens and +47% slower wall time. <strong>COSM is the real BPE optimum.</strong></p>
    <div style="overflow-x:auto">
      <table>
        <thead>
          <tr><th>Format</th><th class="num">Raw Bytes</th><th class="num">Opus 5.6 Tokens</th><th class="num">Wall Time</th><th class="num">Output Cost</th><th>Verdict</th></tr>
        </thead>
        <tbody>
          <tr class="hl"><td><strong>COSM</strong></td><td class="num">431 B</td><td class="num"><strong>271 tok</strong></td><td class="num"><strong>3.83 s</strong></td><td class="num"><strong>$0.0068</strong></td><td>Pareto optimum · 11% first paint</td></tr>
          <tr><td>COSM-ASM (1-letter ops)</td><td class="num">298 B</td><td class="num">399 tok</td><td class="num">5.63 s</td><td class="num">$0.0100</td><td>Smaller bytes, +47% token tax</td></tr>
          <tr><td>TOON</td><td class="num">884 B</td><td class="num">407 tok</td><td class="num">4.89 s</td><td class="num">$0.0102</td><td>Slower than JSON</td></tr>
          <tr><td>Cosmic JSON</td><td class="num">822 B</td><td class="num">410 tok</td><td class="num">4.12 s</td><td class="num">$0.0103</td><td>Waits for closing braces</td></tr>
          <tr><td>Raw HTML+CSS+JS</td><td class="num">4,976 B</td><td class="num">2,204 tok</td><td class="num">15.59 s</td><td class="num">$0.0551</td><td>8.2× more tokens</td></tr>
        </tbody>
      </table>
    </div>
  </section>

  <section class="card">
    <div class="card-head">
      <h2>Benchmark Video (1280×720 · 16 s)</h2>
      <a class="btn" href="/cosm-bench.mp4" download="cosm-bench-cinematic.mp4" style="display:inline-flex;align-items:center;padding:7px 12px;border-radius:8px;background:#262320;border:1px solid var(--line);color:var(--fg);font:600 12px/1 inherit">Download MP4</a>
    </div>
    <video controls playsinline preload="metadata" style="width:100%;border-radius:12px;border:1px solid var(--line);background:#0c0d10;display:block">
      <source src="/cosm-bench.mp4" type="video/mp4">
    </video>
  </section>

  <section class="card">
    <div class="card-head">
      <h2>Live 4-Lane Token Streaming Race</h2>
      <div class="controls">
        <div class="seg" role="group" aria-label="Model selector">
          <button data-model="sonnet" class="on">Sonnet 5.6</button>
          <button data-model="opus">Opus 5.6</button>
        </div>
        <button id="replayBtn" class="btn pri">Replay race</button>
      </div>
    </div>
    <div class="lanes" id="lanes"></div>
  </section>

  <section class="card">
    <div class="card-head">
      <h2>Full Measured Results (24 real 0-shot runs, thinking=off)</h2>
    </div>
    <div style="overflow-x:auto">
      <table>
        <thead>
          <tr><th>Model</th><th>Format</th><th class="num">Avg Tokens</th><th class="num">Payload</th><th class="num">Wall Time</th><th class="num">Cost</th><th class="num">First Paint</th></tr>
        </thead>
        <tbody>
          <tr class="hl"><td>Sonnet 5.6</td><td><strong>COSM</strong></td><td class="num"><strong>272</strong></td><td class="num">448 B</td><td class="num">2.69 s</td><td class="num">$0.0041</td><td class="num"><strong>11% (~0.30 s)</strong></td></tr>
          <tr><td>Sonnet 5.6</td><td>Cosmic JSON</td><td class="num">440</td><td class="num">885 B</td><td class="num">4.06 s</td><td class="num">$0.0066</td><td class="num">100% (4.06 s)</td></tr>
          <tr><td>Sonnet 5.6</td><td>TOON</td><td class="num">563</td><td class="num">789 B</td><td class="num">5.08 s</td><td class="num">$0.0084</td><td class="num">100% (5.08 s)</td></tr>
          <tr><td>Sonnet 5.6</td><td>Raw HTML+CSS+JS</td><td class="num">1,506</td><td class="num">3,173 B</td><td class="num">9.17 s</td><td class="num">$0.0226</td><td class="num">100% (9.17 s)</td></tr>
          <tr class="hl"><td>Opus 5.6</td><td><strong>COSM</strong></td><td class="num"><strong>269</strong></td><td class="num">474 B</td><td class="num">4.12 s</td><td class="num">$0.0067</td><td class="num"><strong>11% (~0.45 s)</strong></td></tr>
          <tr><td>Opus 5.6</td><td>TOON</td><td class="num">407</td><td class="num">884 B</td><td class="num">4.89 s</td><td class="num">$0.0102</td><td class="num">100% (4.89 s)</td></tr>
          <tr><td>Opus 5.6</td><td>Cosmic JSON</td><td class="num">446</td><td class="num">900 B</td><td class="num">4.47 s</td><td class="num">$0.0111</td><td class="num">100% (4.47 s)</td></tr>
          <tr><td>Opus 5.6</td><td>Raw HTML+CSS+JS</td><td class="num">2,204</td><td class="num">4,976 B</td><td class="num">15.59 s</td><td class="num">$0.0551</td><td class="num">100% (15.59 s)</td></tr>
        </tbody>
      </table>
    </div>
  </section>

  <section class="card">
    <div class="card-head">
      <h2>Live COSM → Cosmic JSON Compiler</h2>
      <div class="ratio-bar" id="ratioBar">Edit COSM on the left to compile live</div>
    </div>
    <div class="grid2">
      <textarea id="cosmIn" aria-label="COSM wire input" spellcheck="false">col gap=12
  h "Edge Rate Limiter"
  t "Live telemetry across 5 Cloudflare colos"
  row
    m "RPS" 1420 req/s +8.4%
    m "p99" 11.2 ms -4.1%
    m "Blocked" 37 req
  sld #limit "Max RPS" 100..5000 1500
  tbl #colos | Colo | p50 | p99 | Status
    EWR | 4.1 | 9.8 | ok
    FRA | 6.2 | 12.4 | ok
    NRT | 8.9 | 16.1 | warn
  row
    btn #apply "Apply Limit" primary
    btn #reset "Reset" ghost</textarea>
      <pre id="jsonOut" role="region" tabindex="0" aria-label="Compiled Cosmic JSON output"></pre>
    </div>
  </section>
  <footer style="margin-top:8px;padding-top:16px;border-top:1px solid var(--line);display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px;font-size:12px;color:var(--mut);font-family:'Google Sans Code',monospace">
    <span>cosmic v0.1.0 · customer0 · MIT</span>
    <span><a href="/">home</a> · <a href="/drag-filter">drag-filter</a> · <a href="/realm">realm</a> · <a href="/llms.txt">llms.txt</a></span>
  </footer>
</main>

<script type="module">
import { cosmToJson } from '/cosmic.js';

const DATA = {
  sonnet: [
    { id: 'cosm', name: 'COSM', color: '#f38020', tok: 272, bytes: 448, sec: 2.69, cost: '$0.0041', paintAt: 0.11, note: '1.62× fewer tok · paints at 0.30 s', badge: 'win' },
    { id: 'json', name: 'Cosmic JSON', color: '#e8b959', tok: 440, bytes: 885, sec: 4.06, cost: '$0.0066', paintAt: 1.0, note: 'waits for closing }}}', badge: '' },
    { id: 'toon', name: 'TOON', color: '#a78bfa', tok: 563, bytes: 789, sec: 5.08, cost: '$0.0084', paintAt: 1.0, note: 'worse than JSON on Sonnet 5.6', badge: 'warn' },
    { id: 'html', name: 'Raw HTML+CSS+JS', color: '#ff5c66', tok: 1506, bytes: 3173, sec: 9.17, cost: '$0.0226', paintAt: 1.0, note: '5.5× more tokens', badge: 'warn' },
  ],
  opus: [
    { id: 'cosm', name: 'COSM', color: '#f38020', tok: 269, bytes: 474, sec: 4.12, cost: '$0.0067', paintAt: 0.11, note: '8.2× fewer tok than HTML', badge: 'win' },
    { id: 'json', name: 'Cosmic JSON', color: '#e8b959', tok: 446, bytes: 900, sec: 4.47, cost: '$0.0111', paintAt: 1.0, note: 'waits for closing }}}', badge: '' },
    { id: 'toon', name: 'TOON', color: '#a78bfa', tok: 407, bytes: 884, sec: 4.89, cost: '$0.0102', paintAt: 1.0, note: 'slower than JSON', badge: 'warn' },
    { id: 'html', name: 'Raw HTML+CSS+JS', color: '#ff5c66', tok: 2204, bytes: 4976, sec: 15.59, cost: '$0.0551', paintAt: 1.0, note: '8.2× more tokens', badge: 'warn' },
  ],
};

let activeModel = 'sonnet';
let raf = 0;
let startT = 0;
const lanesEl = document.getElementById('lanes');

function renderLanes() {
  const list = DATA[activeModel];
  lanesEl.innerHTML = list.map(l => \`
    <div class="lane" data-lane="\${l.id}">
      <div class="lane-top">
        <div class="lane-name">
          <span class="dot" style="background:\${l.color}"></span>
          <span>\${l.name}</span>
          <span class="badge \${l.badge}" data-status>streaming…</span>
        </div>
        <div class="lane-metrics">
          <span><strong data-tok>0</strong> tok</span>
          <span><strong data-sec>0.00 s</strong></span>
          <span>\${l.cost}</span>
        </div>
      </div>
      <div class="track">
        <div class="fill" data-fill style="background:\${l.color}"></div>
        \${l.paintAt < 1 ? '<div class="paint-mark" style="left:' + (l.paintAt * 100) + '%" title="First paintable widget"></div>' : ''}
      </div>
    </div>
  \`).join('');
}

function startRace() {
  cancelAnimationFrame(raf);
  renderLanes();
  const list = DATA[activeModel];
  const maxSec = Math.max(...list.map(l => l.sec));
  const speed = 2.0; // 2x fast playback
  startT = performance.now();

  function tick(now) {
    const simSec = ((now - startT) / 1000) * speed;
    let done = true;
    for (const l of list) {
      const el = lanesEl.querySelector(\`[data-lane="\${l.id}"]\`);
      const p = Math.min(1, simSec / l.sec);
      if (p < 1) done = false;
      el.querySelector('[data-fill]').style.width = (p * 100).toFixed(1) + '%';
      el.querySelector('[data-tok]').textContent = Math.round(l.tok * p).toLocaleString();
      el.querySelector('[data-sec]').textContent = Math.min(l.sec, simSec).toFixed(2) + ' s';
      const st = el.querySelector('[data-status]');
      if (p >= 1) {
        st.textContent = 'DONE · ' + l.note;
        st.className = 'badge ' + (l.badge || '');
      } else if (l.paintAt < 1 && p >= l.paintAt) {
        st.textContent = 'PAINTING LIVE @ 11%';
        st.className = 'badge paint';
      } else {
        st.textContent = 'waiting…';
      }
    }
    if (!done && simSec < maxSec + 0.5) raf = requestAnimationFrame(tick);
  }
  raf = requestAnimationFrame(tick);
}

document.querySelectorAll('.seg button').forEach(b => b.addEventListener('click', () => {
  document.querySelectorAll('.seg button').forEach(x => x.classList.remove('on'));
  b.classList.add('on');
  activeModel = b.dataset.model;
  startRace();
}));
document.getElementById('replayBtn').addEventListener('click', startRace);
startRace();

const cosmIn = document.getElementById('cosmIn');
const jsonOut = document.getElementById('jsonOut');
const ratioBar = document.getElementById('ratioBar');

function compileLive() {
  const t0 = performance.now();
  const obj = cosmToJson(cosmIn.value);
  const ms = performance.now() - t0;
  const json = JSON.stringify(obj, null, 2);
  const compact = JSON.stringify(obj);
  const cBytes = new Blob([cosmIn.value]).size;
  const jBytes = new Blob([compact]).size;
  jsonOut.textContent = json;
  ratioBar.innerHTML = \`COSM: <strong>\${cBytes} B</strong> vs compact JSON: \${jBytes} B (<strong>\${(jBytes / Math.max(1, cBytes)).toFixed(2)}× smaller</strong>) · compiled in \${ms.toFixed(2)} ms\`;
}
cosmIn.addEventListener('input', compileLive);
compileLive();

const STREAM_LINES = [
  'col gap=12',
  '  h "Live Streaming COSM"',
  '  t "Painted widget-by-widget as each newline arrives"',
  '  row',
  '    m "RPS" 1420 req/s +8.4%',
  '    m "p99" 11.2 ms -4.1%',
  '  btn #go "Apply Limit" primary',
];
const streamCode = document.getElementById('streamCode');
const streamCv = document.getElementById('streamCv');
const streamStatus = document.getElementById('streamStatus');
const streamAria = document.getElementById('streamAria');
let streamTimer = 0;

function drawStreamSpec(spec, lineNo) {
  const ctx = streamCv.getContext('2d');
  const w = streamCv.clientWidth || 440, h = 190, dpr = Math.min(2, window.devicePixelRatio || 1);
  if (streamCv.width !== Math.round(w * dpr) || streamCv.height !== Math.round(h * dpr)) {
    streamCv.width = Math.round(w * dpr); streamCv.height = Math.round(h * dpr);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = '#141312'; ctx.fillRect(0, 0, w, h);
  let y = 14;
  const kids = (spec && spec.children) || [];
  const ariaParts = [];
  for (const k of kids) {
    if (k.type === 'heading') {
      ctx.fillStyle = '#faf9f7'; ctx.font = '700 16px "Google Sans Flex",system-ui,sans-serif';
      ctx.fillText(k.text || '', 14, y + 14); y += 26; ariaParts.push(k.text);
    } else if (k.type === 'text') {
      ctx.fillStyle = '#a29d97'; ctx.font = '400 12px "Google Sans Flex",system-ui,sans-serif';
      ctx.fillText(k.text || '', 14, y + 11); y += 22;
    } else if (k.type === 'row') {
      const rk = k.children || [];
      const cw = Math.max(80, (w - 28 - Math.max(0, rk.length - 1) * 10) / Math.max(1, rk.length));
      rk.forEach((m, i) => {
        const x = 14 + i * (cw + 10);
        ctx.fillStyle = '#1b1a18'; ctx.strokeStyle = '#2c2a27'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.roundRect(x, y, cw, 54, 8); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#a29d97'; ctx.font = '500 10.5px "Google Sans Flex",system-ui,sans-serif';
        ctx.fillText(m.label || '', x + 10, y + 18);
        ctx.fillStyle = '#faf9f7'; ctx.font = '700 17px "Google Sans Code",monospace';
        ctx.fillText(String(m.value ?? '') + (m.unit ? ' ' + m.unit : ''), x + 10, y + 40);
        ariaParts.push((m.label || '') + ': ' + m.value);
      });
      y += 64;
    } else if (k.type === 'button') {
      ctx.fillStyle = '#f38020';
      ctx.beginPath(); ctx.roundRect(14, y, 130, 32, 8); ctx.fill();
      ctx.fillStyle = '#141312'; ctx.font = '700 12px "Google Sans Flex",system-ui,sans-serif';
      ctx.fillText(k.label || 'Button', 28, y + 20);
      ariaParts.push(k.label);
      y += 40;
    }
  }
  streamStatus.textContent = 'Line ' + lineNo + ' / ' + STREAM_LINES.length + (lineNo === STREAM_LINES.length ? ' · DONE' : ' · streaming…');
  streamAria.textContent = 'ARIA: ' + (ariaParts.join(' · ') || 'ready');
}

function playStream() {
  clearInterval(streamTimer);
  let i = 0;
  function step() {
    i++;
    const partial = STREAM_LINES.slice(0, i).join(String.fromCharCode(10));
    streamCode.textContent = partial;
    drawStreamSpec(cosmToJson(partial), i);
    if (i >= STREAM_LINES.length) clearInterval(streamTimer);
  }
  step();
  streamTimer = setInterval(step, 340);
}
document.getElementById('streamPlay').addEventListener('click', playStream);
playStream();

</script>
</body>
</html>`;
}
