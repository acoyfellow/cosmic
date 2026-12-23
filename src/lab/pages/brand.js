// Cosmic Brand Marks — 4 bold, solid-shape space marks (zero thin lines, crisp at 16px -> 512px)
// Primary active favicon: Eclipse C. All 4 marks live & downloadable at /brand/*.svg.

export const MARKS = {
  'eclipse-c': {
    id: 'eclipse-c',
    name: 'Eclipse C',
    concept: 'Heavy molten-amber eclipse crescent forming C, with a four-point gold nova igniting in its opening.',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#141312"/><path d="M47.17 18.24A22 22 0 1 0 47.17 45.76A16 16 0 1 1 47.17 18.24Z" fill="#f38020"/><path d="M41 21Q43.5 29.5 52 32Q43.5 34.5 41 43Q38.5 34.5 30 32Q38.5 29.5 41 21Z" fill="#e8b959"/></svg>`,
    lightSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#faf9f7"/><path d="M47.17 18.24A22 22 0 1 0 47.17 45.76A16 16 0 1 1 47.17 18.24Z" fill="#d96b10"/><path d="M41 21Q43.5 29.5 52 32Q43.5 34.5 41 43Q38.5 34.5 30 32Q38.5 29.5 41 21Z" fill="#141312"/></svg>`,
    monoSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><path d="M47.17 18.24A22 22 0 1 0 47.17 45.76A16 16 0 1 1 47.17 18.24Z" fill="currentColor"/><path d="M41 21Q43.5 29.5 52 32Q43.5 34.5 41 43Q38.5 34.5 30 32Q38.5 29.5 41 21Z" fill="currentColor" opacity="0.72"/></svg>`,
  },
  'quasar-fold': {
    id: 'quasar-fold',
    name: 'Quasar Fold',
    concept: 'Giant four-point quasar flare split into two solid facets — light source and lit GPU surface.',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#141312"/><path d="M32 5Q26 26 5 32Q26 38 32 59Z" fill="#f38020"/><path d="M32 5Q38 26 59 32Q38 38 32 59Z" fill="#e8b959"/></svg>`,
    lightSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#faf9f7"/><path d="M32 5Q26 26 5 32Q26 38 32 59Z" fill="#d96b10"/><path d="M32 5Q38 26 59 32Q38 38 32 59Z" fill="#141312"/></svg>`,
    monoSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><path d="M32 5Q26 26 5 32Q26 38 32 59Z" fill="currentColor"/><path d="M32 5Q38 26 59 32Q38 38 32 59Z" fill="currentColor" opacity="0.65"/></svg>`,
  },
  'impact': {
    id: 'impact',
    name: 'Impact',
    concept: 'Dense obsidian comet with a forked tail and white-hot core diving across a molten-amber field.',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#f38020"/><path d="M46 6L40 24L58 18L34.24 48.8A14 14 0 1 1 15.2 29.76Z" fill="#141312"/><circle cx="22" cy="42" r="6" fill="#faf9f7"/></svg>`,
    lightSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#141312"/><path d="M46 6L40 24L58 18L34.24 48.8A14 14 0 1 1 15.2 29.76Z" fill="#f38020"/><circle cx="22" cy="42" r="6" fill="#faf9f7"/></svg>`,
    monoSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><path d="M46 6L40 24L58 18L34.24 48.8A14 14 0 1 1 15.2 29.76Z" fill="currentColor"/><circle cx="22" cy="42" r="6" fill="currentColor" opacity="0.25"/></svg>`,
  },
  'wormhole-shift': {
    id: 'wormhole-shift',
    name: 'Wormhole Shift',
    concept: 'Two massive half-rings shearing past each other around a shared void — spacetime opening.',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#141312"/><path d="M6 30A22 22 0 0 1 50 30H37A9 9 0 0 0 19 30Z" fill="#faf9f7"/><path d="M58 34A22 22 0 0 1 14 34H27A9 9 0 0 0 45 34Z" fill="#f38020"/></svg>`,
    lightSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#faf9f7"/><path d="M6 30A22 22 0 0 1 50 30H37A9 9 0 0 0 19 30Z" fill="#141312"/><path d="M58 34A22 22 0 0 1 14 34H27A9 9 0 0 0 45 34Z" fill="#f38020"/></svg>`,
    monoSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><path d="M6 30A22 22 0 0 1 50 30H37A9 9 0 0 0 19 30Z" fill="currentColor"/><path d="M58 34A22 22 0 0 1 14 34H27A9 9 0 0 0 45 34Z" fill="currentColor" opacity="0.6"/></svg>`,
  },
};

export const COSMIC_FAVICON_SVG = MARKS['eclipse-c'].svg;
export const COSMIC_MARK_SVG = MARKS['eclipse-c'].svg;
export const COSMIC_WORDMARK_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 64" fill="none">
  <rect width="64" height="64" rx="14" fill="#141312"/>
  <path d="M47.17 18.24A22 22 0 1 0 47.17 45.76A16 16 0 1 1 47.17 18.24Z" fill="#f38020"/>
  <path d="M41 21Q43.5 29.5 52 32Q43.5 34.5 41 43Q38.5 34.5 30 32Q38.5 29.5 41 21Z" fill="#e8b959"/>
  <text x="80" y="43" fill="#faf9f7" font-family="Google Sans Flex, system-ui, -apple-system, sans-serif" font-size="34" font-weight="600" letter-spacing="-0.03em">cosmic</text>
</svg>`;

export function renderBrandPage() {
  const list = Object.values(MARKS);
  return `<!doctype html>
<html lang="en" data-mode="dark">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>cosmic · Brand System & Space Marks</title>
<link id="fav" rel="icon" href="/brand/eclipse-c.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Google+Sans+Flex:opsz,wght@6..144,400..700&family=Google+Sans+Code:wght@400..600&display=swap" rel="stylesheet">
<style>
:root{
  --font-sans:"Google Sans Flex",-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;
  --font-mono:"Google Sans Code",ui-monospace,SFMono-Regular,Menlo,monospace;
  --canvas:#141312;--surface:#1b1a18;--recessed:#100f0e;--line:#2c2a27;
  --fg:#faf9f7;--mut:#a29d97;--brand:#f38020;--gold:#e8b959;--good:#4cc38a;--bad:#ef4444;
  --r-sm:8px;--r-md:12px;--r-lg:16px;
}
[data-mode="light"]{
  --canvas:#faf9f7;--surface:#ffffff;--recessed:#f2efe9;--line:#e4dfd6;
  --fg:#141312;--mut:#5e5a55;--brand:#d96b10;--gold:#b8841f;--good:#15803d;--bad:#dc2626;
}
*{box-sizing:border-box}
html,body{margin:0;background:var(--canvas);color:var(--fg);font:400 14.5px/1.6 var(--font-sans);-webkit-font-smoothing:antialiased}
code,pre,.mono{font-family:var(--font-mono)}
a{color:inherit;text-decoration:none}
.topbar{position:sticky;top:0;z-index:20;height:62px;background:color-mix(in srgb,var(--canvas) 90%,transparent);backdrop-filter:blur(12px);border-bottom:1px solid var(--line);display:flex;align-items:center}
.topbar-in{width:100%;max-width:1160px;margin:0 auto;padding:0 24px;display:flex;align-items:center;justify-content:space-between;gap:16px}
.id{display:inline-flex;align-items:center;gap:10px;font-weight:600;font-size:15px;letter-spacing:-.02em}
.id span{color:var(--mut);font-weight:400}
.btn{font:inherit;font-size:13px;font-weight:500;padding:7px 13px;border-radius:var(--r-sm);border:1px solid var(--line);background:var(--surface);color:var(--fg);cursor:pointer;display:inline-flex;align-items:center;gap:7px}
.btn:hover{border-color:var(--brand)}
.btn.pri{background:var(--brand);color:#141312;border-color:var(--brand);font-weight:600}
main{max-width:1160px;margin:0 auto;padding:44px 24px 96px;display:grid;gap:56px}
.hero{display:grid;gap:12px;max-width:760px}
.kicker{font-family:var(--font-mono);font-size:12px;color:var(--brand);letter-spacing:.06em;text-transform:uppercase}
h1{margin:0;font-size:clamp(30px,4.2vw,42px);line-height:1.1;letter-spacing:-.03em}
.lead{margin:0;color:var(--mut);font-size:15.5px}
section{display:grid;gap:18px;scroll-margin-top:84px}
h2{margin:0;font-size:20px;letter-spacing:-.02em;padding-bottom:10px;border-bottom:1px solid var(--line)}
.picker{display:flex;flex-wrap:wrap;gap:8px}
.picker button{font:inherit;font-size:13px;font-weight:600;padding:8px 14px;border-radius:999px;border:1px solid var(--line);background:var(--surface);color:var(--mut);cursor:pointer;display:inline-flex;align-items:center;gap:8px}
.picker button.on{border-color:var(--brand);background:color-mix(in srgb,var(--brand) 16%,var(--surface));color:var(--fg)}
.picker button svg{width:18px;height:18px;display:block}
.grid{display:grid;gap:16px;grid-template-columns:repeat(auto-fit,minmax(240px,1fr))}
.card{background:var(--surface);border:1px solid var(--line);border-radius:var(--r-lg);padding:20px;display:grid;gap:14px}
.stage{height:152px;border-radius:var(--r-md);display:grid;place-items:center;border:1px solid var(--line)}
.stage.dark{background:#141312;color:#faf9f7}
.stage.light{background:#faf9f7;color:#141312}
.stage.amber{background:#f38020;color:#141312}
.stage svg{width:84px;height:84px;display:block}
.sizes{display:flex;align-items:flex-end;gap:18px;flex-wrap:wrap;padding:16px 20px;background:var(--recessed);border:1px solid var(--line);border-radius:var(--r-md)}
.sz{display:grid;justify-items:center;gap:6px;font-family:var(--font-mono);font-size:11px;color:var(--mut)}
.sz svg{width:100%;height:100%;display:block}
.swatches{display:grid;gap:12px;grid-template-columns:repeat(auto-fill,minmax(160px,1fr))}
.sw{background:var(--surface);border:1px solid var(--line);border-radius:var(--r-md);overflow:hidden;cursor:pointer;text-align:left;padding:0;color:inherit;font:inherit}
.sw:hover{border-color:var(--brand)}
.sw i{display:block;height:60px;border-bottom:1px solid var(--line)}
.sw .meta{padding:10px 12px;display:grid;gap:2px}
.sw strong{font-size:13px}
.sw span{font-family:var(--font-mono);font-size:11.5px;color:var(--mut)}
.row{display:flex;flex-wrap:wrap;gap:10px;align-items:center}
.toast{position:fixed;bottom:20px;right:20px;background:var(--fg);color:var(--canvas);padding:8px 14px;border-radius:999px;font-size:12.5px;font-weight:500;opacity:0;transform:translateY(8px);transition:all .18s;pointer-events:none}
.toast.on{opacity:1;transform:translateY(0)}
</style>
</head>
<body>
<header class="topbar">
  <div class="topbar-in">
    <a class="id" href="/">
      <span id="nav-icon" style="width:26px;height:26px;display:inline-flex">${MARKS['eclipse-c'].svg}</span>
      cosmic <span>/ brand</span>
    </a>
    <div class="row">
      <button class="btn" id="mode-btn" type="button">Light mode</button>
      <a class="btn pri" href="/">Open cosmic</a>
    </div>
  </div>
</header>

<main>
  <header class="hero">
    <div class="kicker">Brand System · v0.1.0 · 4 Space Marks</div>
    <h1>Bold, solid-shape space marks for cosmic</h1>
    <p class="lead">Zero thin lines. Built for 16px browser tabs, 60 FPS GPU viewports, and 1.4 MB native Metal windows. Switch between all four marks below to test them live in the header, tab favicon, and dark/light/monochrome lockups.</p>
    <div class="picker" id="picker">
      ${list.map((m, i) => `<button type="button" data-id="${m.id}" class="${i === 0 ? 'on' : ''}">${m.svg}<span>${m.name}</span></button>`).join('')}
    </div>
  </header>

  <section id="active">
    <h2 id="active-title">Eclipse C</h2>
    <p id="active-concept" style="margin:0;color:var(--mut)">${MARKS['eclipse-c'].concept}</p>
    <div class="grid">
      <div class="card">
        <div class="stage dark" id="st-dark">${MARKS['eclipse-c'].svg}</div>
        <div class="row" style="justify-content:space-between"><strong>Obsidian Dark</strong><button class="btn" type="button" data-copy="svg">Copy SVG</button></div>
      </div>
      <div class="card">
        <div class="stage light" id="st-light">${MARKS['eclipse-c'].lightSvg}</div>
        <div class="row" style="justify-content:space-between"><strong>Warm Paper Light</strong><button class="btn" type="button" data-copy="lightSvg">Copy SVG</button></div>
      </div>
      <div class="card">
        <div class="stage amber" id="st-mono">${MARKS['eclipse-c'].monoSvg}</div>
        <div class="row" style="justify-content:space-between"><strong>Monochrome Ink</strong><button class="btn" type="button" data-copy="monoSvg">Copy SVG</button></div>
      </div>
    </div>
    <div class="sizes" id="size-strip"></div>
  </section>

  <section id="all">
    <h2>All 4 marks side by side</h2>
    <div class="grid">
      ${list.map((m) => `<div class="card">
        <div class="stage dark">${m.svg}</div>
        <div><strong>${m.name}</strong><p style="margin:4px 0 0;font-size:13px;color:var(--mut)">${m.concept}</p></div>
        <div class="row">
          <a class="btn pri" href="/brand/${m.id}.svg" download="${m.id}.svg">Download SVG</a>
          <button class="btn" type="button" data-select="${m.id}">Preview live</button>
        </div>
      </div>`).join('')}
    </div>
  </section>

  <section id="tokens">
    <h2>Semantic tokens</h2>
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
  </section>
</main>

<div class="toast" id="toast">Copied</div>
<script>
const MARKS = ${JSON.stringify(MARKS)};
let current = 'eclipse-c';
const toast = document.getElementById('toast');
let tt = 0;
function showToast(msg) { toast.textContent = msg; toast.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => toast.classList.remove('on'), 1500); }
function renderActive(id) {
  const m = MARKS[id]; if (!m) return;
  current = id;
  document.getElementById('active-title').textContent = m.name;
  document.getElementById('active-concept').textContent = m.concept;
  document.getElementById('st-dark').innerHTML = m.svg;
  document.getElementById('st-light').innerHTML = m.lightSvg;
  document.getElementById('st-mono').innerHTML = m.monoSvg;
  document.getElementById('nav-icon').innerHTML = m.svg;
  document.getElementById('fav').href = '/brand/' + m.id + '.svg';
  document.getElementById('size-strip').innerHTML = [16, 20, 24, 32, 48, 64].map((px) =>
    '<div class="sz"><div style="width:' + px + 'px;height:' + px + 'px">' + m.svg + '</div><span>' + px + 'px</span></div>'
  ).join('');
  document.querySelectorAll('#picker button').forEach((b) => b.classList.toggle('on', b.dataset.id === id));
}
document.querySelectorAll('#picker button').forEach((b) => { b.onclick = () => renderActive(b.dataset.id); });
document.querySelectorAll('[data-select]').forEach((b) => { b.onclick = () => { renderActive(b.dataset.select); window.scrollTo({ top: 0, behavior: 'smooth' }); }; });
document.querySelectorAll('[data-copy]').forEach((b) => { b.onclick = () => { navigator.clipboard?.writeText(MARKS[current][b.dataset.copy]); showToast('Copied ' + MARKS[current].name + ' SVG'); }; });
document.querySelectorAll('.sw').forEach((b) => { b.onclick = () => { navigator.clipboard?.writeText(b.dataset.hex); showToast('Copied ' + b.dataset.hex); }; });
document.getElementById('mode-btn').onclick = (e) => {
  const next = document.documentElement.dataset.mode === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.mode = next;
  e.target.textContent = next === 'dark' ? 'Light mode' : 'Dark mode';
};
renderActive('eclipse-c');
</script>
</body>
</html>`;
}
