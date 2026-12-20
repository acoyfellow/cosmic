// cosmic MCP server — Streamable HTTP (JSON-RPC 2.0 over POST /mcp) + MCP Apps (ui://cosmic/app).
// One tool (cosmic_render) turns a declarative spec into structuredContent; the ui://cosmic/app resource is a
// self-contained HTML runtime that paints that spec on <canvas> with cosmic's own row()/col()/solveLayout().
import { row, col, solveLayout, drawTextWrap } from './cosmic.js';

export const MCP_PATH = '/mcp';
export const MCP_UI_URI = 'ui://cosmic/app';
export const MCP_UI_MIME = 'text/html;profile=mcp-app';
export const MCP_PROTOCOL = '2025-03-26';
export const MCP_PROTOCOLS = ['2024-11-05', '2025-03-26', '2025-06-18', '2025-11-25'];
export const MCP_SERVER_INFO = { name: 'cosmic', version: '0.1.0' };
export const MCP_NODE_TYPES = ['col', 'row', 'heading', 'text', 'metric', 'sparkline', 'slider', 'button', 'swarm'];
const UI_META = { ui: { resourceUri: MCP_UI_URI }, 'ui/resourceUri': MCP_UI_URI };
const MAX_NODES = 400;
const MAX_DEPTH = 12;

export const MCP_RESOURCE = {
  uri: MCP_UI_URI,
  name: 'cosmic Gen-UI Runtime',
  description: 'Zero-dependency cosmic Canvas2D spatial UI renderer for MCP Apps',
  mimeType: MCP_UI_MIME,
};

const nodeSchema = {
  type: 'object',
  description: 'A declarative cosmic node. Containers (col/row) take children; leaves render on canvas.',
  properties: {
    type: { type: 'string', enum: MCP_NODE_TYPES, description: 'col = vertical stack, row = horizontal (auto-stacks below stackBelow px), heading, text, metric (label/value/unit/delta), sparkline (data[], live), slider (id/min/max/step/value), button (id/label/variant), swarm (animated particle field).' },
    children: { type: 'array', items: { type: 'object' }, description: 'col/row only: child nodes (same shape, recursive).' },
    gap: { type: 'number', minimum: 0, maximum: 64, description: 'col/row: spacing between children (px, default 12).' },
    pad: { type: 'number', minimum: 0, maximum: 64, description: 'col/row: inner padding (px).' },
    card: { type: 'boolean', description: 'col/row: paint a card surface behind the container.' },
    stackBelow: { type: 'number', minimum: 0, maximum: 4000, description: 'row: stack into a column below this width (px, default 480).' },
    grow: { type: 'number', minimum: 0, maximum: 12, description: 'Share of remaining main-axis space (default 1).' },
    w: { type: 'number', minimum: 1, maximum: 4000, description: 'Fixed width in a row (px).' },
    text: { type: 'string', description: 'heading/text: content (text wraps).' },
    size: { type: 'number', minimum: 12, maximum: 48, description: 'heading: font size (px, default 22).' },
    tone: { type: 'string', enum: ['fg', 'mut', 'acc'], description: 'text: color tone.' },
    label: { type: 'string', description: 'metric/sparkline/slider/button/swarm label.' },
    value: { type: ['string', 'number'], description: 'metric: display value; slider: initial numeric value.' },
    unit: { type: 'string', description: 'metric: unit suffix.' },
    delta: { type: 'number', description: 'metric: percent change (green when positive, red when negative).' },
    data: { type: 'array', items: { type: 'number' }, description: 'sparkline: series (<= 500 points).' },
    live: { type: 'boolean', description: 'sparkline: keep streaming new points at 60 FPS.' },
    h: { type: 'number', minimum: 40, maximum: 600, description: 'sparkline/swarm: height (px).' },
    id: { type: 'string', description: 'slider/button: id reported back to the host on commit/tap.' },
    min: { type: 'number' }, max: { type: 'number' }, step: { type: 'number' },
    variant: { type: 'string', enum: ['primary', 'ghost'], description: 'button style.' },
    count: { type: 'number', minimum: 10, maximum: 3000, description: 'swarm: particle count (default 600).' },
  },
  required: ['type'],
};

export const COSMIC_RENDER_TOOL = {
  name: 'cosmic_render',
  title: 'cosmic: render a live canvas UI',
  description: 'Render a declarative, interactive UI (metrics, live sparklines, sliders, buttons, particle swarms in col/row layouts) as an MCP App painted on <canvas> by cosmic at 60 FPS. Omit spec for a live telemetry dashboard. Button taps and slider commits come back to the conversation as user messages.',
  inputSchema: {
    type: 'object',
    properties: {
      title: { type: 'string', description: 'Optional title painted above the UI.' },
      theme: { type: 'string', enum: ['dark', 'light'], description: 'dark = warm obsidian #141312, light = warm paper #faf9f7 (default dark).' },
      height: { type: 'number', minimum: 0, maximum: 4000, description: 'Minimum frame height in px (0 / omitted = auto-size to content).' },
      spec: nodeSchema,
    },
    additionalProperties: false,
  },
  annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  _meta: UI_META,
};

const wave = (n, f) => Array.from({ length: n }, (_, i) => Math.round((50 + 22 * Math.sin(i * f) + 9 * Math.sin(i * f * 3.7)) * 10) / 10);
export const DEFAULT_SPEC = {
  type: 'col', gap: 14, children: [
    { type: 'row', gap: 12, stackBelow: 420, children: [
      { type: 'metric', label: 'Requests / s', value: '12.4k', delta: 3.2 },
      { type: 'metric', label: 'p50 latency', value: '18', unit: 'ms', delta: -4.1 },
      { type: 'metric', label: 'Error rate', value: '0.02', unit: '%', delta: -0.5 },
    ] },
    { type: 'sparkline', label: 'requests / s — live', data: wave(60, 0.23), live: true, h: 96 },
    { type: 'swarm', label: 'edge swarm — 330 cities', count: 900, h: 170 },
    { type: 'row', gap: 12, stackBelow: 360, children: [
      { type: 'slider', id: 'sample_rate', label: 'Sample rate', min: 0, max: 100, step: 1, value: 25, unit: '%', grow: 2 },
      { type: 'button', id: 'refresh', label: 'Refresh', variant: 'primary', grow: 1 },
    ] },
  ],
};
export const DEFAULT_TITLE = 'cosmic live telemetry';

export class SpecError extends Error {}

const isNum = (v) => typeof v === 'number' && isFinite(v);
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const numOr = (v, lo, hi, d) => (isNum(v) ? clamp(v, lo, hi) : d);
const strOr = (v, max, d) => (v == null ? d : String(v).slice(0, max));
const clean = (o) => { for (const k of Object.keys(o)) if (o[k] === undefined) delete o[k]; return o; };

/** Validate + normalize a declarative cosmic node tree. Throws SpecError with a JSON-pointer-ish path. */
export function normalizeSpec(node, ctx, depth, path) {
  ctx = ctx || { count: 0, ids: 0 };
  depth = depth || 0;
  path = path || 'spec';
  if (!node || typeof node !== 'object' || Array.isArray(node)) throw new SpecError(`${path} must be an object`);
  if (!MCP_NODE_TYPES.includes(node.type)) throw new SpecError(`${path}.type must be one of ${MCP_NODE_TYPES.join('|')} (got ${JSON.stringify(node.type)})`);
  if (++ctx.count > MAX_NODES) throw new SpecError(`spec has more than ${MAX_NODES} nodes`);
  if (depth > MAX_DEPTH) throw new SpecError(`${path} nests deeper than ${MAX_DEPTH}`);
  const t = node.type;
  const out = { type: t, grow: isNum(node.grow) ? clamp(node.grow, 0, 12) : undefined, w: isNum(node.w) ? clamp(node.w, 1, 4000) : undefined };
  const autoId = () => t + '_' + (++ctx.ids);
  if (t === 'col' || t === 'row') {
    if (node.children != null && !Array.isArray(node.children)) throw new SpecError(`${path}.children must be an array`);
    out.gap = numOr(node.gap, 0, 64, 12);
    out.pad = numOr(node.pad, 0, 64, node.card ? 14 : 0);
    if (node.card) out.card = true;
    if (t === 'row') out.stackBelow = numOr(node.stackBelow, 0, 4000, 480);
    out.children = (node.children || []).map((k, i) => normalizeSpec(k, ctx, depth + 1, `${path}.children[${i}]`));
  } else if (t === 'heading') {
    out.text = strOr(node.text ?? node.label, 300, 'Untitled');
    out.size = numOr(node.size, 12, 48, 22);
  } else if (t === 'text') {
    out.text = strOr(node.text ?? node.label, 4000, '');
    out.tone = ['fg', 'mut', 'acc'].includes(node.tone) ? node.tone : 'fg';
  } else if (t === 'metric') {
    out.label = strOr(node.label, 80, 'Metric');
    out.value = strOr(node.value, 40, '—');
    out.unit = strOr(node.unit, 16, undefined);
    out.delta = isNum(node.delta) ? node.delta : undefined;
  } else if (t === 'sparkline') {
    if (node.data != null && !Array.isArray(node.data)) throw new SpecError(`${path}.data must be an array of numbers`);
    const data = (node.data || []).filter(isNum).slice(-500);
    out.label = strOr(node.label, 120, undefined);
    out.data = data.length >= 2 ? data : wave(48, 0.27);
    out.live = node.live === true;
    out.h = numOr(node.h, 40, 600, 90);
  } else if (t === 'slider') {
    const min = isNum(node.min) ? node.min : 0;
    let max = isNum(node.max) ? node.max : 100;
    if (max <= min) max = min + 1;
    const step = isNum(node.step) && node.step > 0 ? node.step : (max - min) / 100;
    out.id = strOr(node.id, 64, autoId());
    out.label = strOr(node.label, 80, out.id);
    out.min = min; out.max = max; out.step = step;
    out.value = clamp(isNum(Number(node.value)) && node.value !== '' && node.value != null ? Number(node.value) : min, min, max);
    out.unit = strOr(node.unit, 16, undefined);
  } else if (t === 'button') {
    out.id = strOr(node.id, 64, autoId());
    out.label = strOr(node.label ?? node.text, 60, 'Button');
    out.variant = node.variant === 'ghost' ? 'ghost' : 'primary';
  } else if (t === 'swarm') {
    out.label = strOr(node.label, 120, undefined);
    out.count = Math.round(numOr(node.count, 10, 3000, 600));
    out.h = numOr(node.h, 60, 600, 180);
  }
  return clean(out);
}

/** Normalize cosmic_render arguments → { title, theme, height, spec }. */
export function normalizeRenderArgs(args) {
  const a = args && typeof args === 'object' && !Array.isArray(args) ? args : {};
  if (a.theme != null && a.theme !== 'dark' && a.theme !== 'light') throw new SpecError('theme must be "dark" or "light"');
  if (a.height != null && !isNum(a.height)) throw new SpecError('height must be a number');
  const hasSpec = a.spec != null;
  return {
    title: strOr(a.title, 200, hasSpec ? '' : DEFAULT_TITLE),
    theme: a.theme || 'dark',
    height: Math.round(numOr(a.height, 0, 4000, 0)),
    spec: normalizeSpec(hasSpec ? a.spec : DEFAULT_SPEC),
  };
}

function countNodes(n) { return 1 + (n.children || []).reduce((s, k) => s + countNodes(k), 0); }

export function callCosmicRender(args) {
  try {
    const sc = normalizeRenderArgs(args);
    const n = countNodes(sc.spec);
    return {
      content: [{ type: 'text', text: `cosmic_render: "${sc.title || sc.spec.type}" — ${n} node${n === 1 ? '' : 's'}, ${sc.theme} theme, rendered live on canvas by ${MCP_UI_URI}.\n${JSON.stringify(sc)}` }],
      structuredContent: sc,
      _meta: UI_META,
    };
  } catch (e) {
    if (!(e instanceof SpecError)) throw e;
    return { content: [{ type: 'text', text: 'cosmic_render: invalid spec — ' + e.message }], isError: true };
  }
}

// ---------------------------------------------------------------------------------------------------------
// ui://cosmic/app — the in-iframe runtime. appMain() is shipped verbatim via Function.prototype.toString(),
// after row/col/solveLayout/drawTextWrap (also inlined from cosmic.js) and a COSMIC_DEFAULT constant.
export function appMain() {
  var W = window, D = document;
  var PAL = {
    dark: { bg: '#141312', card: '#1c1a18', line: '#2e2a26', fg: '#f1ede6', mut: '#9a928a', acc: '#f38020', good: '#5fbf7f', bad: '#e0605a', track: '#33302c' },
    light: { bg: '#faf9f7', card: '#ffffff', line: '#e6e1da', fg: '#1c1a18', mut: '#6f6860', acc: '#f38020', good: '#2f8f4f', bad: '#c0392b', track: '#e6e1da' },
  };
  var SANS = 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
  var MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
  var cv = D.getElementById('c');
  var ctx = cv.getContext('2d');
  var sr = D.getElementById('sr');
  var hasParent = W.parent && W.parent !== W;
  var st = { title: '', theme: 'dark', height: 0, spec: null, source: 'none', host: false, hostInfo: null, values: {}, live: {}, swarms: {}, pressed: null, drag: null, toast: '', toastT: 0, frames: 0, sent: [], w: 0, h: 0, reported: 0 };
  var lay = null, specs = {}, raf = 0, anim = false, dpr = 1, rid = 0, pending = {};

  function post(m) { if (hasParent) { try { W.parent.postMessage(m, '*'); } catch (e) { /* host gone */ } } }
  function notify(method, params) { post({ jsonrpc: '2.0', method: method, params: params || {} }); }
  function rpc(method, params, ms) {
    var id = 'cosmic-' + (++rid);
    return new Promise(function (res) {
      if (!hasParent) return res(null);
      var to = setTimeout(function () { delete pending[id]; res(null); }, ms || 4000);
      pending[id] = function (r) { clearTimeout(to); res(r); };
      post({ jsonrpc: '2.0', id: id, method: method, params: params || {} });
    });
  }
  function pal() { return PAL[st.theme] || PAL.dark; }
  function font(px, wt, mono) { return (wt || 400) + ' ' + px + 'px ' + (mono ? MONO : SANS); }
  function fmt(v, step) { var d = step && step < 1 ? Math.min(4, Math.ceil(-Math.log10(step))) : 0; return Number(v).toFixed(d); }

  // -------- spec → cosmic tree --------
  function measure(n, w) {
    if (n.type === 'heading') { ctx.font = font(n.size || 22, 650); return drawTextWrap(ctx, n.text, 0, 0, Math.max(10, w), Math.round((n.size || 22) * 1.25), { draw: false }).height + 2; }
    if (n.type === 'text') { ctx.font = font(14, 400); return drawTextWrap(ctx, n.text, 0, 0, Math.max(10, w), 21, { draw: false }).height; }
    if (n.type === 'metric') return 78;
    if (n.type === 'sparkline') return (n.label ? 20 : 0) + (n.h || 90);
    if (n.type === 'slider') return 58;
    if (n.type === 'button') return 44;
    if (n.type === 'swarm') return n.h || 180;
    return 0;
  }
  function build(n, path) {
    specs[path] = n;
    if (n.type === 'row' || n.type === 'col') {
      var kids = (n.children || []).map(function (k, i) { return build(k, path + '.' + i); });
      var p = { id: path, gap: n.gap == null ? 12 : n.gap, pad: n.pad || 0 };
      if (n.grow != null) p.grow = n.grow;
      if (n.w != null) p.w = n.w;
      if (n.type === 'row') { p.stackBelow = n.stackBelow == null ? 480 : n.stackBelow; p.align = 'start'; return row(p, kids); }
      return col(p, kids);
    }
    if (n.type === 'slider' && st.values[n.id] == null) st.values[n.id] = n.value;
    var leaf = { id: path, grow: n.grow == null ? 1 : n.grow, h: function (w) { return measure(n, w); } };
    if (n.w != null) leaf.w = n.w;
    return leaf;
  }
  function hasAnim(n) { return !!n && (n.type === 'swarm' || (n.type === 'sparkline' && n.live) || (n.children || []).some(hasAnim)); }

  function relayout() {
    var w = Math.max(160, Math.round(D.documentElement.clientWidth || W.innerWidth || 600));
    specs = {};
    var kids = [];
    if (st.title) kids.push(build({ type: 'heading', text: st.title, size: 20 }, 'title'));
    if (st.spec) kids.push(build(st.spec, 'spec'));
    else kids.push(build({ type: 'text', text: 'waiting for cosmic_render tool input…', tone: 'mut' }, 'wait'));
    var root = col({ id: 'root', pad: 16, gap: 14 }, kids);
    lay = solveLayout(root, { x: 0, y: 0, w: w });
    var h = Math.max(Math.ceil(lay.height), st.height || 0, 60);
    dpr = Math.min(3, W.devicePixelRatio || 1);
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    cv.style.height = h + 'px';
    st.w = w; st.h = h;
    D.documentElement.setAttribute('data-theme', st.theme);
    anim = hasAnim(st.spec);
    if (st.reported !== h) { st.reported = h; notify('ui/notifications/size-changed', { width: w, height: h }); }
    mirror();
    wake();
  }
  function mirror() {
    if (!sr) return;
    var out = [];
    (function walk(n) { if (!n) return; if (n.text) out.push(n.text); if (n.label) out.push(n.label + (n.value != null ? ': ' + (n.type === 'slider' ? st.values[n.id] : n.value) + (n.unit || '') : '')); (n.children || []).forEach(walk); })(st.spec);
    sr.textContent = (st.title ? st.title + '. ' : '') + out.join('. ');
  }

  // -------- painting --------
  function rr(x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
  function card(r, P) { rr(r.x, r.y, r.w, r.h, 12); ctx.fillStyle = P.card; ctx.fill(); ctx.strokeStyle = P.line; ctx.lineWidth = 1; ctx.stroke(); }
  function seriesFor(path, n) { if (!st.live[path]) st.live[path] = { data: n.data.slice(), acc: 0 }; return st.live[path]; }
  function drawLeaf(r, n, path, P, now, dt) {
    var x = r.x, y = r.y, w = r.w, h = r.h;
    if (n.type === 'heading') { ctx.fillStyle = P.fg; ctx.font = font(n.size || 22, 650); ctx.textBaseline = 'top'; drawTextWrap(ctx, n.text, x, y, w, Math.round((n.size || 22) * 1.25)); return; }
    if (n.type === 'text') { ctx.fillStyle = n.tone === 'mut' ? P.mut : n.tone === 'acc' ? P.acc : P.fg; ctx.font = font(14, 400); ctx.textBaseline = 'top'; drawTextWrap(ctx, n.text, x, y + 2, w, 21); return; }
    if (n.type === 'metric') {
      card(r, P);
      ctx.textBaseline = 'top'; ctx.fillStyle = P.mut; ctx.font = font(11, 600); ctx.fillText(String(n.label).toUpperCase(), x + 14, y + 13);
      ctx.fillStyle = P.fg; ctx.font = font(26, 700); ctx.fillText(n.value, x + 14, y + 32);
      var vw = ctx.measureText(n.value).width;
      if (n.unit) { ctx.fillStyle = P.mut; ctx.font = font(13, 500); ctx.fillText(n.unit, x + 18 + vw, y + 44); }
      if (n.delta != null) { var up = n.delta >= 0; ctx.fillStyle = up ? P.good : P.bad; ctx.font = font(12, 600, true); var dtx = (up ? '▲ ' : '▼ ') + Math.abs(n.delta) + '%'; ctx.fillText(dtx, x + w - 14 - ctx.measureText(dtx).width, y + 14); }
      return;
    }
    if (n.type === 'sparkline') {
      var s = seriesFor(path, n), top = y;
      if (n.label) { ctx.textBaseline = 'top'; ctx.fillStyle = P.mut; ctx.font = font(12, 600); ctx.fillText(n.label, x, y); top = y + 20; }
      if (n.live) { s.acc += dt; while (s.acc > 120) { s.acc -= 120; var last = s.data[s.data.length - 1]; s.data.push(Math.max(0, last + (Math.random() - 0.5) * 9 + (50 - last) * 0.05)); if (s.data.length > Math.max(24, n.data.length)) s.data.shift(); } }
      var d = s.data, ph = h - (top - y), mn = Infinity, mx = -Infinity;
      for (var i = 0; i < d.length; i++) { if (d[i] < mn) mn = d[i]; if (d[i] > mx) mx = d[i]; }
      if (mx - mn < 1e-9) { mx += 1; mn -= 1; }
      rr(x, top, w, ph, 10); ctx.fillStyle = P.card; ctx.fill(); ctx.strokeStyle = P.line; ctx.stroke();
      var px = function (i) { return x + 8 + (i / (d.length - 1)) * (w - 16); }, py = function (v) { return top + 8 + (1 - (v - mn) / (mx - mn)) * (ph - 16); };
      ctx.beginPath(); for (i = 0; i < d.length; i++) { if (i) ctx.lineTo(px(i), py(d[i])); else ctx.moveTo(px(i), py(d[i])); }
      ctx.strokeStyle = P.acc; ctx.lineWidth = 2; ctx.lineJoin = 'round'; ctx.stroke();
      ctx.lineTo(px(d.length - 1), top + ph - 8); ctx.lineTo(px(0), top + ph - 8); ctx.closePath(); ctx.globalAlpha = 0.12; ctx.fillStyle = P.acc; ctx.fill(); ctx.globalAlpha = 1;
      ctx.beginPath(); ctx.arc(px(d.length - 1), py(d[d.length - 1]), 3.5, 0, Math.PI * 2); ctx.fillStyle = P.acc; ctx.fill();
      ctx.textBaseline = 'top'; ctx.font = font(11, 500, true); ctx.fillStyle = P.mut; var lv = fmt(d[d.length - 1], 0.1); ctx.fillText(lv, x + w - 12 - ctx.measureText(lv).width, top + 8);
      return;
    }
    if (n.type === 'slider') {
      var v = st.values[n.id], f = (v - n.min) / (n.max - n.min), tx = x + 9, tw = Math.max(10, w - 18), ty = y + 40;
      ctx.textBaseline = 'top'; ctx.fillStyle = P.fg; ctx.font = font(13, 600); ctx.fillText(n.label, x, y + 4);
      var vs = fmt(v, n.step) + (n.unit || ''); ctx.font = font(13, 600, true); ctx.fillStyle = P.acc; ctx.fillText(vs, x + w - ctx.measureText(vs).width, y + 4);
      rr(tx, ty - 3, tw, 6, 3); ctx.fillStyle = P.track; ctx.fill();
      rr(tx, ty - 3, Math.max(6, tw * f), 6, 3); ctx.fillStyle = P.acc; ctx.fill();
      ctx.beginPath(); ctx.arc(tx + tw * f, ty, st.drag && st.drag.id === n.id ? 10 : 8, 0, Math.PI * 2); ctx.fillStyle = P.fg; ctx.fill(); ctx.strokeStyle = P.acc; ctx.lineWidth = 2; ctx.stroke();
      return;
    }
    if (n.type === 'button') {
      var pr = st.pressed === path, primary = n.variant !== 'ghost';
      rr(x, y + (pr ? 1 : 0), w, h, 10);
      ctx.fillStyle = primary ? P.acc : 'transparent'; ctx.globalAlpha = pr ? 0.85 : 1; ctx.fill(); ctx.globalAlpha = 1;
      if (!primary) { ctx.strokeStyle = P.acc; ctx.lineWidth = 1.5; ctx.stroke(); }
      ctx.fillStyle = primary ? '#141312' : P.acc; ctx.font = font(14, 650); ctx.textBaseline = 'middle';
      var bl = n.label; ctx.fillText(bl, x + (w - ctx.measureText(bl).width) / 2, y + h / 2 + (pr ? 1 : 0));
      return;
    }
    if (n.type === 'swarm') {
      card(r, P);
      var sw = st.swarms[path];
      if (!sw || sw.n !== n.count) {
        sw = st.swarms[path] = { n: n.count, a: new Float32Array(n.count), rad: new Float32Array(n.count), sp: new Float32Array(n.count), z: new Float32Array(n.count) };
        for (var k = 0; k < n.count; k++) { sw.a[k] = Math.random() * Math.PI * 2; sw.rad[k] = Math.sqrt(Math.random()); sw.sp[k] = (0.15 + Math.random() * 0.6) * (Math.random() < 0.5 ? -1 : 1); sw.z[k] = Math.random(); }
      }
      var cx = x + w / 2, cy = y + h / 2, R = Math.min(w, h) * 0.46, t = now / 1000, step = dt / 1000;
      ctx.save(); rr(x, y, w, h, 12); ctx.clip();
      ctx.fillStyle = P.acc;
      for (k = 0; k < sw.n; k++) {
        sw.a[k] += sw.sp[k] * step * (1.4 - sw.rad[k]);
        var rad = R * sw.rad[k] * (1 + 0.06 * Math.sin(t * 1.3 + k)), sx = cx + Math.cos(sw.a[k]) * rad * (w / Math.min(w, h)) * 0.95, sy = cy + Math.sin(sw.a[k]) * rad * 0.8;
        ctx.globalAlpha = 0.25 + 0.75 * sw.z[k];
        var sz = 0.8 + sw.z[k] * 1.6; ctx.fillRect(sx - sz / 2, sy - sz / 2, sz, sz);
      }
      ctx.globalAlpha = 1;
      ctx.beginPath(); ctx.arc(cx, cy, 5 + 2 * Math.sin(t * 3), 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      if (n.label) { ctx.textBaseline = 'top'; ctx.fillStyle = P.mut; ctx.font = font(11, 600); ctx.fillText(String(n.label).toUpperCase(), x + 12, y + 10); }
    }
  }
  var lastT = 0;
  function draw(now) {
    if (!lay) return;
    var dt = lastT ? Math.min(64, now - lastT) : 16; lastT = now;
    var P = pal();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = P.bg; ctx.fillRect(0, 0, st.w, st.h);
    for (var i = 0; i < lay.rects.length; i++) {
      var r = lay.rects[i], n = specs[r.id];
      if (!n) continue;
      if (n.type === 'row' || n.type === 'col') { if (n.card) card(r, P); continue; }
      drawLeaf(r, n, r.id, P, now, dt);
    }
    if (st.toast && now - st.toastT < 2200) {
      ctx.font = font(12, 600); var tw = ctx.measureText(st.toast).width + 24, tx = st.w - tw - 12, ty = st.h - 40;
      rr(tx, ty, tw, 28, 14); ctx.fillStyle = P.fg; ctx.globalAlpha = Math.min(1, (2200 - (now - st.toastT)) / 300); ctx.fill();
      ctx.fillStyle = P.bg; ctx.textBaseline = 'middle'; ctx.fillText(st.toast, tx + 12, ty + 14); ctx.globalAlpha = 1;
    }
    st.frames++;
  }
  function frame(now) {
    raf = 0;
    draw(now || performance.now());
    var toastLive = st.toast && performance.now() - st.toastT < 2300;
    if ((anim || st.drag || toastLive) && !D.hidden) raf = requestAnimationFrame(frame); // idle-sleep: static specs paint once
    else lastT = 0;
  }
  function wake() { if (!raf) raf = requestAnimationFrame(frame); }

  // -------- input → host --------
  function hit(px, py) {
    if (!lay) return null;
    for (var i = lay.rects.length - 1; i >= 0; i--) {
      var r = lay.rects[i], n = specs[r.id];
      if (n && (n.type === 'button' || n.type === 'slider') && px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h) return { r: r, n: n, path: r.id };
    }
    return null;
  }
  function pos(e) { var b = cv.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top }; }
  function setSlider(h, px) {
    var n = h.n, tx = h.r.x + 9, tw = Math.max(10, h.r.w - 18), f = Math.min(1, Math.max(0, (px - tx) / tw));
    var v = n.min + f * (n.max - n.min); v = Math.round((v - n.min) / n.step) * n.step + n.min;
    st.values[n.id] = Math.min(n.max, Math.max(n.min, Number(v.toFixed(6))));
  }
  function say(text, data) {
    st.sent.push({ text: text, data: data });
    st.toast = text.length > 60 ? text.slice(0, 57) + '…' : text; st.toastT = performance.now();
    rpc('ui/message', { role: 'user', content: [{ type: 'text', text: text }] });
    post({ type: 'my-ax:artifact-submit', value: text, send: false });
    mirror(); wake();
  }
  cv.addEventListener('pointerdown', function (e) {
    var p = pos(e), h = hit(p.x, p.y); if (!h) return;
    if (cv.setPointerCapture) { try { cv.setPointerCapture(e.pointerId); } catch (err) { /* synthetic */ } }
    if (h.n.type === 'slider') { st.drag = { id: h.n.id, h: h }; setSlider(h, p.x); }
    else st.pressed = h.path;
    e.preventDefault && e.preventDefault(); wake();
  });
  cv.addEventListener('pointermove', function (e) {
    var p = pos(e);
    if (st.drag) { setSlider(st.drag.h, p.x); wake(); return; }
    cv.style.cursor = hit(p.x, p.y) ? 'pointer' : 'default';
  });
  function up(e) {
    var p = pos(e);
    if (st.drag) {
      var n = st.drag.h.n; st.drag = null;
      say('cosmic: set ' + n.label + ' (' + n.id + ') to ' + fmt(st.values[n.id], n.step) + (n.unit || ''), { kind: 'slider', id: n.id, value: st.values[n.id] });
    } else if (st.pressed) {
      var path = st.pressed; st.pressed = null;
      var h = hit(p.x, p.y);
      if (h && h.path === path) say('cosmic: tapped ' + h.n.label + ' (' + h.n.id + ')', { kind: 'button', id: h.n.id });
    }
    wake();
  }
  cv.addEventListener('pointerup', up);
  cv.addEventListener('pointercancel', function () { st.drag = null; st.pressed = null; wake(); });

  // -------- host bridge (MCP Apps postMessage JSON-RPC) --------
  function extract(res) {
    if (!res || typeof res !== 'object') return null;
    if (res.structuredContent && typeof res.structuredContent === 'object') return res.structuredContent;
    if (res.spec) return res;
    var items = res.content || [];
    for (var i = 0; i < items.length; i++) {
      var t = items[i] && items[i].type === 'text' ? String(items[i].text || '') : '';
      var a = t.indexOf('{'), b = t.lastIndexOf('}');
      if (a >= 0 && b > a) { try { var o = JSON.parse(t.slice(a, b + 1)); if (o && typeof o === 'object') return o; } catch (e) { /* not json */ } }
    }
    return null;
  }
  function apply(a, source) {
    if (!a || typeof a !== 'object') return;
    if (a.spec && typeof a.spec === 'object') { st.spec = a.spec; st.live = {}; st.swarms = {}; st.values = {}; }
    else if (!st.spec) st.spec = COSMIC_DEFAULT.spec;
    if (a.title != null) st.title = String(a.title); else if (!a.spec && !st.title) st.title = COSMIC_DEFAULT.title;
    if (a.theme === 'dark' || a.theme === 'light') st.theme = a.theme;
    if (typeof a.height === 'number' && isFinite(a.height)) st.height = Math.max(0, Math.min(4000, a.height));
    st.source = source;
    relayout();
  }
  W.addEventListener('message', function (e) {
    var m = e.data;
    if (!m || typeof m !== 'object' || m.jsonrpc !== '2.0') return;
    if (m.id != null && !m.method) { var cb = pending[m.id]; if (cb) { delete pending[m.id]; cb(m.error ? null : (m.result || {})); } return; }
    var p = m.params || {};
    if (m.method === 'ui/notifications/tool-input' || m.method === 'ui/notifications/tool-input-partial') apply(p.arguments || p, 'tool-input');
    else if (m.method === 'ui/notifications/tool-result') apply(extract(p), 'tool-result');
    else if (m.method === 'ui/notifications/host-context-changed') { if (p.theme === 'dark' || p.theme === 'light') { st.theme = p.theme; relayout(); } }
    else if (m.id != null && (m.method === 'ui/resource-teardown' || m.method === 'ping')) post({ jsonrpc: '2.0', id: m.id, result: {} });
  });
  W.addEventListener('resize', function () { relayout(); });
  D.addEventListener('visibilitychange', function () { if (!D.hidden) wake(); });
  W.__cosmicApp = { state: st, apply: apply, relayout: relayout, layout: function () { return lay; } };

  relayout();
  rpc('ui/initialize', { protocolVersion: '2025-11-21', appInfo: { name: 'cosmic', version: '0.1.0' }, appCapabilities: { availableDisplayModes: ['inline'] } }).then(function (res) {
    if (res) {
      st.host = true; st.hostInfo = res.hostInfo || null;
      var hc = res.hostContext || {};
      if (!st.spec && (hc.theme === 'dark' || hc.theme === 'light')) st.theme = hc.theme;
      notify('ui/notifications/initialized', {});
      relayout();
    }
    // standalone preview (or a host that never sends tool data): show the default live dashboard
    setTimeout(function () { if (!st.spec) apply({}, 'default'); }, res ? 1500 : 0);
  });
}

export function appHTML() {
  const lib = [row, col, solveLayout, drawTextWrap].map((f) => f.toString()).join('\n');
  const def = JSON.stringify({ title: DEFAULT_TITLE, spec: normalizeSpec(DEFAULT_SPEC) }).replace(/</g, '\\u003c');
  return `<!doctype html>
<html lang="en" data-theme="dark">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="dark light">
<title>cosmic Gen-UI Runtime</title>
<style>html,body{margin:0;padding:0;background:#141312;overflow:hidden}html[data-theme=light],html[data-theme=light] body{background:#faf9f7}canvas{display:block;width:100%;height:60px;touch-action:pan-y;outline:none;-webkit-tap-highlight-color:transparent}.sr{position:absolute;left:-9999px;top:0;width:1px;height:1px;overflow:hidden}</style>
</head>
<body>
<canvas id="c" tabindex="0" role="img" aria-label="cosmic generative UI"></canvas>
<div id="sr" class="sr" aria-live="polite"></div>
<script>
"use strict";
var COSMIC_DEFAULT = ${def};
${lib}
(${appMain.toString()})();
</script>
</body>
</html>
`;
}

let APP_HTML_CACHE = null;
export function appResource() {
  APP_HTML_CACHE = APP_HTML_CACHE || appHTML();
  return { uri: MCP_UI_URI, mimeType: MCP_UI_MIME, text: APP_HTML_CACHE, _meta: { ui: { prefersBorder: false } } };
}

// ---------------------------------------------------------------------------------------------------------
// JSON-RPC dispatch
const rpcErr = (id, code, message) => ({ jsonrpc: '2.0', id: id ?? null, error: { code, message } });
const rpcOk = (id, result) => ({ jsonrpc: '2.0', id, result });

export function handleRpc(msg) {
  if (!msg || typeof msg !== 'object' || Array.isArray(msg) || msg.jsonrpc !== '2.0' || typeof msg.method !== 'string') return rpcErr(msg && msg.id, -32600, 'Invalid Request');
  const isNote = msg.id === undefined || msg.id === null;
  const p = msg.params || {};
  if (isNote) return null; // notifications/initialized, notifications/cancelled, … — acked with 202
  switch (msg.method) {
    case 'initialize': {
      const v = MCP_PROTOCOLS.includes(p.protocolVersion) ? p.protocolVersion : MCP_PROTOCOL;
      return rpcOk(msg.id, {
        protocolVersion: v,
        capabilities: { tools: {}, resources: {}, extensions: { 'io.modelcontextprotocol/ui': { mimeTypes: [MCP_UI_MIME] } } },
        serverInfo: MCP_SERVER_INFO,
        instructions: 'Call cosmic_render to show a live, interactive canvas UI (metrics, live sparklines, sliders, buttons, particle swarms in col/row layouts). The host renders it with the ui://cosmic/app MCP App; taps and slider commits arrive back as user messages.',
      });
    }
    case 'ping': return rpcOk(msg.id, {});
    case 'tools/list': return rpcOk(msg.id, { tools: [COSMIC_RENDER_TOOL] });
    case 'tools/call':
      if (p.name !== 'cosmic_render') return rpcErr(msg.id, -32602, `Unknown tool: ${p.name}`);
      return rpcOk(msg.id, callCosmicRender(p.arguments));
    case 'resources/list': return rpcOk(msg.id, { resources: [MCP_RESOURCE] });
    case 'resources/templates/list': return rpcOk(msg.id, { resourceTemplates: [] });
    case 'resources/read':
      if (p.uri !== MCP_UI_URI) return rpcErr(msg.id, -32002, `Resource not found: ${p.uri}`);
      return rpcOk(msg.id, { contents: [appResource()] });
    case 'prompts/list': return rpcOk(msg.id, { prompts: [] });
    case 'logging/setLevel': return rpcOk(msg.id, {});
    default: return rpcErr(msg.id, -32601, `Method not found: ${msg.method}`);
  }
}

export const MCP_CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, POST, OPTIONS, DELETE',
  'access-control-allow-headers': 'content-type, accept, authorization, mcp-session-id, mcp-protocol-version, last-event-id',
  'access-control-expose-headers': 'mcp-session-id, mcp-protocol-version',
  'access-control-max-age': '86400',
};

export function mcpDiscovery(origin) {
  const url = origin + MCP_PATH;
  return {
    name: MCP_SERVER_INFO.name,
    version: MCP_SERVER_INFO.version,
    transport: 'streamable-http',
    endpoint: url,
    protocolVersion: MCP_PROTOCOL,
    protocolVersions: MCP_PROTOCOLS,
    capabilities: { tools: {}, resources: {}, extensions: { 'io.modelcontextprotocol/ui': { mimeTypes: [MCP_UI_MIME] } } },
    tools: [{ name: COSMIC_RENDER_TOOL.name, description: COSMIC_RENDER_TOOL.description, resourceUri: MCP_UI_URI }],
    resources: [MCP_RESOURCE],
    nodeTypes: MCP_NODE_TYPES,
    examples: {
      initialize: `curl -s ${url} -H 'content-type: application/json' -H 'accept: application/json, text/event-stream' -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"${MCP_PROTOCOL}","capabilities":{},"clientInfo":{"name":"curl","version":"1"}}}'`,
      toolsList: `curl -s ${url} -H 'content-type: application/json' -d '{"jsonrpc":"2.0","id":2,"method":"tools/list"}'`,
      render: `curl -s ${url} -H 'content-type: application/json' -d '{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"cosmic_render","arguments":{"title":"Hello","spec":{"type":"row","children":[{"type":"metric","label":"RPS","value":"12k"},{"type":"button","id":"go","label":"Go"}]}}}}'`,
      readApp: `curl -s ${url} -H 'content-type: application/json' -d '{"jsonrpc":"2.0","id":4,"method":"resources/read","params":{"uri":"${MCP_UI_URI}"}}'`,
    },
  };
}

/** Streamable HTTP endpoint: POST JSON-RPC (single or batch), GET discovery JSON, OPTIONS preflight. */
export async function handleMcp(request, origin) {
  const base = { ...MCP_CORS, 'x-content-type-options': 'nosniff', 'cache-control': 'no-store' };
  const json = (body, status) => new Response(JSON.stringify(body, null, status === 200 && body && body.examples ? 2 : 0), { status: status || 200, headers: { 'content-type': 'application/json; charset=utf-8', ...base } });
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: base });
  if (request.method === 'GET' || request.method === 'HEAD') {
    const accept = request.headers.get('accept') || '';
    // Streamable HTTP: a GET asking only for an SSE stream gets 405 (this server is stateless, no server-initiated stream)
    if (/text\/event-stream/.test(accept) && !/application\/json|text\/html|\*\/\*/.test(accept)) return new Response('SSE stream not offered; POST JSON-RPC to /mcp', { status: 405, headers: { ...base, allow: 'GET, POST, OPTIONS', 'content-type': 'text/plain; charset=utf-8' } });
    return request.method === 'HEAD' ? new Response(null, { headers: { 'content-type': 'application/json; charset=utf-8', ...base } }) : json(mcpDiscovery(origin));
  }
  if (request.method !== 'POST') return new Response('method not allowed', { status: 405, headers: { ...base, allow: 'GET, POST, OPTIONS', 'content-type': 'text/plain; charset=utf-8' } });
  let body;
  try { body = JSON.parse(await request.text()); } catch { return json(rpcErr(null, -32700, 'Parse error'), 400); }
  if (Array.isArray(body)) {
    if (!body.length) return json(rpcErr(null, -32600, 'Invalid Request'), 400);
    const out = body.map(handleRpc).filter(Boolean);
    return out.length ? json(out) : new Response(null, { status: 202, headers: base });
  }
  const res = handleRpc(body);
  if (!res) return new Response(null, { status: 202, headers: base });
  return json(res);
}
