// Production full-stack Cosmic App runtime (SSR + progressive <cosmic-app> hydration + live SSE hot-reload + strict CSP + Reflex gate + MCP).
import { cosmToJson, jsonToCosm, applyCosmPatch, cosmToHtml, expandCosmComponents } from './cosm.js';
import { classifyReflex } from './cosm-reflex.js';
import { REFLEX_JS } from './served-modules.js';
import { COSM_COMPONENTS } from './components.cosm.js';

export const APP_CSS = `:root{
  --canvas:#141312;--surface:#1b1a18;--recessed:#100f0e;--elevated:#23211e;
  --line:#2c2925;--control-line:#6b655d;--fg:#f3efe8;--fg-mut:#a69e94;--fg-dim:#91897f;
  --brand:#f38020;--brand-ink:#141312;--brand-soft:rgba(243,128,32,.14);--good:#4ade80;--bad:#f87171;--warn:#fbbf24;
  --sans:"Google Sans Flex",ui-sans-serif,system-ui,-apple-system,sans-serif;
  --mono:"Google Sans Code",ui-monospace,SFMono-Regular,Menlo,monospace;--radius:14px;color-scheme:dark light;
}
html[data-theme="light"]{
  --canvas:#faf9f7;--surface:#ffffff;--recessed:#f2efe9;--elevated:#f6f4ef;
  --line:#e5e0d8;--control-line:#857e75;--fg:#181715;--fg-mut:#5c564e;--fg-dim:#6b645c;
  --brand:#b55206;--brand-ink:#ffffff;--brand-soft:rgba(181,82,6,.10);--good:#15803d;--bad:#dc2626;--warn:#b45309;
}
*{box-sizing:border-box}
html,body{margin:0;padding:0;background:var(--canvas);color:var(--fg);font:400 15px/1.55 var(--sans);-webkit-font-smoothing:antialiased;overflow-x:clip}
a{color:var(--brand);text-decoration:none}a:hover{text-decoration:underline}
a:focus-visible,button:focus-visible,input:focus-visible,textarea:focus-visible{outline:2px solid var(--brand);outline-offset:2px}
.ca-bar{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px max(20px,calc((100vw - var(--page-max,1080px))/2 + 20px));border-bottom:1px solid var(--line);background:var(--canvas);position:sticky;top:0;z-index:20}
.ca-brand{font:600 15px/1 var(--sans);color:var(--fg);letter-spacing:-.01em}
.ca-nav{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.ca-nav a{font-size:13px;color:var(--fg-mut);padding:6px 10px;border-radius:8px}
.ca-nav a[aria-current="page"],.ca-nav a:hover{color:var(--fg);background:var(--surface);text-decoration:none}
.ca-tools{display:flex;align-items:center;gap:8px}
.ca-pill{border:1px solid var(--control-line);background:var(--surface);color:var(--fg);border-radius:999px;padding:5px 11px;font:500 12px/1 var(--mono);cursor:pointer}
.ca-pill:hover{border-color:var(--brand)}
.ca-main{max-width:1040px;margin:0 auto;padding:24px 20px 64px;display:grid;grid-template-columns:minmax(0,1fr);gap:16px}
.ca-ssr[hidden]{display:none}
.c-col{display:flex;flex-direction:column;gap:14px;min-width:0}
.c-row{display:grid;grid-template-columns:repeat(auto-fit,minmax(175px,1fr));gap:12px;min-width:0}
.c-card{background:var(--surface);border:1px solid var(--line);border-radius:var(--radius);padding:18px;min-width:0}
h1.c-h{margin:0;font-size:clamp(24px,3.6vw,34px);line-height:1.15;letter-spacing:-.02em}
h2.c-h{margin:0;font-size:18px;line-height:1.25}
.c-t{margin:0;font-size:14px;line-height:1.55}.c-tone-mut{color:var(--fg-mut)}
.c-metric{background:var(--surface);border:1px solid var(--line);border-radius:12px;padding:12px 14px;display:flex;flex-direction:column;gap:2px}
.c-metric span{font-size:11.5px;color:var(--fg-mut)}.c-metric strong{font:700 22px/1.15 var(--mono)}.c-metric small{font-size:12px;color:var(--fg-mut)}
.c-delta{font-style:normal;font:600 11.5px/1 var(--mono)}.c-delta.good{color:var(--good)}.c-delta.warn{color:var(--warn)}
.c-badge{display:inline-flex;align-items:center;padding:3px 9px;border-radius:99px;font:600 11.5px/1 var(--mono);background:var(--brand-soft);color:var(--brand);border:1px solid var(--brand)}
.c-badge.c-tone-good{color:var(--good);border-color:var(--good);background:transparent}
.c-badge.c-tone-bad{color:var(--bad);border-color:var(--bad);background:transparent}
.c-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;background:var(--elevated);color:var(--fg);border:1px solid var(--control-line);border-radius:9px;padding:8px 14px;font:600 13px/1 inherit;text-decoration:none;cursor:pointer}
.c-btn.pri{background:var(--brand);color:var(--brand-ink);border-color:var(--brand)}
.c-bars{display:flex;flex-direction:column;gap:9px}
.c-bl{display:flex;justify-content:space-between;font-size:12.5px;margin-bottom:3px}.c-bl span{font-family:var(--mono);color:var(--fg-mut)}
.c-track{height:9px;background:var(--recessed);border-radius:99px;overflow:hidden}.c-fill{height:100%;background:var(--fg-dim);border-radius:99px}.c-fill.win{background:var(--brand)}
.c-tbl-wrap{overflow-x:auto}.c-tbl{width:100%;border-collapse:collapse;font-size:13px}
.c-tbl th,.c-tbl td{text-align:left;padding:8px 9px;border-bottom:1px solid var(--line)}.c-tbl th{color:var(--fg-mut);font-size:11.5px}
.c-kv{margin:0;display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:9px}
.c-kv>div{background:var(--recessed);border:1px solid var(--line);border-radius:9px;padding:9px 11px}
.c-kv dt{font-size:11px;color:var(--brand);font-weight:700;text-transform:uppercase;letter-spacing:.06em;margin-bottom:2px}.c-kv dd{margin:0;font-size:12.5px}
.c-code{margin:0;background:var(--recessed);border:1px solid var(--line);border-radius:9px;padding:11px;font:400 12px/1.5 var(--mono);white-space:pre-wrap;overflow-wrap:anywhere}
.c-hr{border:0;border-top:1px solid var(--line);margin:4px 0}
.c-prog{display:grid;gap:6px;background:var(--surface);border:1px solid var(--line);border-radius:12px;padding:12px 14px}
.c-prog progress{width:100%;accent-color:var(--brand)}
.c-spk{display:flex;align-items:center;justify-content:space-between;gap:12px;background:var(--surface);border:1px solid var(--line);border-radius:12px;padding:12px 14px;color:var(--brand)}
.c-spk span{color:var(--fg-mut);font-size:13px}
.c-field{display:grid;gap:6px;font-size:13px;color:var(--fg-mut)}
.c-field input,.c-field textarea,.c-field select{background:var(--recessed);color:var(--fg);border:1px solid var(--control-line);border-radius:9px;padding:8px 12px;font-size:16px;font-family:inherit}
.c-tgl{display:inline-flex;align-items:center;gap:8px;font-size:14px;cursor:pointer}
.c-tabs{display:grid;gap:12px}
.c-tab-bar{display:flex;gap:8px;border-bottom:1px solid var(--line);padding-bottom:8px;font-size:13px;color:var(--fg-mut)}
.c-tab-bar [aria-selected="true"]{color:var(--brand);font-weight:600}
.c-stage{min-height:140px;display:grid;place-items:center;background:var(--recessed);border:1px dashed var(--control-line);border-radius:12px;color:var(--fg-mut);font:500 13px/1 var(--mono)}
html[data-picking="1"] .ca-main *{cursor:crosshair!important}
.ca-cmt{display:none;gap:8px;align-items:center;flex-wrap:wrap;padding:12px 16px;background:var(--surface);border-bottom:1px solid var(--line)}
.ca-cmt.open{display:flex}
.ca-cmt-tag{font:600 12px/1 var(--mono);color:var(--brand);background:var(--brand-soft);padding:5px 9px;border-radius:999px}
.ca-cmt-in{flex:1;min-width:180px;background:var(--recessed);color:var(--fg);border:1px solid var(--control-line);border-radius:9px;padding:7px 12px;font-size:16px}
@media (max-width:780px){.ca-bar{padding:10px 14px}.ca-main{padding:16px 14px 52px}.ca-pill,.c-btn{min-height:44px;padding-inline:14px}}
`;

export const APP_CLIENT_JS = `(() => {
  const root = document.documentElement;
  const ssr = document.getElementById('ca-ssr');
  const host = document.getElementById('ca-live');
  const themeBtn = document.getElementById('ca-theme');
  const rendBtn = document.getElementById('ca-renderer');
  const route = root.dataset.route || '/';
  let renderer = root.dataset.renderer || 'canvas';
  let theme = localStorage.getItem('cosmic-theme') || root.dataset.theme || 'dark';

  function applyTheme(t) {
    theme = t === 'light' ? 'light' : 'dark';
    root.dataset.theme = theme;
    try { localStorage.setItem('cosmic-theme', theme); } catch {}
    if (themeBtn) themeBtn.textContent = theme === 'dark' ? 'Light' : 'Dark';
    if (host && host.setAttribute) host.setAttribute('theme', theme);
  }
  applyTheme(theme);

  if (themeBtn) themeBtn.addEventListener('click', () => applyTheme(theme === 'dark' ? 'light' : 'dark'));

  function setRenderer(r) {
    renderer = r;
    root.dataset.renderer = r;
    if (rendBtn) rendBtn.textContent = r;
    if (!host) return;
    if (r === 'ssr') {
      host.hidden = true;
      if (ssr) ssr.hidden = false;
    } else {
      host.setAttribute('renderer', r);
      host.hidden = false;
      if (ssr) ssr.hidden = true;
    }
  }
  if (rendBtn) {
    rendBtn.addEventListener('click', () => setRenderer(renderer === 'canvas' ? 'kumo' : renderer === 'kumo' ? 'ssr' : 'canvas'));
  }

  function hydrate() {
    if (!host || renderer === 'ssr') return;
    if (customElements.get('cosmic-app')) {
      host.setAttribute('theme', theme);
      host.setAttribute('renderer', renderer);
      host.hidden = false;
      if (ssr) ssr.hidden = true;
    }
  }
  if (customElements.get('cosmic-app')) hydrate();
  else if (typeof customElements !== 'undefined') customElements.whenDefined('cosmic-app').then(hydrate);

  async function dispatchAction(id, values) {
    try {
      const res = await fetch('/action', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ id, values: values || {}, route }),
      });
      if (!res.ok) return;
      const data = await res.json();
      applyUpdate(data);
    } catch {}
  }

  function applyUpdate(data) {
    if (!data) return;
    if (data.html && ssr) ssr.innerHTML = data.html;
    if (host) {
      if (data.spec && typeof data.spec === 'object') host.setAttribute('spec', JSON.stringify(data.spec));
      if (typeof data.cosm === 'string') host.setAttribute('cosm', data.cosm);
    }
  }

  function collectSsrValues() {
    const values = {};
    if (!ssr) return values;
    ssr.querySelectorAll('input[id], textarea[id], select[id]').forEach((el) => {
      values[el.id] = el.type === 'checkbox' ? !!el.checked : el.value;
    });
    return values;
  }

  let lastActionKey = '';
  let lastActionTs = 0;
  function normalizeCanvasAction(d) {
    if (!d || typeof d !== 'object') return null;
    // 1. Structured cosmic metadata attached by ui/message
    const cm = d.params && d.params.cosmic;
    if (cm && cm.id) {
      const vals = cm.values && typeof cm.values === 'object'
        ? cm.values
        : (cm.value !== undefined ? { [cm.id]: cm.value } : {});
      return { id: cm.id, values: vals };
    }
    // 2. MCP ui/message OR my-ax:artifact-submit text payload (JSON submit or text fallback)
    const txt = (d.type === 'my-ax:artifact-submit' && typeof d.value === 'string')
      ? d.value
      : (d.params && Array.isArray(d.params.content) && d.params.content[0] && d.params.content[0].text);
    if (typeof txt === 'string') {
      const trimmed = txt.trim();
      if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
        try {
          const parsed = JSON.parse(trimmed);
          if (parsed && parsed.id) return { id: parsed.id, values: parsed.values || {} };
        } catch {}
      }
      const mSet = trimmed.match(/^cosmic:\\s+set\\s+.*?\\(([^)]+)\\)\\s+to\\s+([\\s\\S]+)$/i);
      if (mSet) {
        const rawV = mSet[2].trim();
        const val = rawV === 'true' || rawV === 'on' ? true : rawV === 'false' || rawV === 'off' ? false : (/^[+-]?\\d+(\\.\\d+)?$/.test(rawV) ? Number(rawV) : rawV);
        return { id: mSet[1], values: { [mSet[1]]: val } };
      }
      const mTap = trimmed.match(/^cosmic:\\s+(?:tapped|switched|selected|submitted|changed)\\s+.*?\\(([^)]+)\\)/i);
      if (mTap) return { id: mTap[1], values: {} };
      const mHash = trimmed.match(/#([a-zA-Z0-9_-]+)/);
      if (mHash) return { id: mHash[1], values: { text: trimmed } };
      const mKind = trimmed.match(/^(?:cosmic\\s+)?(?:button|slider|toggle|checkbox|select|field|textarea|tab)\\s+([a-zA-Z0-9_-]+)/i);
      if (mKind) return { id: mKind[1], values: { text: trimmed } };
    }
    // 3. Direct event object { id, value, values }
    if (d.id && !/^cosmic-\\d+$/.test(String(d.id))) {
      const vals = d.values && typeof d.values === 'object'
        ? d.values
        : (d.value !== undefined ? { [d.id]: d.value } : {});
      return { id: String(d.id), values: vals };
    }
    return null;
  }

  document.addEventListener('click', (e) => {
    const btn = e.target.closest('#ca-ssr button[id]');
    if (!btn) return;
    dispatchAction(btn.id, collectSsrValues());
  });

  if (host) {
    host.addEventListener('cosmic:action', (e) => {
      const norm = normalizeCanvasAction(e.detail);
      if (!norm) return;
      const key = norm.id + ':' + JSON.stringify(norm.values || {});
      const now = Date.now();
      if (key === lastActionKey && now - lastActionTs < 80) return;
      lastActionKey = key;
      lastActionTs = now;
      dispatchAction(norm.id, norm.values);
    });
  }

  const cmtBtn = document.getElementById('ca-comment');
  const cmtBar = document.getElementById('ca-cmt');
  const cmtTag = document.getElementById('ca-cmt-tag');
  const cmtIn = document.getElementById('ca-cmt-in');
  const cmtSend = document.getElementById('ca-cmt-send');
  const cmtClose = document.getElementById('ca-cmt-close');
  let targetId = 'root';

  function stopPick() { root.dataset.picking = '0'; if (cmtBtn) cmtBtn.textContent = 'Comment'; }
  if (cmtBtn) {
    cmtBtn.addEventListener('click', () => {
      const next = root.dataset.picking !== '1';
      root.dataset.picking = next ? '1' : '0';
      cmtBtn.textContent = next ? 'Click an element...' : 'Comment';
    });
  }
  document.addEventListener('click', (e) => {
    if (root.dataset.picking !== '1') return;
    if (e.target.closest('.ca-bar') || e.target.closest('.ca-cmt')) return;
    e.preventDefault(); e.stopPropagation();
    const el = e.target.closest('[id]') || e.target;
    targetId = el.id || el.tagName.toLowerCase();
    stopPick();
    if (cmtTag) cmtTag.textContent = '#' + targetId;
    if (cmtBar) cmtBar.classList.add('open');
    if (cmtIn) { cmtIn.value = ''; cmtIn.focus(); }
  }, true);
  if (cmtClose) cmtClose.addEventListener('click', () => { stopPick(); if (cmtBar) cmtBar.classList.remove('open'); });
  async function sendComment() {
    const text = (cmtIn?.value || '').trim();
    if (!text) return;
    const res = await fetch('/comment', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ nodeId: targetId, text, route }),
    });
    if (res.ok) {
      const data = await res.json();
      applyUpdate(data);
      if (cmtBar) cmtBar.classList.remove('open');
    }
  }
  if (cmtSend) cmtSend.addEventListener('click', sendComment);
  if (cmtIn) cmtIn.addEventListener('keydown', (e) => { if (e.key === 'Enter') sendComment(); });

  if (root.dataset.live === '1' && typeof EventSource !== 'undefined') {
    const MAX_SSE_FAILS = 5, MAX_QUICK_DROPS = 2;
    let es = null, sseFails = 0, quickDrops = 0, sseTimer = null, openedAt = 0, gotRealEvent = false, disabled = false;
    const stopSse = () => {
      if (sseTimer) { clearTimeout(sseTimer); sseTimer = null; }
      if (es) { try { es.close(); } catch {} es = null; }
    };
    const connectSse = () => {
      stopSse();
      if (disabled || document.hidden || sseFails >= MAX_SSE_FAILS) return;
      openedAt = Date.now();
      gotRealEvent = false;
      es = new EventSource('/__cosmic/events?route=' + encodeURIComponent(route));
      es.onmessage = (ev) => {
        try {
          const msg = JSON.parse(ev.data);
          if (msg && msg.type !== 'connected') { gotRealEvent = true; sseFails = 0; quickDrops = 0; }
          applyUpdate(msg);
        } catch {}
      };
      es.onerror = () => {
        const aliveMs = Date.now() - openedAt;
        stopSse();
        if (aliveMs > 15000) { sseFails = 0; quickDrops = 0; }
        if (!gotRealEvent && aliveMs < 5000) {
          quickDrops++;
          if (quickDrops >= MAX_QUICK_DROPS) { disabled = true; return; }
        }
        sseFails++;
        if (sseFails >= MAX_SSE_FAILS || document.hidden) return;
        const delay = Math.min(60000, 3000 * Math.pow(2, sseFails - 1));
        sseTimer = setTimeout(connectSse, delay);
      };
    };
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) stopSse();
      else if (!disabled && sseFails < MAX_SSE_FAILS) connectSse();
    });
    window.addEventListener('pagehide', stopSse);
    connectSse();
  }
})();
`;

function esc(s) {
  return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export function createCosmicApp(config = {}) {
  const title = config.title || 'Cosmic App';
  const description = config.description || 'Full-stack edge app built with COSM/2.';
  const defaultRenderer = config.renderer || 'canvas';
  const defaultTheme = config.theme || 'dark';
  const assetOrigin = (config.origin || 'https://cosmic.customer0.dev').replace(/\/$/, '');
  const useReflex = config.reflex !== false;
  const enableLive = config.live !== false;
  const routes = config.routes || { '/': config.cosm || 'col\n  h "Cosmic App"\n  t "Ready."' };
  const routeKeys = Object.keys(routes);

  const liveSpecs = new Map();
  const liveCosm = new Map();
  const comments = [];
  const listeners = new Set();
  let rev = 1;

  function headers(renderer) {
    const stylePolicy = renderer === 'ssr'
      ? `style-src 'self' ${assetOrigin} https://fonts.googleapis.com`
      : `style-src 'self' ${assetOrigin} https://fonts.googleapis.com 'unsafe-inline'`;
    return {
      'strict-transport-security': 'max-age=31536000; includeSubDomains; preload',
      'x-content-type-options': 'nosniff',
      'referrer-policy': 'strict-origin-when-cross-origin',
      'content-security-policy': [
        "default-src 'self'",
        `script-src 'self' ${assetOrigin} https://static.cloudflareinsights.com`,
        stylePolicy,
        `font-src 'self' ${assetOrigin} https://fonts.gstatic.com`,
        "img-src 'self' data: blob:",
        "media-src 'self'",
        `connect-src 'self' ${assetOrigin}`,
        "frame-ancestors 'self'",
        "base-uri 'self'",
      ].join('; '),
    };
  }

  async function resolveRoute(routePath, req, env, ctx) {
    if (liveSpecs.has(routePath)) {
      return { spec: liveSpecs.get(routePath), cosm: liveCosm.get(routePath) };
    }
    const handler = routes[routePath] || routes['/'];
    const raw = typeof handler === 'function' ? await handler(req, env, ctx) : handler;
    const cosmStr = typeof raw === 'string' ? raw : jsonToCosm(raw);
    const spec = typeof raw === 'string' ? cosmToJson(expandCosmComponents(raw)) : raw;
    liveSpecs.set(routePath, spec);
    liveCosm.set(routePath, cosmStr);
    return { spec, cosm: cosmStr };
  }

  function broadcast(routePath, payload) {
    const msg = `data: ${JSON.stringify({ route: routePath, rev, ...payload })}\n\n`;
    for (const send of listeners) {
      try { send(msg); } catch {}
    }
  }

  function renderPage(routePath, cosmStr, spec) {
    const ssrHtml = cosmToHtml(spec);
    const navHtml = routeKeys.length > 1
      ? `<nav class="ca-nav" aria-label="App routes">${routeKeys.map((k) => {
          const label = k === '/' ? 'Home' : k.replace(/^\//, '');
          return `<a href="${esc(k)}"${k === routePath ? ' aria-current="page"' : ''}>${esc(label)}</a>`;
        }).join('')}</nav>`
      : '';
    const embedTag = defaultRenderer !== 'ssr'
      ? `<cosmic-app id="ca-live" renderer="${esc(defaultRenderer)}" theme="${esc(defaultTheme)}" spec="${esc(JSON.stringify(spec))}" cosm="${esc(cosmStr)}" hidden></cosmic-app>`
      : '';
    const embedScript = defaultRenderer !== 'ssr'
      ? `<script type="module" src="${esc(assetOrigin)}/embed.js"></script>`
      : '';
    return `<!doctype html>
<html lang="en" data-theme="${esc(defaultTheme)}" data-renderer="${esc(defaultRenderer)}" data-route="${esc(routePath)}" data-live="${enableLive ? '1' : '0'}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Google+Sans+Code:wght@400;500;600&family=Google+Sans+Flex:wght@400;500;600;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/__cosmic/app.css">
${embedScript}
<script defer src="/__cosmic/client.js"></script>
</head>
<body>
<header class="ca-bar">
  <a class="ca-brand" href="/">${esc(title)}</a>
  ${navHtml}
  <div class="ca-tools">
    ${defaultRenderer !== 'ssr' ? `<button id="ca-renderer" class="ca-pill" type="button" aria-label="Switch renderer">${esc(defaultRenderer)}</button>` : ''}
    <button id="ca-comment" class="ca-pill" type="button" aria-label="Comment on an element">Comment</button>
    <button id="ca-theme" class="ca-pill" type="button" aria-label="Toggle theme">${defaultTheme === 'dark' ? 'Light' : 'Dark'}</button>
  </div>
</header>
<div id="ca-cmt" class="ca-cmt" role="region" aria-label="Send element feedback to agent">
  <span id="ca-cmt-tag" class="ca-cmt-tag">#root</span>
  <input id="ca-cmt-in" class="ca-cmt-in" type="text" placeholder="Tell the agent what to change on this element...">
  <button id="ca-cmt-send" class="c-btn pri" type="button">Send to agent</button>
  <button id="ca-cmt-close" class="ca-pill" type="button">Cancel</button>
</div>
<main class="ca-main">
  <div id="ca-ssr" class="ca-ssr">${ssrHtml}</div>
  ${embedTag}
</main>
</body>
</html>`;
  }

  function renderLlms(origin) {
    return [
      `# ${title}`,
      '',
      `> ${description}`,
      '',
      'Built with Cosmic (`createCosmicApp`).',
      '',
      '## Routes',
      ...routeKeys.map((k) => `- ${origin}${k}`),
      '',
      '## Machine Endpoints',
      `- ${origin}/cosm — raw COSM/2 plain text`,
      `- ${origin}/spec.json — normalized Cosmic JSON tree`,
      `- ${origin}/mcp — Streamable HTTP MCP App endpoint`,
      `- POST ${origin}/action — trigger UI action ({ id, values, route })`,
      `- POST ${origin}/patch — live hot-swap COSM/2 patch ({ patch, route })`,
    ].join('\n') + '\n';
  }

  return {
    pushReload(routePath = '/', nextCosm) {
      if (typeof nextCosm === 'string') {
        const spec = cosmToJson(expandCosmComponents(nextCosm));
        liveSpecs.set(routePath, spec);
        liveCosm.set(routePath, nextCosm);
        rev++;
        broadcast(routePath, { type: 'reload', cosm: nextCosm, html: cosmToHtml(spec) });
      }
    },
    async fetch(request, env, ctx) {
      const url = new URL(request.url);
      const p = url.pathname;
      const baseHeaders = headers(defaultRenderer);

      if (p === '/__cosmic/app.css') {
        return new Response(APP_CSS, { headers: { 'content-type': 'text/css; charset=utf-8', 'cache-control': 'public, max-age=300', ...baseHeaders } });
      }
      if (p === '/__cosmic/client.js') {
        return new Response(APP_CLIENT_JS, { headers: { 'content-type': 'text/javascript; charset=utf-8', 'cache-control': 'public, max-age=300', ...baseHeaders } });
      }
      if (p === '/__cosmic/events') {
        const encoder = new TextEncoder();
        let cleanup = null;
        const stream = new ReadableStream({
          start(controller) {
            const send = (chunk) => controller.enqueue(encoder.encode(chunk));
            listeners.add(send);
            cleanup = () => listeners.delete(send);
            send(`retry: 60000\ndata: ${JSON.stringify({ type: 'connected', rev })}\n\n`);
          },
          cancel() {
            if (cleanup) cleanup();
          },
        });
        return new Response(stream, {
          headers: { 'content-type': 'text/event-stream; charset=utf-8', 'cache-control': 'no-cache', ...baseHeaders },
        });
      }
      if (p === '/llms.txt') {
        return new Response(renderLlms(url.origin), { headers: { 'content-type': 'text/plain; charset=utf-8', 'access-control-allow-origin': '*', ...baseHeaders } });
      }
      if (p === '/cosm' || p.endsWith('.cosm')) {
        const routePath = p === '/cosm' ? (url.searchParams.get('route') || '/') : p.slice(0, -5) || '/';
        const { cosm } = await resolveRoute(routePath, request, env, ctx);
        return new Response(cosm, { headers: { 'content-type': 'text/plain; charset=utf-8', 'access-control-allow-origin': '*', ...baseHeaders } });
      }
      if (p === '/comments') {
        return new Response(JSON.stringify({ comments }, null, 2), {
          headers: { 'content-type': 'application/json; charset=utf-8', 'access-control-allow-origin': '*', ...baseHeaders },
        });
      }
      if (request.method === 'POST' && p === '/comment') {
        const body = await request.json().catch(() => ({}));
        const nodeId = String(body.nodeId || 'root').slice(0, 80);
        const text = String(body.text || '').trim().slice(0, 500);
        const routePath = body.route && routes[body.route] ? body.route : '/';
        if (!text) return new Response(JSON.stringify({ ok: false, error: 'empty_comment' }), { status: 400, headers: { 'content-type': 'application/json; charset=utf-8', ...baseHeaders } });
        if (useReflex) {
          const v = classifyReflex('t ' + JSON.stringify(text));
          if (v.quarantined) return new Response(JSON.stringify({ ok: false, quarantined: true, reason: v.reason }), { status: 403, headers: { 'content-type': 'application/json; charset=utf-8', ...baseHeaders } });
        }
        const entry = { id: 'c' + (comments.length + 1), nodeId, text, route: routePath, at: new Date().toISOString() };
        comments.push(entry);
        const current = await resolveRoute(routePath, request, env, ctx);
        let nextSpec = current.spec, patchStr = null;
        if (typeof config.onComment === 'function') {
          const out = await config.onComment({ ...entry, spec: current.spec, env, ctx });
          if (typeof out === 'string') {
            patchStr = out;
            nextSpec = applyCosmPatch(current.spec, out);
          } else if (out && typeof out === 'object' && out.type) {
            nextSpec = out;
          }
          liveSpecs.set(routePath, nextSpec);
          liveCosm.set(routePath, jsonToCosm(nextSpec));
        }
        rev++;
        const html = cosmToHtml(nextSpec);
        const nextCosm = jsonToCosm(nextSpec);
        broadcast(routePath, { type: 'comment', comment: entry, patch: patchStr, spec: nextSpec, cosm: nextCosm, html });
        return new Response(JSON.stringify({ ok: true, comment: entry, rev, patch: patchStr, spec: nextSpec, cosm: nextCosm, html }), {
          headers: { 'content-type': 'application/json; charset=utf-8', ...baseHeaders },
        });
      }
      if (p === '/spec.json') {
        const routePath = url.searchParams.get('route') || '/';
        const { spec } = await resolveRoute(routePath, request, env, ctx);
        return new Response(JSON.stringify(spec, null, 2), { headers: { 'content-type': 'application/json; charset=utf-8', 'access-control-allow-origin': '*', ...baseHeaders } });
      }
      if (p === '/mcp') {
        const { cosm, spec } = await resolveRoute('/', request, env, ctx);
        if (request.method === 'GET') {
          return new Response(JSON.stringify({ name: title, protocol: '2025-03-26', tools: ['render'] }), {
            headers: { 'content-type': 'application/json; charset=utf-8', 'access-control-allow-origin': '*', ...baseHeaders },
          });
        }
        const rpc = await request.json().catch(() => ({}));
        if (rpc.method === 'initialize') {
          return new Response(JSON.stringify({ jsonrpc: '2.0', id: rpc.id ?? null, result: { protocolVersion: '2025-03-26', serverInfo: { name: title, version: '0.1.0' }, capabilities: { tools: {} } } }), {
            headers: { 'content-type': 'application/json; charset=utf-8', 'access-control-allow-origin': '*', ...baseHeaders },
          });
        }
        if (rpc.method === 'tools/list') {
          return new Response(JSON.stringify({ jsonrpc: '2.0', id: rpc.id ?? null, result: { tools: [{ name: 'render', description: `Render ${title} as a Cosmic UI screen`, inputSchema: { type: 'object', properties: { route: { type: 'string' } } } }] } }), {
            headers: { 'content-type': 'application/json; charset=utf-8', 'access-control-allow-origin': '*', ...baseHeaders },
          });
        }
        if (rpc.method === 'tools/call') {
          const target = rpc.params?.arguments?.route || '/';
          const r = await resolveRoute(target, request, env, ctx);
          return new Response(JSON.stringify({ jsonrpc: '2.0', id: rpc.id ?? null, result: { content: [{ type: 'text', text: r.cosm }], structuredContent: { title, renderer: defaultRenderer, spec: r.spec } } }), {
            headers: { 'content-type': 'application/json; charset=utf-8', 'access-control-allow-origin': '*', ...baseHeaders },
          });
        }
        return new Response(JSON.stringify({ jsonrpc: '2.0', id: rpc.id ?? null, error: { code: -32601, message: 'Method not found' } }), {
          status: 400,
          headers: { 'content-type': 'application/json; charset=utf-8', 'access-control-allow-origin': '*', ...baseHeaders },
        });
      }
      if (request.method === 'POST' && (p === '/action' || p === '/patch')) {
        const body = await request.json().catch(() => ({}));
        const routePath = body.route && routes[body.route] ? body.route : '/';
        const current = await resolveRoute(routePath, request, env, ctx);
        let nextSpec = current.spec;
        let patchStr = null;

        if (p === '/patch' || typeof body.patch === 'string') {
          patchStr = String(body.patch || '');
          if (useReflex) {
            const verdict = classifyReflex(patchStr);
            if (verdict.quarantined) {
              return new Response(JSON.stringify({ ok: false, quarantined: true, reason: verdict.reason }), {
                status: 403,
                headers: { 'content-type': 'application/json; charset=utf-8', ...baseHeaders },
              });
            }
          }
          nextSpec = applyCosmPatch(current.spec, patchStr);
        } else if (typeof config.onAction === 'function') {
          const out = await config.onAction({ id: body.id, values: body.values || {}, route: routePath, body, spec: current.spec, env, ctx });
          if (typeof out === 'string') {
            if (out.trim().startsWith('set ') || out.trim().startsWith('add ') || out.trim().startsWith('del ')) {
              patchStr = out;
              nextSpec = applyCosmPatch(current.spec, out);
            } else {
              nextSpec = cosmToJson(expandCosmComponents(out));
              liveCosm.set(routePath, out);
            }
          } else if (out && typeof out === 'object' && out.type) {
            nextSpec = out;
          }
        }

        liveSpecs.set(routePath, nextSpec);
        const nextCosm = jsonToCosm(nextSpec);
        liveCosm.set(routePath, nextCosm);
        rev++;
        const html = cosmToHtml(nextSpec);
        broadcast(routePath, { type: 'patch', patch: patchStr, spec: nextSpec, cosm: nextCosm, html });
        return new Response(JSON.stringify({ ok: true, rev, patch: patchStr, spec: nextSpec, cosm: nextCosm, html }), {
          headers: { 'content-type': 'application/json; charset=utf-8', ...baseHeaders },
        });
      }

      if (routes[p]) {
        const { spec, cosm } = await resolveRoute(p, request, env, ctx);
        return new Response(renderPage(p, cosm, spec), {
          headers: { 'content-type': 'text/html; charset=utf-8', ...baseHeaders },
        });
      }
      if (typeof config.fallback === 'function') {
        return config.fallback(request, env, ctx);
      }
      return new Response('Not found', { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8', ...baseHeaders } });
    },
  };
}

export function appRuntimeModuleSource() {
  const inlineReflex = REFLEX_JS
    .replace(/\bexport\s*\{[^}]*\}\s*;?/g, '')
    .replace(/\bexport\s+(?=(?:const|let|var|function|class)\b)/g, '');
  return [
    '// cosmic app runtime v0.1.0 — self-contained (zero external imports)',
    '// Download once: curl -sO https://cosmic.customer0.dev/app.js',
    'const COSM_COMPONENTS = ' + JSON.stringify(COSM_COMPONENTS) + ';',
    expandCosmComponents.toString(),
    'export ' + cosmToJson.toString(),
    'export ' + jsonToCosm.toString(),
    'export ' + applyCosmPatch.toString(),
    'export ' + cosmToHtml.toString(),
    '// --- inline cosm-reflex ---',
    inlineReflex,
    'export const APP_CSS = ' + JSON.stringify(APP_CSS) + ';',
    'export const APP_CLIENT_JS = ' + JSON.stringify(APP_CLIENT_JS) + ';',
    esc.toString(),
    'export ' + createCosmicApp.toString(),
  ].join('\n\n') + '\n';
}

export const COSMIC_SKILL_MD = `# Cosmic App Skill (Build a Full Production Cosmic App)

Use this contract whenever asked to build, convert, or deploy a full **Cosmic app** (SSR + progressive Canvas/Kumo hydration + live hot-reload + strict CSP + Reflex immune layer + MCP endpoint) on Cloudflare Workers.

## 1. Architecture (One Wrapper)

Every Cosmic app collapses into one export: \`createCosmicApp(config)\`.

- **SSR first:** renders semantic HTML on the Worker for instant first paint and 100/100 SEO.
- **Progressive hydration:** upgrades seamlessly to \`<cosmic-app renderer="canvas|kumo">\` (60 FPS Canvas 2D or Kumo DOM, Dark + Light WCAG AA tokens).
- **Live hot-reload / hot-swap:** \`POST /action\` and \`POST /patch\` mutate the live tree via \`applyCosmPatch\` and stream updates over SSE (\`/__cosmic/events\`) without losing input state.
- **Security by default:** strict CSP (\`0 'unsafe-inline'\` scripts), HSTS, and \`cosm-reflex\` quarantine on untrusted \`POST /patch\` inputs.
- **Machine-native:** every app automatically exposes \`/cosm\`, \`/spec.json\`, \`/llms.txt\`, and \`/mcp\`.

## 2. Minimal Production Worker (\`src/index.js\`)

\`\`\`js
// First download the self-contained runtime once (works in Bun, Node & Wrangler):
// curl -sO https://cosmic.customer0.dev/app.js
import { createCosmicApp } from './app.js';

export default createCosmicApp({
  title: 'My Cosmic App',
  description: 'Fast zero-DOM edge app.',
  renderer: 'canvas', // 'canvas' | 'kumo' | 'ssr'
  theme: 'dark',      // 'dark' | 'light'
  routes: {
    '/': (req, env) => \`
col
  h "Edge Status"
  row
    m #reqs "Requests" "1,420" +4.2%
    m #p99 "p99" "11ms"
    b #state "healthy" good
  tgl #live "Auto-refresh" on
  btn #sync "Sync now" primary
\`,
    '/settings': () => \`
col
  h "Settings"
  in #name "Workspace name" "prod" value="prod"
  btn #save "Save" primary
\`,
  },
  onAction: async ({ id, values, route, env }) => {
    if (id === 'sync') return 'set #reqs value="1,421"';
    if (id === 'save') return 'set #name value="' + String(values.name || 'prod').replace(/"/g, '') + '"';
  },
});
\`\`\`

## 3. All 23 COSM/2 Primitives (Exact Syntax Cheatsheet)

\`\`\`cosm
col gap=12 pad=16              # vertical stack (also: row, card=true, stackBelow=540)
  h #title "Heading"           # heading
  t #note "Body text" mut      # text (tones: fg | mut | acc)
  m #rps "RPS" "1,420" ms +12% # metric (delta MUST end with %, e.g. +12% or -4.1%)
  b #ok "Healthy" good         # badge (tones: brand | good | warn | bad | mut)
  btn #save "Save" primary submit=[name,live]  # button (primary|ghost|danger)
  in #name "Name" "Placeholder" value="prod"   # text field (alias: fld)
  ta #bio "Notes" "Write here..."              # textarea
  tgl #live "Auto-refresh" on                  # toggle (on | off)
  chk #agree "Confirm" off                     # checkbox (on | off)
  sel #env "Region" | us-east | eu-west        # select (pipe-separated options)
  sld #rate "Rate" 0..100 42                   # slider (min..max value)
  prog #hp "Health" 78 tone=good               # progress (0..100)
  spk #lat "p99" 12,18,14,22,11                # sparkline (positional comma numbers)
  code #src lang=js code="const x = 1;"        # code block (use code="..." prop)
  bar #share                                   # horizontal bar chart (child lines)
    "Workers" 84
    "Pages" 41
  kv #meta                                     # key-value pairs (child k: v lines)
    region: iad
    status: ok
  tbl #rows | Name | Score                     # table (pipe-separated headers & rows)
    alpha | 98
    beta | 91
  tabs #nav active=a                           # tabs (child tab #id "Label")
    tab #a "Overview"
      t "Tab A body"
    tab #b "Logs"
      t "Tab B body"
  3d #scene mode=galaxy h=240                  # WebGL2 3D (galaxy|terrain|boids|sdf; alias: s3d)
  sw #swarm "Agents" count=200 h=180           # particle swarm (alias: swarm)
  hr                                           # divider
\`\`\`

Live interactive reference for every primitive: \`https://cosmic.customer0.dev/components\`

## 4. Point-and-Comment (\`#nodeId\` -> Agent)

Every \`createCosmicApp\` includes a built-in **Comment** button: users click any \`#id\` element and send feedback to \`POST /comment\` (\`{ nodeId, text, route }\`, Reflex-gated). Implement \`onComment({ nodeId, text, route, env })\` to return an instant COSM patch, or poll \`GET /comments\` from your agent.

## 5. Patch Syntax (Hot-Swap Without Reload)

Return a patch string from \`onAction\` or POST \`{ "patch": "..." }\` to \`/patch\`:
- \`set #id text="Updated"\` / \`set #id value="42"\` / \`set #id tone=good\`
- \`add #parent btn #new "Run" primary\`
- \`del #id\`

## 6. Local Dev & Deploy (Works Cold in Bun, Node & Wrangler)

\`\`\`bash
# 1. Download the self-contained runtime once (zero external imports)
curl -sO https://cosmic.customer0.dev/app.js

# 2. Run locally with Bun hot-reload (no extra scripts needed)
bun --watch -e "import app from './src/index.js'; Bun.serve({ port: 8787, fetch: (r) => app.fetch(r, {}, { waitUntil(){} }) }); console.log('http://localhost:8787');"

# 3. Deploy to Cloudflare Workers
npx wrangler deploy
\`\`\`

## 7. Wrangler Config (\`wrangler.jsonc\`)

\`\`\`jsonc
{
  "name": "my-cosmic-app",
  "main": "src/index.js",
  "compatibility_date": "2026-12-01"
}
\`\`\`

## 8. Verification Checklist (Required Before Shipping)

1. \`GET /\` returns HTTP 200 with full SSR HTML and strict CSP (\`0 'unsafe-inline'\` in \`script-src\`).
2. \`GET /cosm\`, \`GET /spec.json\`, \`GET /llms.txt\`, and \`GET /mcp\` all return HTTP 200.
3. \`POST /action\` updates state and returns \`{ ok: true, rev, html, cosm }\`.
4. \`POST /patch\` blocks \`javascript:\` / prompt-injection payloads with HTTP 403 (\`quarantined: true\`).
5. Desktop (1280px) and mobile (390px) render with \`0\` console/CSP errors and \`0px\` horizontal overflow in both Dark and Light themes.
`;
