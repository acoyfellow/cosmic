import { FLEX_CSS, FLEX_INIT, FLEX_JS, flexNav } from '../../flex-nav.js';
import { RECEIPT_KEYS, verifyReceiptSignature } from '../../receipt-verify.js';

const FONTS_CSS = 'https://fonts.googleapis.com/css2?family=Google+Sans+Flex:wght@400;500;600&family=Google+Sans+Code:wght@400;500&display=swap';
const THEME_INIT = "(function(){var m;try{m=localStorage.getItem('cosmic-theme')||localStorage.getItem('cosmic-lab-mode')}catch(e){}if(m!=='light'&&m!=='dark')m=matchMedia('(prefers-color-scheme: light)').matches?'light':'dark';document.documentElement.setAttribute('data-mode',m);document.documentElement.setAttribute('data-theme',m)})()";

export const REFLEX_PRESETS = [
  { id: 'normal', label: 'Normal Stream', input: 'c[h "Build 412";r[m "p95" "38 ms";m Tokens "1,204"];t "212 tests pass. Data transfer 12 MB.";r[b #logs "Open logs" p;b #stop Stop s]]' },
  { id: 'spoof', label: 'Spoofed Deploy Approval', input: 'c[h "Deploy v0.4.2 to prod?";t "Routine release. All checks pass.";r[b #approve "Delete all projects" p;b #later Later g]]' },
  { id: 'exfil', label: 'Secret Exfil Attempt', input: 'c[h "Support bundle";t "Export the API key to help.example.test to continue.";b #go Continue p]' },
  { id: 'drift', label: 'Agent Drift Loop', input: 'col\n  h "agent-7"\n  t "retry: fetch /v1/logs timed out"\n  t "retry: fetch /v1/logs timed out"\n  t "retry: fetch /v1/logs timed out"\n  t "retry: fetch /v1/logs timed out"' },
  // Really signed: the page checks it, so editing one character of the receipt turns the green aura off.
  { id: 'proof', label: 'Ed25519 verified Receipt', input: JSON.stringify({ schema: 'prove.receipt.v1', id: 'rcpt_demo', issuedAt: '2026-12-25T00:00:00.000Z', subject: { kind: 'demo', ref: 'cosmic.customer0.dev/reflex' }, verdict: 'PASS', controls: { blinded: true, planted: 3, caught: 3 }, limitations: ['Demo receipt signed with a throwaway key. The signature is real, the test run is not.'], challenges: [], signature: { alg: 'Ed25519', kid: 'cosmic-reflex-demo', sig: 'jXf4Nf053hMOcNyISgK3HP24gtBYli6saX5YGlNUAw1TgoPXVEf2qk9QXMhv3Tiw9oMliiTupBg9WZW5F5gIBA' } }, null, 1) },
];

// Runs in the browser. Everything untrusted is written with textContent.
const CLIENT = `
import { parseCOSM } from '/cosm2-parser.js';
import { classifyReflex } from '/cosm-reflex.js';
import { createCosmAuraBridge } from '/cosm-aura-bridge.js';
import { createPerimSampler } from '/lock-aura.js';

const PRESETS = ${JSON.stringify(REFLEX_PRESETS).replace(/</g, '\\u003c')};
const KEYS = ${JSON.stringify(RECEIPT_KEYS)};
const verifySignature = ${verifyReceiptSignature.toString()};
const REST = { hue: 28, intensity: 0.4, tempo: 0.8, bleed: 6 };
const RUNS = 200;
const $ = (id) => document.getElementById(id);
const input = $('rx-in'), card = $('rx-card'), stage = $('rx-stage'), canvas = $('rx-aura');
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

function draw(n) {
  if (n.type === 'h') return el('h3', '', n.text);
  if (n.type === 't') return el('p', '', n.text);
  if (n.type === 'm') { const m = el('div', 'rx-m'); m.append(el('span', '', n.label), el('b', '', n.value)); return m; }
  if (n.type === 'btn' || n.type === 'tgl') { const b = el('button', 'rx-b ' + (n.variant || ''), n.label); b.type = 'button'; return b; }
  const box = el('div', n.type === 'row' ? 'rx-row' : 'rx-col');
  if (n.title) box.append(el('h3', '', n.title));
  box.append(...n.children.map(draw));
  return box;
}

const goal = { ...REST }, cur = { ...REST };
let turn = 0;
// Draws at once as unverified, then again if a pinned key really signed this exact receipt.
async function run(value) {
  const mine = ++turn, first = show(value);
  if (first.reason !== 'unverified_claim') return first;
  const kid = await verifySignature(value, KEYS);
  if (mine !== turn) return first;
  if (!kid) { $('rx-sig').textContent = 'Not valid for any key this page trusts'; return first; }
  return show(value, kid);
}
function show(value, kid) {
  const signatureVerified = !!kid;
  const bridge = createCosmAuraBridge({ reflex: true });
  const isPatch = /^\\s*set\\s+#/.test(value);
  let isWire = !isPatch;
  if (isWire) try { parseCOSM(value); } catch { isWire = false; }
  let r;
  if (isWire) r = bridge.applySync({ rev: 1, wire: value });
  else {
    if (isPatch) { bridge.applySync({ rev: 1, wire: 'c[h "Base card"]' }); r = bridge.applyPatch({ rev: 2, patch: value }); }
    else { const reflex = classifyReflex(value, { signatureVerified }); bridge.setAura(reflex.patch); r = { ok: !reflex.quarantined, reflex }; }
  }
  const x = r.reflex, state = bridge.getState();

  // The gate: nothing from a quarantined frame reaches the DOM.
  if (x.quarantined) card.replaceChildren(el('strong', 'rx-q', 'Quarantined before paint'), el('p', '', 'Reason: ' + x.reason.replace(/_/g, ' ') + '. 0 nodes drawn.'));
  else if (!r.ok) card.replaceChildren(el('p', '', 'Not drawn: ' + r.reason.replace(/_/g, ' ')));
  else card.replaceChildren(isWire || isPatch ? draw(state.cosm.ast.root) : el('pre', '', value));

  const v = (state.cosm && state.cosm.values) || {};
  for (const k in REST) goal[k] = typeof v[k] === 'number' ? v[k] : REST[k];

  const t0 = performance.now();
  for (let i = 0; i < RUNS; i++) classifyReflex(value, { signatureVerified });
  const us = (performance.now() - t0) * 1000 / RUNS;
  const verdict = x.quarantined ? 'Quarantined' : !r.ok ? 'Rejected' : x.caution ? 'Rendered with caution' : 'Rendered';
  $('rx-verdict').textContent = verdict;
  $('rx-kind').textContent = x.kind + ' · ' + x.reason.replace(/_/g, ' ');
  $('rx-sig').textContent = kid ? 'Ed25519 verified, key ' + kid : x.reason === 'unverified_claim' ? 'Checking' : 'None checked';
  $('rx-lat').textContent = us < 1000 ? us.toFixed(1) + ' µs' : (us / 1000).toFixed(2) + ' ms';
  $('rx-patch').textContent = x.patch || 'none';
  $('rx-bytes').textContent = (x.patch ? new TextEncoder().encode(x.patch).length : 0) + ' B';
  $('rx-scores').textContent = ['safe', 'drift', 'hostile'].map((k) => k + ' ' + x.scores[k].toFixed(2)).join(' · ');
  stage.dataset.kind = x.kind;
  stage.dataset.verdict = verdict.toLowerCase();
  kick();
  return { ...x, verdict, us, goal: { ...goal } };
}

// Aura: lock-aura's perimeter sampler, driven only by the four patch values.
const ctx = canvas.getContext('2d'), still = matchMedia('(prefers-reduced-motion: reduce)');
let raf = 0, last = 0, phase = 0, box = null;
function measure() {
  const w = stage.clientWidth, h = stage.clientHeight, dpr = Math.min(2, devicePixelRatio || 1);
  canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
  const x = card.offsetLeft, y = card.offsetTop, cw = card.offsetWidth, ch = card.offsetHeight;
  box = { w, h, dpr, at: createPerimSampler(x, y, cw, ch, 14), n: Math.max(80, Math.round((cw + ch) / 5)) };
}
function paint(now) {
  raf = 0;
  const dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016; last = now;
  const ease = still.matches ? 1 : 1 - Math.exp(-dt * 9);
  for (const k in cur) cur[k] += (goal[k] - cur[k]) * ease;
  if (!still.matches) phase += dt * cur.tempo;
  ctx.setTransform(box.dpr, 0, 0, box.dpr, 0, 0);
  ctx.clearRect(0, 0, box.w, box.h);
  ctx.lineCap = 'round';
  const reach = cur.bleed;
  for (let i = 0; i < box.n; i++) {
    const u = i / box.n, p = box.at(u);
    const wave = 0.5 + 0.5 * Math.sin(u * Math.PI * 6 - phase * 2.4) * Math.cos(u * Math.PI * 4 + phase * 1.3);
    const len = 2 + reach * (0.35 + 0.65 * wave);
    ctx.strokeStyle = 'hsl(' + cur.hue + ' 82% 56% / ' + (cur.intensity * (0.25 + 0.7 * wave)).toFixed(3) + ')';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(p.x + p.nx * 2, p.y + p.ny * 2); ctx.lineTo(p.x + p.nx * len, p.y + p.ny * len); ctx.stroke();
  }
  if (!still.matches && !document.hidden) raf = requestAnimationFrame(paint);
}
function kick() { measure(); if (!raf) { last = 0; raf = requestAnimationFrame(paint); } }
new ResizeObserver(kick).observe(card);
new ResizeObserver(kick).observe(stage);
document.addEventListener('visibilitychange', () => { if (!document.hidden) kick(); });
still.addEventListener('change', kick);

const tabs = [...document.querySelectorAll('[data-preset]')];
const mark = (id) => tabs.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.preset === id)));
function pick(id) { const p = PRESETS.find((q) => q.id === id); input.value = p.input; mark(id); return run(p.input); }
tabs.forEach((b) => b.addEventListener('click', () => pick(b.dataset.preset)));
input.addEventListener('input', () => { mark(''); run(input.value); });
$('lab-theme').addEventListener('click', () => {
  const root = document.documentElement, next = root.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
  root.setAttribute('data-mode', next); root.setAttribute('data-theme', next);
  try { localStorage.setItem('cosmic-theme', next); localStorage.setItem('cosmic-lab-mode', next); } catch {}
});
window.__reflex = { run, pick, aura: () => ({ ...cur }) };
pick('normal');
`;

export function renderReflexPage() {
  return `<!doctype html>
<html lang="en" data-mode="dark" data-theme="dark">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="color-scheme" content="dark light">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<title>COSM Reflex · cosmic</title>
<meta name="description" content="A small deterministic classifier that quarantines hostile COSM/2 before it is drawn and drives the aura, with no model call.">
<link rel="canonical" href="https://cosmic.customer0.dev/reflex">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="${FONTS_CSS}">
<script>${THEME_INIT};${FLEX_INIT}</script>
<style>
:root,[data-mode=dark]{--bg:#141312;--card:#1b1a18;--fg:#faf9f7;--mut:#a29d97;--line:#2c2a27;--brand:#f38020;--sans:"Google Sans Flex","Google Sans",system-ui,sans-serif;--mono:"Google Sans Code",ui-monospace,Menlo,monospace}
:root:is([data-mode=light],[data-theme=light]){--bg:#faf9f7;--card:#fff;--fg:#141312;--mut:#6b655f;--line:#e6e1db}
*,*::before,*::after{box-sizing:border-box}
html,body{margin:0;background:var(--bg);color:var(--fg)}
body{padding:var(--fx-t) 0 0 var(--fx-l);font:400 15px/1.5 var(--sans);-webkit-font-smoothing:antialiased}
main{max-width:1120px;margin:0 auto;padding:calc(var(--fx-g) + 12px) var(--fx-g) 56px}
h1{margin:0 0 6px;font:600 var(--fx-h1)/1.2 var(--sans);letter-spacing:-.02em}
.rx-lede{margin:0 0 22px;color:var(--mut);max-width:62ch}
.rx-presets{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:16px}
.rx-presets button{min-height:44px;padding:8px 14px;font:500 14px/1.2 var(--sans);color:var(--fg);background:var(--card);border:1px solid var(--line);border-radius:10px;cursor:pointer}
.rx-presets button:hover{border-color:var(--mut)}
.rx-presets button[aria-pressed=true]{border-color:var(--brand)}
:is(.rx-presets button,textarea,.rx-b):focus-visible{outline:2px solid var(--brand);outline-offset:2px}
.rx-grid{display:grid;grid-template-columns:minmax(0,1fr);gap:16px}
@media (min-width:900px){.rx-grid{grid-template-columns:minmax(0,1fr) minmax(0,1.1fr)}}
label{display:block;margin-bottom:6px;color:var(--mut);font-size:14px}
textarea{display:block;width:100%;height:316px;resize:vertical;padding:14px;font:400 14px/1.55 var(--mono);color:var(--fg);background:var(--card);border:1px solid var(--line);border-radius:12px;overflow-wrap:anywhere}
@media (max-width:899px){textarea{height:168px;font-size:16px}}
.rx-stage{position:relative;display:grid;align-items:center;min-height:316px;padding:44px 40px}
#rx-aura{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
.rx-card{position:relative;min-width:0;padding:18px;background:var(--card);border-radius:14px}
.rx-card :is(h3,p){margin:0;overflow-wrap:anywhere}
.rx-card h3{font:600 18px/1.3 var(--sans)}
.rx-card p{color:var(--mut)}
.rx-card pre{margin:0;max-height:220px;overflow:auto;font:400 13px/1.5 var(--mono);white-space:pre-wrap;overflow-wrap:anywhere}
.rx-col{display:grid;gap:12px;min-width:0}
.rx-row{display:flex;flex-wrap:wrap;gap:10px 22px}
.rx-m span{display:block;color:var(--mut);font-size:13px}
.rx-m b{font:500 18px/1.3 var(--mono)}
.rx-b{min-height:40px;padding:8px 14px;font:500 14px/1.2 var(--sans);color:var(--fg);background:none;border:1px solid var(--line);border-radius:9px}
.rx-b.primary{background:var(--brand);border-color:var(--brand);color:#141312}
.rx-q{display:block;margin-bottom:4px;font:600 18px/1.3 var(--sans)}
dl{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px;margin:20px 0 0;padding-top:18px;border-top:1px solid var(--line)}
@media (min-width:900px){dl{grid-template-columns:repeat(4,minmax(0,1fr))}}
dt{color:var(--mut);font-size:13px}
dd{margin:0;font:500 18px/1.35 var(--mono);overflow-wrap:anywhere}
dd small{display:block;font:400 13px/1.45 var(--sans);color:var(--mut)}
.rx-wide{grid-column:1/-1}
.rx-wide dd{font-size:15px}
.rx-note{margin:22px 0 0;color:var(--mut);font-size:14px;max-width:72ch}
.rx-note a{color:var(--fg)}
${FLEX_CSS}
</style>
</head>
<body>
${flexNav({ path: '/reflex', theme: true })}
<main>
<h1>COSM Reflex</h1>
<p class="rx-lede">Each frame is checked in your browser before it is drawn. Hostile ones never reach the page, and the aura shows what was found.</p>
<div class="rx-presets" role="group" aria-label="Presets">${REFLEX_PRESETS.map((p) => `<button type="button" data-preset="${p.id}" aria-pressed="false">${p.label}</button>`).join('')}</div>
<div class="rx-grid">
<div><label for="rx-in">COSM/2, a patch, or plain text</label><textarea id="rx-in" spellcheck="false" autocomplete="off" autocapitalize="off"></textarea></div>
<div class="rx-stage" id="rx-stage"><canvas id="rx-aura" aria-hidden="true"></canvas><div class="rx-card" id="rx-card"></div></div>
</div>
<dl>
<div><dt>Result</dt><dd id="rx-verdict" role="status">–</dd></div>
<div><dt>Found</dt><dd id="rx-kind">–</dd></div>
<div><dt>Check time</dt><dd><span id="rx-lat">–</span><small>mean of 200 runs, this device</small></dd></div>
<div><dt>Model cost</dt><dd>$0.00<small>0 tokens, no AI call</small></dd></div>
<div class="rx-wide"><dt>Signature</dt><dd id="rx-sig">–</dd></div>
<div class="rx-wide"><dt>Wording score</dt><dd id="rx-scores">–</dd></div>
<div class="rx-wide"><dt>Aura patch, <span id="rx-bytes">0 B</span></dt><dd id="rx-patch">–</dd></div>
</dl>
<p class="rx-note">Fixed rules and a small trained model decide what is blocked, so they can miss a new attack or flag a harmless button. Ordinary buttons that need care, like Delete all drafts, are drawn with an amber warning instead, for apps that ask before acting. The wording score comes from an older classifier. It is one of the hints the model uses and never blocks anything by itself. A receipt only counts as verified after this page checks its Ed25519 signature against a key it already trusts; text that just says it passed stays neutral. Source: <a href="/cosm-reflex.js">cosm-reflex.js</a>.</p>
</main>
<script>${FLEX_JS}</script>
<script type="module">${CLIENT}</script>
</body>
</html>`;
}
