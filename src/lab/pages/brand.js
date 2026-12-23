// Brand-new 100% original Cosmic mark: "Hyperframe" (4D nested superellipse + rotated aperture + core spark)
// Zero collision with the retired planet-in-orbit mark. Crisp at 16px, 32px, 64px, and 512px.

export const COSMIC_MARK_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" fill="none">
  <rect x="7" y="7" width="50" height="50" rx="14" stroke="#f38020" stroke-width="3.5"/>
  <path d="M16 16L24.5 24.5M48 16L39.5 24.5M16 48L24.5 39.5M48 48L39.5 39.5" stroke="#e8b959" stroke-width="2.5" stroke-linecap="round" opacity="0.85"/>
  <rect x="21" y="21" width="22" height="22" rx="6" transform="rotate(45 32 32)" stroke="#faf9f7" stroke-width="2.75"/>
  <rect x="28" y="28" width="8" height="8" rx="2.5" fill="#f38020"/>
</svg>`;

export const COSMIC_FAVICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" fill="none">
  <rect width="64" height="64" rx="15" fill="#141312"/>
  <rect x="10" y="10" width="44" height="44" rx="12" stroke="#f38020" stroke-width="3.5"/>
  <path d="M18 18L25 25M46 18L39 25M18 46L25 39M46 46L39 39" stroke="#e8b959" stroke-width="2.25" stroke-linecap="round" opacity="0.9"/>
  <rect x="22" y="22" width="20" height="20" rx="5.5" transform="rotate(45 32 32)" stroke="#faf9f7" stroke-width="2.6"/>
  <rect x="28.5" y="28.5" width="7" height="7" rx="2" fill="#f38020"/>
</svg>`;

export const COSMIC_MARK_LIGHT_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" fill="none">
  <rect x="7" y="7" width="50" height="50" rx="14" stroke="#d96b10" stroke-width="3.5"/>
  <path d="M16 16L24.5 24.5M48 16L39.5 24.5M16 48L24.5 39.5M48 48L39.5 39.5" stroke="#b8841f" stroke-width="2.5" stroke-linecap="round"/>
  <rect x="21" y="21" width="22" height="22" rx="6" transform="rotate(45 32 32)" stroke="#141312" stroke-width="2.75"/>
  <rect x="28" y="28" width="8" height="8" rx="2.5" fill="#d96b10"/>
</svg>`;

export const COSMIC_MARK_MONO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" fill="none">
  <rect x="7" y="7" width="50" height="50" rx="14" stroke="currentColor" stroke-width="3.5"/>
  <path d="M16 16L24.5 24.5M48 16L39.5 24.5M16 48L24.5 39.5M48 48L39.5 39.5" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" opacity="0.6"/>
  <rect x="21" y="21" width="22" height="22" rx="6" transform="rotate(45 32 32)" stroke="currentColor" stroke-width="2.75"/>
  <rect x="28" y="28" width="8" height="8" rx="2.5" fill="currentColor"/>
</svg>`;

export const COSMIC_WORDMARK_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 64" fill="none">
  <rect width="64" height="64" rx="15" fill="#141312"/>
  <rect x="10" y="10" width="44" height="44" rx="12" stroke="#f38020" stroke-width="3.5"/>
  <path d="M18 18L25 25M46 18L39 25M18 46L25 39M46 46L39 39" stroke="#e8b959" stroke-width="2.25" stroke-linecap="round"/>
  <rect x="22" y="22" width="20" height="20" rx="5.5" transform="rotate(45 32 32)" stroke="#faf9f7" stroke-width="2.6"/>
  <rect x="28.5" y="28.5" width="7" height="7" rx="2" fill="#f38020"/>
  <text x="80" y="43" fill="#faf9f7" font-family="Google Sans Flex, system-ui, -apple-system, sans-serif" font-size="34" font-weight="600" letter-spacing="-0.03em">cosmic</text>
</svg>`;

export function renderBrandPage() {
  return `<!doctype html>
<html lang="en" data-mode="dark">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>cosmic · Design System & Brand Kit</title>
<link rel="icon" href="/brand/cosmic-favicon.svg" type="image/svg+xml">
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
html,body{margin:0;background:var(--canvas);color:var(--fg);font:400 14.5px/1.6 var(--font-sans);-webkit-font-smoothing:antialiased}
code,pre,.mono{font-family:var(--font-mono)}
a{color:inherit;text-decoration:none}
.topbar{position:sticky;top:0;z-index:20;height:62px;background:color-mix(in srgb,var(--canvas) 90%,transparent);backdrop-filter:blur(12px);border-bottom:1px solid var(--line);display:flex;align-items:center}
.topbar-in{width:100%;max-width:1160px;margin:0 auto;padding:0 24px;display:flex;align-items:center;justify-content:space-between;gap:16px}
.id{display:inline-flex;align-items:center;gap:10px;font-weight:600;font-size:15px;letter-spacing:-.02em}
.id span{color:var(--mut);font-weight:400}
.nav{display:none;gap:6px}
@media(min-width:860px){.nav{display:flex}}
.nav a{padding:6px 11px;border-radius:var(--r-sm);font-size:13px;color:var(--mut)}
.nav a:hover{color:var(--fg);background:var(--surface)}
.btn{font:inherit;font-size:13px;font-weight:500;padding:7px 13px;border-radius:var(--r-sm);border:1px solid var(--line);background:var(--surface);color:var(--fg);cursor:pointer;display:inline-flex;align-items:center;gap:7px;transition:border-color .15s}
.btn:hover{border-color:var(--brand)}
.btn.pri{background:var(--brand);color:#141312;border-color:var(--brand);font-weight:600}
.btn.danger{border-color:color-mix(in srgb,var(--bad) 50%,var(--line));color:var(--bad)}
main{max-width:1160px;margin:0 auto;padding:48px 24px 96px;display:grid;gap:64px}
.hero{display:grid;gap:14px;max-width:740px}
.kicker{font-family:var(--font-mono);font-size:12px;color:var(--brand);letter-spacing:.06em;text-transform:uppercase}
h1{margin:0;font-size:clamp(30px,4.2vw,44px);line-height:1.1;letter-spacing:-.03em}
.lead{margin:0;color:var(--mut);font-size:16px;line-height:1.55}
section{display:grid;gap:20px;scroll-margin-top:84px}
h2{margin:0;font-size:21px;letter-spacing:-.02em;padding-bottom:10px;border-bottom:1px solid var(--line)}
.grid{display:grid;gap:16px;grid-template-columns:repeat(auto-fit,minmax(240px,1fr))}
.card{background:var(--surface);border:1px solid var(--line);border-radius:var(--r-lg);padding:20px;display:grid;gap:14px}
.stage{height:156px;border-radius:var(--r-md);display:grid;place-items:center;border:1px solid var(--line)}
.stage.dark{background:#141312;color:#faf9f7}
.stage.light{background:#faf9f7;color:#141312}
.stage.amber{background:#f38020;color:#141312}
.sizes{display:flex;align-items:flex-end;gap:18px;flex-wrap:wrap;padding:18px 20px;background:var(--recessed);border:1px solid var(--line);border-radius:var(--r-md)}
.sz{display:grid;justify-items:center;gap:6px;font-family:var(--font-mono);font-size:11px;color:var(--mut)}
.swatches{display:grid;gap:12px;grid-template-columns:repeat(auto-fill,minmax(165px,1fr))}
.sw{background:var(--surface);border:1px solid var(--line);border-radius:var(--r-md);overflow:hidden;cursor:pointer;text-align:left;padding:0;color:inherit;font:inherit}
.sw:hover{border-color:var(--brand)}
.sw i{display:block;height:66px;border-bottom:1px solid var(--line)}
.sw .meta{padding:10px 12px;display:grid;gap:2px}
.sw strong{font-size:13px}
.sw span{font-family:var(--font-mono);font-size:11.5px;color:var(--mut)}
.row{display:flex;flex-wrap:wrap;gap:10px;align-items:center}
.badge{font-family:var(--font-mono);font-size:11.5px;padding:3px 9px;border-radius:999px;border:1px solid var(--line);background:var(--recessed);color:var(--mut)}
.badge.brand{border-color:color-mix(in srgb,var(--brand) 45%,transparent);color:var(--brand)}
.badge.good{border-color:color-mix(in srgb,var(--good) 45%,transparent);color:var(--good)}
.badge.bad{border-color:color-mix(in srgb,var(--bad) 45%,transparent);color:var(--bad)}
pre{margin:0;padding:14px 16px;border-radius:var(--r-md);background:var(--recessed);border:1px solid var(--line);font-size:12.5px;line-height:1.55;overflow-x:auto;color:var(--fg)}
.toast{position:fixed;bottom:20px;right:20px;background:var(--fg);color:var(--canvas);padding:8px 14px;border-radius:999px;font-size:12.5px;font-weight:500;opacity:0;transform:translateY(8px);transition:all .18s;pointer-events:none}
.toast.on{opacity:1;transform:translateY(0)}
</style>
</head>
<body>
<header class="topbar">
  <div class="topbar-in">
    <a class="id" href="/">
      <span style="width:26px;height:26px;display:inline-flex">${COSMIC_FAVICON_SVG}</span>
      cosmic <span>/ brand</span>
    </a>
    <nav class="nav">
      <a href="#mark">Brand mark</a>
      <a href="#tokens">Tokens &amp; Type</a>
      <a href="#ui">Controls</a>
      <a href="#assets">Assets</a>
    </nav>
    <div class="row">
      <button class="btn" id="mode-btn" type="button">Light mode</button>
      <a class="btn pri" href="/">Open cosmic</a>
    </div>
  </div>
</header>

<main>
  <header class="hero">
    <div class="kicker">Brand System · v0.1.0</div>
    <h1>The Hyperframe mark &amp; interface system for cosmic</h1>
    <p class="lead">
      A nested 4D projection aperture: outer superellipse frame (Canvas2D &amp; Lock Aura), four projection diagonals, rotated inner aperture, and a molten-amber core spark. Built to read cleanly at 16px favicons, 60 FPS WebGL2 viewports, and 1.4 MB native Metal windows.
    </p>
  </header>

  <section id="mark">
    <h2>Brand mark</h2>
    <div class="grid">
      <div class="card">
        <div class="stage dark"><div style="width:76px;height:76px">${COSMIC_MARK_SVG}</div></div>
        <div class="row" style="justify-content:space-between">
          <div><strong>Obsidian Dark (Primary)</strong><div class="mono" style="font-size:12px;color:var(--mut)">#141312 · #f38020 · #e8b959</div></div>
          <a class="btn" href="/brand/cosmic-mark.svg" download="cosmic-mark.svg">SVG</a>
        </div>
      </div>
      <div class="card">
        <div class="stage light"><div style="width:76px;height:76px">${COSMIC_MARK_LIGHT_SVG}</div></div>
        <div class="row" style="justify-content:space-between">
          <div><strong>Warm Paper Light</strong><div class="mono" style="font-size:12px;color:var(--mut)">#faf9f7 · #d96b10 · #141312</div></div>
          <button class="btn" type="button" data-copy="light">Copy SVG</button>
        </div>
      </div>
      <div class="card">
        <div class="stage amber"><div style="width:76px;height:76px">${COSMIC_MARK_MONO_SVG}</div></div>
        <div class="row" style="justify-content:space-between">
          <div><strong>Monochrome Stamp</strong><div class="mono" style="font-size:12px;color:var(--mut)">currentColor · single ink</div></div>
          <button class="btn" type="button" data-copy="mono">Copy SVG</button>
        </div>
      </div>
    </div>

    <div class="sizes">
      <div class="sz"><div style="width:16px;height:16px">${COSMIC_FAVICON_SVG}</div><span>16px</span></div>
      <div class="sz"><div style="width:24px;height:24px">${COSMIC_FAVICON_SVG}</div><span>24px</span></div>
      <div class="sz"><div style="width:32px;height:32px">${COSMIC_FAVICON_SVG}</div><span>32px</span></div>
      <div class="sz"><div style="width:48px;height:48px">${COSMIC_FAVICON_SVG}</div><span>48px</span></div>
      <div class="sz"><div style="width:64px;height:64px">${COSMIC_FAVICON_SVG}</div><span>64px</span></div>
      <div style="margin-left:auto;max-width:220px">${COSMIC_WORDMARK_SVG}</div>
    </div>
  </section>

  <section id="tokens">
    <h2>Semantic tokens &amp; type scale</h2>
    <div class="swatches">
      <button class="sw" data-hex="#141312"><i style="background:#141312"></i><div class="meta"><strong>Obsidian</strong><span>#141312 · --bg</span></div></button>
      <button class="sw" data-hex="#1b1a18"><i style="background:#1b1a18"></i><div class="meta"><strong>Card</strong><span>#1b1a18 · --card</span></div></button>
      <button class="sw" data-hex="#2c2a27"><i style="background:#2c2a27"></i><div class="meta"><strong>Hairline</strong><span>#2c2a27 · --line</span></div></button>
      <button class="sw" data-hex="#faf9f7"><i style="background:#faf9f7"></i><div class="meta"><strong>Warm Paper</strong><span>#faf9f7 · --fg</span></div></button>
      <button class="sw" data-hex="#a29d97"><i style="background:#a29d97"></i><div class="meta"><strong>Stone</strong><span>#a29d97 · --mut</span></div></button>
      <button class="sw" data-hex="#f38020"><i style="background:#f38020"></i><div class="meta"><strong>Molten Amber</strong><span>#f38020 · --brand</span></div></button>
      <button class="sw" data-hex="#e8b959"><i style="background:#e8b959"></i><div class="meta"><strong>Ochre Gold</strong><span>#e8b959 · --gold</span></div></button>
      <button class="sw" data-hex="#4cc38a"><i style="background:#4cc38a"></i><div class="meta"><strong>Verified</strong><span>#4cc38a · --good</span></div></button>
    </div>

    <div class="grid">
      <div class="card">
        <div class="kicker">UI Sans</div>
        <div style="font-size:28px;font-weight:600;letter-spacing:-.025em">Google Sans Flex</div>
        <p style="margin:0;color:var(--mut)">Used for headings, controls, and prose. Tight negative tracking (-0.02em) at display sizes, tabular numerals for live FPS &amp; byte telemetry.</p>
      </div>
      <div class="card">
        <div class="kicker">Wire &amp; Telemetry Mono</div>
        <div class="mono" style="font-size:24px;font-weight:500">Google Sans Code</div>
        <pre>col pad=16
  h "Transfusion"
  scene4d #hyper mode=julia4d xw=0.55</pre>
      </div>
    </div>
  </section>

  <section id="ui">
    <h2>Controls &amp; feedback</h2>
    <div class="card">
      <div class="row">
        <button class="btn pri" type="button">Apply patch</button>
        <button class="btn" type="button">Inspect receipt</button>
        <button class="btn danger" type="button">Send broken patch</button>
        <span class="badge brand">315 B gzip</span>
        <span class="badge good">0 mismatches</span>
        <span class="badge bad">REJECTED</span>
      </div>
    </div>
  </section>

  <section id="assets">
    <h2>Downloadable assets</h2>
    <div class="row">
      <a class="btn pri" href="/brand/cosmic-favicon.svg" download="cosmic-favicon.svg">cosmic-favicon.svg</a>
      <a class="btn" href="/brand/cosmic-mark.svg" download="cosmic-mark.svg">cosmic-mark.svg</a>
      <a class="btn" href="/brand/cosmic-wordmark.svg" download="cosmic-wordmark.svg">cosmic-wordmark.svg</a>
      <a class="btn" href="/favicon.svg" download="favicon.svg">/favicon.svg</a>
    </div>
  </section>
</main>

<div class="toast" id="toast">Copied</div>
<script>
const SVGS = {
  light: ${JSON.stringify(COSMIC_MARK_LIGHT_SVG)},
  mono: ${JSON.stringify(COSMIC_MARK_MONO_SVG)},
};
const toast = document.getElementById('toast');
let tt = 0;
function showToast(msg) {
  toast.textContent = msg; toast.classList.add('on');
  clearTimeout(tt); tt = setTimeout(() => toast.classList.remove('on'), 1600);
}
document.querySelectorAll('.sw').forEach((b) => {
  b.onclick = () => { navigator.clipboard?.writeText(b.dataset.hex); showToast('Copied ' + b.dataset.hex); };
});
document.querySelectorAll('[data-copy]').forEach((b) => {
  b.onclick = () => { navigator.clipboard?.writeText(SVGS[b.dataset.copy]); showToast('Copied SVG'); };
});
const mbtn = document.getElementById('mode-btn');
mbtn.onclick = () => {
  const root = document.documentElement;
  const next = root.dataset.mode === 'dark' ? 'light' : 'dark';
  root.dataset.mode = next;
  mbtn.textContent = next === 'dark' ? 'Light mode' : 'Dark mode';
};
</script>
</body>
</html>`;
}
