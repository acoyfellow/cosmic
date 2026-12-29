import KUMO_CSS from './kumo.css.js';
import { cosmToJson } from '../cosm.js';
import { COSM_COMPONENTS } from '../components.cosm.js';
import { FLEX_CSS, FLEX_INIT, FLEX_JS, flexNav } from '../flex-nav.js';
import COMMON_JS from './client/common.str.js';

export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const safeScript = (s) => String(s).replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--');

const FONTS_CSS = 'https://fonts.googleapis.com/css2?family=Google+Sans+Flex:wght@400;500;600&family=Google+Sans+Code:wght@400;500&display=swap';
// cosmic IN cosmic: compiled from nested COSM components (@use site-chrome -> site-nav + lab-subbar + site-footer)
export const SHELL_CHROME_COSM = '@use site-chrome';
const CHROME_SPEC = cosmToJson(SHELL_CHROME_COSM, { components: COSM_COMPONENTS });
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
body{padding:var(--fx-t) 0 0 var(--fx-l)}
body{font-family:var(--font-sans);font-size:14px;line-height:1.5;-webkit-font-smoothing:antialiased;text-rendering:optimizeLegibility}
a{color:var(--brand)}

.lab-wrap{max-width:var(--page-max,1080px);margin:0 auto;padding:calc(var(--fx-g) + 8px) var(--fx-g) 56px;overflow-x:clip}
.lab-wrap > *{min-width:0;max-width:100%}
.lab-eyebrow{font-family:var(--font-mono);font-size:11.5px;letter-spacing:.12em;text-transform:uppercase;color:var(--brand);font-weight:500;margin:0 0 8px}
.lab-h1{font-size:var(--fx-h1);line-height:1.15;font-weight:600;letter-spacing:-.02em;margin:0 0 10px;color:var(--fg)}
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
.c-footer{max-width:var(--page-max,1080px);margin:0 auto;padding:24px var(--fx-g) 48px;border-top:1px solid var(--line);display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;font-family:var(--font-mono);font-size:12px;color:var(--mut)}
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

`;

export function page({ title, path, body, css = '', scripts = [], head = '', version = '' }) {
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
<script>${THEME_INIT};${FLEX_INIT}</script>
<style>${KUMO_CSS}</style>
<style>${BASE_CSS}${FLEX_CSS}${css}</style>
</head>
<body>
${flexNav({ path, theme: true })}
${body}
<footer class="c-footer">
  <span>${esc(footText)}</span>
  <a href="${esc(footLink.href)}" target="_blank" rel="noopener">${esc(footLink.label)}</a>
</footer>
<script>${FLEX_JS}</script>
<script>${safeScript(COMMON_JS)}</script>
${scripts.map((s) => `<script>${safeScript(s)}</script>`).join('\n')}
</body>
</html>`;
}

export { safeScript };
