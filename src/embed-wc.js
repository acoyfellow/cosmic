// Zero-iframe <cosmic-app> Web Component + mountCosmic() ESM bundle (GET /embed.js).
// Lazy-loads /kumo.css only when renderer="kumo" is active — zero Kumo CSS overhead in canvas mode.
import { row, col, solveLayout, drawTextWrap, expandCosmComponents, cosmToJson, applyCosmPatch } from './cosmic.js';
import { appMain, DEFAULT_SPEC, DEFAULT_TITLE, KUMO_THEME_CSS } from './mcp.js';
import KUMO_CSS from './lab/kumo.css.js';

const BASE_CSS = `:host{display:block;contain:layout style;position:relative}
.chost{position:relative;display:block;width:100%;background:#141312;border-radius:12px;overflow:hidden}
.chost[data-theme=light]{background:#faf9f7}
canvas{display:block;width:100%;height:60px;touch-action:pan-y;outline:none;-webkit-tap-highlight-color:transparent}
canvas.g3{position:absolute;width:auto;height:auto;border-radius:12px;touch-action:none;cursor:grab}
.cf{position:absolute;display:none;box-sizing:border-box;margin:0;border:0;outline:none;background:transparent;font:400 16px ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;padding:0 34px 0 11px;border-radius:8px;-webkit-appearance:none;appearance:none}
.cf::placeholder{color:var(--cf-mut,#9a928a);opacity:1}
.cf.cta{padding:7px 11px 8px 11px;line-height:22px;resize:none;white-space:pre-wrap;overflow:auto}
.sr{position:absolute;left:-9999px;top:0;width:1px;height:1px;overflow:hidden}`;

const SCOPED_KUMO_THEME = KUMO_THEME_CSS
  .replaceAll('html[data-renderer=kumo]', '.chost[data-renderer=kumo]')
  .replaceAll(':root[data-renderer=kumo]', '.chost[data-renderer=kumo]');

const SCOPED_KUMO_CSS = KUMO_CSS.replace(/:root\b/g, ':root,:host');

let cachedCss = null;
export function embedKumoCSS() {
  if (!cachedCss) cachedCss = SCOPED_KUMO_CSS + '\n' + SCOPED_KUMO_THEME;
  return cachedCss;
}

function compactJS(code) {
  return code
    .split('\n')
    .map((line) => line.replace(/^\s+/, ''))
    .filter((line) => line && !line.startsWith('//'))
    .join('\n');
}
let cachedJS = null;
export function embedWcJS() {
  if (cachedJS) return cachedJS;
  const lib = [row, col, solveLayout, drawTextWrap, expandCosmComponents, cosmToJson, applyCosmPatch].map((fn) => fn.toString()).join('\n');
  const defaultPayload = JSON.stringify({ title: DEFAULT_TITLE, theme: 'dark', height: 0, renderer: 'canvas', spec: DEFAULT_SPEC });
  cachedJS = `// cosmic <cosmic-app> zero-iframe Web Component v0.1.0 (https://cosmic.customer0.dev/embed.js)
${lib}
var COSMIC_DEFAULT = ${defaultPayload};
var BASE_CSS = ${JSON.stringify(BASE_CSS)};
var KUMO_CSS_URL = (typeof import.meta !== 'undefined' && import.meta.url) ? new URL('./kumo.css', import.meta.url).href : 'https://cosmic.customer0.dev/kumo.css';
${appMain.toString()}

export function mountCosmic(el, opts) {
  opts = opts || {};
  var useShadow = opts.shadow !== false;
  var root = useShadow ? (el.shadowRoot || el.attachShadow({ mode: 'open' })) : el;
  root.textContent = '';

  var stBase = document.createElement('style');
  stBase.textContent = BASE_CSS;

  var kLink = document.createElement('link');
  kLink.id = 'kumo-css';
  kLink.rel = 'stylesheet';
  kLink.media = opts.renderer === 'kumo' ? 'all' : 'not all';
  if (opts.renderer === 'kumo') kLink.href = opts.kumoCssUrl || KUMO_CSS_URL;

  var wrap = document.createElement('div');
  wrap.className = 'chost';
  wrap.setAttribute('data-theme', opts.theme === 'light' ? 'light' : 'dark');
  wrap.setAttribute('data-mode', opts.theme === 'light' ? 'light' : 'dark');
  wrap.setAttribute('data-renderer', opts.renderer === 'kumo' ? 'kumo' : 'canvas');

  var cv = document.createElement('canvas');
  cv.id = 'c';
  cv.setAttribute('aria-label', 'cosmic live canvas');
  var kr = document.createElement('div');
  kr.id = 'kumo-root';
  kr.hidden = true;
  var sr = document.createElement('div');
  sr.id = 'sr';
  sr.className = 'sr';
  sr.setAttribute('aria-live', 'polite');

  wrap.appendChild(cv);
  wrap.appendChild(kr);
  wrap.appendChild(sr);
  root.appendChild(stBase);
  root.appendChild(kLink);
  root.appendChild(wrap);

  var api = appMain({
    root: root,
    rootEl: wrap,
    components: opts.components || null,
    getWidth: function () { return el.clientWidth || wrap.clientWidth || 600; },
    onPost: function (msg) {
      if (!msg || typeof msg !== 'object') return;
      if (msg.method === 'ui/notifications/size-changed') return;
      el.dispatchEvent(new CustomEvent('cosmic:action', { detail: msg, bubbles: true, composed: true }));
    },
  });

  var ro = typeof ResizeObserver === 'function' ? new ResizeObserver(function () { api.relayout(); }) : null;
  if (ro) ro.observe(el);

  var initial = {
    title: opts.title != null ? opts.title : '',
    theme: opts.theme === 'light' ? 'light' : 'dark',
    renderer: opts.renderer === 'kumo' ? 'kumo' : 'canvas',
    height: typeof opts.height === 'number' ? opts.height : 0,
    spec: opts.spec || COSMIC_DEFAULT.spec,
  };
  api.apply(initial, 'embed');

  return {
    api: api,
    update: function (patch) {
      if (patch && patch.renderer === 'kumo' && !kLink.href) kLink.href = opts.kumoCssUrl || KUMO_CSS_URL;
      api.apply(patch, 'embed');
    },
    patch: function (patchText) {
      if (typeof patchText !== 'string' || !patchText.trim()) return false;
      return api.patch(patchText);
    },
    stream: function (partialJson) { return api.stream(partialJson); },
    destroy: function () { if (ro) ro.disconnect(); api.destroy(); },
  };
}

export class CosmicAppElement extends HTMLElement {
  static get observedAttributes() { return ['renderer', 'theme', 'title', 'spec', 'height']; }
  constructor() { super(); this._m = null; this._spec = null; this._components = null; }
  get components() { return this._components; }
  set components(v) { this._components = v; if (this._m) this.connectedCallback(); }
  stream(partialJson) { return this._m ? this._m.stream(partialJson) : false; }
  patch(patchText) {
    if (!this._m || typeof patchText !== 'string' || !patchText.trim()) return false;
    var ok = this._m.patch(patchText);
    if (ok && this._m.api && this._m.api.state) this._spec = this._m.api.state.spec;
    return ok;
  }
  get spec() { return this._spec; }
  set spec(v) { this._spec = v; this._sync(true); }
  get renderer() { return this.getAttribute('renderer') || 'canvas'; }
  set renderer(v) { this.setAttribute('renderer', v === 'kumo' ? 'kumo' : 'canvas'); }
  get theme() { return this.getAttribute('theme') || 'dark'; }
  set theme(v) { this.setAttribute('theme', v === 'light' ? 'light' : 'dark'); }
  get api() { return this._m ? this._m.api : null; }
  connectedCallback() {
    if (!this._spec) this._spec = this._readSpec();
    var shadow = this.getAttribute('shadow') !== 'false';
    this._m = mountCosmic(this, {
      shadow: shadow,
      components: this._components,
      title: this.getAttribute('title') || '',
      theme: this.theme,
      renderer: this.renderer,
      height: Number(this.getAttribute('height') || 0) || 0,
      spec: this._spec || COSMIC_DEFAULT.spec,
    });
  }
  disconnectedCallback() { if (this._m) { this._m.destroy(); this._m = null; } }
  attributeChangedCallback(name, oldVal, newVal) {
    if (oldVal === newVal || !this._m) return;
    if (name === 'spec') { this._spec = this._readSpec(); this._sync(true); }
    else this._sync(false);
  }
  _readSpec() {
    var raw = this.getAttribute('spec');
    if (!raw) {
      var sc = this.querySelector('script[type="application/json"]');
      if (sc) raw = sc.textContent;
    }
    if (!raw) return null;
    try { return JSON.parse(raw); } catch (_) { return null; }
  }
  _sync(withSpec) {
    if (!this._m) return;
    var patch = { theme: this.theme, renderer: this.renderer, title: this.getAttribute('title') || '' };
    if (withSpec && this._spec) patch.spec = this._spec;
    this._m.update(patch);
  }
}

if (typeof customElements !== 'undefined' && !customElements.get('cosmic-app')) {
  customElements.define('cosmic-app', CosmicAppElement);
}
`;
  cachedJS = compactJS(cachedJS);
  return cachedJS;
}
