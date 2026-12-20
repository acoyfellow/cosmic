// cosmic /bench and /kitchen-sink — standalone pages served by the Worker.
// benchMain / kitchenMain are serialized via Function.prototype.toString() and inlined into the HTML,
// so they may only reference their argument, browser globals and the SoA sink engine
// (createSink, sinkLayout, sinkStep, sinkDraw) which is inlined ahead of benchMain.
import { createSink, sinkLayout, sinkStep, sinkDraw } from './sink.js';
import { DIAG_CSS, DIAG_SCRIPT } from './diag.js';

export const BENCH_CONFIG = { nodes: 2400, morphFrames: 120, waves: 500, waveFrames: 90, samples: 48, warmup: 10, budgetMs: 16.67, nodeSize: 3 };
export const BENCH_ROUNDS = [
  { id: 'morph', title: 'Round 1 — 2,400-node simultaneous morph', frames: 120, nodes: 2400 },
  { id: 'waves', title: 'Round 2 — 500 live 60 Hz waveforms', frames: 90, waves: 500 },
];
export const KITCHEN_MODULES = ['table', 'audio', 'forms', 'unicode', 'tiling'];

const BENCH_LIB = { createSink, sinkLayout, sinkStep, sinkDraw };
export const NAME_SHIM = 'var __name = (f) => f;';
const FONTS_CSS = 'https://fonts.googleapis.com/css2?family=Google+Sans+Flex:wght@400;500;600&family=Google+Sans+Code:wght@400;500&display=swap';
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const jsonScript = (v) => JSON.stringify(v).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');

/* ------------------------------------------------------------------ bench client ------------------------------------------------------------------ */
export function benchMain(CFG, L) {
  // engine passed in explicitly: bundlers may rename imported bindings (createSink → createSink2)
  const { createSink, sinkLayout, sinkStep, sinkDraw } = L;
  const $ = (id) => document.getElementById(id);
  const stage = $('stage');
  const errors = [];
  addEventListener('error', (e) => errors.push(String((e && e.message) || e)));
  addEventListener('unhandledrejection', (e) => errors.push('unhandled: ' + String(e && e.reason)));
  const css = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  const r2 = (v) => Math.round(v * 100) / 100;
  const pct = (a, p) => {
    if (!a.length) return 0;
    const s = a.slice().sort((x, y) => x - y);
    return s[Math.min(s.length - 1, Math.max(0, Math.ceil((p / 100) * s.length) - 1))];
  };
  const sum = (a) => a.reduce((x, y) => x + y, 0);
  const domCount = () => document.getElementsByTagName('*').length;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const nextFrame = () => new Promise((r) => requestAnimationFrame(() => r()));

  function stats(res, extra) {
    const d = res.deltas, w = res.work;
    const mean = d.length ? sum(d) / d.length : 0;
    return Object.assign({
      frames: d.length,
      p50: r2(pct(d, 50)), p95: r2(pct(d, 95)), p99: r2(pct(d, 99)),
      mean: r2(mean), max: r2(d.length ? Math.max.apply(null, d) : 0),
      dropped: d.filter((x) => x > CFG.budgetMs).length,
      missed: d.filter((x) => x > CFG.budgetMs * 1.5).length,
      fps: mean ? r2(1000 / mean) : 0,
      jsP50: r2(pct(w, 50)), jsP95: r2(pct(w, 95)), jsP99: r2(pct(w, 99)),
    }, extra || {});
  }

  // Real rAF deltas: frame f's work is measured by the delta to frame f+1's timestamp (includes style, layout, paint, composite).
  function loop(frames, step) {
    return new Promise((resolve) => {
      const deltas = [], work = [];
      const total = CFG.warmup + frames;
      let last = 0, f = 0;
      function tick(ts) {
        if (last && f > CFG.warmup) deltas.push(ts - last);
        last = ts;
        if (f >= total) { resolve({ deltas, work }); return; }
        const t0 = performance.now();
        step(f, ts / 1000);
        if (f >= CFG.warmup) work.push(performance.now() - t0);
        f++;
        requestAnimationFrame(tick);
      }
      requestAnimationFrame(tick);
    });
  }

  function stageSize(minH) {
    const w = Math.max(280, Math.floor(stage.clientWidth || 800));
    const h = Math.max(minH || 360, Math.min(560, Math.round(w * 0.56)));
    stage.style.height = h + 'px';
    return { w, h };
  }
  function makeCanvas(w, h) {
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    const cv = document.createElement('canvas');
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    cv.style.width = w + 'px'; cv.style.height = h + 'px'; cv.className = 'bench-canvas';
    stage.appendChild(cv);
    const ctx = cv.getContext('2d', { alpha: false });
    return { cv, ctx, dpr };
  }
  function clearStage() { while (stage.firstChild) stage.removeChild(stage.firstChild); }
  const MODES = ['grid', 'ring', 'wave', 'snap'];

  // ---------- Round 1: cosmic Canvas2D SoA ----------
  async function morphCosmic(N, frames) {
    clearStage();
    const { w, h } = stageSize();
    const { ctx, dpr } = makeCanvas(w, h);
    const bg = css('--stage'), brand = css('--brand');
    const e = createSink(N, { w, h });
    const view = { ox: 0, oy: 0, s: 1, x0: 0, y0: 0, x1: w, y1: h };
    let drawn = 0;
    const res = await loop(frames, (f, t) => {
      if (f % 30 === 0) sinkLayout(e, MODES[(f / 30) % 4]);
      sinkStep(e, 1 / 60, t);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
      ctx.beginPath(); drawn = sinkDraw(e, ctx, view, CFG.nodeSize, -1); ctx.fillStyle = brand; ctx.fill();
    });
    const nodes = domCount();
    return stats(res, { engine: 'cosmic Canvas2D SoA', domNodes: nodes, stageNodes: stage.getElementsByTagName('*').length, drawn, stage: [w, h] });
  }

  // ---------- Round 1: GPU-composited DOM (translate3d + will-change + contain), same spring math ----------
  async function morphDom(N, frames) {
    clearStage();
    const { w, h } = stageSize();
    const layer = document.createElement('div');
    layer.className = 'dom-layer'; layer.style.width = w + 'px'; layer.style.height = h + 'px';
    const els = new Array(N);
    const frag = document.createDocumentFragment();
    for (let i = 0; i < N; i++) { const d = document.createElement('div'); d.className = 'dn'; frag.appendChild(d); els[i] = d; }
    layer.appendChild(frag); stage.appendChild(layer);
    await nextFrame(); await nextFrame();
    const e = createSink(N, { w, h });
    const half = CFG.nodeSize / 2;
    const res = await loop(frames, (f, t) => {
      if (f % 30 === 0) sinkLayout(e, MODES[(f / 30) % 4]);
      sinkStep(e, 1 / 60, t);
      const x = e.x, y = e.y;
      for (let i = 0; i < N; i++) els[i].style.transform = 'translate3d(' + (x[i] - half) + 'px,' + (y[i] - half) + 'px,0)';
    });
    const nodes = domCount();
    return stats(res, { engine: 'GPU-composited DOM (translate3d, will-change, contain)', domNodes: nodes, stageNodes: stage.getElementsByTagName('*').length, drawn: N, stage: [w, h] });
  }

  // ---------- Round 2: shared waveform math ----------
  function waveGrid(W, w, h) {
    const cols = Math.max(10, Math.floor(w / 46));
    const rows = Math.ceil(W / cols);
    return { cols, rows, cw: w / cols, ch: h / rows };
  }
  function waveParams(W) {
    const f = new Float32Array(W), k = new Float32Array(W), ph = new Float32Array(W);
    let s = 0x500;
    for (let i = 0; i < W; i++) {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0; f[i] = 2 + (s / 4294967296) * 9;
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0; k[i] = 0.15 + (s / 4294967296) * 0.5;
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0; ph[i] = (s / 4294967296) * 6.283;
    }
    return { f, k, ph };
  }
  // fills out[i*S + j] in [-1, 1] — identical for both engines
  function sampleWaves(out, W, S, P, t) {
    for (let i = 0; i < W; i++) {
      const fi = P.f[i], ki = P.k[i], pi = P.ph[i], o = i * S;
      for (let j = 0; j < S; j++) out[o + j] = 0.62 * Math.sin(t * fi + j * ki + pi) + 0.3 * Math.sin(t * fi * 2.3 + j * ki * 3.1);
    }
  }

  async function wavesCosmic(W, frames) {
    clearStage();
    const { w, h } = stageSize();
    const { ctx, dpr } = makeCanvas(w, h);
    const bg = css('--stage'), brand = css('--brand'), line = css('--line');
    const S = CFG.samples, G = waveGrid(W, w, h), P = waveParams(W), buf = new Float32Array(W * S);
    const res = await loop(frames, (f, t) => {
      sampleWaves(buf, W, S, P, t);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
      ctx.beginPath();
      for (let c = 1; c < G.cols; c++) { ctx.moveTo(c * G.cw, 0); ctx.lineTo(c * G.cw, h); }
      ctx.strokeStyle = line; ctx.lineWidth = 1; ctx.stroke();
      ctx.beginPath();
      const dx = (G.cw - 4) / (S - 1), amp = G.ch * 0.42;
      for (let i = 0; i < W; i++) {
        const x0 = (i % G.cols) * G.cw + 2, cy = Math.floor(i / G.cols) * G.ch + G.ch / 2, o = i * S;
        ctx.moveTo(x0, cy - buf[o] * amp);
        for (let j = 1; j < S; j++) ctx.lineTo(x0 + j * dx, cy - buf[o + j] * amp);
      }
      ctx.strokeStyle = brand; ctx.lineWidth = 1; ctx.stroke();
    });
    const nodes = domCount();
    return stats(res, { engine: 'cosmic Canvas2D', domNodes: nodes, stageNodes: stage.getElementsByTagName('*').length, drawn: W, samples: S, stage: [w, h] });
  }

  async function wavesDom(W, frames) {
    clearStage();
    const { w, h } = stageSize();
    const S = CFG.samples, G = waveGrid(W, w, h), P = waveParams(W), buf = new Float32Array(W * S);
    const NS = 'http://www.w3.org/2000/svg';
    const layer = document.createElement('div');
    layer.className = 'dom-layer'; layer.style.width = w + 'px'; layer.style.height = h + 'px';
    const polys = new Array(W);
    const frag = document.createDocumentFragment();
    for (let i = 0; i < W; i++) {
      const svg = document.createElementNS(NS, 'svg');
      svg.setAttribute('class', 'wv');
      svg.setAttribute('width', String(G.cw)); svg.setAttribute('height', String(G.ch));
      svg.setAttribute('viewBox', '0 0 ' + (S - 1) + ' 2'); svg.setAttribute('preserveAspectRatio', 'none');
      svg.style.transform = 'translate3d(' + (i % G.cols) * G.cw + 'px,' + Math.floor(i / G.cols) * G.ch + 'px,0)';
      const pl = document.createElementNS(NS, 'polyline');
      pl.setAttribute('vector-effect', 'non-scaling-stroke');
      svg.appendChild(pl); frag.appendChild(svg); polys[i] = pl;
    }
    layer.appendChild(frag); stage.appendChild(layer);
    await nextFrame(); await nextFrame();
    const res = await loop(frames, (f, t) => {
      sampleWaves(buf, W, S, P, t);
      for (let i = 0; i < W; i++) {
        const o = i * S; let s = '';
        for (let j = 0; j < S; j++) s += j + ',' + (Math.round((1 - buf[o + j] * 0.84) * 1000) / 1000) + ' ';
        polys[i].setAttribute('points', s);
      }
    });
    const nodes = domCount();
    return stats(res, { engine: 'SVG <polyline> DOM', domNodes: nodes, stageNodes: stage.getElementsByTagName('*').length, drawn: W, samples: S, stage: [w, h] });
  }

  // ---------- scorecard + UI ----------
  const ratio = (a, b) => (b > 0 ? r2(a / b) : null);
  function compare(c, d) {
    return { p50: ratio(d.p50, c.p50), p95: ratio(d.p95, c.p95), p99: ratio(d.p99, c.p99), js: ratio(d.jsP95, c.jsP95), droppedDelta: d.dropped - c.dropped, domNodesSaved: d.domNodes - c.domNodes };
  }
  // winner = lower mean rAF delta (throughput); within 5% is a tie. Every other number is reported as-is.
  function verdict(c, d) {
    const m = d.mean / (c.mean || 1);
    const tail = 'P50 ' + c.p50 + ' vs ' + d.p50 + ' ms, P95 ' + c.p95 + ' vs ' + d.p95 + ' ms, missed ' + c.missed + ' vs ' + d.missed + ', JS ' + c.jsP95 + ' vs ' + d.jsP95 + ' ms, DOM nodes ' + c.domNodes + ' vs ' + d.domNodes + ' (cosmic vs DOM)';
    if (Math.abs(m - 1) < 0.05) return 'tie on mean frame time (' + c.mean + ' vs ' + d.mean + ' ms) · ' + tail;
    return (m > 1 ? 'cosmic faster: mean frame ' + c.mean + ' vs ' + d.mean + ' ms (' + r2(m) + 'x)' : 'DOM faster: mean frame ' + d.mean + ' vs ' + c.mean + ' ms (' + r2(1 / m) + 'x)') + ' · ' + tail;
  }
  const fmt = (v) => (v == null ? '—' : typeof v === 'number' ? (Math.round(v * 100) / 100).toString() : String(v));
  function renderTable(card) {
    const rows = [];
    const add = (round, label, s, cls) => rows.push('<tr class="' + cls + '"><td>' + round + '</td><td>' + label + '</td><td>' + fmt(s.p50) + '</td><td>' + fmt(s.p95) + '</td><td>' + fmt(s.p99) + '</td><td>' + fmt(s.dropped) + '/' + s.frames + '</td><td>' + fmt(s.missed) + '</td><td>' + fmt(s.jsP95) + '</td><td>' + fmt(s.domNodes) + '</td></tr>');
    if (card.round1) { add('R1 morph ×' + card.config.nodes, 'cosmic', card.round1.cosmic, 'c'); add('', 'GPU DOM', card.round1.dom, 'd'); }
    if (card.round2) { add('R2 waves ×' + card.config.waves, 'cosmic', card.round2.cosmic, 'c'); add('', 'SVG DOM', card.round2.dom, 'd'); }
    $('results').innerHTML = '<table><thead><tr><th>round</th><th>engine</th><th>P50 ms</th><th>P95 ms</th><th>P99 ms</th><th>dropped &gt;16.67</th><th>missed &gt;25</th><th>JS P95 ms</th><th>DOM nodes</th></tr></thead><tbody>' + rows.join('') + '</tbody></table>' +
      (card.round1 ? '<p class="v"><b>R1</b> ' + card.round1.verdict + '</p>' : '') + (card.round2 ? '<p class="v"><b>R2</b> ' + card.round2.verdict + '</p>' : '');
    $('json').textContent = JSON.stringify(card, null, 2);
    const txt = 'cosmic vs GPU-DOM on my ' + (window.navigator.platform || 'device') + ': 2,400-node morph P95 ' + card.round1.cosmic.p95 + 'ms vs ' + card.round1.dom.p95 + 'ms, 500 waveforms P95 ' + card.round2.cosmic.p95 + 'ms vs ' + card.round2.dom.p95 + 'ms. Run it yourself:';
    $('share').href = 'https://x.com/intent/post?text=' + encodeURIComponent(txt) + '&url=' + encodeURIComponent(location.origin + '/bench');
    $('share').hidden = false; $('copy').hidden = false;
  }
  const status = (s) => { $('status').textContent = s; };

  let running = null;
  async function run(opts) {
    if (running) return running;
    const o = opts || {};
    const N = o.nodes || CFG.nodes, W = o.waves || CFG.waves;
    const mf = o.morphFrames || CFG.morphFrames, wf = o.waveFrames || CFG.waveFrames;
    const btn = $('run');
    running = (async () => {
      btn.disabled = true; document.body.classList.add('running');
      const card = {
        name: 'cosmic-bench', version: CFG.version, at: new Date().toISOString(), url: location.href,
        env: { ua: window.navigator['userAgent'], dpr: window.devicePixelRatio || 1, viewport: [innerWidth, innerHeight], cores: window.navigator.hardwareConcurrency || null, memoryGB: window.navigator.deviceMemory || null },
        config: { nodes: N, morphFrames: mf, waves: W, waveFrames: wf, samples: CFG.samples, warmup: CFG.warmup, budgetMs: CFG.budgetMs, metric: 'requestAnimationFrame timestamp delta (ms)' },
      };
      try {
        status('round 1 · cosmic · ' + N + ' nodes · ' + mf + ' frames…');
        const c1 = await morphCosmic(N, mf); await sleep(120);
        status('round 1 · GPU DOM · ' + N + ' <div>s · ' + mf + ' frames…');
        const d1 = await morphDom(N, mf); clearStage(); await sleep(160);
        card.round1 = { cosmic: c1, dom: d1, domOverCosmic: compare(c1, d1), verdict: verdict(c1, d1) };
        status('round 2 · cosmic · ' + W + ' waveforms · ' + wf + ' frames…');
        const c2 = await wavesCosmic(W, wf); await sleep(120);
        status('round 2 · SVG DOM · ' + W + ' <polyline>s · ' + wf + ' frames…');
        const d2 = await wavesDom(W, wf); clearStage(); await sleep(60);
        card.round2 = { cosmic: c2, dom: d2, domOverCosmic: compare(c2, d2), verdict: verdict(c2, d2) };
        card.errors = errors.slice();
        api.last = card;
        renderTable(card);
        status('done · ' + new Date().toLocaleTimeString() + ' · lower is better');
        return card;
      } finally {
        btn.disabled = false; document.body.classList.remove('running'); running = null;
        stage.style.height = '';
      }
    })();
    return running;
  }

  $('run').addEventListener('click', () => { run().catch((e) => status('error: ' + e)); });
  $('copy').addEventListener('click', () => { try { navigator.clipboard.writeText($('json').textContent); $('copy').textContent = 'copied'; setTimeout(() => { $('copy').textContent = 'copy JSON'; }, 1200); } catch (e) { /* ignore */ } });
  const api = { run, config: CFG, last: null, errors, get running() { return !!running; } };
  window.__cosmicBench = api;
  if (/[?&]autorun=1/.test(location.search)) run();
}

/* ------------------------------------------------------------------ kitchen sink client ------------------------------------------------------------------ */
export function kitchenMain(K) {
  const $ = (id) => document.getElementById(id);
  const errors = [];
  addEventListener('error', (e) => errors.push(String((e && e.message) || e)));
  const css = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  const DPR = () => Math.min(3, window.devicePixelRatio || 1);
  function fit(cv, w, h) {
    const d = DPR();
    if (cv.width !== Math.round(w * d) || cv.height !== Math.round(h * d)) { cv.width = Math.round(w * d); cv.height = Math.round(h * d); cv.style.width = w + 'px'; cv.style.height = h + 'px'; }
    const ctx = cv.getContext('2d'); ctx.setTransform(d, 0, 0, d, 0, 0); return ctx;
  }
  const MONO = '"Google Sans Code", ui-monospace, Menlo, monospace';
  const SANS = '"Google Sans Flex", "Google Sans", system-ui, -apple-system, sans-serif';

  // ---------- 1. virtualized table (canvas-drawn, inner scroll, sort, filter) ----------
  const T = { rows: [], view: [], sort: { col: 0, dir: 1 }, q: '', paintMs: 0, drawn: 0, rowH: 28, headH: 34 };
  const COLS = [
    { k: 'id', label: '#', w: 0.08, num: true },
    { k: 'svc', label: 'service', w: 0.3 },
    { k: 'region', label: 'region', w: 0.14 },
    { k: 'p50', label: 'p50 ms', w: 0.16, num: true },
    { k: 'rps', label: 'req/s', w: 0.16, num: true },
    { k: 'status', label: 'status', w: 0.16 },
  ];
  (function seed() {
    const A = ['orbit', 'signal', 'vector', 'quasar', 'pulse', 'ember', 'delta', 'flux', 'helix', 'nova', 'prism', 'relay'];
    const B = ['gateway', 'queue', 'cache', 'router', 'indexer', 'shard', 'worker', 'mirror', 'ledger', 'sensor'];
    const R = ['iad', 'sfo', 'lhr', 'fra', 'nrt', 'sin', 'syd', 'gru', 'cdg', 'ams'];
    const ST = ['ok', 'ok', 'ok', 'ok', 'warn', 'ok', 'ok', 'down'];
    let s = 0x1000;
    const rnd = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
    for (let i = 0; i < K.rows; i++) T.rows.push({ id: i + 1, svc: A[Math.floor(rnd() * A.length)] + '-' + B[Math.floor(rnd() * B.length)] + '-' + Math.floor(rnd() * 90 + 10), region: R[Math.floor(rnd() * R.length)], p50: Math.round((2 + rnd() * rnd() * 240) * 10) / 10, rps: Math.floor(rnd() * 48000), status: ST[Math.floor(rnd() * ST.length)] });
  })();
  const tWrap = $('tbl-scroll'), tCv = $('tbl-canvas'), tSpacer = $('tbl-spacer');
  function applyView() {
    const q = T.q.trim().toLowerCase();
    T.view = q ? T.rows.filter((r) => r.svc.includes(q) || r.region.includes(q) || r.status.includes(q) || String(r.id) === q) : T.rows.slice();
    const c = COLS[T.sort.col], d = T.sort.dir;
    T.view.sort((a, b) => (c.num ? (a[c.k] - b[c.k]) : String(a[c.k]).localeCompare(String(b[c.k]))) * d || (a.id - b.id));
    tSpacer.style.height = Math.max(0, T.headH + T.view.length * T.rowH - tWrap.clientHeight) + 'px';
    $('tbl-count').textContent = T.view.length + ' / ' + T.rows.length + ' rows';
    drawTable();
  }
  function drawTable() {
    const t0 = performance.now();
    const w = tWrap.clientWidth, h = tWrap.clientHeight;
    if (!w || !h) return;
    const ctx = fit(tCv, w, h);
    const bg = css('--card'), fg = css('--fg'), mut = css('--mut'), line = css('--line'), brand = css('--brand');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
    const sy = tWrap.scrollTop, rh = T.rowH, top = T.headH, zebra = css('--zebra');
    const first = Math.max(0, Math.floor(sy / rh)), last = Math.min(T.view.length, Math.ceil((sy + h - top) / rh) + 1);
    ctx.font = '400 13px ' + MONO; ctx.textBaseline = 'middle';
    let drawn = 0;
    ctx.save(); ctx.beginPath(); ctx.rect(0, top, w, h - top); ctx.clip();
    for (let i = first; i < last; i++) {
      const r = T.view[i], y = top + i * rh - sy;
      if (i % 2) { ctx.fillStyle = zebra; ctx.fillRect(0, y, w, rh); }
      let x = 0;
      for (const c of COLS) {
        const cw = c.w * w, v = r[c.k];
        if (c.k === 'status') {
          ctx.fillStyle = v === 'ok' ? '#3fb27f' : v === 'warn' ? brand : '#e5484d';
          ctx.beginPath(); ctx.arc(x + 14, y + rh / 2, 4, 0, 6.283); ctx.fill();
          ctx.fillStyle = fg; ctx.fillText(v, x + 24, y + rh / 2 + 1);
        } else {
          ctx.fillStyle = c.k === 'id' ? mut : fg;
          const s = c.k === 'rps' ? v.toLocaleString('en-US') : String(v);
          if (c.num) { ctx.textAlign = 'right'; ctx.fillText(s, x + cw - 10, y + rh / 2 + 1); ctx.textAlign = 'left'; } else ctx.fillText(s, x + 10, y + rh / 2 + 1, cw - 16);
        }
        x += cw;
      }
      drawn++;
    }
    ctx.restore();
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, top);
    ctx.fillStyle = line; ctx.fillRect(0, top - 1, w, 1);
    ctx.font = '500 11px ' + MONO; let x = 0;
    COLS.forEach((c, ci) => {
      const cw = c.w * w, on = T.sort.col === ci;
      ctx.fillStyle = on ? brand : mut;
      const lab = c.label.toUpperCase() + (on ? (T.sort.dir > 0 ? ' ▲' : ' ▼') : '');
      if (c.num) { ctx.textAlign = 'right'; ctx.fillText(lab, x + cw - 10, top / 2); ctx.textAlign = 'left'; } else ctx.fillText(lab, x + 10, top / 2);
      x += cw;
    });
    if (!T.view.length) { ctx.fillStyle = mut; ctx.font = '400 14px ' + SANS; ctx.fillText('no rows match “' + T.q + '”', 12, top + 30); }
    T.drawn = drawn; T.paintMs = performance.now() - t0;
    $('tbl-paint').textContent = 'paint ' + T.paintMs.toFixed(2) + ' ms · ' + drawn + ' rows drawn';
  }
  function sortBy(ci) {
    ci = Math.max(0, Math.min(COLS.length - 1, ci | 0));
    if (T.sort.col === ci) T.sort.dir = -T.sort.dir; else T.sort = { col: ci, dir: 1 };
    applyView(); return { col: COLS[ci].k, dir: T.sort.dir > 0 ? 'asc' : 'desc' };
  }
  function filter(q) { T.q = String(q || ''); $('tbl-filter').value = T.q; tWrap.scrollTop = 0; applyView(); return T.view.length; }
  tCv.addEventListener('click', (e) => {
    const r = tCv.getBoundingClientRect(), y = e.clientY - r.top, x = e.clientX - r.left;
    if (y > T.headH) return;
    let acc = 0; for (let i = 0; i < COLS.length; i++) { acc += COLS[i].w * r.width; if (x < acc) { sortBy(i); return; } }
  });
  tCv.addEventListener('mousemove', (e) => { const r = tCv.getBoundingClientRect(); tCv.style.cursor = e.clientY - r.top <= T.headH ? 'pointer' : 'default'; });
  tWrap.addEventListener('scroll', () => requestAnimationFrame(drawTable), { passive: true });
  $('tbl-filter').addEventListener('input', (e) => { T.q = e.target.value; tWrap.scrollTop = 0; applyView(); });
  $('tbl-sort').addEventListener('change', (e) => { const ci = Number(e.target.value); T.sort = { col: ci, dir: 1 }; applyView(); });

  // ---------- 2. Web Audio synth + AnalyserNode FFT ----------
  const AU = { on: false, mode: 'idle', ctx: null, an: null, gain: null, oscs: [], bins: new Uint8Array(256), silentFrames: 0 };
  const CHORD = [130.81, 196.0, 261.63, 329.63, 392.0]; // C3 G3 C4 E4 G4 — warm open C major
  function audioStart() {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) throw new Error('no AudioContext');
      const ac = AU.ctx || (AU.ctx = new AC());
      const an = ac.createAnalyser(); an.fftSize = 512; an.smoothingTimeConstant = 0.82;
      const gain = ac.createGain(); gain.gain.value = 0;
      const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1400; lp.Q.value = 0.6;
      const lfo = ac.createOscillator(); lfo.frequency.value = 0.18; const lfoG = ac.createGain(); lfoG.gain.value = 380; lfo.connect(lfoG); lfoG.connect(lp.frequency); lfo.start();
      AU.oscs = [lfo];
      CHORD.forEach((f, i) => {
        const o = ac.createOscillator(); o.type = i % 2 ? 'sine' : 'triangle'; o.frequency.value = f; o.detune.value = (i - 2) * 3;
        const g = ac.createGain(); g.gain.value = 0.22 / (1 + i * 0.35); o.connect(g); g.connect(lp); o.start(); AU.oscs.push(o);
      });
      lp.connect(gain); gain.connect(an); an.connect(ac.destination);
      const now = ac.currentTime; gain.gain.setValueAtTime(0, now); gain.gain.linearRampToValueAtTime(0.06, now + 0.6);
      if (ac.state === 'suspended') ac.resume().catch(() => {});
      AU.an = an; AU.gain = gain; AU.bins = new Uint8Array(an.frequencyBinCount); AU.mode = 'live'; AU.silentFrames = 0;
    } catch (e) { AU.mode = 'synthetic'; AU.an = null; }
    AU.on = true; syncAudio();
  }
  function audioStop() {
    AU.on = false;
    if (AU.ctx && AU.gain) {
      const ac = AU.ctx, now = ac.currentTime, oscs = AU.oscs;
      AU.gain.gain.cancelScheduledValues(now); AU.gain.gain.setValueAtTime(AU.gain.gain.value, now); AU.gain.gain.linearRampToValueAtTime(0, now + 0.35);
      setTimeout(() => { oscs.forEach((o) => { try { o.stop(); } catch (e) { /* ignore */ } }); }, 450);
    }
    AU.oscs = []; AU.an = null; AU.gain = null; AU.mode = 'idle'; syncAudio();
  }
  function audioToggle() { if (AU.on) audioStop(); else audioStart(); return audioState(); }
  function audioState() { return { on: AU.on, mode: AU.mode, contextState: AU.ctx ? AU.ctx.state : 'none', sampleRate: AU.ctx ? AU.ctx.sampleRate : null, bins: AU.bins.length }; }
  function syncAudio() {
    const b = $('au-toggle'); b.textContent = AU.on ? 'AUDIO · ON' : 'AUDIO'; b.setAttribute('aria-pressed', String(AU.on));
    $('au-mode').textContent = AU.on ? (AU.mode === 'live' ? 'live AnalyserNode FFT · ' + (AU.ctx ? AU.ctx.sampleRate : '') + ' Hz · ' + AU.bins.length + ' bins' : 'synthetic fallback (audio blocked or unavailable)') : 'tap AUDIO to play a warm C-major chord through Web Audio';
  }
  $('au-toggle').addEventListener('click', audioToggle);
  const auCv = $('au-canvas');
  function drawAudio(t) {
    const w = auCv.parentElement.clientWidth, h = 160;
    const ctx = fit(auCv, w, h);
    ctx.fillStyle = css('--card'); ctx.fillRect(0, 0, w, h);
    const bins = AU.bins, n = Math.min(bins.length, 160);
    if (AU.on && AU.an) {
      AU.an.getByteFrequencyData(bins);
      let tot = 0; for (let i = 0; i < n; i++) tot += bins[i];
      AU.silentFrames = tot === 0 ? AU.silentFrames + 1 : 0;
      if (AU.silentFrames > 90) { AU.mode = 'synthetic'; AU.an = null; syncAudio(); }
    } else {
      const sr = 44100, binHz = sr / 512, amp = AU.on ? 1 : 0.25;
      for (let i = 0; i < n; i++) {
        let v = 18 * Math.exp(-i / 50) + 10 * Math.max(0, Math.sin(t * 1.7 + i * 0.4));
        for (const f of CHORD) { const d = i - f / binHz; v += 200 * Math.exp(-(d * d) / 2.4) * (0.75 + 0.25 * Math.sin(t * 2 + f)); }
        bins[i] = Math.min(255, v * amp);
      }
    }
    const bw = w / n, brand = css('--brand'), mut = css('--line');
    ctx.fillStyle = mut; for (let x = 0; x < w; x += 40) ctx.fillRect(x, 0, 1, h);
    ctx.fillStyle = brand; ctx.globalAlpha = AU.on ? 1 : 0.45;
    for (let i = 0; i < n; i++) { const bh = (bins[i] / 255) * (h - 18); ctx.fillRect(i * bw, h - bh, Math.max(1, bw - 1), bh); }
    ctx.globalAlpha = 1;
    ctx.fillStyle = css('--mut'); ctx.font = '500 10px ' + MONO; ctx.textBaseline = 'top';
    ctx.fillText(AU.on ? (AU.mode === 'live' ? 'FFT · AnalyserNode' : 'FFT · synthetic') : 'FFT · idle preview', 8, 6);
  }

  // ---------- 3. native form controls driving a canvas ----------
  const F = { region: 'iad', color: '#f38020', date: '', grid: true, glow: true, pulse: false, radius: 42, files: [] };
  function readForm() {
    F.region = $('f-region').value; F.color = $('f-color').value; F.date = $('f-date').value;
    F.grid = $('f-grid').checked; F.glow = $('f-glow').checked; F.pulse = $('f-pulse').checked; F.radius = Number($('f-radius').value);
    $('f-radius-out').textContent = F.radius + 'px';
    $('f-out').textContent = JSON.stringify(Object.assign({}, F, { files: F.files.map((f) => f.name + ' (' + f.size + ' B)') }), null, 1);
  }
  ['f-region', 'f-color', 'f-date', 'f-grid', 'f-glow', 'f-pulse', 'f-radius'].forEach((id) => { $(id).addEventListener('input', readForm); $(id).addEventListener('change', readForm); });
  const drop = $('f-drop'), fileIn = $('f-file');
  function takeFiles(list) {
    F.files = Array.from(list || []).slice(0, 12).map((f) => ({ name: f.name, size: f.size, type: f.type || 'application/octet-stream' }));
    $('f-files').innerHTML = F.files.length ? F.files.map((f) => '<li>' + f.name.replace(/[&<>]/g, '') + ' · ' + f.size.toLocaleString('en-US') + ' B</li>').join('') : '';
    drop.querySelector('.dz-label').textContent = F.files.length ? F.files.length + ' file' + (F.files.length > 1 ? 's' : '') + ' read locally (never uploaded)' : 'drop files here or tap to choose';
    readForm();
  }
  drop.addEventListener('click', () => fileIn.click());
  drop.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileIn.click(); } });
  fileIn.addEventListener('change', () => takeFiles(fileIn.files));
  ['dragenter', 'dragover'].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.add('over'); }));
  ['dragleave', 'drop'].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.remove('over'); }));
  drop.addEventListener('drop', (e) => takeFiles(e.dataTransfer && e.dataTransfer.files));
  const fCv = $('f-canvas');
  function drawForm(t) {
    const w = fCv.parentElement.clientWidth, h = 150;
    const ctx = fit(fCv, w, h);
    ctx.fillStyle = css('--card'); ctx.fillRect(0, 0, w, h);
    if (F.grid) { ctx.fillStyle = css('--line'); for (let x = 0; x < w; x += 16) ctx.fillRect(x, 0, 1, h); for (let y = 0; y < h; y += 16) ctx.fillRect(0, y, w, 1); }
    const r = F.radius * (F.pulse ? 0.85 + 0.15 * Math.sin(t * 4) : 1);
    if (F.glow) { ctx.shadowColor = F.color; ctx.shadowBlur = 28; }
    ctx.fillStyle = F.color; ctx.beginPath(); ctx.arc(w / 2, h / 2, r, 0, 6.283); ctx.fill(); ctx.shadowBlur = 0;
    ctx.fillStyle = css('--fg'); ctx.font = '500 11px ' + MONO; ctx.textBaseline = 'top';
    ctx.fillText(F.region.toUpperCase() + (F.date ? ' · ' + F.date : '') + ' · ' + F.color, 8, 8);
  }

  // ---------- 4. unicode / emoji / RTL on canvas (mirrors the DOM prose) ----------
  const uCv = $('u-canvas');
  const ULINES = [
    { s: 'cosmic 🚀🛰️ 👩🏽‍💻 🏳️‍🌈 🇯🇵 — ZWJ & flags', dir: 'ltr' },
    { s: '宇宙はキャンバスで描画 · 画布原生布局 · 캔버스 레이아웃', dir: 'ltr' },
    { s: 'كوزميك يرسم الواجهات على اللوحة — 2400 عقدة', dir: 'rtl' },
    { s: 'קוסמיק מצייר ממשקים על קנבס — 2400 צמתים', dir: 'rtl' },
  ];
  function drawUnicode() {
    const w = uCv.parentElement.clientWidth, h = 132;
    const ctx = fit(uCv, w, h);
    ctx.fillStyle = css('--card'); ctx.fillRect(0, 0, w, h);
    ctx.textBaseline = 'middle'; ctx.font = '400 16px ' + SANS;
    ULINES.forEach((l, i) => {
      const y = 20 + i * 30;
      ctx.direction = l.dir; ctx.textAlign = l.dir === 'rtl' ? 'right' : 'left';
      ctx.fillStyle = l.dir === 'rtl' ? css('--brand') : css('--fg');
      ctx.fillText(l.s, l.dir === 'rtl' ? w - 12 : 12, y, w - 24);
    });
    ctx.direction = 'ltr'; ctx.textAlign = 'left';
  }

  // ---------- 5. CMUX-style BSP tiling: drag headers to split/swap, drag gutters to resize ----------
  const BSP = { tree: null, next: 5, els: {}, drag: null };
  const PANE_BODY = {
    editor: 'src/cosmic.js\n  12  export function row(p, ...c) {\n  13    return { dir: "row", ...p, c }\n  14  }',
    terminal: '$ bun test\n  running…\n$ wrangler deploy ▍',
    logs: '[edge] GET /bench 200 3ms\n[edge] GET /kitchen-sink 200 2ms\n[sw] precache ok',
    agent: 'pi › steering cosmic…\n  reading src/pages.js\n  running benchmark',
  };
  BSP.tree = { dir: 'row', ratio: 0.5, a: { leaf: 'editor' }, b: { dir: 'col', ratio: 0.55, a: { leaf: 'terminal' }, b: { dir: 'row', ratio: 0.5, a: { leaf: 'logs' }, b: { leaf: 'agent' } } } };
  const bspRoot = $('bsp');
  const GUT = 6;
  function leaves(n, out) { out = out || []; if (!n) return out; if (n.leaf) out.push(n.leaf); else { leaves(n.a, out); leaves(n.b, out); } return out; }
  function layoutBsp(n, x, y, w, h, path, out) {
    if (n.leaf) { out.panes.push({ id: n.leaf, x, y, w, h }); return; }
    if (n.dir === 'row') {
      const aw = Math.round((w - GUT) * n.ratio);
      out.guts.push({ node: n, dir: 'row', x: x + aw, y, w: GUT, h, ox: x, size: w - GUT, path });
      layoutBsp(n.a, x, y, aw, h, path + 'a', out); layoutBsp(n.b, x + aw + GUT, y, w - aw - GUT, h, path + 'b', out);
    } else {
      const ah = Math.round((h - GUT) * n.ratio);
      out.guts.push({ node: n, dir: 'col', x, y: y + ah, w, h: GUT, ox: y, size: h - GUT, path });
      layoutBsp(n.a, x, y, w, ah, path + 'a', out); layoutBsp(n.b, x, y + ah + GUT, w, h - ah - GUT, path + 'b', out);
    }
  }
  function paneEl(id) {
    if (BSP.els[id]) return BSP.els[id];
    const el = document.createElement('div'); el.className = 'pane'; el.dataset.pane = id;
    el.innerHTML = '<div class="ph" title="drag to split or swap"><span class="grip">⠿</span><span class="pt"></span><button type="button" class="pb" data-act="split" aria-label="split pane">+</button><button type="button" class="pb" data-act="close" aria-label="close pane">×</button></div><pre class="pbody"></pre>';
    el.querySelector('.pt').textContent = id;
    el.querySelector('.pbody').textContent = PANE_BODY[id] || ('$ cmux new-pane ' + id + '\n  ready ▍');
    const head = el.querySelector('.ph');
    head.addEventListener('pointerdown', (e) => { if (e.target.closest('button')) return; startDrag(e, id, head); });
    el.querySelector('[data-act=split]').addEventListener('click', () => split(id, el.clientWidth >= el.clientHeight ? 'row' : 'col'));
    el.querySelector('[data-act=close]').addEventListener('click', () => close(id));
    BSP.els[id] = el; bspRoot.appendChild(el); return el;
  }
  let LAST = null;
  function renderBsp() {
    const W = bspRoot.clientWidth, H = bspRoot.clientHeight;
    const out = { panes: [], guts: [] };
    layoutBsp(BSP.tree, 0, 0, W, H, '', out);
    LAST = out;
    const live = new Set(out.panes.map((p) => p.id));
    for (const id of Object.keys(BSP.els)) if (!live.has(id)) { BSP.els[id].remove(); delete BSP.els[id]; }
    for (const p of out.panes) { const el = paneEl(p.id); el.style.transform = 'translate3d(' + p.x + 'px,' + p.y + 'px,0)'; el.style.width = p.w + 'px'; el.style.height = p.h + 'px'; }
    bspRoot.querySelectorAll('.gut').forEach((g) => g.remove());
    out.guts.forEach((g) => {
      const el = document.createElement('div'); el.className = 'gut ' + g.dir; el.setAttribute('role', 'separator'); el.setAttribute('aria-orientation', g.dir === 'row' ? 'vertical' : 'horizontal'); el.setAttribute('aria-valuenow', String(Math.round(g.node.ratio * 100))); el.tabIndex = 0;
      el.style.transform = 'translate3d(' + g.x + 'px,' + g.y + 'px,0)'; el.style.width = g.w + 'px'; el.style.height = g.h + 'px';
      el.addEventListener('pointerdown', (e) => {
        e.preventDefault(); el.setPointerCapture(e.pointerId); el.classList.add('on');
        const rr = bspRoot.getBoundingClientRect();
        const move = (ev) => { const pos = g.dir === 'row' ? ev.clientX - rr.left : ev.clientY - rr.top; g.node.ratio = Math.max(0.12, Math.min(0.88, (pos - g.ox) / g.size)); renderBspFast(); };
        const up = () => { el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up); renderBsp(); };
        el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
      });
      el.addEventListener('keydown', (e) => { const d = e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -0.04 : e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 0.04 : 0; if (d) { e.preventDefault(); g.node.ratio = Math.max(0.12, Math.min(0.88, g.node.ratio + d)); renderBsp(); bspRoot.querySelectorAll('.gut')[out.guts.indexOf(g)].focus(); } });
      bspRoot.appendChild(el);
    });
    $('bsp-tree').textContent = leaves(BSP.tree).length + ' panes · ' + out.guts.length + ' splits';
  }
  // during gutter drags only move panes + gutters (no DOM churn), so the capturing gutter element survives
  function renderBspFast() {
    const out = { panes: [], guts: [] };
    layoutBsp(BSP.tree, 0, 0, bspRoot.clientWidth, bspRoot.clientHeight, '', out);
    for (const p of out.panes) { const el = BSP.els[p.id]; if (el) { el.style.transform = 'translate3d(' + p.x + 'px,' + p.y + 'px,0)'; el.style.width = p.w + 'px'; el.style.height = p.h + 'px'; } }
    const gs = bspRoot.querySelectorAll('.gut');
    out.guts.forEach((g, i) => { const el = gs[i]; if (el) { el.style.transform = 'translate3d(' + g.x + 'px,' + g.y + 'px,0)'; el.style.width = g.w + 'px'; el.style.height = g.h + 'px'; } });
  }
  function findParent(n, id, parent) { if (!n) return null; if (n.leaf === id) return { node: n, parent }; return n.leaf ? null : (findParent(n.a, id, n) || findParent(n.b, id, n)); }
  function removeLeaf(id) {
    const f = findParent(BSP.tree, id, null);
    if (!f || !f.parent) return false;
    const p = f.parent, sib = p.a === f.node ? p.b : p.a;
    for (const k of Object.keys(p)) delete p[k];
    Object.assign(p, sib);
    return true;
  }
  function insertAt(target, id, zone) {
    const f = findParent(BSP.tree, target, null); if (!f) return false;
    const n = f.node, me = { leaf: id }, other = { leaf: target };
    delete n.leaf;
    n.dir = zone === 'left' || zone === 'right' ? 'row' : 'col'; n.ratio = 0.5;
    if (zone === 'left' || zone === 'top') { n.a = me; n.b = other; } else { n.a = other; n.b = me; }
    return true;
  }
  function swap(a, b) {
    const fa = findParent(BSP.tree, a, null), fb = findParent(BSP.tree, b, null);
    if (!fa || !fb || a === b) return false;
    fa.node.leaf = b; fb.node.leaf = a; renderBsp(); return true;
  }
  function move(id, target, zone) {
    if (id === target) return false;
    if (zone === 'center') return swap(id, target);
    if (!removeLeaf(id)) return false;
    insertAt(target, id, zone); renderBsp(); return true;
  }
  function split(id, dir) {
    const nid = 'pane-' + BSP.next++;
    if (!insertAt(id, nid, dir === 'col' ? 'bottom' : 'right')) return null;
    renderBsp(); return nid;
  }
  function close(id) { if (leaves(BSP.tree).length <= 1) return false; const ok = removeLeaf(id); renderBsp(); return ok; }
  const hint = $('bsp-drop');
  function zoneAt(cx, cy) {
    const rr = bspRoot.getBoundingClientRect(), x = cx - rr.left, y = cy - rr.top;
    const p = LAST && LAST.panes.find((q) => x >= q.x && x <= q.x + q.w && y >= q.y && y <= q.y + q.h);
    if (!p) return null;
    const u = (x - p.x) / p.w, v = (y - p.y) / p.h;
    let zone = 'center';
    if (!(u > 0.3 && u < 0.7 && v > 0.3 && v < 0.7)) { const dl = u, dr = 1 - u, dt = v, db = 1 - v, m = Math.min(dl, dr, dt, db); zone = m === dl ? 'left' : m === dr ? 'right' : m === dt ? 'top' : 'bottom'; }
    const r = zone === 'left' ? [p.x, p.y, p.w / 2, p.h] : zone === 'right' ? [p.x + p.w / 2, p.y, p.w / 2, p.h] : zone === 'top' ? [p.x, p.y, p.w, p.h / 2] : zone === 'bottom' ? [p.x, p.y + p.h / 2, p.w, p.h / 2] : [p.x + 4, p.y + 4, p.w - 8, p.h - 8];
    return { target: p.id, zone, r };
  }
  function startDrag(e, id, head) {
    e.preventDefault(); head.setPointerCapture(e.pointerId);
    const el = BSP.els[id]; el.classList.add('dragging');
    let z = null;
    const mv = (ev) => {
      z = zoneAt(ev.clientX, ev.clientY);
      if (!z || z.target === id) { hint.hidden = true; z = null; return; }
      hint.hidden = false; hint.textContent = z.zone === 'center' ? 'swap' : 'split ' + z.zone;
      hint.style.transform = 'translate3d(' + z.r[0] + 'px,' + z.r[1] + 'px,0)'; hint.style.width = z.r[2] + 'px'; hint.style.height = z.r[3] + 'px';
    };
    const up = () => {
      head.removeEventListener('pointermove', mv); head.removeEventListener('pointerup', up); head.removeEventListener('pointercancel', up);
      el.classList.remove('dragging'); hint.hidden = true;
      if (z) move(id, z.target, z.zone);
    };
    head.addEventListener('pointermove', mv); head.addEventListener('pointerup', up); head.addEventListener('pointercancel', up);
  }

  // ---------- frame loop + resize + API ----------
  // rAF only spins while the kit is on screen (K.gate + IntersectionObserver); setActive(false) parks the loop.
  const RUN = { on: true, raf: 0 };
  function frame(ts) {
    RUN.raf = 0;
    if (!RUN.on) return;
    const t = ts / 1000;
    drawAudio(t);
    if (F.pulse) drawForm(t);
    RUN.raf = requestAnimationFrame(frame);
  }
  function setActive(on) { RUN.on = !!on; if (RUN.on && !RUN.raf) RUN.raf = requestAnimationFrame(frame); return RUN.on; }
  function redrawAll() { applyView(); drawForm(performance.now() / 1000); drawUnicode(); renderBsp(); }
  let rz = 0;
  addEventListener('resize', () => { cancelAnimationFrame(rz); rz = requestAnimationFrame(redrawAll); });
  addEventListener('cosmic-theme', () => { cancelAnimationFrame(rz); rz = requestAnimationFrame(redrawAll); });
  ['f-region', 'f-color', 'f-date', 'f-grid', 'f-glow', 'f-pulse', 'f-radius'].forEach((id) => $(id).addEventListener('input', () => drawForm(performance.now() / 1000)));
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { drawTable(); drawUnicode(); });
  $('f-date').value = new Date().toISOString().slice(0, 10);
  readForm(); syncAudio(); redrawAll(); setActive(true);
  if (K.gate && typeof IntersectionObserver === 'function' && $(K.gate)) new IntersectionObserver((es) => setActive(es[es.length - 1].isIntersecting), { rootMargin: '200px 0px' }).observe($(K.gate));

  window.__cosmicSink = {
    modules: K.modules, errors, setActive, get running() { return RUN.on; },
    table: { sort: sortBy, filter, get state() { return { rows: T.rows.length, visible: T.view.length, drawn: T.drawn, paintMs: Math.round(T.paintMs * 1000) / 1000, sort: { col: COLS[T.sort.col].k, dir: T.sort.dir > 0 ? 'asc' : 'desc' }, q: T.q, top: T.view.slice(0, 3).map((r) => r.svc) }; }, scrollTo(i) { tWrap.scrollTop = Math.max(0, i) * T.rowH; drawTable(); return T.drawn; } },
    audio: { toggle: audioToggle, get state() { return audioState(); } },
    form: { get state() { readForm(); return Object.assign({}, F); } },
    bsp: { get tree() { return JSON.parse(JSON.stringify(BSP.tree)); }, get panes() { return leaves(BSP.tree); }, move, swap, split, close, resize(path, r) { let n = BSP.tree; for (const ch of String(path || '')) n = n && n[ch]; if (!n || n.leaf) return false; n.ratio = Math.max(0.12, Math.min(0.88, Number(r))); renderBsp(); return n.ratio; } },
  };
}

/* ------------------------------------------------------------------ HTML ------------------------------------------------------------------ */
const BASE_CSS = `:root{--bg:#141312;--card:#1b1a18;--stage:#171614;--fg:#faf9f7;--mut:#a29d97;--line:#2c2a27;--zebra:rgba(250,249,247,0.03);--brand:#f38020;--soft:rgba(243,128,32,0.14);color-scheme:dark}
:root[data-theme=light]{--bg:#faf9f7;--card:#ffffff;--stage:#f3f1ee;--fg:#141312;--mut:#6b655f;--line:#e6e1db;--zebra:rgba(20,19,18,0.035);color-scheme:light}
*{box-sizing:border-box}
[hidden]{display:none!important}
html,body{overflow-x:clip}
html,body{margin:0;background:var(--bg);color:var(--fg);font:15px/1.55 "Google Sans Flex","Google Sans",system-ui,-apple-system,sans-serif;-webkit-text-size-adjust:100%}
body{padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)}
a{color:var(--brand)}
.wrap{max-width:1120px;margin:0 auto;padding:0 20px 64px}
nav.top{display:flex;align-items:center;gap:6px;height:60px;position:sticky;top:0;background:var(--bg);z-index:5;border-bottom:1px solid var(--line);margin:0 -20px 32px;padding:0 20px;flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none}
nav.top::-webkit-scrollbar{display:none}
nav.top .logo{display:flex;align-items:center;gap:8px;font-weight:600;font-size:20px;color:var(--fg);text-decoration:none;margin-right:auto;white-space:nowrap}
nav.top .logo i{width:22px;height:22px;border-radius:50%;border:1.5px solid var(--mut);display:inline-grid;place-items:center}
nav.top .logo i::after{content:"";width:9px;height:9px;border-radius:50%;background:var(--brand)}
nav.top a.t{font:500 12px/1 "Google Sans Code",ui-monospace,Menlo,monospace;letter-spacing:.1em;color:var(--mut);text-decoration:none;padding:10px 8px;white-space:nowrap}
nav.top a.t[aria-current=page]{color:var(--fg);box-shadow:inset 0 -2px 0 var(--brand)}
nav.top button.theme{width:36px;height:36px;border-radius:50%;border:1px solid var(--line);background:none;color:var(--fg);cursor:pointer;flex:none}
.k{font:500 12px/1.4 "Google Sans Code",ui-monospace,Menlo,monospace;letter-spacing:.12em;color:var(--brand);margin:0 0 10px}
h1{font-size:clamp(34px,6vw,60px);line-height:1.02;margin:0 0 16px;font-weight:600;letter-spacing:-.01em}
h2{font-size:22px;line-height:1.2;margin:0 0 6px;font-weight:600}
.lede{color:var(--mut);max-width:720px;font-size:17px;margin:0 0 28px}
.card{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:18px}
.mono,code,pre{font-family:"Google Sans Code",ui-monospace,Menlo,monospace}
.mut{color:var(--mut)}
button.big{font:600 18px/1 inherit;font-family:inherit;letter-spacing:.06em;background:var(--brand);color:#141312;border:0;border-radius:999px;padding:18px 34px;cursor:pointer;min-height:56px}
button.big:disabled{opacity:.55;cursor:progress}
button.ghost{font:500 13px/1 inherit;font-family:inherit;background:none;color:var(--fg);border:1px solid var(--line);border-radius:999px;padding:10px 16px;cursor:pointer}
.sr-only{position:absolute!important;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}
footer{margin-top:48px;color:var(--mut);font-size:13px}`;

export function head(title, desc, path, extraCss) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="https://cosmic.customer0.dev${path}">
<meta name="robots" content="index, follow">
<meta name="theme-color" content="#141312">
<meta name="color-scheme" content="dark light">
<link rel="manifest" href="/manifest.webmanifest">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/icon-180.png">
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="https://cosmic.customer0.dev${path}">
<meta property="og:image" content="https://cosmic.customer0.dev/icon-512.png">
<meta name="twitter:card" content="summary">
<link rel="alternate" type="text/plain" href="/llms.txt" title="llms.txt">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="${FONTS_CSS}" media="print" onload="this.media='all'">
<script>(function(){var t;try{t=localStorage.getItem('cosmic-theme')}catch(e){}if(!t)t=matchMedia('(prefers-color-scheme: light)').matches?'light':'dark';document.documentElement.dataset.theme=t;})();</script>
<style>
${BASE_CSS}
${extraCss}
${DIAG_CSS}
</style>
${DIAG_SCRIPT}
</head>`;
}

export function topNav(cur) {
  const tabs = [['/', 'HOME'], ['/eval', 'EVAL'], ['/bench', 'BENCH'], ['/kitchen-sink', 'KITCHEN SINK'], ['/3d', '3D']];
  return `<nav class="top" aria-label="cosmic" data-diag-chrome><a class="logo" href="/"><i aria-hidden="true"></i>cosmic</a>${tabs.map(([h, l]) => `<a class="t" href="${h}"${h === cur ? ' aria-current="page"' : ''}>${l}</a>`).join('')}<button class="theme" type="button" id="theme" aria-label="Toggle colour theme">◐</button></nav>`;
}
export const THEME_JS = `document.getElementById('theme').addEventListener('click',function(){var r=document.documentElement,t=r.dataset.theme==='light'?'dark':'light';r.dataset.theme=t;try{localStorage.setItem('cosmic-theme',t)}catch(e){}dispatchEvent(new Event('resize'));});
if('serviceWorker' in navigator)addEventListener('load',function(){navigator.serviceWorker.register('/sw.js').catch(function(){})});`;

const BENCH_CSS = `#stage{position:relative;width:100%;min-height:200px;background:var(--stage);border:1px solid var(--line);border-radius:14px;overflow:hidden;contain:strict;height:200px;margin:20px 0}
.running #stage{height:auto}
#stage .bench-canvas{display:block}
#stage:empty::after{content:"stage · each engine renders here in turn";position:absolute;inset:0;display:grid;place-items:center;color:var(--mut);font:500 12px/1 "Google Sans Code",ui-monospace,monospace;letter-spacing:.1em}
.dom-layer{position:relative;overflow:hidden;contain:strict}
.dn{position:absolute;left:0;top:0;width:3px;height:3px;background:var(--brand);will-change:transform;contain:layout style paint;transform:translate3d(0,0,0)}
.wv{position:absolute;left:0;top:0;will-change:transform;contain:layout style paint;overflow:visible}
.wv polyline{fill:none;stroke:var(--brand);stroke-width:1}
.ctl{display:flex;flex-wrap:wrap;align-items:center;gap:14px}
#status{font:500 12px/1.4 "Google Sans Code",ui-monospace,monospace;color:var(--mut);letter-spacing:.04em}
#results table{width:100%;border-collapse:collapse;font:400 13px/1.4 "Google Sans Code",ui-monospace,monospace;margin:8px 0}
#results th{text-align:right;color:var(--mut);font-weight:500;font-size:11px;letter-spacing:.08em;padding:8px 10px;border-bottom:1px solid var(--line);white-space:nowrap}
#results td{text-align:right;padding:8px 10px;border-bottom:1px solid var(--line);white-space:nowrap}
#results th:nth-child(-n+2),#results td:nth-child(-n+2){text-align:left}
#results tr.c td:nth-child(2){color:var(--brand);font-weight:500}
#results .v{margin:6px 0;color:var(--mut);font-size:14px}
.tablewrap{overflow-x:auto}
pre#json{max-height:320px;overflow:auto;font-size:12px;background:var(--card);border:1px solid var(--line);border-radius:12px;padding:14px;margin:0}
.grid2{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin:24px 0}
@media (max-width:720px){.grid2{grid-template-columns:1fr}}
.grid2 h3{margin:0 0 6px;font-size:15px}.grid2 p{margin:0;color:var(--mut);font-size:14px}`;

export function renderBench() {
  const C = BENCH_CONFIG;
  return `${head('cosmic bench — Canvas2D SoA vs GPU-composited DOM, live', 'A reproducible in-browser head-to-head: cosmic Canvas2D SoA vs translate3d/will-change/contain DOM on a 2,400-node spring morph and 500 live waveforms. Real rAF P50/P95/P99 and dropped frames on your device.', '/bench', BENCH_CSS)}
<body>
<div class="wrap">
${topNav('/bench')}
<p class="k">BENCH · HEAD-TO-HEAD · YOUR DEVICE</p>
<h1>cosmic vs GPU-composited DOM.</h1>
<p class="lede">Same spring math, same stage, same frame count. Round 1 morphs ${C.nodes.toLocaleString('en-US')} nodes on one canvas, then ${C.nodes.toLocaleString('en-US')} <code>&lt;div&gt;</code>s with <code>translate3d</code>, <code>will-change: transform</code> and <code>contain: layout style paint</code>. Round 2 streams ${C.waves} live 60&nbsp;Hz waveforms on canvas vs ${C.waves} <code>&lt;svg&gt;&lt;polyline&gt;</code>s. We report real <code>requestAnimationFrame</code> deltas — no tricks, no cherry-picking. Lower is better.</p>
<div class="ctl"><button class="big" id="run" type="button">RUN BENCHMARK</button><span id="status" role="status" aria-live="polite">ready · ~${Math.round(((C.morphFrames + C.warmup) * 2 + (C.waveFrames + C.warmup) * 2) / 60 + 1)} s at 60 Hz</span></div>
<div id="stage" aria-label="benchmark stage"></div>
<section aria-labelledby="h-res">
<h2 id="h-res">Scorecard</h2>
<div id="results" class="tablewrap"><p class="mut">Press RUN BENCHMARK. Headless? <code>await window.__cosmicBench.run()</code> returns the exact JSON scorecard.</p></div>
<div class="ctl" style="margin:10px 0 16px"><button class="ghost" id="copy" type="button" hidden>copy JSON</button><a class="ghost" id="share" hidden target="_blank" rel="noopener" style="text-decoration:none;font-size:13px;padding:10px 16px;border:1px solid var(--line);border-radius:999px;color:var(--fg)">share on X</a></div>
<pre id="json" aria-label="JSON scorecard">{}</pre>
</section>
<div class="grid2">
<div class="card"><h3>Round 1 — ${C.nodes.toLocaleString('en-US')}-node simultaneous morph</h3><p>${C.warmup} warm-up + ${C.morphFrames} measured frames per engine. Every 30 frames all nodes retarget GRID → RING → WAVE → SNAP through the cosmic Float32Array spring engine (fixed dt 1/60). cosmic batches every node into one path and one <code>fill()</code>; DOM writes ${C.nodes.toLocaleString('en-US')} <code>style.transform</code> strings per frame.</p></div>
<div class="card"><h3>Round 2 — ${C.waves} live waveforms</h3><p>${C.warmup} warm-up + ${C.waveFrames} measured frames per engine. ${C.waves} × ${C.samples} samples recomputed every frame from identical math. cosmic strokes them as one path; DOM rewrites ${C.waves} <code>points</code> attributes.</p></div>
<div class="card"><h3>What the numbers mean</h3><p><b>P50/P95/P99</b>: percentiles of rAF timestamp deltas, which include style, layout, paint and compositing. <b>Dropped</b>: frames &gt; ${C.budgetMs} ms (strict — a 16.8 ms vsync jitter counts). <b>Missed</b>: frames &gt; 25 ms, i.e. a whole vsync really lost. <b>JS P95</b>: time inside our rAF callback only. <b>DOM nodes</b>: whole-document element count during the round. On a 120 Hz display a perfect frame is 8.33 ms.</p></div>
<div class="card"><h3>Reproduce</h3><p>Open this page in headless Chrome and run <code>await window.__cosmicBench.run()</code>, or append <code>?autorun=1</code>. Source: <a href="https://github.com/acoyfellow/cosmic/blob/main/src/pages.js">src/pages.js</a>.</p></div>
</div>
<footer>cosmic · customer0 · MIT · <a href="https://github.com/acoyfellow/cosmic">github.com/acoyfellow/cosmic</a></footer>
</div>
<script>${THEME_JS}</script>
<script>${NAME_SHIM}
${Object.entries(BENCH_LIB).map(([n, f]) => 'var ' + n + ' = (' + f.toString() + ');').join('\n\n')}
(${benchMain.toString()})(${jsonScript(Object.assign({ version: '0.1.0' }, C))}, { ${Object.keys(BENCH_LIB).map((n) => n + ': ' + n).join(', ')} });</script>
</body>
</html>`;
}

export const KITCHEN_CSS = `[hidden]{display:none!important}
.mods{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:18px}
.mods>*{min-width:0}
.mods .wide{grid-column:1/-1}
@media (max-width:820px){.mods{grid-template-columns:minmax(0,1fr)}}
.card h2{display:flex;align-items:baseline;gap:10px;flex-wrap:wrap}
.card h2 .k{margin:0;font-size:11px}
.card p.d{color:var(--mut);margin:0 0 14px;font-size:14px}
.bar{display:flex;flex-wrap:wrap;align-items:center;gap:10px;margin:0 0 10px}
.bar .meta{font:500 11px/1.3 "Google Sans Code",ui-monospace,monospace;color:var(--mut);letter-spacing:.04em}
input,select,button{font:inherit;font-size:16px}
input[type=search],select,input[type=date]{background:var(--bg);color:var(--fg);border:1px solid var(--line);border-radius:10px;padding:8px 12px;min-height:40px}
input:focus-visible,select:focus-visible,button:focus-visible,.dz:focus-visible,.gut:focus-visible{outline:2px solid var(--brand);outline-offset:2px}
#tbl-scroll{position:relative;height:340px;overflow:auto;border:1px solid var(--line);border-radius:12px;overscroll-behavior:contain;-webkit-overflow-scrolling:touch}
#tbl-canvas{position:sticky;top:0;left:0;display:block;width:100%;height:340px}
canvas.k-cv{display:block;width:100%;border-radius:10px;border:1px solid var(--line)}
#au-toggle{font:600 14px/1 "Google Sans Code",ui-monospace,monospace;letter-spacing:.1em;background:var(--brand);color:#141312;border:0;border-radius:999px;padding:12px 20px;cursor:pointer;min-height:44px}
#au-toggle[aria-pressed=false]{background:none;color:var(--fg);border:1px solid var(--brand)}
.fgrid{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px;margin-bottom:12px}
.fgrid label{display:flex;flex-direction:column;gap:6px;font-size:12px;color:var(--mut)}
.fgrid label.chk{flex-direction:row;align-items:center;gap:8px;font-size:14px;color:var(--fg)}
input[type=color]{width:100%;height:40px;border:1px solid var(--line);border-radius:10px;background:var(--bg);padding:3px}
input[type=checkbox],input[type=range]{accent-color:var(--brand)}
input[type=checkbox]{width:18px;height:18px}
.dz{border:1.5px dashed var(--line);border-radius:12px;padding:18px;text-align:center;color:var(--mut);cursor:pointer;margin-bottom:10px;font-size:14px}
.dz.over{border-color:var(--brand);background:var(--soft);color:var(--fg)}
#f-files{margin:0 0 10px;padding-left:18px;font:400 12px/1.5 "Google Sans Code",ui-monospace,monospace}
#f-out{font-size:11px;max-height:150px;overflow:auto;background:var(--bg);border:1px solid var(--line);border-radius:10px;padding:10px;margin:10px 0 0}
.uni p{margin:0 0 10px;font-size:16px}
.uni [dir=rtl]{text-align:right}
.uni .cjk{font-family:"Hiragino Sans","PingFang SC","Noto Sans CJK JP","Noto Sans SC",system-ui,sans-serif}
#bsp{position:relative;height:380px;border:1px solid var(--line);border-radius:12px;overflow:hidden;background:var(--bg);touch-action:none}
.pane{position:absolute;left:0;top:0;display:flex;flex-direction:column;background:var(--card);border:1px solid var(--line);border-radius:8px;overflow:hidden;will-change:transform;contain:layout paint}
.pane.dragging{opacity:.55;outline:1px dashed var(--brand)}
.ph{display:flex;align-items:center;gap:6px;height:30px;padding:0 4px 0 8px;border-bottom:1px solid var(--line);cursor:grab;touch-action:none;user-select:none;-webkit-user-select:none;font:500 11px/1 "Google Sans Code",ui-monospace,monospace;letter-spacing:.08em;flex:none}
.ph:active{cursor:grabbing}
.ph .grip{color:var(--mut)}
.ph .pt{flex:1;color:var(--fg);text-transform:uppercase;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ph .pb{width:26px;height:24px;border:0;background:none;color:var(--mut);cursor:pointer;font-size:15px;border-radius:6px;line-height:1}
.ph .pb:hover{background:var(--soft);color:var(--fg)}
.pbody{margin:0;padding:8px 10px;font-size:11.5px;line-height:1.5;color:var(--mut);overflow:hidden;flex:1;white-space:pre}
.gut{position:absolute;left:0;top:0;z-index:2;touch-action:none}
.gut.row{cursor:col-resize}.gut.col{cursor:row-resize}
.gut::after{content:"";position:absolute;inset:0;margin:auto;background:var(--line);border-radius:2px}
.gut.row::after{width:2px}.gut.col::after{height:2px}
.gut:hover::after,.gut.on::after{background:var(--brand)}
#bsp-drop{position:absolute;left:0;top:0;z-index:3;background:var(--soft);border:2px solid var(--brand);border-radius:8px;pointer-events:none;display:grid;place-items:center;font:600 11px/1 "Google Sans Code",ui-monospace,monospace;letter-spacing:.1em;color:var(--brand);text-transform:uppercase}
#bsp-drop[hidden]{display:none}`;

// the five kitchen modules as one DOM fragment — shared by /kitchen-sink and the homepage showcase
export function kitchenBody() {
  return `<div class="mods">
<section class="card wide" id="m-table" aria-labelledby="h-table">
<h2 id="h-table">1,000-row virtualized table <span class="k">CANVAS · SORT · FILTER</span></h2>
<p class="d">Only the visible rows are drawn. Click a column header to sort (click again to reverse), type to filter, scroll inside the table.</p>
<div class="bar"><label class="sr-only" for="tbl-filter">Filter rows</label><input id="tbl-filter" type="search" placeholder="filter: orbit, iad, down…" autocomplete="off" spellcheck="false" style="flex:1;min-width:180px"><label class="sr-only" for="tbl-sort">Sort column</label><select id="tbl-sort"><option value="0">sort: #</option><option value="1">sort: service</option><option value="2">sort: region</option><option value="3">sort: p50 ms</option><option value="4">sort: req/s</option><option value="5">sort: status</option></select><span class="meta" id="tbl-count"></span><span class="meta" id="tbl-paint"></span></div>
<div id="tbl-scroll" tabindex="0" aria-label="Virtualized service table, 1000 rows. Use the filter and sort controls."><canvas id="tbl-canvas" aria-hidden="true"></canvas><div id="tbl-spacer"></div></div>
</section>
<section class="card" id="m-audio" aria-labelledby="h-audio">
<h2 id="h-audio">Web Audio synth <span class="k">AUDIOCONTEXT · ANALYSERNODE</span></h2>
<p class="d">Five detuned oscillators through a breathing low-pass filter into a real <code>AnalyserNode</code>; the bars are its live FFT bins.</p>
<div class="bar"><button id="au-toggle" type="button" aria-pressed="false">AUDIO</button><span class="meta" id="au-mode"></span></div>
<canvas id="au-canvas" class="k-cv" aria-label="FFT frequency spectrum"></canvas>
</section>
<section class="card" id="m-forms" aria-labelledby="h-forms">
<h2 id="h-forms">Native form controls <span class="k">DOM PROMOTION</span></h2>
<p class="d">Real platform controls (pickers, keyboards, a11y) driving a canvas preview.</p>
<div class="fgrid">
<label>region<select id="f-region"><option value="iad">iad · Ashburn</option><option value="sfo">sfo · San Francisco</option><option value="lhr">lhr · London</option><option value="nrt">nrt · Tokyo</option><option value="syd">syd · Sydney</option></select></label>
<label>signal colour<input id="f-color" type="color" value="#f38020"></label>
<label>launch date<input id="f-date" type="date"></label>
<label>radius <span><input id="f-radius" type="range" min="8" max="70" value="42" style="width:100%"></span><output id="f-radius-out" class="mono">42px</output></label>
<label class="chk"><input id="f-grid" type="checkbox" checked> grid</label>
<label class="chk"><input id="f-glow" type="checkbox" checked> glow</label>
<label class="chk"><input id="f-pulse" type="checkbox"> pulse</label>
</div>
<div class="dz" id="f-drop" role="button" tabindex="0" aria-label="File dropzone: drop files or press Enter to choose"><span class="dz-label">drop files here or tap to choose</span><input id="f-file" type="file" multiple hidden></div>
<ul id="f-files"></ul>
<canvas id="f-canvas" class="k-cv" aria-hidden="true"></canvas>
<pre id="f-out" aria-label="form state"></pre>
</section>
<section class="card uni" id="m-unicode" aria-labelledby="h-unicode">
<h2 id="h-unicode">Unicode, emoji, RTL &amp; links <span class="k">SHAPING · BIDI</span></h2>
<p class="d">Real links (Cmd/Ctrl+click opens a new tab, long-press on mobile) and full text shaping in DOM, mirrored on canvas below.</p>
<p>Read the <a href="https://github.com/acoyfellow/cosmic">source on GitHub</a>, the agent guide at <a href="/llms.txt">llms.txt</a>, or race it in <a href="/bench">the benchmark</a> 🚀🛰️ 👩🏽‍💻 🏳️‍🌈 🇯🇵 🧑‍🚀</p>
<p class="cjk" lang="ja">宇宙はキャンバスで描画されます。<span lang="zh">画布原生布局。</span><span lang="ko">캔버스 네이티브 레이아웃.</span></p>
<p dir="rtl" lang="ar">كوزميك يرسم الواجهات على اللوحة، مع نص عربي متصل و<bdi>2400</bdi> عقدة حية.</p>
<p dir="rtl" lang="he">קוסמיק מצייר ממשקים על קנבס — עם טקסט עברי ו־<bdi>2,400</bdi> צמתים. <a href="https://customer0.dev">customer0</a></p>
<p>Mixed bidi: English with <span dir="rtl" lang="he">עברית</span> and <span dir="rtl" lang="ar">العربية</span> inline · combining: é ñ ǘ · math: ∑ ∫ ≠ √ · zalgo-safe.</p>
<canvas id="u-canvas" class="k-cv" aria-hidden="true"></canvas>
</section>
<section class="card wide" id="m-tiling" aria-labelledby="h-tiling">
<h2 id="h-tiling">CMUX-style BSP tiling <span class="k">DRAG · SPLIT · SWAP · RESIZE</span></h2>
<p class="d">Drag a pane header onto another pane: drop on an edge to split, in the centre to swap. Drag the gutters (or focus one and use arrow keys) to resize. <b>+</b> splits, <b>×</b> closes.</p>
<div class="bar"><span class="meta" id="bsp-tree"></span></div>
<div id="bsp"><div id="bsp-drop" hidden></div></div>
</section>
</div>`;
}

export function renderKitchen() {
  return `${head('cosmic kitchen sink — all the web tech', 'Interactive web-tech stress modules for cosmic: a 1,000-row canvas-virtualized sortable table, a Web Audio synth with a real AnalyserNode FFT, native form controls, Unicode / emoji / RTL / links and a CMUX-style drag-and-drop BSP tiling widget.', '/kitchen-sink', KITCHEN_CSS)}
<body>
<div class="wrap">
${topNav('/kitchen-sink')}
<p class="k">KITCHEN SINK · ALL THE WEB TECH</p>
<h1>Everything the web does, on one page.</h1>
<p class="lede">Canvas where it is faster, native DOM where it is better. A virtualized 1,000-row table, a Web Audio synth with a real FFT, every native form control, the hard parts of Unicode, and a drag-and-drop tiling window manager.</p>
${kitchenBody()}
<footer>cosmic · customer0 · MIT · <a href="https://github.com/acoyfellow/cosmic">github.com/acoyfellow/cosmic</a></footer>
</div>
<script>${THEME_JS}</script>
<script>${NAME_SHIM}
(${kitchenMain.toString()})(${jsonScript({ rows: 1000, modules: KITCHEN_MODULES })});</script>
</body>
</html>`;
}
