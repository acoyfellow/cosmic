import { FLEX_CSS, FLEX_INIT, FLEX_JS, flexNav } from '../../flex-nav.js';
import { cosm } from '../browser/cosm.js';
import { scene } from '../browser/scene.js';
import { desk, DESK_CSS } from '../browser/desk.js';
import { app } from '../browser/app.js';
import { CSS } from '../browser/style.js';
import { BODY } from '../browser/shell.js';
import { PAGES, SITES, TOKENS } from '../browser/pages.js';

const FONTS_CSS = 'https://fonts.googleapis.com/css2?family=Google+Sans+Flex:wght@400;500;600&family=Google+Sans+Code:wght@400;500&display=swap';
const THEME_INIT = "(function(){var m;try{m=localStorage.getItem('cosmic-theme')||localStorage.getItem('cosmic-lab-mode')}catch(e){}if(m!=='light'&&m!=='dark')m=matchMedia('(prefers-color-scheme: light)').matches?'light':'dark';document.documentElement.setAttribute('data-mode',m);document.documentElement.setAttribute('data-theme',m)})()";
const THEME_TOGGLE = "(function(){var b=document.getElementById('lab-theme');if(!b)return;b.addEventListener('click',function(){var d=document.documentElement;var n=d.getAttribute('data-mode')==='light'?'dark':'light';d.setAttribute('data-mode',n);d.setAttribute('data-theme',n);try{localStorage.setItem('cosmic-theme',n);localStorage.setItem('cosmic-lab-mode',n)}catch(e){}})})()";

const safeJson = (v) => JSON.stringify(v).replace(/</g, '\\u003c');
const safeScript = (s) => String(s).replace(/<\/script/gi, '<\\/script');

export const BROWSER_PAGES = PAGES;
export const BROWSER_SITES = SITES;
export const BROWSER_TOKENS = TOKENS;

export function handleBrowserCosm(name) {
  if (!name || !Object.hasOwn(PAGES, name)) {
    return new Response('No such page', {
      status: 404,
      headers: {
        'content-type': 'text/plain; charset=utf-8',
        'cache-control': 'no-store',
        'x-content-type-options': 'nosniff',
      },
    });
  }
  return new Response(PAGES[name], {
    status: 200,
    headers: {
      'content-type': 'text/plain; charset=utf-8',
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
    },
  });
}

export function renderBrowserPage() {
  const boot = safeJson({ sites: SITES, pages: PAGES, tokens: TOKENS });
  const script = safeScript(`(${app})((${cosm})(),${scene},${desk},${boot});`);
  return `<!doctype html>
<html lang="en" data-mode="dark" data-theme="dark">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="color-scheme" content="dark light">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<title>COSM Browser · cosmic</title>
<meta name="description" content="A browser for pages written in plain text. Every cosm:// page is a few indented lines; the browser draws it and the page never gets to run code.">
<link rel="canonical" href="https://cosmic.customer0.dev/browser">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="${FONTS_CSS}">
<script>${THEME_INIT};${FLEX_INIT}</script>
<style>${CSS}${DESK_CSS}${FLEX_CSS}</style>
</head>
<body>
${flexNav({ path: '/browser', theme: true })}
${BODY}
<script>${FLEX_JS}</script>
<script>${THEME_TOGGLE}</script>
<script>${script}</script>
</body>
</html>`;
}
