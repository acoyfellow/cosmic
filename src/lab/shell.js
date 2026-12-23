import KUMO_CSS from './kumo.css.js';
import { cosmToJson } from '../cosm.js';
import { COSM_COMPONENTS } from '../components.cosm.js';
import COMMON_JS from './client/common.str.js';

export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const safeScript = (s) => String(s).replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--');

const FONTS_CSS = 'https://fonts.googleapis.com/css2?family=Google+Sans+Flex:wght@400;500;600&family=Google+Sans+Code:wght@400;500&display=swap';
// cosmic IN cosmic: compiled from nested COSM components (@use site-chrome -> site-nav + lab-subbar + site-footer)
export const SHELL_CHROME_COSM = '@use site-chrome';
const CHROME_SPEC = cosmToJson(SHELL_CHROME_COSM, { components: COSM_COMPONENTS });
const CHROME_MAIN = (CHROME_SPEC.children?.[0]?.children || []);
const CHROME_LAB = (CHROME_SPEC.children?.[1]?.children || []);
const CHROME_FOOT = (CHROME_SPEC.children?.[2]?.children || []);

const THEME_INIT = "(function(){var m;try{m=localStorage.getItem('cosmic-theme')||localStorage.getItem('cosmic-lab-mode')}catch(e){}if(m!=='light'&&m!=='dark')m=matchMedia('(prefers-color-scheme: light)').matches?'light':'dark';document.documentElement.setAttribute('data-mode',m);document.documentElement.setAttribute('data-theme',m)})()";

export const BASE_CSS = `
*,*::before,*::after{box-sizing:border-box}
:root,[data-mode=dark]{
  --bg:#141312;--card:#1b1a18;--fg:#faf9f7;--mut:#a29d97;--line:#2c2a27;--brand:#f38020;
  --font-sans:"Google Sans Flex","Google Sans",system-ui,-apple-system,sans-serif;
  --font-mono:"Google Sans Code",ui-monospace,SFMono-Regular,Menlo,monospace;
  --color-kumo-canvas:#141312;
  --color-kumo-base:#1b1a18;
  --color-kumo-recessed:#100f0e;
  --color-kumo-tint:#242220;
  --color-kumo-line:#2c2a27;
  --color-kumo-hairline:#262421;
  --text-color-kumo-default:#faf9f7;
  --text-color-kumo-subtle:#a29d97;
  --text-color-kumo-link:#f38020;
}
[data-mode=light]{
  --bg:#faf9f7;--card:#ffffff;--fg:#141312;--mut:#6b655f;--line:#e6e1db;--brand:#f38020;
  --color-kumo-canvas:#faf9f7;
  --color-kumo-base:#ffffff;
  --color-kumo-recessed:#f3efe9;
  --color-kumo-tint:#efeae3;
  --color-kumo-line:#e6e1db;
  --color-kumo-hairline:#ebe6df;
  --text-color-kumo-default:#141312;
  --text-color-kumo-subtle:#6b655f;
  --text-color-kumo-link:#d96c12;
}
html,body{margin:0;background:var(--bg);color:var(--fg)}
body{font-family:var(--font-sans);font-size:14px;line-height:1.5;-webkit-font-smoothing:antialiased;text-rendering:optimizeLegibility}
a{color:var(--brand)}

/* Exact cosmic homepage top navigation bar */
.c-header{position:sticky;top:0;z-index:60;background:color-mix(in oklab,var(--bg) 90%,transparent);-webkit-backdrop-filter:saturate(1.2) blur(10px);backdrop-filter:saturate(1.2) blur(10px);border-bottom:1px solid var(--line)}
.c-nav-in{max-width:1200px;margin:0 auto;padding:10px 28px;display:flex;align-items:center;gap:12px}
.c-logo{display:inline-flex;align-items:center;gap:8px;text-decoration:none;color:var(--fg);font-size:20px;font-weight:600;letter-spacing:-0.01em;flex-shrink:0;width:132px;height:44px}
.c-logo svg{width:28px;height:28px;overflow:visible;flex-shrink:0;border-radius:7px}
.c-logo .wt,.c-logo .wb{transform-origin:32px 32px}
.c-logo .wt{animation:c-wt 11.7s cubic-bezier(.45,0,.2,1) infinite}
.c-logo .wb{animation:c-wb 11.7s cubic-bezier(.45,0,.2,1) infinite}
.c-logo:hover .wt,.c-logo:hover .wb{animation-duration:3.4s}
@keyframes c-wt{0%,54%{transform:rotate(0deg) translateY(0)}64%{transform:rotate(180deg) translateY(-2.4px)}74%,84%{transform:rotate(180deg) translateY(0)}96%,100%{transform:rotate(360deg) translateY(0)}}
@keyframes c-wb{0%,54%{transform:rotate(0deg) translateY(0)}64%{transform:rotate(180deg) translateY(2.4px)}74%,84%{transform:rotate(180deg) translateY(0)}96%,100%{transform:rotate(360deg) translateY(0)}}
@media (prefers-reduced-motion:reduce){.c-logo .wt,.c-logo .wb{animation:none}}
.c-logo:focus-visible,.c-tabs a:focus-visible,.c-theme:focus-visible,.c-subbar a:focus-visible{outline:2px solid var(--brand);outline-offset:2px;border-radius:7px}
.c-tabs{display:flex;align-items:center;flex:1;min-width:0;max-width:800px;margin-left:auto;overflow-x:auto;scrollbar-width:none;scroll-padding-inline:12px;-webkit-overflow-scrolling:touch}
.c-tabs::-webkit-scrollbar{display:none}
.c-tabs a{flex:1 0 auto;text-align:center;padding:8px 8px 10px;text-decoration:none;font-family:var(--font-mono);font-size:12px;font-weight:500;letter-spacing:0.1em;text-transform:uppercase;color:var(--mut);position:relative;white-space:nowrap;transition:color .12s}
.c-tabs a:hover{color:var(--fg)}
.c-tabs a[aria-current=true]{color:var(--fg)}
.c-tabs a[aria-current=true]::after{content:"";position:absolute;left:50%;bottom:2px;width:20px;height:2px;margin-left:-10px;background:var(--brand)}
.c-theme{width:36px;height:36px;flex-shrink:0;display:grid;place-items:center;background:transparent;border:0;border-radius:8px;color:var(--fg);cursor:pointer;padding:0}
.c-theme:hover{background:var(--color-kumo-tint)}

/* Restrained Lab sub-navigation bar */
.c-subbar{border-bottom:1px solid var(--line);background:var(--bg)}
.c-subbar-in{max-width:1200px;margin:0 auto;padding:8px 28px;display:flex;align-items:center;gap:8px;overflow-x:auto;scrollbar-width:none;scroll-padding-inline:12px;-webkit-overflow-scrolling:touch}
.c-subbar-lbl{font-family:var(--font-mono);font-size:11px;font-weight:500;letter-spacing:0.12em;text-transform:uppercase;color:var(--brand);margin-right:6px;white-space:nowrap}
.c-subbar a{padding:4px 10px;border-radius:7px;font-family:var(--font-mono);font-size:11.5px;text-decoration:none;color:var(--mut);border:1px solid transparent;white-space:nowrap;transition:color .12s,border-color .12s,background .12s}
.c-subbar a:hover{color:var(--fg);background:var(--color-kumo-tint)}
.c-subbar a[aria-current=page]{color:var(--fg);background:var(--card);border-color:var(--line)}
.c-subbar-back{margin-left:auto;font-family:var(--font-mono);font-size:11.5px;color:var(--mut);text-decoration:none;white-space:nowrap}
.c-subbar-back:hover{color:var(--brand)}

.lab-wrap{max-width:1200px;margin:0 auto;padding:32px 28px 64px;overflow-x:clip}
.lab-wrap > *{min-width:0;max-width:100%}
.lab-eyebrow{font-family:var(--font-mono);font-size:11.5px;letter-spacing:.12em;text-transform:uppercase;color:var(--brand);font-weight:500;margin:0 0 8px}
.lab-h1{font-size:32px;line-height:1.15;font-weight:600;letter-spacing:-.02em;margin:0 0 10px;color:var(--fg)}
.lab-h2{font-size:15px;font-weight:600;margin:0;color:var(--fg)}
.lab-sub{color:var(--mut);margin:0 0 24px;max-width:760px;font-size:15px;line-height:1.55}
.lab-card{background:var(--card);border:1px solid var(--line);border-radius:12px}
.lab-card-h{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:12px 16px;border-bottom:1px solid var(--line)}
.lab-card-b{padding:16px}
.lab-mono{font-family:var(--font-mono);font-size:12px}
.lab-muted{color:var(--mut)}
.lab-pre{margin:0;padding:12px 14px;font-family:var(--font-mono);font-size:11.5px;line-height:1.55;color:var(--fg);background:var(--color-kumo-recessed);border-radius:8px;overflow:auto;white-space:pre;tab-size:2}
.lab-stat{display:flex;flex-direction:column;gap:2px;min-width:0}
.lab-stat b{font-size:20px;font-weight:600;font-variant-numeric:tabular-nums;letter-spacing:-.01em;color:var(--fg)}
.lab-stat span{font-size:11.5px;color:var(--mut)}
.lab-row{display:flex;gap:10px;align-items:center;flex-wrap:wrap}

/* Exact cosmic homepage footer */
.c-footer{max-width:1200px;margin:0 auto;padding:24px 28px 48px;border-top:1px solid var(--line);display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;font-family:var(--font-mono);font-size:12px;color:var(--mut)}
.c-footer a{color:var(--brand);text-decoration:none}
.c-footer a:hover{text-decoration:underline}
.lab-foot{margin-top:32px;padding-top:16px;border-top:1px solid var(--line);color:var(--mut);font-size:12px;display:flex;gap:16px;flex-wrap:wrap}

[data-mode=dark] .lab-sw[aria-checked=true]{background-color:var(--color-blue-600);--tw-ring-color:var(--color-blue-500)}
[data-mode=dark] .lab-sw[aria-checked=false]{background-color:var(--color-neutral-700);--tw-ring-color:var(--color-neutral-600)}
[data-mode=dark] .lab-sw[aria-checked=true] .lab-sw-thumb{background-color:var(--color-blue-300)}
[data-mode=dark] .lab-sw[aria-checked=false] .lab-sw-thumb{background-color:var(--color-neutral-850,oklch(23% 0 0))}
[data-mode=light] .lab-sw[aria-checked=true]{background-color:var(--color-blue-500);--tw-ring-color:var(--color-blue-600)}
[data-mode=light] .lab-sw[aria-checked=false]{background-color:var(--color-neutral-200);--tw-ring-color:var(--color-neutral-300)}
[data-mode=light] .lab-sw .lab-sw-thumb{background-color:var(--color-kumo-base)}

@media (max-width:880px){
  .c-nav-in{flex-wrap:wrap;padding:8px 16px;gap:6px}
  .c-logo{width:auto;height:40px}
  .c-theme{margin-left:auto}
  .c-tabs{order:3;flex-basis:100%;max-width:none;margin-left:0;gap:2px}
  .c-tabs a{font-size:11px;letter-spacing:0.05em;padding:8px 8px 9px;min-height:36px;display:inline-flex;align-items:center;justify-content:center}
  .c-subbar-in{padding:8px 16px;gap:6px}
  .c-subbar a{min-height:32px;display:inline-flex;align-items:center}
  .lab-wrap{padding:24px 16px 48px}
  .c-footer{padding:20px 16px 40px}
}
`;

export function page({ title, path, body, css = '', scripts = [], head = '', version = '' }) {
  const mainNav = CHROME_MAIN.map((n) => {
    const label = n.label || n.text || '';
    const href = n.href || '/';
    const cur = label === 'LAB' ? ' aria-current="true"' : '';
    return `<a href="${esc(href)}"${cur}>${esc(label)}</a>`;
  }).join('');
  const labNav = CHROME_LAB.map((n) => {
    const label = n.label || n.text || '';
    const href = n.href || '/lab';
    const cur = (path === href || (path === '/' && href === '/lab')) ? ' aria-current="page"' : '';
    return `<a href="${esc(href)}"${cur}>${esc(label)}</a>`;
  }).join('');
  const footText = CHROME_FOOT[0]?.text || 'cosmic v0.1.0 · customer0 · MIT';
  const footLink = CHROME_FOOT[1] || { label: 'github.com/acoyfellow/cosmic ↗', href: 'https://github.com/acoyfellow/cosmic' };
  return `<!doctype html>
<html lang="en" data-mode="dark" data-theme="dark">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="color-scheme" content="dark light">
<title>${esc(title.replace(/cosmic-lab/gi, 'cosmic'))}</title>
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="icon" href="/icon-192.png" sizes="192x192">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="${FONTS_CSS}">
<script>${THEME_INIT}</script>
<style>${KUMO_CSS}</style>
<style>${BASE_CSS}${css}</style>
</head>
<body>
<header class="c-header" data-cosm-chrome="true">
  <div class="c-nav-in">
    <a class="c-logo" href="/" aria-label="cosmic home">
      <svg viewBox="0 0 64 64" aria-hidden="true">
        <path class="wt" d="M6 30A22 22 0 0 1 50 30H37A9 9 0 0 0 19 30Z" fill="var(--fg)"/>
        <path class="wb" d="M58 34A22 22 0 0 1 14 34H27A9 9 0 0 0 45 34Z" fill="var(--brand)"/>
      </svg>
      <span>cosmic</span>
    </a>
    <nav class="c-tabs" aria-label="Primary">${mainNav}</nav>
    <button id="lab-theme" type="button" class="c-theme" aria-label="Toggle color theme" title="Toggle color theme">
      <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
        <circle cx="9" cy="9" r="7.5" fill="none" stroke="currentColor" stroke-width="1.5"/>
        <path d="M9 1.5 A7.5 7.5 0 0 1 9 16.5 Z" fill="currentColor"/>
      </svg>
    </button>
  </div>
</header>
<nav class="c-subbar" aria-label="Lab render targets">
  <div class="c-subbar-in">
    <span class="c-subbar-lbl">10 / LAB</span>
    ${labNav}
    <a class="c-subbar-back" href="/#lab">← 3D world</a>
  </div>
</nav>
${body}
<footer class="c-footer">
  <span>${esc(footText)}</span>
  <a href="${esc(footLink.href)}" target="_blank" rel="noopener">${esc(footLink.label)}</a>
</footer>
<script>${safeScript(COMMON_JS)}</script>
${scripts.map((s) => `<script>${safeScript(s)}</script>`).join('\n')}
</body>
</html>`;
}

export { safeScript };
