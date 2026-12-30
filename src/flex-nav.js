// Flex nav: one <aside>, ten breakpoints. The same markup is a bottom sheet, a side drawer, an icon rail or a full
// sidebar; its own width decides (container query), so nothing is duplicated and nothing wraps.
// Pages read two custom properties to stay clear of it: --fx-l (left inset) and --fx-t (top inset).
import { cosmToJson } from './cosm.js';
import { COSM_COMPONENTS } from './components.cosm.js';

export const FLEX_TIERS = [320, 375, 430, 560, 680, 820, 980, 1140, 1340, 1560];

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const links = (name) => cosmToJson('@use ' + name, { components: COSM_COMPONENTS }).children.map((n) => ({ label: n.label, href: n.href, hint: n.hint || '' }));
export const FLEX_ROUTES = links('site-routes');
export const FLEX_RING = links('site-ring');
const LAB = links('lab-subbar');
const SECTIONS = links('site-nav').map((l) => ({ ...l, href: l.href === '/' ? '/#start' : l.href }));
const HERE = 'https://cosmic.customer0.dev';
const NEXT = FLEX_RING[(FLEX_RING.findIndex((l) => l.href === HERE) + 1) % FLEX_RING.length];

// 20×20 stroke icons, keyed by href
const ICON = {
  '/docs': '<path d="M4.5 3.5h8l3 3v10h-11Z"/><path d="M12.5 3.5v3h3M7.5 10h5M7.5 13h5"/>',
  '/bench': '<path d="M4 15.5V10M8.5 15.5V5.5M13 15.5V8.5M17 15.5V4"/><path d="M2.5 16.5h15"/>',
  '/lab': '<path d="M8 3.5v4.5L4.2 15a1.5 1.5 0 0 0 1.3 2.2h9a1.5 1.5 0 0 0 1.3-2.2L12 8V3.5M7 3.5h6"/>',
  '/components': '<rect x="3" y="3" width="6" height="6" rx="1.5"/><rect x="11" y="3" width="6" height="6" rx="1.5"/><rect x="3" y="11" width="6" height="6" rx="1.5"/><rect x="11" y="11" width="6" height="6" rx="1.5"/>',
  '/browser': '<rect x="2.5" y="3.5" width="15" height="13" rx="2"/><path d="M2.5 7.5h15M6 5.5h.01M8.5 5.5h.01"/>',
  '/world3d': '<path d="M10 2.5 17 6.5v7L10 17.5 3 13.5v-7Z"/><path d="M10 10 17 6.5M10 10 3 6.5M10 10v7.5"/>',
  '/reflex': '<path d="M10 2.5 16.5 5v5c0 3.8-2.6 6.2-6.5 7.5C6.1 16.2 3.5 13.8 3.5 10V5Z"/><path d="m7.5 10.2 1.8 1.8 3.4-3.6"/>',
  '/': '<rect x="3" y="3" width="6" height="14" rx="1.5"/><rect x="12" y="3" width="5" height="5" rx="1.5"/><rect x="12" y="11" width="5" height="6" rx="1.5"/>',
  '/4d': '<rect x="2.5" y="2.5" width="15" height="15" rx="1"/><rect x="7" y="7" width="6" height="6"/><path d="M2.5 2.5 7 7M17.5 2.5 13 7M2.5 17.5 7 13M17.5 17.5 13 13"/>',
  '/transfusion': '<path d="M10 2.5c3 3.6 5 6.2 5 9a5 5 0 0 1-10 0c0-2.8 2-5.4 5-9Z"/><path d="M10 14.5a3 3 0 0 0 2.5-2.5"/>',
  '/snapbench': '<rect x="3" y="3" width="14" height="14" rx="2.5"/><path d="M10 6.5v7M6.5 10h7"/>',
  '/mcp': '<path d="M7 2.5V6M13 2.5V6M5 6h10v3.5a5 5 0 0 1-10 0ZM10 14.5v3"/>',
  '/cosm2-parser.js': '<path d="M7 3.5C4.5 3.5 6 9 3 10c3 1 1.5 6.5 4 6.5M13 3.5c2.5 0 1 5.5 4 6.5-3 1-1.5 6.5-4 6.5"/>',
  'https://cosm.customer0.dev': '<path d="M5 17.5v-15h10v15M2.5 17.5h15M12 10v.5"/>',
  'https://cosm-ui.customer0.dev': '<rect x="5" y="5" width="10" height="10" rx="2"/><path d="M8 5V2.5M12 5V2.5M8 17.5V15M12 17.5V15M5 8H2.5M5 12H2.5M17.5 8H15M17.5 12H15"/>',
  [HERE]: '<path d="M3 4.5h14v9H9l-4 3.5v-3.5H3Z"/><path d="M7 9h6"/>',
  'https://cloudterm.customer0.dev': '<rect x="2.5" y="3.5" width="15" height="13" rx="2"/><path d="m6 8 2.5 2L6 12M10.5 12.5H14"/>',
  'https://coey.dev/cosm': '<path d="M10 5.5C8 4 5.5 3.5 2.5 3.5V15c3 0 5.5.500 7.5 2 2-1.5 4.5-2 7.5-2V3.5c-3 0-5.5.500-7.5 2ZM10 5.5V17"/>',
  'https://spore.customer0.dev/acoyfellow/cosmic': '<circle cx="10" cy="10" r="2.5"/><circle cx="10" cy="3.5" r="1"/><circle cx="16" cy="7" r="1"/><circle cx="14.5" cy="15" r="1"/><circle cx="5.5" cy="15" r="1"/><circle cx="4" cy="7" r="1"/>',
  'https://github.com/acoyfellow/cosmic': '<circle cx="6" cy="4.5" r="2"/><circle cx="6" cy="15.5" r="2"/><circle cx="14.5" cy="7" r="2"/><path d="M6 6.5v7M14.5 9c0 3-5 2.5-8 4.8"/>',
};
const SPORE_SVG = '<svg class="fx-i fx-fill" viewBox="0 0 64 64" aria-hidden="true"><g transform="translate(-3.84, -3.84) scale(1.12)" fill="currentColor"><path d="M 31.08 7.02 A 25 25 0 1 0 56.73 35.68 A 19.5 19.5 0 0 1 31.08 7.02 Z"/><circle cx="38.2" cy="23.8" r="3.1"/><circle cx="47.4" cy="28.4" r="2.5"/><circle cx="45.2" cy="16.4" r="1.5"/></g></svg>';
const GITHUB_SVG = '<svg class="fx-i fx-fill" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12"/></svg>';
const icon = (href) => href === 'https://spore.customer0.dev/acoyfellow/cosmic' ? SPORE_SVG : href === 'https://github.com/acoyfellow/cosmic' ? GITHUB_SVG : `<svg class="fx-i" viewBox="0 0 20 20" aria-hidden="true">${ICON[href] || '<circle cx="10" cy="10" r="3"/>'}</svg>`;
const MARK = '<svg class="fx-mark" viewBox="0 0 64 64" aria-hidden="true"><path d="M6 30A22 22 0 0 1 50 30H37A9 9 0 0 0 19 30Z" fill="currentColor"/><path d="M58 34A22 22 0 0 1 14 34H27A9 9 0 0 0 45 34Z" fill="var(--fx-brand)"/></svg>';
const brand = `<a class="fx-brand" href="/" aria-label="cosmic home">${MARK}<span>cosmic</span></a>`;

export const FLEX_CSS = `
:root{--page-max:1080px;--page-gutter:max(20px, calc((100vw - var(--page-max)) / 2 + 20px));--fx-t:calc(48px + env(safe-area-inset-top));--fx-l:0px;--fx-g:12px;--fx-h1:25px;--fx-f:15px;--fx-row:44px;--fx-bg:#141312;--fx-card:#1b1a18;--fx-fg:#faf9f7;--fx-mut:#a8a29b;--fx-line:#302d2a;--fx-brand:#f38020;--fx-sans:"Google Sans Flex","Google Sans",system-ui,sans-serif;--fx-mono:"Google Sans Code",ui-monospace,Menlo,monospace;--fx-spring:linear(0,.009,.035 2.1%,.141 4.4%,.723 12.9%,.938 16.7%,1.017 19.4%,1.047 21.8%,1.058 25%,1.05 28.5%,1.007 41%,.996 52%,1)}
:root:is([data-mode=light],[data-theme=light]){--fx-bg:#faf9f7;--fx-card:#fff;--fx-fg:#141312;--fx-mut:#6b655f;--fx-line:#e6e1db}
.fx-bar,.fx-side,.fx-side *,.fx-bar *{box-sizing:border-box}
.fx-bar{position:fixed;inset:0 0 auto var(--fx-l);height:var(--fx-t);z-index:10003;display:flex;align-items:center;gap:4px;padding:env(safe-area-inset-top) calc(var(--fx-g) - 6px) 0 var(--fx-g);background:var(--fx-bg);border-bottom:1px solid var(--fx-line);color:var(--fx-fg);font:500 14px/1.2 var(--fx-sans)}
.fx-bar a,.fx-bar a:hover,.fx-side a,.fx-side a:hover{color:inherit;text-decoration:none!important}
.fx-bar button,.fx-side button{appearance:none;border:0;background:none;color:inherit;font:inherit;cursor:pointer;padding:0}
.fx-bar :focus-visible,.fx-side :focus-visible{outline:2px solid var(--fx-brand);outline-offset:-2px}
.fx-brand{display:flex;align-items:center;gap:9px;min-height:44px;font-weight:600;font-size:18px;letter-spacing:-.01em;border-radius:10px}
.fx-mark{width:26px;height:26px;flex:none;transition:rotate .9s var(--fx-spring)}
.fx-brand:hover .fx-mark{rotate:180deg}
.fx-page{display:none;color:var(--fx-mut);font-weight:400;white-space:nowrap}
.fx-top,.fx-next,.fx-btn.fx-git{display:none}
.fx-end{margin-left:auto;display:flex;align-items:center;gap:2px}
.fx-btn{width:44px;height:44px;display:grid;place-items:center;border-radius:12px;flex:none}
.fx-btn:hover{background:var(--fx-card)}
.fx-i{width:20px;height:20px;flex:none;fill:none;stroke:currentColor;stroke-width:1.5;stroke-linecap:round;stroke-linejoin:round;transition:scale .5s var(--fx-spring)}
a:hover>.fx-i{scale:1.18}
.fx-burger i{display:block;width:20px;height:2px;border-radius:2px;background:currentColor;margin:3px 0;transition:transform .45s var(--fx-spring)}
.fx-open .fx-burger i:first-child{transform:translateY(4px) rotate(45deg)}
.fx-open .fx-burger i:last-child{transform:translateY(-4px) rotate(-45deg)}

.fx-side{position:fixed;z-index:10002;inset:auto 0 0;max-height:calc(100dvh - var(--fx-t) - 56px);overflow:auto;overscroll-behavior:contain;scrollbar-width:none;background:var(--fx-card);color:var(--fx-fg);border:1px solid var(--fx-line);border-width:1px 0 0;border-radius:22px 22px 0 0;box-shadow:0 80px 0 var(--fx-card);font:500 var(--fx-f)/1.2 var(--fx-sans);container:fx/inline-size;translate:0 calc(100% + 90px);visibility:hidden;transition:translate .24s ease-in,visibility 0s .24s}
.fx-side::-webkit-scrollbar{display:none}
.fx-open .fx-side{translate:0 var(--fx-drag,0px);visibility:visible;transition:translate .62s var(--fx-spring),visibility 0s}
.fx-in{display:flex;flex-direction:column;min-height:100%;padding:0 var(--fx-g) calc(14px + env(safe-area-inset-bottom))}
.fx-grab{height:26px;display:grid;place-items:center;touch-action:none;cursor:grab;flex:none}
.fx-grab::after{content:"";width:40px;height:4px;border-radius:4px;background:var(--fx-mut);opacity:.55}
.fx-in>.fx-brand,.fx-fold{display:none}
.fx-list{display:grid;gap:2px;margin:0;padding:0;list-style:none}
.fx-list a{position:relative;display:flex;align-items:center;gap:12px;min-height:var(--fx-row);padding:0 12px;border-radius:12px;white-space:nowrap;transition:background .15s}
.fx-list a:hover{background:color-mix(in srgb,var(--fx-fg) 7%,transparent)}
.fx-list a[aria-current]{background:color-mix(in srgb,var(--fx-brand) 15%,transparent)}
.fx-list a[aria-current] .fx-i{color:var(--fx-brand)}
.fx-list small{margin-left:auto;font:400 12px/1.2 var(--fx-sans);color:var(--fx-mut)}
.fx-h{margin:10px 12px 4px;font:500 13px/1.3 var(--fx-sans);color:var(--fx-mut)}
.fx-jump{display:grid;grid-template-columns:repeat(5,1fr);gap:2px}
.fx-jump a{display:grid;place-items:center;min-height:44px;border-radius:10px;font:500 11.5px/1 var(--fx-mono);color:var(--fx-mut)}
.fx-jump a:hover{color:var(--fx-fg);background:color-mix(in srgb,var(--fx-fg) 7%,transparent)}
.fx-jump a[aria-current]{color:var(--fx-fg);box-shadow:inset 0 -2px var(--fx-brand)}
.fx-lab{grid-template-columns:repeat(2,1fr)}
.fx-lab a{place-items:center start;padding:0 12px;font:400 14px/1.2 var(--fx-sans)}
.fx-ring .fx-list a::before{content:"";position:absolute;left:21.5px;top:calc(var(--fx-row) / -2 + 12px);height:calc(var(--fx-row) - 26px);border-left:1px solid var(--fx-line)}
.fx-ring .fx-list li:first-child a::before,.fx-ring small,.fx-ring .fx-list a::before{display:none}
.fx-ring .fx-list{grid-template-columns:1fr 1fr}
.fx-veil{position:fixed;inset:0;z-index:10001;background:rgba(10,9,8,.62);opacity:0;visibility:hidden;touch-action:none;transition:opacity .24s,visibility 0s .24s}
.fx-open .fx-veil{opacity:1;visibility:visible;transition:opacity .24s}
html.fx-open,.fx-open body{overflow:hidden}

@media (min-width:375px){:root{--fx-g:14px;--fx-h1:27px;--fx-row:48px}.fx-brand{font-size:19px}.fx-jump a{font-size:12px}}
@media (min-width:430px){:root{--fx-g:18px;--fx-h1:29px}.fx-bar .fx-page{display:block;padding-left:10px;margin-left:6px;border-left:1px solid var(--fx-line);line-height:20px}}
@media (min-width:560px){:root{--fx-g:20px;--fx-h1:31px}.fx-btn.fx-git{display:grid}
.fx-side{inset:0 0 0 auto;width:372px;max-height:none;border-width:0 0 0 1px;border-radius:22px 0 0 22px;box-shadow:80px 0 0 var(--fx-card);translate:calc(100% + 90px) 0}.fx-open .fx-side{translate:0 0}
.fx-grab{display:none}.fx-in{padding-top:calc(var(--fx-t) + 8px)}.fx-ring .fx-list{grid-template-columns:1fr}.fx-ring small{display:block}.fx-ring .fx-list a::before{display:block}.fx-ring .fx-list li:first-child a::before{display:none}}

@media (min-width:780px){
:root{--fx-t:calc(56px + env(safe-area-inset-top));--fx-l:0px;--fx-g:20px;--fx-h1:36px;--fx-row:40px;--fx-f:14px}
.fx-bar{padding-inline:var(--page-gutter)}
body.fx-on #cb-app #top,body.fx-on header.top,body.fx-on>header:not(.fx-bar){padding-inline:var(--page-gutter)!important}
body.fx-on .sb-wrap,body.fx-on #shell{max-width:var(--page-max)!important;margin-inline:auto!important;padding-inline:20px!important}
body.fx-on header#head{padding-inline:0!important}
body.fx-on .topbar{top:var(--fx-t)!important}
body.fx-on .topbar-in{max-width:var(--page-max)!important;padding-inline:20px!important}
.fx-bar .fx-page{display:none}
.fx-top{display:flex;align-items:center;gap:4px;margin-left:18px}
.fx-top a{position:relative;display:flex;align-items:center;min-height:44px;padding:0 11px;font-size:14px;color:var(--fx-mut);border-radius:10px;transition:color .15s}
.fx-top a:hover,.fx-top a[aria-current]{color:var(--fx-fg)}
.fx-top a::after{content:"";position:absolute;inset:auto 11px 6px;height:2px;border-radius:2px;background:var(--fx-brand);scale:0 1;transition:scale .4s var(--fx-spring)}
.fx-top a:hover::after{scale:.4 1}.fx-top a[aria-current]::after{scale:1 1}
.fx-next{display:flex;align-items:center;gap:7px;min-height:44px;padding:0 10px;border-radius:10px;font-size:13px;color:var(--fx-mut)!important}
.fx-next b{font-weight:500;color:var(--fx-fg)}.fx-next:hover{background:var(--fx-card)}.fx-next i{font-style:normal}
.fx-btn.fx-git{display:grid}
}
.fx-still .fx-side,.fx-still .fx-veil{transition:none!important}
@media (prefers-reduced-motion:reduce){.fx-side,.fx-bar *,.fx-side *,.fx-veil,.fx-open .fx-side{transition-duration:.01s!important;transition-delay:0s!important}}
@media print{.fx-bar,.fx-side,.fx-veil{display:none}}
`;

export const PAGE_BASE_CSS = `
:root {
  --canvas: #141312; --surface: #1b1a18; --recessed: #100f0e; --elevated: #23211e;
  --line: #2c2925; --control-line: #6b655d; --fg: #f3efe8; --fg-mut: #a69e94; --fg-dim: #91897f;
  --brand: #f38020; --brand-ink: #141312; --brand-soft: rgba(243, 128, 32, 0.14);
  --good: #4ade80; --warn: #fbbf24; --bad: #f87171;
  --sans: "Google Sans Flex", ui-sans-serif, system-ui, -apple-system, sans-serif;
  --mono: "Google Sans Code", ui-monospace, SFMono-Regular, Menlo, monospace;
  --radius: 14px;
}
html[data-theme="light"] {
  --canvas: #faf9f7; --surface: #ffffff; --recessed: #f2efe9; --elevated: #f6f4ef;
  --line: #e5e0d8; --control-line: #857e75; --fg: #181715; --fg-mut: #5c564e; --fg-dim: #6b645c;
  --brand: #b55206; --brand-ink: #ffffff; --brand-soft: rgba(181, 82, 6, 0.10);
  --good: #15803d; --warn: #b45309; --bad: #b91c1c;
}
* { box-sizing: border-box; }
html, body { margin: 0; padding: 0; background: var(--canvas); color: var(--fg); font-family: var(--sans); overflow-x: hidden; -webkit-font-smoothing: antialiased; }
main a { color: var(--brand); text-decoration: none; }
main a:hover { text-decoration: underline; }
a:focus-visible, button:focus-visible, input:focus-visible { outline: 2px solid var(--brand); outline-offset: 2px; }
`;

// Runs in <head>: restores a folded desktop sidebar before first paint.
export const FLEX_INIT = "try{if(localStorage.getItem('cosmic-nav')==='mini')document.documentElement.classList.add('fx-mini')}catch(e){}";

// Browser side. Stringified into the page, so it must stay self-contained.
export function flexNavClient() {
  const root = document.documentElement, side = document.getElementById('fx-side'), menu = document.getElementById('fx-menu'), fold = document.getElementById('fx-fold');
  const sheet = matchMedia('(max-width:679.98px)'), desk = matchMedia('(min-width:1140px)');
  const isOpen = () => root.classList.contains('fx-open');
  let from = null, still = 0;
  function sync() {
    const wide = desk.matches ? !root.classList.contains('fx-mini') : isOpen();
    menu.setAttribute('aria-expanded', String(isOpen()));
    menu.setAttribute('aria-label', isOpen() ? 'Close menu' : 'Open menu');
    fold.setAttribute('aria-expanded', String(wide));
    fold.setAttribute('aria-label', wide ? 'Collapse sidebar' : 'Expand sidebar');
    if (isOpen()) { side.setAttribute('role', 'dialog'); side.setAttribute('aria-modal', 'true'); } else { side.removeAttribute('role'); side.removeAttribute('aria-modal'); }
  }
  function open(on) {
    if (on === isOpen()) return;
    if (on) from = document.activeElement;
    root.classList.toggle('fx-open', on);
    side.style.removeProperty('--fx-drag');
    sync();
    if (on) (sheet.matches ? side.querySelector('.fx-list a') : fold).focus({ preventScroll: true });
    else if (from && from.focus) from.focus({ preventScroll: true });
  }
  menu.addEventListener('click', () => open(!isOpen()));
  fold.addEventListener('click', () => {
    if (!desk.matches) return open(!isOpen());
    const mini = root.classList.toggle('fx-mini');
    try { localStorage.setItem('cosmic-nav', mini ? 'mini' : 'full'); } catch (e) { /* private mode */ }
    sync(); dispatchEvent(new Event('resize'));
  });
  document.getElementById('fx-veil').addEventListener('click', () => open(false));
  addEventListener('keydown', (e) => {
    if (!isOpen()) return;
    if (e.key === 'Escape') { e.preventDefault(); open(false); return; }
    if (e.key !== 'Tab') return;
    const f = [...side.querySelectorAll('a,button')].filter((n) => n.getClientRects().length);
    if (sheet.matches) f.push(menu);
    const i = f.indexOf(document.activeElement);
    e.preventDefault();
    f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
  });
  side.addEventListener('click', (e) => { if (e.target.closest('a')) open(false); });
  // Drag the handle down to dismiss
  const grab = side.querySelector('.fx-grab');
  let y0 = null;
  grab.addEventListener('pointerdown', (e) => { y0 = e.clientY; grab.setPointerCapture(e.pointerId); side.style.transition = 'none'; });
  grab.addEventListener('pointermove', (e) => { if (y0 !== null) side.style.setProperty('--fx-drag', Math.max(0, e.clientY - y0) + 'px'); });
  const drop = (e) => { if (y0 === null) return; const d = e.clientY - y0; y0 = null; side.style.transition = ''; if (d > 90) open(false); else side.style.removeProperty('--fx-drag'); };
  grab.addEventListener('pointerup', drop); grab.addEventListener('pointercancel', drop);
  // Crossing a layout boundary closes the overlay and must not animate
  const cross = () => { open(false); sync(); };
  sheet.addEventListener('change', cross); desk.addEventListener('change', cross);
  addEventListener('resize', () => { if (side.contains(document.activeElement) && document.activeElement === fold) return; root.classList.add('fx-still'); clearTimeout(still); still = setTimeout(() => root.classList.remove('fx-still'), 160); });
  // Keep the section list in step with the canvas page
  const jumps = [...side.querySelectorAll('.fx-jump a[href^="/#"]')];
  addEventListener('cosmic:section', (e) => { for (const a of jumps) { if (a.hash === '#' + e.detail) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current'); } });
  // Re-clicking the current hash fires no hashchange, so drive the canvas directly
  for (const a of jumps) a.addEventListener('click', (e) => { if (window.__cosmic && !e.metaKey && !e.ctrlKey) { e.preventDefault(); open(false); window.__cosmic.navigate(a.hash.slice(1)); } });
  sync();
}
export const FLEX_JS = '(' + flexNavClient.toString() + ')();';

export function flexNav({ path = '/', theme = false } = {}) {
  const cur = (l) => (l.href === path ? ' aria-current="page"' : l.href === HERE ? ' aria-current="true"' : '');
  const item = (l) => `<li><a href="${esc(l.href)}"${cur(l)} title="${esc(l.label)}">${icon(l.href)}<span>${esc(l.label)}</span>${l.hint ? `<small>${esc(l.hint)}</small>` : ''}</a></li>`;
  const lab = LAB.some((l) => l.href === path);
  const here = [...FLEX_ROUTES, ...LAB].find((l) => l.href === path);
  const jump = lab ? ['Lab', LAB, ' fx-lab'] : null;
  return `<!--flex-nav--><header class="fx-bar" data-fx data-cosm-chrome="true">
${brand}<span class="fx-page">${esc(here && path !== '/lab' ? here.label : path === '/lab' ? 'Lab' : 'cosmic')}</span>
<nav class="fx-top" aria-label="Primary">${FLEX_ROUTES.map((l) => `<a href="${esc(l.href)}"${cur(l)}>${esc(l.label)}</a>`).join('')}</nav>
<div class="fx-end"><a class="fx-next" href="${esc(NEXT.href)}">Next site <b>${esc(NEXT.label)}</b><i aria-hidden="true">→</i></a>
<a class="fx-btn fx-spore" href="https://spore.customer0.dev/acoyfellow/cosmic" aria-label="cosmic on Spore" title="Spore repo">${SPORE_SVG}</a><a class="fx-btn fx-git" href="https://github.com/acoyfellow/cosmic" aria-label="cosmic on GitHub" title="GitHub repo">${GITHUB_SVG}</a>
${theme ? '<button class="fx-btn" id="lab-theme" type="button" aria-label="Toggle color theme"><svg class="fx-i" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="M10 3a7 7 0 0 1 0 14Z" fill="currentColor"/></svg></button>' : ''}
<button class="fx-btn fx-burger" id="fx-menu" type="button" aria-expanded="false" aria-controls="fx-side" aria-label="Open menu"><span><i></i><i></i></span></button></div>
</header>
<div class="fx-veil" id="fx-veil" data-fx></div>
<aside class="fx-side" id="fx-side" data-fx aria-label="Site menu"><div class="fx-in"><div class="fx-grab" aria-hidden="true"></div>${brand}
<nav aria-label="Pages"><ul class="fx-list">${FLEX_ROUTES.map(item).join('')}</ul></nav>
${jump ? `<nav aria-label="${jump[0]}"><p class="fx-h">${jump[0]}</p><div class="fx-jump${jump[2]}">${jump[1].map((l) => `<a href="${esc(l.href)}"${cur(l)}>${esc(l.label)}</a>`).join('')}</div></nav>` : ''}
<nav class="fx-ring" aria-label="COSM ecosystem"><p class="fx-h">COSM ecosystem</p><ul class="fx-list">${FLEX_RING.map(item).join('')}</ul></nav>
<button class="fx-fold" id="fx-fold" type="button" aria-expanded="false" aria-controls="fx-side"><svg class="fx-i" viewBox="0 0 20 20" aria-hidden="true"><path d="m8 5 5 5-5 5"/></svg><span>Collapse</span></button>
</div></aside><!--/flex-nav-->`;
}
