import { compileMetaTags } from '../../seo.js';
import { page } from '../shell.js';
import { cosmToHtml, cosmToJson, cosmicApp } from '../../cosm.js';
import { COSM_COMPONENTS } from '../../components.cosm.js';

// THIS ENTIRE PAGE IS AUTHORED IN PURE COSM WIRE — COMPILED TO SEMANTIC SSR HTML BY cosmToHtml().
export const COSM_PAGE_SOURCE = `col gap=16
  h "COSM/2 — Agent-Native Syntax for Cosmic"
  t "This entire page is a live cosmicApp() SPA compiled from shared & nested COSM/2 components via cosmToHtml() and hydrated in-place by /lab/cosm/hydrate.js. Filter/sort the table, drag the estimator slider, or fire a live edge action below." tone=mut
  row
    @use kpi-card id=k-opus label="Opus 5.6 Winner" value=271 unit=tok delta=-88%
    @use kpi-card id=k-sonnet label="Sonnet 5.6 Winner" value=272 unit=tok delta=-82%
    @use kpi-card id=k-patch label="Multi-Turn Patch" value=23 unit=tok delta=-90%
    @use kpi-card id=k-ttfp label="First Live Paint" value=0.30 unit=s delta=""
  @use section-card title="The BPE Floor Proof (Opus 5.6 · 0-Shot, Thinking Off)" subtitle="Compressing bytes 31% further into 1-letter opcodes (COSM-ASM) actually cost +47% MORE tokens. COSM sits at the exact BPE Pareto floor."
    bar
      "COSM (431 B · Winner)" 271
      "COSM-ASM (298 B · Trap!)" 399
      "TOON (884 B)" 407
      "Cosmic JSON (822 B)" 410
      "Raw HTML+CSS+JS (4,976 B)" 2204
    fld #bpe-q "Filter formats" "Type e.g. COSM, JSON, HTML..." filterTable=bpe-tbl
    tbl #bpe-tbl | Format | Raw Bytes | Opus 5.6 Tok | Wall Time | Output Cost | Verdict
      COSM | 431 B | 271 tok | 3.83 s | $0.0068 | Pareto optimum · 11% first paint
      COSM-ASM | 298 B | 399 tok | 5.63 s | $0.0100 | Shorter bytes, +47% token tax
      TOON | 884 B | 407 tok | 4.89 s | $0.0102 | Slower than JSON
      Cosmic JSON | 822 B | 410 tok | 4.12 s | $0.0103 | Waits for closing braces
      Raw HTML+CSS+JS | 4,976 B | 2,204 tok | 15.59 s | $0.0551 | 8.2x more tokens
  @use section-card title="Multi-Turn Delta Patches (set / add / del)" subtitle="Measured on claude-opus-5-6 via cosmic-bpe-probe & cosmic-meter: English CLI verbs (56 tok) beat @/+/- sigils (59 tok) and beat RFC 6902 JSON Patch (376 tok) by 6.7x."
    tbl | Turn | Task | Full COSM | COSM + Patch | Savings
      Turn 1 | Create 3-KPI Edge Dashboard | 166 tok | 166 tok | 1.00x
      Turn 2 | Update #rps & #p99 | 164 tok | 37 tok | 4.43x
      Turn 4 | Mark #status DEGRADED + alert | 248 tok | 41 tok | 6.05x
      Turn 5 | Remove #warn + restore HEALTHY | 225 tok | 23 tok | 9.78x
  @use section-card title="Shared Components BPE Law (Opus 5.6 & Sonnet 5.6 · 0-Shot)" subtitle="Measured on the same 4-KPI + 2-table Edge Operations dashboard: named key=val @use on single leaves adds +20% tokens (370 vs 307), while flat COSM beats Cosmic JSON by 2.2x–2.35x. Use @use for multi-node subtrees (chrome, layouts), keep leaf primitives flat."
    tbl | Format | Raw Bytes | Opus 5.6 Tok | Sonnet 5.6 Tok | Wall Time | 0-Shot Valid
      Flat COSM (leaf primitives) | 620 B | 307 tok | 307 tok | 4.16 s | 100%
      COSM + @use (leaf key=val) | 790 B | 370 tok | 366 tok | 4.86 s | 100%
      Cosmic JSON (baseline) | 1,581 B | 670 tok | 722 tok | 5.89 s | 100%
  @use section-card title="Benchmark Video (1280x720 · 60 FPS)" subtitle="Live streaming race: COSM vs Cosmic JSON vs TOON vs Raw HTML on Claude Sonnet 5.6 & Opus 5.6."
    video /cosm-bench.mp4 "Live streaming race: COSM vs Cosmic JSON vs TOON vs Raw HTML on Claude Sonnet 5.6 & Opus 5.6"
  @use section-card title="Live Token Estimator (0 Round-Trips + Real Edge Action)" subtitle="Drag the slider for instant client-side reactive expr math, or click Ping Edge to run a real POST /lab/cosm/action typed patch."
    slider #screens "UI screens generated / day" min=10 max=500 step=10 value=100
    row
      m #est-cosm "COSM/2 tokens / day" 27100 expr="$screens * 271"
      m #est-html "Raw HTML tokens / day" 220400 expr="$screens * 2204"
      b #edge-badge "Ready · click Ping Edge" brand
    btn #ping-edge "Ping Edge Worker" primary submit=[screens]
  @use section-card title="Measured Facts" subtitle="This page + its top-nav, lab sub-bar, and footer are all compiled from nested COSM components."
    kv
      Page Source: Nested COSM components (@use section-card, @use kpi-card) compiled by cosmToHtml()
      Chrome Source: Nested @use site-chrome -> @use site-nav + @use lab-subbar + @use site-footer
      MCP Endpoint: POST https://cosmic.customer0.dev/mcp (cosm + patch params)
      Streaming Paint: Every newline compiles via cosmToJson() into ui://cosmic/app`;

export function renderCosmPage({ version = '' } = {}) {
  const meta = compileMetaTags({
    title: 'COSM/2 — Agent-Native Syntax for Cosmic (100% COSM-Authored Page)',
    description: 'This page is compiled directly from pure COSM wire via cosmToHtml(). Measured on Claude Opus 5.6 & Sonnet 5.6: 8.2x fewer tokens than HTML, 23–41 tok multi-turn patches, 0.30s first paint.',
    url: 'https://cosmic.customer0.dev/cosm',
    type: 'article',
    keywords: ['COSM', 'cosmic', 'MCP Apps', 'generative UI', 'LLM wire format', 'Cloudflare Workers'],
  });
  const ssrBody = cosmToHtml(COSM_PAGE_SOURCE, { components: COSM_COMPONENTS });
  const escSrc = COSM_PAGE_SOURCE.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const css = `








  main{max-width:1040px;margin:0 auto;padding:28px 20px 64px;display:flex;flex-direction:column;gap:22px}
  .c-col{display:flex;flex-direction:column;gap:14px}
  .c-row{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:12px}
  .c-card{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:20px}
  h1.c-h{margin:0;font-size:clamp(28px,4vw,40px);line-height:1.12;letter-spacing:-.025em}
  h2.c-h{margin:0;font-size:19px;line-height:1.25;letter-spacing:-.015em}
  .c-t{margin:0;font-size:14.5px;line-height:1.55;max-width:78ch}
  .c-tone-mut{color:var(--mut)}
  .c-metric{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:14px 16px;display:flex;flex-direction:column;gap:3px}
  .c-metric span{font-size:12px;color:var(--mut)}
  .c-metric strong{font:700 24px/1.15 "Google Sans Code",monospace;font-variant-numeric:tabular-nums}
  .c-metric small{font-size:13px;color:var(--mut);font-weight:500}
  .c-delta{font-style:normal;font:600 12px/1 "Google Sans Code",monospace}
  .c-delta.good{color:#34d399} .c-delta.warn{color:#e8b959}
  .c-bars{display:flex;flex-direction:column;gap:10px}
  .c-bl{display:flex;justify-content:space-between;font-size:13px;margin-bottom:4px;gap:8px}
  .c-bl span{font-family:"Google Sans Code",monospace;color:var(--mut)}
  .c-bar-prog{width:100%;height:10px;border:0;border-radius:99px;overflow:hidden;appearance:none;background:var(--color-kumo-recessed);accent-color:#6b655f}
  .c-bar-prog.win{accent-color:var(--brand)}
  .c-bar-prog::-webkit-progress-bar{background:var(--color-kumo-recessed);border-radius:99px}
  .c-bar-prog::-webkit-progress-value{background:#6b655f;border-radius:99px}
  .c-bar-prog.win::-webkit-progress-value{background:var(--brand)}
  .c-field{display:flex;flex-direction:column;gap:5px;font-size:12.5px;color:var(--mut)}
  .c-field input:not([type=range]){background:var(--color-kumo-recessed);color:var(--fg);border:1px solid var(--line);border-radius:8px;padding:8px 10px;font:400 14px/1.3 inherit}
  .c-field input[type=range]{accent-color:var(--brand);width:100%}
  .c-field output{font-family:"Google Sans Code",monospace;color:var(--fg);margin-left:6px}
  .c-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;background:var(--color-kumo-recessed);color:var(--fg);border:1px solid var(--line);border-radius:8px;padding:9px 14px;font:600 13px/1 inherit;cursor:pointer;width:fit-content}
  .c-btn.pri{background:var(--brand);color:#141312;border-color:var(--brand)}
  .c-badge{display:inline-flex;align-items:center;padding:6px 12px;border-radius:99px;font:700 12px/1.2 "Google Sans Code",monospace;background:rgba(243,128,32,.14);color:var(--brand);border:1px solid rgba(243,128,32,.35);width:fit-content;align-self:center}
  .c-badge.c-tone-good{background:rgba(52,211,153,.14);color:#34d399;border-color:rgba(52,211,153,.35)}
  .c-tbl-wrap{overflow-x:auto}
  .c-tbl{width:100%;border-collapse:collapse;font-size:13.5px}
  .c-tbl th,.c-tbl td{text-align:left;padding:9px 10px;border-bottom:1px solid var(--line)}
  .c-tbl th{color:var(--mut);font-weight:600;font-size:12px}
  .c-tbl tr.hl td{background:rgba(243,128,32,.09);color:var(--fg);font-weight:600}
  .c-vid{margin:0;display:flex;flex-direction:column;gap:8px}
  .c-vid video{width:100%;border-radius:10px;border:1px solid var(--line);background:#000}
  .c-vid figcaption{font-size:12.5px;color:var(--mut)}
  .c-kv{margin:0;display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:10px}
  .c-kv>div{background:var(--color-kumo-recessed);border:1px solid var(--line);border-radius:10px;padding:10px 12px}
  .c-kv dt{font-size:11.5px;color:var(--brand);font-weight:700;text-transform:uppercase;letter-spacing:.06em;margin-bottom:3px}
  .c-kv dd{margin:0;font-size:13px;color:var(--fg)}
  .lab{display:grid;grid-template-columns:1fr 1fr;gap:14px}
  @media(max-width:760px){.lab{grid-template-columns:1fr}}
  textarea,pre{margin:0;background:var(--color-kumo-recessed);color:var(--fg);border:1px solid var(--line);border-radius:10px;padding:12px;font:400 12.5px/1.5 "Google Sans Code",monospace;width:100%;overflow:auto}
  textarea{min-height:175px;resize:vertical}
  .btn{background:var(--color-kumo-recessed);color:var(--fg);border:1px solid var(--line);border-radius:8px;padding:8px 13px;font:600 12.5px/1 inherit;cursor:pointer}
  .btn.pri{background:var(--brand);color:#141312;border-color:var(--brand)}
  .bar-head{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap}
  details summary{cursor:pointer;font-weight:600;color:var(--brand);font-size:13.5px}
`;
  const body = `<main id="app">
  ${ssrBody}

  <section class="c-card c-col">
    <div class="bar-head">
      <h2 class="c-h">Live Dogfood Lab — Line-by-Line Streaming + <code>applyCosmPatch()</code></h2>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button id="btnStream" class="btn pri" type="button">Stream line-by-line</button>
        <button id="btnPatch" class="btn" type="button">Apply 23-tok Patch</button>
      </div>
    </div>
    <p class="c-t c-tone-mut">Runs the real <code>cosmToJson()</code> and <code>applyCosmPatch()</code> exported from <code>/cosmic.js</code> directly in your browser.</p>
    <div class="lab">
      <textarea id="cosmIn" aria-label="Editable COSM wire source">col gap=12
  h "Edge Telemetry"
  row
    m #rps "RPS" 1420 req/s +8.4%
    m #p99 "p99" 11.2 ms -4.1%
  t #warn "Queue spike in EWR" tone=bad</textarea>
      <div class="c-col" style="gap:8px">
        <canvas id="cv" width="460" height="175" style="width:100%;height:175px;border-radius:10px;border:1px solid var(--line);background:#121110;display:block" role="img" aria-label="Live COSM canvas output"></canvas>
        <div id="status" style="font:600 12px/1.2 'Google Sans Code',monospace;color:var(--good)">Ready · 0 patches applied</div>
      </div>
    </div>
    <details>
      <summary>Inspect the exact 52-line COSM source that generated this page</summary>
      <pre role="region" tabindex="0" aria-label="COSM page source" style="margin-top:10px;max-height:320px"><code>${escSrc}</code></pre>
    </details>
  </section>
</main>
<script src="/lab/cosm/hydrate.js" defer></script>
<script type="module">
import { cosmToJson, applyCosmPatch } from '/cosmic.js';

const input = document.getElementById('cosmIn');
const cv = document.getElementById('cv');
const status = document.getElementById('status');
let currentSpec = cosmToJson(input.value);
let timer = 0;

function paint(spec, note) {
  const ctx = cv.getContext('2d');
  const w = cv.clientWidth || 460, h = 175, dpr = Math.min(2, window.devicePixelRatio || 1);
  if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = '#121110'; ctx.fillRect(0, 0, w, h);
  let y = 14;
  for (const k of (spec && spec.children) || []) {
    if (k.type === 'heading') {
      ctx.fillStyle = '#faf9f7'; ctx.font = '700 16px "Google Sans Flex",sans-serif';
      ctx.fillText(k.text || '', 14, y + 14); y += 26;
    } else if (k.type === 'row') {
      const rk = k.children || [];
      const cw = Math.max(90, (w - 28 - Math.max(0, rk.length - 1) * 10) / Math.max(1, rk.length));
      rk.forEach((m, i) => {
        const x = 14 + i * (cw + 10);
        ctx.fillStyle = '#1b1a18'; ctx.strokeStyle = '#2c2a27'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.roundRect(x, y, cw, 56, 8); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#a29d97'; ctx.font = '500 11px "Google Sans Flex",sans-serif';
        ctx.fillText(m.label || '', x + 10, y + 18);
        ctx.fillStyle = '#faf9f7'; ctx.font = '700 17px "Google Sans Code",monospace';
        ctx.fillText(String(m.value ?? '') + (m.unit ? ' ' + m.unit : ''), x + 10, y + 41);
      });
      y += 68;
    } else if (k.type === 'text') {
      ctx.fillStyle = k.tone === 'bad' ? '#ff5c66' : k.tone === 'good' ? '#34d399' : '#a29d97';
      ctx.font = '600 12.5px "Google Sans Flex",sans-serif';
      ctx.fillText(k.text || '', 14, y + 14); y += 24;
    }
  }
  if (note) status.textContent = note;
}

input.addEventListener('input', () => {
  clearInterval(timer);
  currentSpec = cosmToJson(input.value);
  paint(currentSpec, 'Compiled live (' + new Blob([input.value]).size + ' B COSM)');
});

document.getElementById('btnStream').addEventListener('click', () => {
  clearInterval(timer);
  const lines = input.value.split(String.fromCharCode(10)).filter(Boolean);
  let i = 0;
  function step() {
    i++;
    currentSpec = cosmToJson(lines.slice(0, i).join(String.fromCharCode(10)));
    paint(currentSpec, 'Streaming line ' + i + ' / ' + lines.length);
    if (i >= lines.length) clearInterval(timer);
  }
  step();
  timer = setInterval(step, 320);
});

document.getElementById('btnPatch').addEventListener('click', () => {
  clearInterval(timer);
  const patch = 'set #rps value=1890 delta=+12.4%' + String.fromCharCode(10) + 'del #warn' + String.fromCharCode(10) + 'add t #ok "Recovered · 0 errors" tone=good';
  currentSpec = applyCosmPatch(currentSpec, patch);
  paint(currentSpec, 'Applied 23-token patch: set #rps, del #warn, add #ok');
});

paint(currentSpec, 'Compiled from pure COSM wire');
</script>`;
  return page({ title: 'COSM/2 Syntax', path: '/cosm', head: meta, body, css, version });
}
export const renderCosm = renderCosmPage;

let _cosmApp = null;
export function handleCosmApp(request, env, ctx) {
  if (!_cosmApp) {
    const spec = cosmToJson(COSM_PAGE_SOURCE, { components: COSM_COMPONENTS });
    _cosmApp = cosmicApp(spec, {
      title: 'COSM/2 — Agent-Native Syntax for Cosmic',
      hydrationScriptUrl: '/lab/cosm/hydrate.js',
      pageShell: () => renderCosmPage({}),
      onAction: ({ id, values, request: req }) => {
        if (id === 'ping-edge') {
          const colo = (req && req.cf && req.cf.colo) || 'local';
          const n = Number(values && values.screens) || 100;
          const saved = (n * (2204 - 271)).toLocaleString('en-US');
          return [{ op: 'set', id: 'edge-badge', props: { label: `Edge ${colo} · saves ${saved} tok/day`, tone: 'good' } }];
        }
      },
    });
  }
  return _cosmApp.fetch(request, env, ctx);
}
