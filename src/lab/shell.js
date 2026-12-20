import KUMO_CSS from './kumo.css.js';
import COMMON_JS from './client/common.str.js';

export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const safeScript = (s) => String(s).replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--');

const NAV = [
  ['/', 'Index'],
  ['/intent', '1 · Intent UI'],
  ['/kumo', '2 · Kumo renderer'],
  ['/hybrid', '3 · Hybrid portal'],
  ['/terrain', '4 · 3D terrain'],
];

const THEME_INIT = "(function(){var m;try{m=localStorage.getItem('cosmic-lab-mode')}catch(e){}if(m!=='light'&&m!=='dark')m=matchMedia('(prefers-color-scheme: light)').matches?'light':'dark';document.documentElement.setAttribute('data-mode',m)})()";

// Ghost/sm Kumo Button classes (KUMO_BUTTON_VARIANTS: size.sm + variant.ghost).
const GHOST_SM = 'group flex w-max shrink-0 items-center font-medium select-none border-0 shadow-xs focus:ring-kumo-focus/50 focus:outline-hidden focus-visible:ring-2 focus-visible:ring-kumo-brand cursor-pointer h-6.5 gap-1 rounded-md px-2 text-xs bg-kumo-base !text-kumo-default ring not-disabled:hover:bg-kumo-tint ring-kumo-line';

export const BASE_CSS = `
*,*::before,*::after{box-sizing:border-box}
html,body{margin:0}
body{background:var(--color-kumo-canvas);color:var(--text-color-kumo-default);font-family:var(--font-sans);font-size:14px;line-height:1.5;-webkit-font-smoothing:antialiased;text-rendering:optimizeLegibility}
a{color:var(--text-color-kumo-link)}
.lab-top{position:sticky;top:0;z-index:60;display:flex;align-items:center;gap:14px;height:52px;padding:0 18px;border-bottom:1px solid var(--color-kumo-hairline);background:color-mix(in oklab,var(--color-kumo-canvas) 86%,transparent);-webkit-backdrop-filter:saturate(1.4) blur(10px);backdrop-filter:saturate(1.4) blur(10px)}
.lab-brand{display:flex;align-items:center;gap:9px;font-weight:600;text-decoration:none;color:var(--text-color-kumo-default);font-size:13.5px;white-space:nowrap}
.lab-brand small{font-weight:400;color:var(--text-color-kumo-subtle)}
.lab-mark{width:18px;height:18px;border-radius:5px;background:linear-gradient(135deg,#f6821f,#fbad41);box-shadow:inset 0 0 0 1px rgba(0,0,0,.12)}
.lab-nav{display:flex;gap:2px;flex:1;min-width:0;overflow-x:auto;scrollbar-width:none}
.lab-nav a{padding:5px 10px;border-radius:6px;color:var(--text-color-kumo-subtle);text-decoration:none;font-size:13px;white-space:nowrap}
.lab-nav a:hover{background:var(--color-kumo-tint);color:var(--text-color-kumo-default)}
.lab-nav a[aria-current=page]{color:var(--text-color-kumo-default);background:var(--color-kumo-recessed);box-shadow:inset 0 0 0 1px var(--color-kumo-line)}
.lab-wrap{max-width:1200px;margin:0 auto;padding:28px 20px 72px}
.lab-eyebrow{font-size:11.5px;letter-spacing:.08em;text-transform:uppercase;color:#f6821f;font-weight:600;margin:0 0 6px}
.lab-h1{font-size:26px;line-height:1.2;font-weight:600;letter-spacing:-.015em;margin:0 0 8px}
.lab-h2{font-size:15px;font-weight:600;margin:0}
.lab-sub{color:var(--text-color-kumo-subtle);margin:0 0 22px;max-width:780px;font-size:14.5px}
.lab-card{background:var(--color-kumo-base);border:1px solid var(--color-kumo-line);border-radius:10px}
.lab-card-h{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:12px 14px;border-bottom:1px solid var(--color-kumo-hairline)}
.lab-card-b{padding:14px}
.lab-mono{font-family:var(--font-mono);font-size:12px}
.lab-muted{color:var(--text-color-kumo-subtle)}
.lab-pre{margin:0;padding:12px 14px;font-family:var(--font-mono);font-size:11.5px;line-height:1.55;color:var(--text-color-kumo-default);background:var(--color-kumo-recessed);border-radius:8px;overflow:auto;white-space:pre;tab-size:2}
.lab-stat{display:flex;flex-direction:column;gap:2px;min-width:0}
.lab-stat b{font-size:20px;font-weight:600;font-variant-numeric:tabular-nums;letter-spacing:-.01em}
.lab-stat span{font-size:11.5px;color:var(--text-color-kumo-subtle)}
.lab-row{display:flex;gap:10px;align-items:center;flex-wrap:wrap}
.lab-foot{margin-top:40px;padding-top:16px;border-top:1px solid var(--color-kumo-hairline);color:var(--text-color-kumo-subtle);font-size:12px;display:flex;gap:16px;flex-wrap:wrap}
[data-mode=dark] .lab-sw[aria-checked=true]{background-color:var(--color-blue-600);--tw-ring-color:var(--color-blue-500)}
[data-mode=dark] .lab-sw[aria-checked=false]{background-color:var(--color-neutral-700);--tw-ring-color:var(--color-neutral-600)}
[data-mode=dark] .lab-sw[aria-checked=true] .lab-sw-thumb{background-color:var(--color-blue-300)}
[data-mode=dark] .lab-sw[aria-checked=false] .lab-sw-thumb{background-color:var(--color-neutral-850,oklch(23% 0 0))}
[data-mode=light] .lab-sw[aria-checked=true]{background-color:var(--color-blue-500);--tw-ring-color:var(--color-blue-600)}
[data-mode=light] .lab-sw[aria-checked=false]{background-color:var(--color-neutral-200);--tw-ring-color:var(--color-neutral-300)}
[data-mode=light] .lab-sw .lab-sw-thumb{background-color:var(--color-kumo-base)}
@media (max-width:640px){.lab-brand small{display:none}.lab-top{gap:8px;padding:0 10px}.lab-wrap{padding:20px 14px 56px}}
`;

export function page({ title, path, body, css = '', scripts = [], version = '' }) {
  const nav = NAV.map(([href, label]) => `<a href="${href}"${href === path ? ' aria-current="page"' : ''}>${esc(label)}</a>`).join('');
  return `<!doctype html>
<html lang="en" data-mode="dark">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="color-scheme" content="dark light">
<title>${esc(title)}</title>
<link rel="icon" href="data:,">
<script>${THEME_INIT}</script>
<style>${KUMO_CSS}</style>
<style>${BASE_CSS}${css}</style>
</head>
<body>
<header class="lab-top">
<a class="lab-brand" href="/"><span class="lab-mark" aria-hidden="true"></span>cosmic-lab <small>customer0</small></a>
<nav class="lab-nav" aria-label="Prototypes">${nav}</nav>
<button id="lab-theme" type="button" class="${GHOST_SM}" data-kumo-component="Button"><span class="contents">Theme</span></button>
</header>
${body}
<script>${safeScript(COMMON_JS)}</script>
${scripts.map((s) => `<script>${safeScript(s)}</script>`).join('\n')}
</body>
</html>`;
}

export { safeScript };
