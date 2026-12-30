// Cosmic Brand System — Wormhole Shift + #07 Turbine Spin (animated default)
// Zero thin lines · 60 FPS GPU-composited · respects prefers-reduced-motion

export const COSMIC_MARK_STATIC_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <rect width="64" height="64" rx="14" fill="#141312"/>
  <path d="M6 30A22 22 0 0 1 50 30H37A9 9 0 0 0 19 30Z" fill="#faf9f7"/>
  <path d="M58 34A22 22 0 0 1 14 34H27A9 9 0 0 0 45 34Z" fill="#f38020"/>
</svg>`;

export const COSMIC_MARK_ANIMATED_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <style>
    .t,.b{transform-origin:32px 32px}
    .t{animation:ct 11s cubic-bezier(.45,0,.2,1) infinite}
    .b{animation:cb 11s cubic-bezier(.45,0,.2,1) infinite}
    @keyframes ct{
      0%,52%{transform:rotate(0deg) translate(0,0)}
      60%{transform:rotate(12deg) translate(2px,-1.5px)}
      74%{transform:rotate(180deg) translate(0,-2.4px)}
      82%,90%{transform:rotate(180deg) translate(0,0)}
      98%,100%{transform:rotate(360deg) translate(0,0)}
    }
    @keyframes cb{
      0%,52%{transform:rotate(0deg) translate(0,0)}
      60%{transform:rotate(12deg) translate(-2px,1.5px)}
      74%{transform:rotate(180deg) translate(0,2.4px)}
      82%,90%{transform:rotate(180deg) translate(0,0)}
      98%,100%{transform:rotate(360deg) translate(0,0)}
    }
    @media(prefers-reduced-motion:reduce){.t,.b{animation:none}}
  </style>
  <rect width="64" height="64" rx="14" fill="#141312"/>
  <path class="t" d="M6 30A22 22 0 0 1 50 30H37A9 9 0 0 0 19 30Z" fill="#faf9f7"/>
  <path class="b" d="M58 34A22 22 0 0 1 14 34H27A9 9 0 0 0 45 34Z" fill="#f38020"/>
</svg>`;

export const COSMIC_MARK_LIGHT_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <rect width="64" height="64" rx="14" fill="#faf9f7"/>
  <path d="M6 30A22 22 0 0 1 50 30H37A9 9 0 0 0 19 30Z" fill="#141312"/>
  <path d="M58 34A22 22 0 0 1 14 34H27A9 9 0 0 0 45 34Z" fill="#f38020"/>
</svg>`;

export const COSMIC_MARK_MONO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <path d="M6 30A22 22 0 0 1 50 30H37A9 9 0 0 0 19 30Z" fill="currentColor"/>
  <path d="M58 34A22 22 0 0 1 14 34H27A9 9 0 0 0 45 34Z" fill="currentColor" opacity="0.6"/>
</svg>`;

export const COSMIC_WORDMARK_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 64" fill="none">
  <rect width="64" height="64" rx="14" fill="#141312"/>
  <path d="M6 30A22 22 0 0 1 50 30H37A9 9 0 0 0 19 30Z" fill="#faf9f7"/>
  <path d="M58 34A22 22 0 0 1 14 34H27A9 9 0 0 0 45 34Z" fill="#f38020"/>
  <text x="80" y="43" fill="#faf9f7" font-family="Google Sans Flex, system-ui, -apple-system, sans-serif" font-size="34" font-weight="600" letter-spacing="-0.03em">cosmic</text>
</svg>`;

export const COSMIC_FAVICON_SVG = COSMIC_MARK_ANIMATED_SVG;
export const COSMIC_MARK_SVG = COSMIC_MARK_ANIMATED_SVG;

export const MARKS = {
  'wormhole-shift': { id: 'wormhole-shift', name: 'Wormhole Shift', svg: COSMIC_MARK_ANIMATED_SVG },
  'eclipse-c': { id: 'eclipse-c', name: 'Eclipse C', svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#141312"/><path d="M47.17 18.24A22 22 0 1 0 47.17 45.76A16 16 0 1 1 47.17 18.24Z" fill="#f38020"/><path d="M41 21Q43.5 29.5 52 32Q43.5 34.5 41 43Q38.5 34.5 30 32Q38.5 29.5 41 21Z" fill="#e8b959"/></svg>` },
  'quasar-fold': { id: 'quasar-fold', name: 'Quasar Fold', svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#141312"/><path d="M32 5Q26 26 5 32Q26 38 32 59Z" fill="#f38020"/><path d="M32 5Q38 26 59 32Q38 38 32 59Z" fill="#e8b959"/></svg>` },
  'impact': { id: 'impact', name: 'Impact', svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#f38020"/><path d="M46 6L40 24L58 18L34.24 48.8A14 14 0 1 1 15.2 29.76Z" fill="#141312"/><circle cx="22" cy="42" r="6" fill="#faf9f7"/></svg>` },
};

export function renderBrandPage() {
  return `<!doctype html>
<html lang="en" data-mode="dark">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>cosmic · Brand &amp; Interface System</title>
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Google+Sans+Flex:opsz,wght@6..144,400..700&family=Google+Sans+Code:wght@400..600&display=swap" rel="stylesheet">
<style>
:root{
  --font-sans:"Google Sans Flex",-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;
  --font-mono:"Google Sans Code",ui-monospace,SFMono-Regular,Menlo,monospace;
  --canvas:#141312;--surface:#1b1a18;--recessed:#100f0e;--line:#2c2a27;--line-hi:#423e3a;
  --fg:#faf9f7;--mut:#a29d97;--dim:#736e68;
  --brand:#f38020;--gold:#e8b959;--good:#4cc38a;--bad:#ef4444;
  --r-sm:8px;--r-md:12px;--r-lg:16px;
}
[data-mode="light"]{
  --canvas:#faf9f7;--surface:#ffffff;--recessed:#f2efe9;--line:#e4dfd6;--line-hi:#cbc3b6;
  --fg:#141312;--mut:#5e5a55;--dim:#8a847c;
  --brand:#d96b10;--gold:#b8841f;--good:#15803d;--bad:#dc2626;
}
*{box-sizing:border-box}
html,body{margin:0;background:var(--canvas);color:var(--fg);font:400 15px/1.6 var(--font-sans);-webkit-font-smoothing:antialiased}
code,pre,.mono{font-family:var(--font-mono)}
.num{font-variant-numeric:tabular-nums}
a{color:inherit;text-decoration:none}

.topbar{position:sticky;top:0;z-index:20;height:64px;background:color-mix(in srgb,var(--canvas) 90%,transparent);backdrop-filter:blur(12px);border-bottom:1px solid var(--line);display:flex;align-items:center}
.topbar-in{width:100%;max-width:var(--page-max,1080px);margin:0 auto;padding:0 20px;display:flex;align-items:center;justify-content:space-between;gap:16px}
.id{display:inline-flex;align-items:center;gap:10px;font-weight:600;font-size:15px;letter-spacing:-.02em}
.id span{color:var(--mut);font-weight:400}
.nav{display:none;gap:4px}
@media(min-width:900px){.nav{display:flex}}
.nav a{padding:6px 11px;border-radius:var(--r-sm);font-size:13.5px;color:var(--mut)}
.nav a:hover{color:var(--fg);background:var(--surface)}
.btn{font:inherit;font-size:13px;font-weight:500;padding:7px 13px;border-radius:var(--r-sm);border:1px solid var(--line);background:var(--surface);color:var(--fg);cursor:pointer;display:inline-flex;align-items:center;gap:7px;transition:border-color .15s}
.btn:hover{border-color:var(--brand)}
.btn.pri{background:var(--brand);color:#141312;border-color:var(--brand);font-weight:600}
.seg{display:inline-flex;gap:3px;padding:3px;border-radius:10px;background:var(--recessed);border:1px solid var(--line)}
.seg button{font:inherit;font-size:12.5px;font-weight:500;padding:5px 11px;border:0;border-radius:7px;background:transparent;color:var(--mut);cursor:pointer}
.seg button.on{background:var(--brand);color:#141312;font-weight:600}

main{max-width:1180px;margin:0 auto;padding:56px 24px 104px;display:grid;gap:76px}
.hero{display:grid;grid-template-columns:1fr auto;gap:32px;align-items:center}
@media(max-width:760px){.hero{grid-template-columns:1fr}}
.kicker{font-family:var(--font-mono);font-size:12px;color:var(--brand);letter-spacing:.06em;text-transform:uppercase}
h1{margin:6px 0 12px;font-size:clamp(32px,4.5vw,48px);line-height:1.06;letter-spacing:-.035em}
.lead{margin:0;color:var(--mut);font-size:16.5px;max-width:640px;line-height:1.55}
.hero-plate{width:176px;height:176px;border-radius:28px;background:var(--surface);border:1px solid var(--line);display:grid;place-items:center}
.hero-plate svg{width:112px;height:112px}

section{display:grid;gap:22px;scroll-margin-top:86px}
h2{margin:0;font-size:23px;letter-spacing:-.025em;padding-bottom:12px;border-bottom:1px solid var(--line)}
h3{margin:0;font-size:15.5px;letter-spacing:-.01em}
.grid{display:grid;gap:16px;grid-template-columns:repeat(auto-fit,minmax(250px,1fr))}
.grid2{display:grid;gap:16px;grid-template-columns:repeat(auto-fit,minmax(320px,1fr))}
.card{background:var(--surface);border:1px solid var(--line);border-radius:var(--r-lg);padding:22px;display:grid;gap:14px;align-content:start}
.stage{height:160px;border-radius:var(--r-md);display:grid;place-items:center;border:1px solid var(--line)}
.stage.dark{background:#141312;color:#faf9f7}
.stage.light{background:#faf9f7;color:#141312}
.stage.amber{background:#f38020;color:#141312}
.stage svg{width:88px;height:88px;display:block}
.strip{display:flex;align-items:flex-end;gap:20px;flex-wrap:wrap;padding:18px 22px;background:var(--recessed);border:1px solid var(--line);border-radius:var(--r-md)}
.sz{display:grid;justify-items:center;gap:6px;font-family:var(--font-mono);font-size:11px;color:var(--mut)}
.tab-mock{margin-left:auto;display:inline-flex;align-items:center;gap:8px;padding:7px 12px;border-radius:9px;background:var(--surface);border:1px solid var(--line);font-size:12.5px}

/* Wormhole Turbine Spin (#07) controllable live */
.wh .t,.wh .b{transform-origin:32px 32px}
.wh.spin .t{animation:wt calc(11s / var(--rate, 1)) cubic-bezier(.45,0,.2,1) infinite}
.wh.spin .b{animation:wb calc(11s / var(--rate, 1)) cubic-bezier(.45,0,.2,1) infinite}
@keyframes wt{0%,52%{transform:rotate(0deg) translate(0,0)}60%{transform:rotate(12deg) translate(2px,-1.5px)}74%{transform:rotate(180deg) translate(0,-2.4px)}82%,90%{transform:rotate(180deg) translate(0,0)}98%,100%{transform:rotate(360deg) translate(0,0)}}
@keyframes wb{0%,52%{transform:rotate(0deg) translate(0,0)}60%{transform:rotate(12deg) translate(-2px,1.5px)}74%{transform:rotate(180deg) translate(0,2.4px)}82%,90%{transform:rotate(180deg) translate(0,0)}98%,100%{transform:rotate(360deg) translate(0,0)}}
@media(prefers-reduced-motion:reduce){.wh.spin .t,.wh.spin .b{animation:none}}

.swatches{display:grid;gap:12px;grid-template-columns:repeat(auto-fill,minmax(168px,1fr))}
.sw{background:var(--surface);border:1px solid var(--line);border-radius:var(--r-md);overflow:hidden;cursor:pointer;text-align:left;padding:0;color:inherit;font:inherit}
.sw:hover{border-color:var(--brand)}
.sw i{display:block;height:68px;border-bottom:1px solid var(--line)}
.sw .meta{padding:11px 12px;display:grid;gap:2px}
.sw strong{font-size:13px}
.sw span{font-family:var(--font-mono);font-size:11.5px;color:var(--mut)}

pre{margin:0;padding:14px 16px;border-radius:var(--r-md);background:var(--recessed);border:1px solid var(--line);font-size:12.5px;line-height:1.55;overflow-x:auto;color:var(--fg)}
.row{display:flex;flex-wrap:wrap;gap:10px;align-items:center}
.badge{font-family:var(--font-mono);font-size:11.5px;padding:3px 9px;border-radius:999px;border:1px solid var(--line);background:var(--recessed);color:var(--mut)}
.badge.brand{border-color:color-mix(in srgb,var(--brand) 50%,transparent);color:var(--brand)}
.badge.good{border-color:color-mix(in srgb,var(--good) 50%,transparent);color:var(--good)}
.badge.bad{border-color:color-mix(in srgb,var(--bad) 50%,transparent);color:var(--bad)}
table{width:100%;border-collapse:collapse;font-size:13.5px}
th,td{text-align:left;padding:10px 12px;border-bottom:1px solid var(--line)}
th{font-family:var(--font-mono);font-size:11.5px;color:var(--mut);text-transform:uppercase;letter-spacing:.05em}
.do{color:var(--good);font-weight:600}
.dont{color:var(--bad);font-weight:600}
.toast{position:fixed;bottom:20px;right:20px;background:var(--fg);color:var(--canvas);padding:8px 14px;border-radius:999px;font-size:12.5px;font-weight:500;opacity:0;transform:translateY(8px);transition:all .18s;pointer-events:none}
.toast.on{opacity:1;transform:translateY(0)}
</style>
</head>
<body>
<header class="topbar">
  <div class="topbar-in">
    <a class="id" href="/">
      <svg class="wh spin" width="28" height="28" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#141312"/><path class="t" d="M6 30A22 22 0 0 1 50 30H37A9 9 0 0 0 19 30Z" fill="#faf9f7"/><path class="b" d="M58 34A22 22 0 0 1 14 34H27A9 9 0 0 0 45 34Z" fill="#f38020"/></svg>
      cosmic <span>/ brand</span>
    </a>
    <nav class="nav">
      <a href="#mark">Mark</a>
      <a href="#motion">Motion</a>
      <a href="#worlds">Same Ink</a>
      <a href="#colour">Colour</a>
      <a href="#type">Type</a>
      <a href="#voice">Voice</a>
      <a href="#use">In Use</a>
    </nav>
    <div class="row">
      <button class="btn" id="mode-btn" type="button">Light mode</button>
      <a class="btn pri" href="/">Open cosmic</a>
    </div>
  </div>
</header>

<main>
  <header class="hero">
    <div>
      <div class="kicker">Brand &amp; Interface System · v0.1.0</div>
      <h1>Wormhole Shift.<br>Two halves. One opening.</h1>
      <p class="lead">
        Zero thin lines. Two heavy offset half-rings spinning around a shared void — readable at 16px in a browser tab, 60 FPS in WebGL2, and 1.4 MB in a native Metal window.
      </p>
      <div class="row" style="margin-top:18px">
        <div class="seg" id="rate-seg">
          <button type="button" data-rate="1" class="on">Turbine Spin (1×)</button>
          <button type="button" data-rate="2.2">Active (2.2×)</button>
          <button type="button" data-rate="0">Static</button>
        </div>
        <a class="btn pri" href="/brand/cosmic-mark.svg" download="cosmic-mark.svg">Download SVG</a>
      </div>
    </div>
    <div class="hero-plate">
      <svg class="wh spin" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#141312"/><path class="t" d="M6 30A22 22 0 0 1 50 30H37A9 9 0 0 0 19 30Z" fill="#faf9f7"/><path class="b" d="M58 34A22 22 0 0 1 14 34H27A9 9 0 0 0 45 34Z" fill="#f38020"/></svg>
    </div>
  </header>

  <section id="mark">
    <h2>Mark</h2>
    <p style="margin:0;color:var(--mut);max-width:720px">Two thick semi-annuli (outer radius <code>22</code>, inner void radius <code>9</code>) offset horizontally by <code>±4px</code> and vertically by <code>±2px</code>. No strokes, no hairlines, no gradients. Every surface holds contrast down to <code>16×16px</code>.</p>
    <div class="grid">
      <div class="card">
        <div class="stage dark"><svg class="wh spin" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#141312"/><path class="t" d="M6 30A22 22 0 0 1 50 30H37A9 9 0 0 0 19 30Z" fill="#faf9f7"/><path class="b" d="M58 34A22 22 0 0 1 14 34H27A9 9 0 0 0 45 34Z" fill="#f38020"/></svg></div>
        <div class="row" style="justify-content:space-between">
          <div><strong>Obsidian Dark (Primary)</strong><div class="mono" style="font-size:12px;color:var(--mut)">#141312 · #faf9f7 · #f38020</div></div>
          <button class="btn" type="button" data-copy="anim">Copy Animated SVG</button>
        </div>
      </div>
      <div class="card">
        <div class="stage light"><svg class="wh spin" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#faf9f7"/><path class="t" d="M6 30A22 22 0 0 1 50 30H37A9 9 0 0 0 19 30Z" fill="#141312"/><path class="b" d="M58 34A22 22 0 0 1 14 34H27A9 9 0 0 0 45 34Z" fill="#f38020"/></svg></div>
        <div class="row" style="justify-content:space-between">
          <div><strong>Warm Paper Light</strong><div class="mono" style="font-size:12px;color:var(--mut)">#faf9f7 · #141312 · #f38020</div></div>
          <button class="btn" type="button" data-copy="light">Copy SVG</button>
        </div>
      </div>
      <div class="card">
        <div class="stage amber"><svg class="wh spin" viewBox="0 0 64 64"><path class="t" d="M6 30A22 22 0 0 1 50 30H37A9 9 0 0 0 19 30Z" fill="currentColor"/><path class="b" d="M58 34A22 22 0 0 1 14 34H27A9 9 0 0 0 45 34Z" fill="currentColor" opacity="0.6"/></svg></div>
        <div class="row" style="justify-content:space-between">
          <div><strong>Monochrome Stamp</strong><div class="mono" style="font-size:12px;color:var(--mut)">currentColor · single ink</div></div>
          <button class="btn" type="button" data-copy="mono">Copy SVG</button>
        </div>
      </div>
    </div>

    <div class="strip">
      ${[16, 20, 24, 32, 48, 64].map((px) => `<div class="sz"><svg class="wh spin" width="${px}" height="${px}" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#141312"/><path class="t" d="M6 30A22 22 0 0 1 50 30H37A9 9 0 0 0 19 30Z" fill="#faf9f7"/><path class="b" d="M58 34A22 22 0 0 1 14 34H27A9 9 0 0 0 45 34Z" fill="#f38020"/></svg><span>${px}px</span></div>`).join('')}
      <div class="tab-mock">
        <svg class="wh spin" width="16" height="16" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#141312"/><path class="t" d="M6 30A22 22 0 0 1 50 30H37A9 9 0 0 0 19 30Z" fill="#faf9f7"/><path class="b" d="M58 34A22 22 0 0 1 14 34H27A9 9 0 0 0 45 34Z" fill="#f38020"/></svg>
        <span>cosmic.customer0.dev</span>
      </div>
    </div>
  </section>

  <section id="motion">
    <h2>Motion Grammar · #07 Turbine Spin</h2>
    <div class="grid2">
      <div class="card">
        <h3>Physics &amp; Timing</h3>
        <p style="margin:0;color:var(--mut)">Both halves rotate linearly around <code>(32, 32)</code> over <code>2.2s</code> while breathing apart <code>±2.5px</code> at the <code>180°</code> apex. Pure GPU-composited <code>transform</code> — zero layout reflow, zero JS timer, automatically halted under <code>prefers-reduced-motion: reduce</code>.</p>
        <div class="row">
          <span class="badge brand">2.2s linear</span>
          <span class="badge">±2.5px breath</span>
          <span class="badge good">0ms main thread</span>
        </div>
      </div>
      <div class="card">
        <h3>Keyframes</h3>
        <pre>@keyframes ct { 0%{transform:rotate(0deg)} 50%{transform:rotate(180deg) translateY(-2.5px)} 100%{transform:rotate(360deg)} }
@keyframes cb { 0%{transform:rotate(0deg)} 50%{transform:rotate(180deg) translateY(2.5px)} 100%{transform:rotate(360deg)} }</pre>
      </div>
    </div>
  </section>

  <section id="worlds">
    <h2>Same Ink, Different Worlds</h2>
    <p style="margin:0;color:var(--mut);max-width:740px">One <code>COSM</code> wire spec renders across three runtimes with deterministic draw-list parity (<code>0 / 30,000</code> fuzzed mismatches across Node, Chrome, and native Blood).</p>
    <div class="grid">
      <div class="card">
        <span class="badge brand">WebGL2 / Canvas</span>
        <h3>Browser &amp; MCP Apps</h3>
        <p style="margin:0;color:var(--mut)">60 FPS Canvas2D + raw WebGL2 4D shaders. Live <code>315 B</code> gzip WASM hot-swaps with <code>0</code> dropped frames across 1,000 swaps.</p>
        <a class="btn" href="/transfusion">Open /transfusion</a>
      </div>
      <div class="card">
        <span class="badge">Edge SSR HTML</span>
        <h3>Cloudflare Workers</h3>
        <p style="margin:0;color:var(--mut)">Zero-hydration semantic HTML compiled directly from <code>COSM</code> at the edge (<code>~1.6×</code> fewer tokens than JSON, <code>~6–8×</code> fewer than HTML).</p>
        <a class="btn" href="/cosm">Open /cosm</a>
      </div>
      <div class="card">
        <span class="badge good">1.4 MB Metal GPU</span>
        <h3>Native macOS (Blood)</h3>
        <p style="margin:0;color:var(--mut)">Standalone <code>1.4 MB</code> Mach-O ARM64 window synced live via <code>TransfusionRoom</code> Durable Object WebSockets — zero Electron, zero WebView.</p>
        <a class="btn" href="/4d">Open /4d</a>
      </div>
    </div>
  </section>

  <section id="colour">
    <h2>Colour</h2>
    <div class="swatches">
      <button class="sw" data-hex="#141312"><i style="background:#141312"></i><div class="meta"><strong>Obsidian</strong><span>#141312 · canvas</span></div></button>
      <button class="sw" data-hex="#1b1a18"><i style="background:#1b1a18"></i><div class="meta"><strong>Card</strong><span>#1b1a18 · surface</span></div></button>
      <button class="sw" data-hex="#2c2a27"><i style="background:#2c2a27"></i><div class="meta"><strong>Hairline</strong><span>#2c2a27 · border</span></div></button>
      <button class="sw" data-hex="#faf9f7"><i style="background:#faf9f7"></i><div class="meta"><strong>Warm Paper</strong><span>#faf9f7 · ink</span></div></button>
      <button class="sw" data-hex="#a29d97"><i style="background:#a29d97"></i><div class="meta"><strong>Stone</strong><span>#a29d97 · muted</span></div></button>
      <button class="sw" data-hex="#f38020"><i style="background:#f38020"></i><div class="meta"><strong>Molten Amber</strong><span>#f38020 · brand</span></div></button>
      <button class="sw" data-hex="#e8b959"><i style="background:#e8b959"></i><div class="meta"><strong>Ochre Gold</strong><span>#e8b959 · telemetry</span></div></button>
      <button class="sw" data-hex="#4cc38a"><i style="background:#4cc38a"></i><div class="meta"><strong>Verified</strong><span>#4cc38a · pass</span></div></button>
      <button class="sw" data-hex="#ef4444"><i style="background:#ef4444"></i><div class="meta"><strong>Rejected</strong><span>#ef4444 · fail-stop</span></div></button>
    </div>
  </section>

  <section id="type">
    <h2>Type</h2>
    <div class="grid2">
      <div class="card">
        <div class="kicker">UI &amp; Display</div>
        <div style="font-size:32px;font-weight:600;letter-spacing:-.03em;line-height:1.1">Google Sans Flex</div>
        <p style="margin:0;color:var(--mut)">Display headlines use <code>-0.03em</code> tracking. Live counters, latencies, and byte counts always set <code>font-variant-numeric: tabular-nums</code> so digits never jitter at 60 FPS.</p>
      </div>
      <div class="card">
        <div class="kicker">Wire &amp; Receipts</div>
        <div class="mono" style="font-size:24px;font-weight:500">Google Sans Code</div>
        <pre>col pad=16
  h "This app was rewritten 1,000 times."
  m "WASM Patch" "315 B gzip"
  scene4d #hyper mode=julia4d xw=0.55</pre>
      </div>
    </div>
  </section>

  <section id="voice">
    <h2>Voice</h2>
    <div class="card" style="padding:0;overflow:hidden">
      <table>
        <thead><tr><th>Principle</th><th>Write</th><th>Never write</th></tr></thead>
        <tbody>
          <tr><td>Receipts over adjectives</td><td class="do">315 B gzip, 0 dropped frames across 1,000 swaps.</td><td class="dont">Blazing-fast next-gen revolutionary UI engine!</td></tr>
          <tr><td>Concrete mechanics</td><td class="do">Rejected before swap: layout_hash mismatch.</td><td class="dont">Something went wrong! Oops!</td></tr>
          <tr><td>Plain builder English</td><td class="do">One wire format for browser, edge, and Metal.</td><td class="dont">Seamlessly empowering omni-channel paradigms.</td></tr>
        </tbody>
      </table>
    </div>
  </section>

  <section id="use">
    <h2>In Use &amp; Downloads</h2>
    <div class="card">
      <div class="row">
        <a class="btn pri" href="/favicon.svg" download="cosmic-favicon.svg">cosmic-favicon.svg (animated)</a>
        <a class="btn" href="/brand/cosmic-mark.svg" download="cosmic-mark.svg">cosmic-mark.svg</a>
        <a class="btn" href="/brand/cosmic-wordmark.svg" download="cosmic-wordmark.svg">cosmic-wordmark.svg</a>
        <a class="btn" href="/icon-192.png" download="icon-192.png">icon-192.png</a>
        <a class="btn" href="/icon-512.png" download="icon-512.png">icon-512.png</a>
      </div>
      <pre>&lt;link rel="icon" href="https://cosmic.customer0.dev/favicon.svg" type="image/svg+xml"&gt;</pre>
    </div>
  </section>
</main>

<div class="toast" id="toast">Copied</div>
<script>
const SVGS = {
  anim: ${JSON.stringify(COSMIC_MARK_ANIMATED_SVG)},
  light: ${JSON.stringify(COSMIC_MARK_LIGHT_SVG)},
  mono: ${JSON.stringify(COSMIC_MARK_MONO_SVG)},
};
const toast = document.getElementById('toast');
let tt = 0;
function showToast(msg) { toast.textContent = msg; toast.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => toast.classList.remove('on'), 1500); }
document.querySelectorAll('[data-copy]').forEach((b) => {
  b.onclick = () => { navigator.clipboard?.writeText(SVGS[b.dataset.copy]); showToast('Copied SVG'); };
});
document.querySelectorAll('.sw').forEach((b) => {
  b.onclick = () => { navigator.clipboard?.writeText(b.dataset.hex); showToast('Copied ' + b.dataset.hex); };
});
document.querySelectorAll('#rate-seg button').forEach((b) => {
  b.onclick = () => {
    document.querySelectorAll('#rate-seg button').forEach((x) => x.classList.remove('on'));
    b.classList.add('on');
    const r = Number(b.dataset.rate);
    document.querySelectorAll('.wh').forEach((el) => {
      if (r === 0) el.classList.remove('spin');
      else { el.classList.add('spin'); el.style.setProperty('--rate', String(r)); }
    });
  };
});
document.getElementById('mode-btn').onclick = (e) => {
  const next = document.documentElement.dataset.mode === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.mode = next;
  e.target.textContent = next === 'dark' ? 'Light mode' : 'Dark mode';
};
</script>
</body>
</html>`;
}
