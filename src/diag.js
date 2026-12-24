// cosmic live diagnostics — installed on the one and only page (/).
//   DIAG_CSS     global footgun guards: [hidden] always wins, no horizontal overflow, no iOS input auto-zoom.
//   diagMain()   installs window.__cosmicDiag() (geometry + error report) and, with ?debug=1, a bottom-right badge.
// diagMain is serialized via Function.prototype.toString(): it may only touch browser globals.
export const DIAG_CSS = `[hidden]{display:none!important}
html,body{overflow-x:clip}
@media (pointer:coarse),(max-width:820px){input,select,textarea{font-size:16px!important}}
#cosmic-diag{position:fixed;right:max(10px,env(safe-area-inset-right));bottom:max(10px,env(safe-area-inset-bottom));z-index:2147483647;pointer-events:none;font:600 11px/1 ui-monospace,Menlo,monospace;letter-spacing:.08em;padding:7px 10px;border-radius:999px;background:#1f7a3a;color:#fff;box-shadow:0 2px 10px rgba(0,0,0,.35);opacity:.92;max-width:70vw;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#cosmic-diag.bad{background:#c0262d}`;

export const DIAG_CONTROLS = 'button,input:not([type=hidden]),select,textarea,a[href],[role=button],summary';

export function diagMain() {
  if (window.__cosmicDiag) return;
  const errors = [];
  const push = (m) => { if (errors.length < 50) errors.push(String(m).slice(0, 300)); };
  addEventListener('error', (e) => { if (e && (e.message || e.error)) push((e.message || e.error) + (e.filename ? ' @ ' + e.filename + ':' + e.lineno : '')); });
  addEventListener('unhandledrejection', (e) => push('unhandledrejection: ' + (e && e.reason && (e.reason.stack || e.reason.message) || e.reason)));
  const CONTROLS = 'button,input:not([type=hidden]),select,textarea,a[href],[role=button],summary';
  const label = (el) => {
    if (!el || !el.tagName) return String(el);
    let s = el.tagName.toLowerCase();
    if (el.id) s += '#' + el.id;
    else if (el.classList && el.classList.length) s += '.' + Array.prototype.slice.call(el.classList, 0, 2).join('.');
    return s;
  };
  // visible part of el after viewport + every overflow-clipping ancestor
  function visibleRect(el) {
    const r = el.getBoundingClientRect();
    let x0 = Math.max(0, r.left), y0 = Math.max(0, r.top), x1 = Math.min(innerWidth, r.right), y1 = Math.min(innerHeight, r.bottom);
    for (let p = el.parentElement; p && p !== document.body && p !== document.documentElement; p = p.parentElement) {
      const cs = getComputedStyle(p);
      if (cs.overflowX !== 'visible' || cs.overflowY !== 'visible' || cs.contain === 'strict' || cs.contain.indexOf('paint') >= 0) {
        const q = p.getBoundingClientRect();
        x0 = Math.max(x0, q.left); y0 = Math.max(y0, q.top); x1 = Math.min(x1, q.right); y1 = Math.min(y1, q.bottom);
      }
    }
    return x1 - x0 >= 2 && y1 - y0 >= 2 ? { x0, y0, x1, y1 } : null;
  }
  function interactive(el) {
    if (el.closest('[hidden],[inert],[data-diag-ignore]')) return false;
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility !== 'visible' || cs.pointerEvents === 'none' || Number(cs.opacity) === 0) return false;
    if (el.disabled) return false;
    const r = el.getBoundingClientRect();
    return r.width > 2 && r.height > 2;
  }
  function hits(el, x, y) {
    const top = document.elementFromPoint(x, y);
    if (!top) return { ok: true };
    if (top === el || el.contains(top)) return { ok: true };
    // a <label> for this control, or the control's own shadow/UA parts, counts as the control
    if (top.control === el || (top.closest && top.closest('label') && top.closest('label').control === el)) return { ok: true };
    return { ok: false, by: top };
  }
  function diag() {
    const de = document.documentElement;
    const w = innerWidth, h = innerHeight, scrollW = de.scrollWidth;
    const overflowX = Math.max(0, scrollW - de.clientWidth, Math.ceil(document.body ? document.body.scrollWidth - de.clientWidth : 0));
    const hiddenVisible = [];
    document.querySelectorAll('[hidden]').forEach((el) => { const d = getComputedStyle(el).display; if (d !== 'none') hiddenVisible.push({ el: label(el), display: d }); });
    const blockedControls = [];
    let checked = 0;
    document.querySelectorAll(CONTROLS).forEach((el) => {
      if (blockedControls.length >= 50 || !interactive(el)) return;
      const v = visibleRect(el);
      if (!v) return;
      checked++;
      const cx = (v.x0 + v.x1) / 2, cy = (v.y0 + v.y1) / 2, ix = Math.min(6, (v.x1 - v.x0) / 4), iy = Math.min(6, (v.y1 - v.y0) / 4);
      const pts = [[cx, cy], [v.x0 + ix, v.y0 + iy], [v.x1 - ix, v.y0 + iy], [v.x0 + ix, v.y1 - iy], [v.x1 - ix, v.y1 - iy]];
      let by = null, okAny = false;
      for (const [x, y] of pts) { const r = hits(el, x, y); if (r.ok) { okAny = true; break; } by = by || r.by; }
      if (okAny || !by) return;
      // intentional sticky chrome (e.g. the top nav) scrolling over content is not a bug
      if (by.closest && by.closest('[data-diag-chrome]')) return;
      blockedControls.push({ el: label(el), by: label(by), at: [Math.round(cx), Math.round(cy)] });
    });
    const canvases = Array.prototype.map.call(document.querySelectorAll('canvas'), (c) => {
      const r = c.getBoundingClientRect(), cs = getComputedStyle(c);
      return { el: label(c), w: Math.round(r.width), h: Math.round(r.height), bw: c.width, bh: c.height, top: Math.round(r.top), position: cs.position, zIndex: cs.zIndex, pointerEvents: cs.pointerEvents, touchAction: cs.touchAction, onScreen: r.bottom > 0 && r.top < h && r.right > 0 && r.left < w && cs.display !== 'none' && cs.visibility !== 'hidden' };
    });
    const all = errors.slice();
    // 100% dogfood: no visible HTML layout chrome (cards, headings, buttons, tables, sections) may paint on screen;
    // the sr-only ARIA mirror, the SSR LCP twin behind #c, the site nav ([data-fx]), the
    // surface inspector (#cx-*) and this badge are the only exemptions
    const htmlChrome = [];
    document.querySelectorAll('h1,h2,h3,h4,button,table,section,article,.card,.showcase,#showcase,[data-showcase]').forEach((el) => {
      if (htmlChrome.length >= 20 || el.closest('#mirror,#ssr-lcp,#cosmic-diag,[data-fx],#cx-bar,#cx-drawer')) return;
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility !== 'visible' || Number(cs.opacity) === 0 || !visibleRect(el)) return;
      htmlChrome.push(label(el));
    });
    const ok = overflowX === 0 && hiddenVisible.length === 0 && blockedControls.length === 0 && htmlChrome.length === 0 && all.length === 0;
    return { ok, path: location.pathname, scrollY: Math.round(scrollY), viewport: { w, h, scrollW, overflowX }, checkedControls: checked, hiddenVisible, blockedControls, htmlChrome, canvases, errors: all };
  }
  window.__cosmicDiag = diag;
  if (!/[?&]debug=1(&|$)/.test(location.search)) return;
  let badge = null, queued = false;
  function paint() {
    queued = false;
    if (!document.body) return;
    if (!badge) { badge = document.createElement('div'); badge.id = 'cosmic-diag'; badge.setAttribute('aria-hidden', 'true'); document.body.appendChild(badge); }
    let d;
    try { d = diag(); } catch (e) { push('diag: ' + e.message); d = { ok: false, viewport: { overflowX: 0 }, hiddenVisible: [], blockedControls: [], htmlChrome: [], errors }; }
    const n = (d.viewport.overflowX ? 1 : 0) + d.hiddenVisible.length + d.blockedControls.length + d.htmlChrome.length + d.errors.length;
    badge.className = d.ok ? '' : 'bad';
    badge.textContent = d.ok ? 'DIAG OK · ' + d.checkedControls + ' ctl' : 'DIAG ' + n + ' ERR' + (d.viewport.overflowX ? ' · ovx ' + d.viewport.overflowX : '') + (d.hiddenVisible.length ? ' · hid ' + d.hiddenVisible.length : '') + (d.blockedControls.length ? ' · blk ' + d.blockedControls.length : '') + (d.htmlChrome && d.htmlChrome.length ? ' · html ' + d.htmlChrome.length : '') + (d.errors.length ? ' · js ' + d.errors.length : '');
    badge.title = JSON.stringify(d);
  }
  const queue = () => { if (!queued) { queued = true; requestAnimationFrame(paint); } };
  addEventListener('scroll', queue, { passive: true });
  addEventListener('resize', queue);
  addEventListener('error', queue);
  addEventListener('unhandledrejection', queue);
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', queue); else queue();
  setInterval(queue, 1000);
}

export const DIAG_SCRIPT = '<script>(function(){var __name=function(f){return f};(' + diagMain.toString() + ')();})();</script>';
