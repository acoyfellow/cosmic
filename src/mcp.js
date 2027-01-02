// cosmic MCP server — Streamable HTTP (JSON-RPC 2.0 over POST /mcp) + MCP Apps (ui://cosmic/app).
// Two tools: cosmic_render turns a declarative spec into structuredContent (the ui://cosmic/app resource is a
// self-contained HTML runtime that paints that spec on <canvas> with cosmic's own row()/col()/solveLayout()), and
// cosmic_emit_event POSTs an MCP Events (SEP-3415) event to an HTTPS my-ax webhook (SSRF-guarded) — the app calls it
// back through MCP Apps tools/call when a button / slider / field carries an `event` config.
import { row, col, solveLayout, drawTextWrap, expandCosmComponents, cosmToJson, applyCosmPatch } from './cosmic.js';
import KUMO_CSS from './lab/kumo.css.js';
import { resolveThemeTokens } from './cosm.js';

export const MCP_PATH = '/mcp';
export const MCP_UI_URI = 'ui://cosmic/app';
export const MCP_UI_MIME = 'text/html;profile=mcp-app';
export const MCP_PROTOCOL = '2025-03-26';
export const MCP_PROTOCOLS = ['2024-11-05', '2025-03-26', '2025-06-18', '2025-11-25'];
export const MCP_SERVER_INFO = { name: 'cosmic', version: '0.1.0' };
export const MCP_NODE_TYPES = ['col', 'row', 'heading', 'text', 'metric', 'sparkline', 'slider', 'button', 'swarm', 'field', 'table', 'scene3d',
  'toggle', 'select', 'tabs', 'checkbox', 'textarea', 'bar', 'progress', 'badge', 'code', 'kv', 'divider'];
export const TONES = ['brand', 'good', 'warn', 'bad', 'mut'];
export const PROGRESS_TONES = ['brand', 'good', 'warn', 'bad'];
export const CODE_LANGS = ['js', 'ts', 'json', 'rust', 'diff', 'text'];
/** Controls whose current local value a button `submit` list can collect. */
export const VALUE_TYPES = ['field', 'textarea', 'toggle', 'select', 'checkbox', 'slider'];
const CODE_ALIASES = { javascript: 'js', mjs: 'js', jsx: 'js', typescript: 'ts', tsx: 'ts', rs: 'rust', patch: 'diff', txt: 'text', plain: 'text' };
const MAX_OPTIONS = 24;
const MAX_TABS = 12;
const MAX_BARS = 64;
const MAX_KV = 24;
const MAX_SUBMIT = 32;
const BAR_ROW = 26;
const CODE_LINE = 18;
const ID_RE = /^[A-Za-z0-9_][A-Za-z0-9_.:-]{0,63}$/;
export const SCENE_MODES = ['galaxy', 'terrain', 'boids', 'sdf'];
export const FIELD_INPUTS = ['text', 'search', 'email', 'url', 'number', 'tel'];
export const RENDERERS = ['canvas', 'kumo'];
export const EVENT_TOOL = 'cosmic_emit_event';
// MCP Events webhooks are only delivered to these hosts (suffix match). Override with env COSMIC_EVENT_HOSTS
// (comma list, "*" = any public HTTPS host). Private / loopback / link-local hosts are always rejected.
export const DEFAULT_EVENT_HOSTS = ['my.ax.cloudflare.dev', 'my.ax'];
const MAX_EVENT_BYTES = 32 * 1024;
const MAX_SCENES = 4;
const MAX_ROWS = 5000;
const MAX_COLS = 24;
const MAX_CELLS = 60000;
const EVENT_TYPE_RE = /^[A-Za-z0-9][A-Za-z0-9._:\/-]{0,127}$/;
const TOOL_NAME_RE = /^[A-Za-z0-9_][A-Za-z0-9_.\/-]{0,63}$/;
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
    type: { type: 'string', enum: MCP_NODE_TYPES, description: 'col = vertical stack, row = horizontal (auto-stacks below stackBelow px), heading, text, metric (label/value/unit/delta), sparkline (data[], live), slider (id/min/max/step/value), button (id/label/variant), swarm (animated particle field), field (canvas input that promotes a native <input> on focus; Enter submits), table (columns[] + rows[][], virtualized, click headers to sort), scene3d (WebGL2 viewport: mode galaxy|terrain|boids|sdf, drag to orbit), toggle (animated pill switch), select (segmented option picker), tabs (local tab panels, zero round-trips), checkbox, textarea (canvas box → native 16px <textarea> on focus; Ctrl/Cmd+Enter submits), bar (horizontal bar chart), progress, badge, code (syntax/diff colored block with copy button), kv (key-value strip), divider (1px rule).' },
    children: { type: 'array', items: { type: 'object' }, description: 'col/row only: child nodes (same shape, recursive).' },
    gap: { type: 'number', minimum: 0, maximum: 64, description: 'col/row: spacing between children (px, default 12).' },
    pad: { type: 'number', minimum: 0, maximum: 64, description: 'col/row: inner padding (px).' },
    card: { type: 'boolean', description: 'col/row: paint a card surface behind the container.' },
    stackBelow: { type: 'number', minimum: 0, maximum: 4000, description: 'row: stack into a column below this width (px, default 480).' },
    grow: { type: 'number', minimum: 0, maximum: 12, description: 'Share of remaining main-axis space (default 1).' },
    w: { type: 'number', minimum: 1, maximum: 4000, description: 'Fixed width in a row (px).' },
    text: { type: 'string', description: 'heading/text: content (text wraps).' },
    size: { type: 'number', minimum: 12, maximum: 48, description: 'heading: font size (px, default 22).' },
    tone: { type: 'string', enum: ['fg', 'mut', 'acc', 'brand', 'good', 'warn', 'bad'], description: 'text: fg|mut|acc; progress: brand|good|warn|bad; badge: brand|good|warn|bad|mut.' },
    label: { type: 'string', description: 'metric/sparkline/slider/button/swarm label.' },
    value: { type: ['string', 'number', 'boolean'], description: 'metric: display value; slider/progress: numeric value; field/textarea: initial text; toggle: on (boolean); select: initially selected option.' },
    unit: { type: 'string', description: 'metric: unit suffix.' },
    delta: { type: 'number', description: 'metric: percent change (green when positive, red when negative).' },
    data: { type: 'array', items: { type: 'number' }, description: 'sparkline: series (<= 500 points).' },
    live: { type: 'boolean', description: 'sparkline: keep streaming new points at 60 FPS.' },
    h: { type: 'number', minimum: 40, maximum: 1200, description: 'sparkline/swarm/table/scene3d: height (px).' },
    id: { type: 'string', description: 'slider/button/field/table/scene3d: id reported back to the host on commit/tap/submit.' },
    min: { type: 'number' }, max: { type: 'number' }, step: { type: 'number' },
    variant: { type: 'string', enum: ['primary', 'ghost', 'danger'], description: 'button style.' },
    ariaLabel: { type: 'string', description: 'Accessible aria-label for button, field, or textarea.' },
    disabled: { type: 'boolean', description: 'button: disable interaction and paint muted.' },
    radius: { type: 'number', minimum: 0, maximum: 64, description: 'row/col: card corner radius in px (default 12, e.g. 28 for pill).' },
    shape: { type: 'string', enum: ['rect', 'circle'], description: 'button: circle renders a 1:1 round icon button.' },
    icon: { type: 'string', enum: ['plus', 'wave', 'send', 'stop', 'retry'], description: 'button: centered vector icon.' },
    count: { type: 'number', minimum: 10, maximum: 60000, description: 'swarm: particle count (<= 3000, default 600); scene3d galaxy: stars (<= 60000, default 24000); scene3d boids: flock size (<= 800, default 320).' },
    placeholder: { type: 'string', description: 'field: placeholder text.' },
    input: { type: 'string', enum: FIELD_INPUTS, description: 'field: native input type (default text). The promoted <input> uses a 16px font so iOS never zooms.' },
    columns: { type: 'array', items: { type: 'string' }, maxItems: MAX_COLS, description: 'table: column headers.' },
    rows: { type: 'array', items: { type: 'array', items: { type: ['string', 'number'] } }, maxItems: MAX_ROWS, description: 'table: rows of cells (numbers sort numerically and right-align). Virtualized: only visible rows paint.' },
    sortable: { type: 'boolean', description: 'table: click headers to sort asc/desc (default true).' },
    mode: { type: 'string', enum: SCENE_MODES, description: 'scene3d: galaxy (spiral star field), terrain (animated height field), boids (3D flocking), sdf (raymarched signed-distance scene). Default galaxy.' },
    speed: { type: 'number', minimum: 0, maximum: 4, description: 'scene3d: animation speed (default 1).' },
    checked: { type: 'boolean', description: 'checkbox: initial state.' },
    options: { type: 'array', items: { type: 'string' }, minItems: 1, maxItems: MAX_OPTIONS, description: 'select: option labels, painted as a segmented control.' },
    tabs: { type: 'array', minItems: 1, maxItems: MAX_TABS, items: { type: 'object', properties: { id: { type: 'string' }, label: { type: 'string' }, child: { type: 'object', description: 'Any cosmic node (recursive).' } }, required: ['id', 'label', 'child'] }, description: 'tabs: panels. Switching happens locally in the canvas at 60 FPS (zero round-trips); an optional event reports the switch.' },
    active: { type: 'string', description: 'tabs: initially active tab id (default first).' },
    items: { type: 'array', items: { type: 'object' }, description: 'bar: [{ label, value, max?, tone? }] (<= 64); kv: [{ k, v, tone? }] (<= 24).' },
    code: { type: 'string', description: 'code: source text (<= 20000 chars), painted monospace with syntax / diff colors and a copy button.' },
    lang: { type: 'string', enum: CODE_LANGS, description: 'code: language for coloring (default text).' },
    filterTable: { type: 'string', description: 'field: id of a table in this spec whose visible rows are filtered locally on every keystroke (case-insensitive substring over all cells).' },
    sortTable: { type: 'string', description: 'select: id of a table in this spec sorted locally by the selected option (matching column name, case-insensitive) on every pick.' },
    expr: { type: 'string', description: 'metric/progress/text/badge: safe reactive expression using $id references (no eval/JS), e.g. "fixed($req * 0.30, 2)" or "$req <= 10 ? \'FREE\' : \'PAID\'". Recomputes locally on any control change.' },
    submit: { type: 'array', items: { type: 'string' }, minItems: 1, maxItems: MAX_SUBMIT, description: 'button: ids of field/textarea/toggle/select/checkbox/slider controls; a tap sends ONE structured JSON payload { cosmic: "submit", id, label, values: { <id>: value } } via ui/message (and tools/call when event is set).' },
    event: {
      type: 'object',
      description: 'button/slider/field/textarea/toggle/select/checkbox/tabs: two-way event config. On tap / slider release / field submit / toggle / select / tab switch the app sends an MCP Apps tools/call back to the host — cosmic_emit_event (when webhookUrl is set) or a custom tool — and/or a ui/message.',
      properties: {
        webhookUrl: { type: 'string', description: 'HTTPS my-ax MCP Events webhook URL; the app calls cosmic_emit_event with it.' },
        eventType: { type: 'string', description: 'SEP-3415 event type (default cosmic.<kind>, e.g. cosmic.button).' },
        tool: { type: 'string', description: 'Custom tool to call via tools/call instead (arguments = args + { id, kind, value }).' },
        args: { type: 'object', description: 'Extra arguments merged into the custom tool call.' },
        message: { type: 'boolean', description: 'Also send a ui/message to the conversation (default true).' },
      },
    },
  },
  required: ['type'],
};

export const COSMIC_RENDER_TOOL = {
  name: 'cosmic_render',
  title: 'cosmic: render a live canvas UI',
  description: 'Render a declarative, interactive UI (metrics, live sparklines, sliders, buttons, toggles, selects, checkboxes, tabs, text fields and areas, bar charts, progress bars, badges, code blocks, key-value strips, sortable filterable virtualized tables and WebGL2 3D scenes in col/row layouts) as an MCP App painted on <canvas> by cosmic at 60 FPS. Set renderer: "kumo" to compile the same spec to real @cloudflare/kumo 2.19.0 DOM components instead (default renderer: "canvas"). Omit spec for a live telemetry dashboard. Local bindings are pure JSON: field.filterTable filters a table on every keystroke, button.submit collects listed controls into one JSON payload, tabs switch locally. Button taps, slider commits and field submits come back to the conversation as user messages; give them an `event` config to also fire a tools/call (cosmic_emit_event → MCP Events webhook, or any tool).',
  inputSchema: {
    type: 'object',
    properties: {
      title: { type: 'string', description: 'Optional title painted above the UI.' },
      theme: { type: 'string', enum: ['dark', 'light'], description: 'dark = warm obsidian #141312, light = warm paper #faf9f7 (default dark).' },
      tokens: {
        type: 'object',
        description: 'Optional shared theme token overrides (strict hex colors + radius) applied across Canvas2D, Kumo, and cosmicApp() SSR: { bg, card, line, fg, mut, brand, acc, good, bad, warn, blue, track, radius }.',
        properties: {
          bg: { type: 'string' }, card: { type: 'string' }, line: { type: 'string' }, fg: { type: 'string' }, mut: { type: 'string' },
          brand: { type: 'string' }, acc: { type: 'string' }, good: { type: 'string' }, bad: { type: 'string' }, warn: { type: 'string' },
          blue: { type: 'string' }, track: { type: 'string' }, radius: { type: 'number', minimum: 0, maximum: 32 },
        },
      },
      height: { type: 'number', minimum: 0, maximum: 4000, description: 'Minimum frame height in px (0 / omitted = auto-size to content).' },
      renderer: { type: 'string', enum: ['canvas', 'kumo'], description: 'canvas = 60 FPS Canvas2D + WebGL2 (default); kumo = real @cloudflare/kumo 2.19.0 DOM components compiled from the same spec.' },
      spec: nodeSchema,
      cosm: { type: 'string', description: 'Agent-native COSM wire format (2-space indent, pipe tables, CLI args) compiled losslessly into Cosmic JSON (~1.6x fewer tokens than JSON, ~6-8x fewer than HTML). Alternative to spec.' },
        patch: { type: 'string', description: 'Multi-turn COSM delta patch ops (set #<id> key=val, add <cosm-line>, del #<id>). 4.4x-9.8x fewer tokens than re-emitting full COSM on follow-up edits.' },
    },
    additionalProperties: false,
  },
  annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  _meta: UI_META,
};

export const COSMIC_EMIT_EVENT_TOOL = {
  name: EVENT_TOOL,
  title: 'cosmic: emit an MCP Events (SEP-3415) webhook event',
  description: 'POST a structured MCP Events (SEP-3415) event { type: eventType, source: "cosmic", timestamp, data: payload } to an HTTPS my-ax MCP Events webhook URL, waking the subscribed thread or mission. ui://cosmic/app calls this through MCP Apps tools/call when a button / slider / field has an event.webhookUrl. HTTPS on port 443 only; private, loopback, link-local and non-allow-listed hosts are rejected (SSRF guard); redirects are not followed. An optional secret (the my-ax subscription event token) signs the raw body: X-MCP-Event-Signature / x-cosmic-signature: sha256=HMAC-SHA256(secret, body); the secret itself is never sent.',
  inputSchema: {
    type: 'object',
    properties: {
      webhookUrl: { type: 'string', format: 'uri', description: 'https:// my-ax MCP Events webhook URL (e.g. https://my.ax.cloudflare.dev/api/mcp-events/hook/mev_…).' },
      eventType: { type: 'string', description: 'Event type, e.g. "cosmic.button" or "deploy.failed" (letters, digits, . _ : / -; <= 128 chars).' },
      payload: { description: 'Event data: any JSON value (<= 32 KB serialized).' },
      secret: { type: 'string', description: 'Optional my-ax event token / shared secret: adds X-MCP-Event-Signature (and x-cosmic-signature): sha256=<HMAC-SHA256(secret, rawBody)>.' },
    },
    required: ['webhookUrl', 'eventType', 'payload'],
    additionalProperties: false,
  },
  annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
  _meta: { ui: { visibility: ['model', 'app'] } },
};
export const MCP_TOOLS = [COSMIC_RENDER_TOOL, COSMIC_EMIT_EVENT_TOOL];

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

/** True for hosts an MCP Events webhook must never reach: loopback, private, link-local, CGNAT, multicast, mDNS/internal names. */
export function isPrivateHost(host) {
  let h = String(host || '').toLowerCase().replace(/\.$/, '');
  if (h.startsWith('[') && h.endsWith(']')) h = h.slice(1, -1);
  if (!h) return true;
  if (h === 'localhost' || /\.(localhost|local|internal|home\.arpa|lan|intranet)$/.test(h) || !h.includes('.') && !h.includes(':')) return true;
  const v4 = h.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (v4) {
    const [a, b, c] = [+v4[1], +v4[2], +v4[3]];
    return a === 0 || a === 10 || a === 127 || (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) || (a === 192 && b === 0 && (c === 0 || c === 2)) || (a === 198 && (b === 18 || b === 19)) || (a === 198 && b === 51 && c === 100) || (a === 203 && b === 0 && c === 113) || a >= 224;
  }
  if (h.includes(':')) {
    if (h === '::' || h === '::1') return true;
    const mapped = h.match(/^::ffff:(.+)$/);
    if (mapped) {
      if (mapped[1].includes('.')) return isPrivateHost(mapped[1]);
      const q = mapped[1].split(':');
      if (q.length !== 2) return true;
      const n = parseInt(q[0], 16) * 65536 + parseInt(q[1], 16);
      return isPrivateHost([Math.floor(n / 16777216) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join('.'));
    }
    return /^(f[cd]|fe[89ab]|ff)/.test(h) || h.startsWith('::') || h.startsWith('64:ff9b:') || h.startsWith('100::') || h.startsWith('2001:db8:');
  }
  return false;
}

/** SSRF guard for MCP Events webhooks → { ok: true, url, host } | { ok: false, error }. */
export function checkWebhookUrl(raw, allowHosts) {
  if (typeof raw !== 'string' || !raw || raw.length > 2048) return { ok: false, error: 'webhookUrl must be a non-empty string (<= 2048 chars)' };
  let u;
  try { u = new URL(raw); } catch { return { ok: false, error: 'webhookUrl is not a valid URL' }; }
  if (u.protocol !== 'https:') return { ok: false, error: 'webhookUrl must use https:// (got ' + u.protocol + ')' };
  if (u.username || u.password) return { ok: false, error: 'webhookUrl must not embed credentials' };
  if (u.port && u.port !== '443') return { ok: false, error: 'webhookUrl must use the default HTTPS port 443' };
  const host = u.hostname.toLowerCase().replace(/\.$/, '');
  if (isPrivateHost(host)) return { ok: false, error: `webhookUrl host ${host} is private, loopback or link-local (SSRF guard)` };
  const allow = allowHosts && allowHosts.length ? allowHosts : DEFAULT_EVENT_HOSTS;
  if (!allow.includes('*') && !allow.some((a) => host === a || host.endsWith('.' + a))) return { ok: false, error: `webhookUrl host ${host} is not an allowed MCP Events host (${allow.join(', ')})` };
  return { ok: true, url: u, host };
}

/** Parse env COSMIC_EVENT_HOSTS ("a.com, b.dev" | "*") → host list (empty = defaults). */
export function parseEventHosts(v) {
  return String(v || '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
}

function normalizeEvent(ev, path) {
  if (ev == null) return undefined;
  if (typeof ev !== 'object' || Array.isArray(ev)) throw new SpecError(`${path}.event must be an object`);
  const out = {};
  if (ev.webhookUrl != null) {
    const c = checkWebhookUrl(ev.webhookUrl, ['*']); // allow-list enforced again server-side by cosmic_emit_event
    if (!c.ok) throw new SpecError(`${path}.event.${c.error}`);
    out.webhookUrl = c.url.href;
  }
  if (ev.eventType != null) {
    if (!EVENT_TYPE_RE.test(String(ev.eventType))) throw new SpecError(`${path}.event.eventType must be 1-128 chars of letters, digits and . _ : / -`);
    out.eventType = String(ev.eventType);
  }
  if (ev.tool != null) {
    if (!TOOL_NAME_RE.test(String(ev.tool))) throw new SpecError(`${path}.event.tool must be a tool name (letters, digits, _ . / -)`);
    out.tool = String(ev.tool);
  }
  if (out.tool === EVENT_TOOL && !out.webhookUrl) throw new SpecError(`${path}.event.tool ${EVENT_TOOL} needs event.webhookUrl`);
  if (ev.args != null) {
    if (typeof ev.args !== 'object' || Array.isArray(ev.args)) throw new SpecError(`${path}.event.args must be an object`);
    const j = JSON.stringify(ev.args);
    if (j.length > 4096) throw new SpecError(`${path}.event.args must serialize to <= 4096 bytes`);
    out.args = JSON.parse(j);
  }
  if (ev.message === false) out.message = false;
  return out;
}

/** Validate + normalize a declarative cosmic node tree. Throws SpecError with a JSON-pointer-ish path. */

const EXPR_FUNCS = new Set(['min', 'max', 'round', 'floor', 'ceil', 'abs', 'clamp', 'fixed', 'str', 'Math.min', 'Math.max', 'Math.round', 'Math.floor', 'Math.ceil', 'Math.abs']);
export function validateExpr(src, idTypes, path) {
  if (typeof src !== 'string' || !src.trim()) throw new SpecError(`${path}.expr must be a non-empty string`);
  if (/\.(toFixed|toString|valueOf|constructor|__proto__|prototype)\b/.test(src)) {
    throw new SpecError(`${path}.expr does not allow JS methods (use fixed($id, 2) or str($id) instead of .toFixed()/.toString())`);
  }
  if (/=>|\bfunction\b|\bnew\b|\breturn\b|\bwindow\b|\bdocument\b|\beval\b/.test(src)) {
    throw new SpecError(`${path}.expr must be a pure expression (no JS keywords/arrows)`);
  }
  // Check $id references exist as value controls
  for (const m of src.matchAll(/\$([A-Za-z0-9_.-]+)/g)) {
    const id = m[1];
    if (idTypes && !VALUE_TYPES.includes(idTypes[id])) {
      throw new SpecError(`${path}.expr references unknown control $${id} (must name a ${VALUE_TYPES.join('|')} id in this spec)`);
    }
  }
  // Check function calls are allowlisted
  for (const m of src.matchAll(/(?:Math\.)?([A-Za-z_][A-Za-z0-9_]*)\s*\(/g)) {
    const fn = m[0].replace(/\s*\($/, '');
    if (!EXPR_FUNCS.has(fn)) {
      throw new SpecError(`${path}.expr uses unsupported function ${fn}() (allowed: min, max, round, floor, ceil, abs, clamp, fixed, str)`);
    }
  }
  // Balanced parentheses check
  let depth = 0, inStr = '';
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (inStr) { if (ch === '\\') i++; else if (ch === inStr) inStr = ''; continue; }
    if (ch === "'" || ch === '"') { inStr = ch; continue; }
    if (ch === '(') depth++;
    else if (ch === ')') { depth--; if (depth < 0) throw new SpecError(`${path}.expr has unmatched ')'`); }
  }
  if (inStr) throw new SpecError(`${path}.expr has unterminated string`);
  if (depth !== 0) throw new SpecError(`${path}.expr has unmatched '('`);
}
function checkBindings(ctx) {
  const types = ctx.idTypes || {};
  for (const { path, n } of ctx.binds || []) {
    if (n.filterTable && types[n.filterTable] !== 'table') throw new SpecError(`${path}.filterTable ${JSON.stringify(n.filterTable)} must name a table id in this spec`);
    if (n.sortTable && types[n.sortTable] !== 'table') throw new SpecError(`${path}.sortTable ${JSON.stringify(n.sortTable)} must name a table id in this spec`);
    if (n.expr) validateExpr(n.expr, types, path);
    for (const id of n.submit || []) if (!VALUE_TYPES.includes(types[id])) throw new SpecError(`${path}.submit ${JSON.stringify(id)} must name a ${VALUE_TYPES.join('|')} id in this spec`);
  }
}
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const toneOr = (v, list, d) => (list.includes(v) ? v : d);
const numVal = (v) => (v !== '' && v != null && typeof v !== 'boolean' && isNum(Number(v)) ? Number(v) : undefined);

export function normalizeSpec(node, ctx, depth, path) {
  const top = !ctx;
  ctx = ctx || { count: 0, ids: 0, scenes: 0 };
  depth = depth || 0;
  path = path || 'spec';
  if (!node || typeof node !== 'object' || Array.isArray(node)) throw new SpecError(`${path} must be an object`);
  if (!MCP_NODE_TYPES.includes(node.type)) throw new SpecError(`${path}.type must be one of ${MCP_NODE_TYPES.join('|')} (got ${JSON.stringify(node.type)})`);
  if (++ctx.count > MAX_NODES) throw new SpecError(`spec has more than ${MAX_NODES} nodes`);
  if (depth > MAX_DEPTH) throw new SpecError(`${path} nests deeper than ${MAX_DEPTH}`);
  const t = node.type;
  const out = { type: t, grow: isNum(node.grow) ? clamp(node.grow, 0, 12) : undefined, w: isNum(node.w) ? clamp(node.w, 1, 4000) : undefined };
  if (typeof node.id === 'string' && ID_RE.test(node.id)) out.id = node.id;
  const autoId = () => t + '_' + (++ctx.ids);
  if (t === 'col' || t === 'row') {
    if (node.children != null && !Array.isArray(node.children)) throw new SpecError(`${path}.children must be an array`);
    out.gap = numOr(node.gap, 0, 64, 12);
    out.pad = numOr(node.pad, 0, 64, node.card ? 14 : 0);
    if (node.card) out.card = true;
    if (isNum(node.radius)) out.radius = clamp(node.radius, 0, 64);
    if (t === 'row') out.stackBelow = numOr(node.stackBelow, 0, 4000, 480);
    out.children = (node.children || []).map((k, i) => normalizeSpec(k, ctx, depth + 1, `${path}.children[${i}]`));
  } else if (t === 'heading') {
    out.text = strOr(node.text ?? node.label, 300, 'Untitled');
    out.size = numOr(node.size, 12, 48, 22);
  } else if (t === 'text') {
    out.text = strOr(node.text ?? node.label, 4000, '');
    out.tone = ['fg', 'mut', 'acc'].includes(node.tone) ? node.tone : 'fg';
    if (node.expr != null) out.expr = strOr(node.expr, 240, undefined);
  } else if (t === 'metric') {
    out.label = strOr(node.label, 80, 'Metric');
    out.value = strOr(node.value, 40, '—');
    out.unit = strOr(node.unit, 16, undefined);
    out.delta = isNum(node.delta) ? node.delta : undefined;
    if (node.expr != null) out.expr = strOr(node.expr, 240, undefined);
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
    out.event = normalizeEvent(node.event, path);
  } else if (t === 'button') {
    out.id = strOr(node.id, 64, autoId());
    out.label = strOr(node.label ?? node.text, 60, 'Button');
    out.variant = node.variant === 'ghost' ? 'ghost' : node.variant === 'danger' ? 'danger' : 'primary';
    if (node.ariaLabel != null) out.ariaLabel = strOr(node.ariaLabel, 120, undefined);
    if (node.disabled === true || node.disabled === 'true') out.disabled = true;
    if (node.shape === 'circle') out.shape = 'circle';
    if (['plus', 'wave', 'send', 'stop', 'retry'].includes(node.icon)) out.icon = node.icon;
    if (node.submit != null) {
      if (!Array.isArray(node.submit) || !node.submit.length || node.submit.length > MAX_SUBMIT) throw new SpecError(`${path}.submit must be a non-empty array of up to ${MAX_SUBMIT} control ids`);
      const ids = [];
      node.submit.forEach((id, i) => {
        if (typeof id !== 'string' || !ID_RE.test(id)) throw new SpecError(`${path}.submit[${i}] must be a control id string`);
        if (!ids.includes(id)) ids.push(id);
      });
      out.submit = ids;
    }
    out.event = normalizeEvent(node.event, path);
  } else if (t === 'swarm') {
    out.label = strOr(node.label, 120, undefined);
    out.count = Math.round(numOr(node.count, 10, 3000, 600));
    out.h = numOr(node.h, 60, 600, 180);
  } else if (t === 'field') {
    out.id = strOr(node.id, 64, autoId());
    out.label = strOr(node.label, 80, undefined);
    out.placeholder = strOr(node.placeholder, 120, undefined);
    out.value = strOr(node.value, 2000, '');
    out.input = FIELD_INPUTS.includes(node.input) ? node.input : 'text';
    if (node.ariaLabel != null) out.ariaLabel = strOr(node.ariaLabel, 120, undefined);
    if (node.filterTable != null) {
      if (typeof node.filterTable !== 'string' || !ID_RE.test(node.filterTable)) throw new SpecError(`${path}.filterTable must be a table id string`);
      out.filterTable = node.filterTable;
    }
    out.event = normalizeEvent(node.event, path);
  } else if (t === 'table') {
    if (node.columns != null && !Array.isArray(node.columns)) throw new SpecError(`${path}.columns must be an array of strings`);
    if (node.rows != null && !Array.isArray(node.rows)) throw new SpecError(`${path}.rows must be an array of row arrays`);
    let rows = (node.rows || []).slice(0, MAX_ROWS);
    rows.forEach((r, i) => { if (!Array.isArray(r)) throw new SpecError(`${path}.rows[${i}] must be an array of cells`); });
    let cols = (node.columns || []).slice(0, MAX_COLS).map((c) => strOr(c, 60, ''));
    if (!cols.length) cols = Array.from({ length: clamp(rows.reduce((m, r) => Math.max(m, r.length), 0), 1, MAX_COLS) }, (_, i) => 'col ' + (i + 1));
    rows = rows.slice(0, Math.max(1, Math.floor(MAX_CELLS / cols.length)));
    out.id = strOr(node.id, 64, autoId());
    out.label = strOr(node.label, 120, undefined);
    out.columns = cols;
    out.rows = rows.map((r) => cols.map((_, c) => (isNum(r[c]) ? r[c] : r[c] == null ? '' : String(r[c]).slice(0, 200))));
    out.h = numOr(node.h, 80, 1200, clamp(32 + out.rows.length * 28 + 2, 96, 360));
    if (node.sortable === false) out.sortable = false;
  } else if (t === 'scene3d') {
    ctx.scenes = (ctx.scenes || 0) + 1;
    if (ctx.scenes > MAX_SCENES) throw new SpecError(`spec has more than ${MAX_SCENES} scene3d viewports`);
    if (node.mode != null && !SCENE_MODES.includes(node.mode)) throw new SpecError(`${path}.mode must be one of ${SCENE_MODES.join('|')} (got ${JSON.stringify(node.mode)})`);
    out.id = strOr(node.id, 64, autoId());
    out.mode = node.mode || 'galaxy';
    out.label = strOr(node.label, 120, undefined);
    out.h = numOr(node.h, 120, 800, 260);
    if (out.mode === 'galaxy') out.count = Math.round(numOr(node.count, 1000, 60000, 24000));
    if (out.mode === 'boids') out.count = Math.round(numOr(node.count, 20, 800, 320));
    out.speed = numOr(node.speed, 0, 4, 1);
  } else if (t === 'toggle') {
    out.id = strOr(node.id, 64, autoId());
    out.label = strOr(node.label, 80, out.id);
    out.value = node.value === true || node.value === 'true';
    out.event = normalizeEvent(node.event, path);
  } else if (t === 'checkbox') {
    out.id = strOr(node.id, 64, autoId());
    out.label = strOr(node.label, 120, out.id);
    const c = node.checked ?? node.value;
    out.checked = c === true || c === 'true';
    out.event = normalizeEvent(node.event, path);
  } else if (t === 'select') {
    if (!Array.isArray(node.options) || !node.options.length) throw new SpecError(`${path}.options must be a non-empty array of strings`);
    const opts = [];
    for (const o of node.options.slice(0, MAX_OPTIONS)) { const v = o == null ? '' : String(o).slice(0, 60); if (v && !opts.includes(v)) opts.push(v); }
    if (!opts.length) throw new SpecError(`${path}.options must contain at least one non-empty string`);
    out.id = strOr(node.id, 64, autoId());
    out.label = strOr(node.label, 80, undefined);
    out.options = opts;
    out.value = node.value != null && opts.includes(String(node.value)) ? String(node.value) : opts[0];
    if (node.sortTable != null) {
      if (typeof node.sortTable !== 'string' || !ID_RE.test(node.sortTable)) throw new SpecError(`${path}.sortTable must be a table id string`);
      out.sortTable = node.sortTable;
    }
    out.event = normalizeEvent(node.event, path);
  } else if (t === 'tabs') {
    if (!Array.isArray(node.tabs) || !node.tabs.length) throw new SpecError(`${path}.tabs must be a non-empty array of { id, label, child }`);
    if (node.tabs.length > MAX_TABS) throw new SpecError(`${path}.tabs has more than ${MAX_TABS} tabs`);
    out.id = strOr(node.id, 64, autoId());
    const seen = [];
    out.tabs = node.tabs.map((tb, i) => {
      const p = `${path}.tabs[${i}]`;
      if (!isObj(tb)) throw new SpecError(`${p} must be an object { id, label, child }`);
      const id = strOr(tb.id, 64, 'tab' + (i + 1));
      if (seen.includes(id)) throw new SpecError(`${p}.id ${JSON.stringify(id)} is duplicated`);
      seen.push(id);
      return { id, label: strOr(tb.label, 40, id), child: normalizeSpec(tb.child == null ? { type: 'col' } : tb.child, ctx, depth + 1, `${p}.child`) };
    });
    out.active = node.active != null && seen.includes(String(node.active)) ? String(node.active) : seen[0];
    out.event = normalizeEvent(node.event, path);
  } else if (t === 'textarea') {
    out.id = strOr(node.id, 64, autoId());
    if (node.ariaLabel != null) out.ariaLabel = strOr(node.ariaLabel, 120, undefined);
    out.label = strOr(node.label, 80, undefined);
    out.placeholder = strOr(node.placeholder, 120, undefined);
    out.value = strOr(node.value, 8000, '');
    out.h = numOr(node.h, 60, 600, 112);
    out.event = normalizeEvent(node.event, path);
  } else if (t === 'bar') {
    if (!Array.isArray(node.items)) throw new SpecError(`${path}.items must be an array of { label, value, max?, tone? }`);
    out.label = strOr(node.label, 120, undefined);
    out.items = node.items.slice(0, MAX_BARS).map((it, i) => {
      if (!isObj(it)) throw new SpecError(`${path}.items[${i}] must be an object { label, value, max?, tone? }`);
      return clean({ label: strOr(it.label, 60, ''), value: numVal(it.value) ?? 0, max: isNum(it.max) && it.max > 0 ? it.max : undefined, tone: TONES.includes(it.tone) ? it.tone : undefined });
    });
    out.h = numOr(node.h, 24, 1200, Math.max(BAR_ROW, out.items.length * BAR_ROW));
  } else if (t === 'progress') {
    const max = isNum(node.max) && node.max > 0 ? node.max : 100;
    out.label = strOr(node.label, 120, undefined);
    out.value = clamp(numVal(node.value) ?? 0, 0, max);
    out.max = max;
    out.tone = toneOr(node.tone, PROGRESS_TONES, 'brand');
    if (node.expr != null) out.expr = strOr(node.expr, 240, undefined);
  } else if (t === 'badge') {
    out.text = strOr(node.text ?? node.label, 40, 'badge');
    out.tone = toneOr(node.tone, TONES, 'brand');
    if (node.expr != null) out.expr = strOr(node.expr, 240, undefined);
  } else if (t === 'code') {
    if (node.code != null && typeof node.code !== 'string') throw new SpecError(`${path}.code must be a string`);
    const lang = node.lang == null ? 'text' : CODE_ALIASES[String(node.lang).toLowerCase()] || String(node.lang).toLowerCase();
    if (!CODE_LANGS.includes(lang)) throw new SpecError(`${path}.lang must be one of ${CODE_LANGS.join('|')} (got ${JSON.stringify(node.lang)})`);
    out.code = String(node.code ?? node.text ?? '').slice(0, 20000);
    out.lang = lang;
    out.label = strOr(node.label, 120, undefined);
    out.h = numOr(node.h, 40, 1200, clamp(out.code.split('\n').length * CODE_LINE + 20, 48, 420));
  } else if (t === 'kv') {
    if (!Array.isArray(node.items)) throw new SpecError(`${path}.items must be an array of { k, v, tone? }`);
    out.items = node.items.slice(0, MAX_KV).map((it, i) => {
      if (!isObj(it)) throw new SpecError(`${path}.items[${i}] must be an object { k, v, tone? }`);
      const v = it.v ?? it.value;
      return clean({ k: strOr(it.k ?? it.key, 40, ''), v: v == null ? '' : String(v).slice(0, 200), tone: TONES.includes(it.tone) ? it.tone : undefined });
    });
  }
  if (out.id != null) { ctx.idTypes = ctx.idTypes || {}; if (!(out.id in ctx.idTypes)) ctx.idTypes[out.id] = t; }
  if (out.filterTable || out.sortTable || out.submit || out.expr) (ctx.binds = ctx.binds || []).push({ path, n: out });
  const res = clean(out);
  if (top) checkBindings(ctx);
  return res;
}

/** Normalize cosmic_render arguments → { title, theme, height, renderer, spec }. */
export function normalizeRenderArgs(args) {
  const a = args && typeof args === 'object' && !Array.isArray(args) ? args : {};
  if (a.theme != null && a.theme !== 'dark' && a.theme !== 'light' && !(typeof a.theme === 'object' && !Array.isArray(a.theme))) throw new SpecError('theme must be "dark", "light", or a token object');
  if (a.tokens != null && (typeof a.tokens !== 'object' || Array.isArray(a.tokens))) throw new SpecError('tokens must be an object');
  const resolvedTheme = resolveThemeTokens(a.theme, a.tokens);
  const cleanTokens = Object.keys(resolvedTheme.overrides).length ? resolvedTheme.overrides : undefined;
  if (a.renderer != null && !RENDERERS.includes(a.renderer)) throw new SpecError(`renderer must be one of ${RENDERERS.join('|')} (got ${JSON.stringify(a.renderer)})`);
  if (a.height != null && !isNum(a.height)) throw new SpecError('height must be a number');
  const hasCosm = typeof a.cosm === 'string' && a.cosm.trim().length > 0;
  const hasPatch = typeof a.patch === 'string' && a.patch.trim().length > 0;
  const hasSpec = a.spec != null || hasCosm;
  if (hasPatch && !hasSpec) {
    const out = {
      title: strOr(a.title, 200, ''),
      theme: resolvedTheme.mode,
      height: Math.round(numOr(a.height, 0, 4000, 0)),
      renderer: a.renderer || 'canvas',
      patch: a.patch,
    };
    if (cleanTokens) out.tokens = cleanTokens;
    return out;
  }
  const rawSpec = a.spec != null ? a.spec : (hasCosm ? cosmToJson(a.cosm) : DEFAULT_SPEC);
  const res = {
    title: strOr(a.title, 200, hasSpec ? '' : DEFAULT_TITLE),
    theme: resolvedTheme.mode,
    height: Math.round(numOr(a.height, 0, 4000, 0)),
    renderer: a.renderer || 'canvas',
    spec: normalizeSpec(rawSpec),
  };
  if (cleanTokens) res.tokens = cleanTokens;
  if (hasPatch) res.patch = a.patch;
  return res;
}
export const normalizeCosmicRender = normalizeRenderArgs;

function countNodes(n) { return 1 + (n.children || []).reduce((s, k) => s + countNodes(k), 0) + (n.tabs || []).reduce((s, t) => s + countNodes(t.child), 0); }

export function callCosmicRender(args) {
  try {
    const sc = normalizeRenderArgs(args);
    if (!sc.spec && sc.patch) {
      return {
        content: [{ type: 'text', text: `cosmic_render: patch queued for live canvas (${sc.patch.trim().split('\n').length} op(s)).\n${JSON.stringify(sc)}` }],
        structuredContent: sc,
        _meta: UI_META,
      };
    }
    const n = countNodes(sc.spec);
    return {
      content: [{ type: 'text', text: `cosmic_render: "${sc.title || sc.spec.type}" — ${n} node${n === 1 ? '' : 's'}, ${sc.theme} theme, rendered live ${sc.renderer === 'kumo' ? 'as @cloudflare/kumo DOM' : 'on canvas'} by ${MCP_UI_URI}.\n${JSON.stringify(sc)}` }],
      structuredContent: sc,
      _meta: UI_META,
    };
  } catch (e) {
    if (!(e instanceof SpecError)) throw e;
    return { content: [{ type: 'text', text: 'cosmic_render: invalid spec — ' + e.message }], isError: true };
  }
}

async function hmacHex(secret, body) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(body)));
  return Array.from(sig, (b) => b.toString(16).padStart(2, '0')).join('');
}

/** cosmic_emit_event: POST a SEP-3415 event to an allow-listed public HTTPS webhook. opts: { fetch, allowHosts, now }. */
export async function callEmitEvent(args, opts) {
  const o = opts || {};
  const a = args && typeof args === 'object' && !Array.isArray(args) ? args : {};
  const fail = (msg, sc) => ({ content: [{ type: 'text', text: 'cosmic_emit_event: ' + msg }], ...(sc ? { structuredContent: sc } : {}), isError: true });
  const chk = checkWebhookUrl(a.webhookUrl, o.allowHosts);
  if (!chk.ok) return fail(chk.error);
  if (typeof a.eventType !== 'string' || !EVENT_TYPE_RE.test(a.eventType)) return fail('eventType must be 1-128 chars of letters, digits and . _ : / - (e.g. "cosmic.button")');
  if (a.payload === undefined) return fail('payload is required (any JSON value)');
  if (a.secret != null && (typeof a.secret !== 'string' || !a.secret || a.secret.length > 512)) return fail('secret must be a non-empty string (<= 512 chars)');
  const event = { type: a.eventType, source: 'cosmic', timestamp: new Date(o.now ?? Date.now()).toISOString(), data: a.payload };
  const body = JSON.stringify(event);
  if (new TextEncoder().encode(body).length > MAX_EVENT_BYTES) return fail(`event exceeds ${MAX_EVENT_BYTES} bytes`);
  const headers = { 'content-type': 'application/json', accept: 'application/json', 'user-agent': 'cosmic-mcp/' + MCP_SERVER_INFO.version, 'x-cosmic-event': a.eventType };
  // secret = the subscription's event token: my-ax verifies X-MCP-Event-Signature: sha256=<HMAC-SHA256(token, rawBody)>
  if (a.secret) headers['x-cosmic-signature'] = headers['x-mcp-event-signature'] = 'sha256=' + (await hmacHex(a.secret, body));
  const t0 = Date.now();
  let res;
  try {
    res = await (o.fetch || fetch)(chk.url.href, { method: 'POST', headers, body, redirect: 'manual', signal: typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? AbortSignal.timeout(8000) : undefined });
  } catch (e) {
    return fail(`delivery to ${chk.host} failed — ${String((e && e.message) || e).slice(0, 200)}`, { ok: false, status: 0, webhookHost: chk.host, event });
  }
  const ms = Date.now() - t0;
  let reply = '';
  try { reply = (await res.text()).slice(0, 300); } catch { /* no body */ }
  const ok = res.status >= 200 && res.status < 300;
  const sc = { ok, status: res.status, webhookHost: chk.host, ms, event };
  const text = `cosmic_emit_event: ${ok ? 'delivered' : 'rejected'} ${a.eventType} → ${chk.host} (HTTP ${res.status}, ${ms} ms)${reply ? '\n' + reply : ''}`;
  return ok ? { content: [{ type: 'text', text }], structuredContent: sc } : { content: [{ type: 'text', text }], structuredContent: sc, isError: true };
}

// ---------------------------------------------------------------------------------------------------------
// ui://cosmic/app — the in-iframe runtime. appMain() is shipped verbatim via Function.prototype.toString(),
// after row/col/solveLayout/drawTextWrap (also inlined from cosmic.js) and a COSMIC_DEFAULT constant.
export function appMain(host) {
  var W = window, D = document, ROOT = host && host.root ? host.root : D, HTML = host && host.rootEl ? host.rootEl : D.documentElement, BODY = host && host.rootEl ? host.rootEl : D.body;
  var PAL = {
    dark: { bg: '#141312', card: '#1c1a18', line: '#2e2a26', fg: '#f1ede6', mut: '#9a928a', acc: '#f38020', good: '#5fbf7f', bad: '#e0605a', warn: '#e0a93a', blue: '#8ab4f8', track: '#33302c' },
    light: { bg: '#faf9f7', card: '#ffffff', line: '#e6e1da', fg: '#1c1a18', mut: '#6f6860', acc: '#f38020', good: '#2f8f4f', bad: '#c0392b', warn: '#b7791f', blue: '#2563eb', track: '#d4cfc7' },
  };
  var SANS = 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
  var MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
  var cv = ROOT.getElementById('c');
  var ctx = cv.getContext('2d');
  var sr = ROOT.getElementById('sr');
  var hasParent = !host && W.parent && W.parent !== W;
  var st = { title: '', theme: 'dark', height: 0, renderer: 'canvas', spec: null, source: 'none', host: false, hostInfo: null, values: {}, live: {}, swarms: {}, pressed: null, drag: null, toast: '', toastT: 0, frames: 0, sent: [], w: 0, h: 0, reported: 0,
    fields: {}, focus: null, tables: {}, scenes: {}, calls: [], results: [], tdrag: null, orbit: null, pressCol: -1,
    bools: {}, choice: {}, tabs: {}, filters: {}, ease: {}, ctl: {}, ctxSent: [], submits: [], copied: [], copyT: {}, codeTok: {}, moving: false };
  var ROW_H = 38, HEAD_H = 38, promo = null, promoEls = {}, lastCtx = '';
  var VALUED = { field: 1, textarea: 1, toggle: 1, select: 1, checkbox: 1, slider: 1 };
  var lay = null, specs = {}, raf = 0, anim = false, dpr = 1, rid = 0, pending = {};

  function post(m) { if (host && host.onPost) { try { host.onPost(m); } catch (e) { /* ignore */ } return; } if (hasParent) { try { W.parent.postMessage(m, '*'); } catch (e) { /* host gone */ } } }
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
  var HEX_RE = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;
  function pal() {
    var base = PAL[st.theme] || PAL.dark;
    if (!st.tokens) return base;
    var out = Object.assign({}, base);
    for (var k in st.tokens) {
      if (k === 'radius') continue;
      var v = st.tokens[k];
      if (typeof v === 'string' && HEX_RE.test(v)) out[k] = v;
    }
    if (st.tokens.brand && !st.tokens.acc && HEX_RE.test(st.tokens.brand)) out.acc = st.tokens.brand;
    return out;
  }
  function font(px, wt, mono) { return (wt || 400) + ' ' + px + 'px ' + (mono ? MONO : SANS); }
  function fmt(v, step) { var d = step && step < 1 ? Math.min(4, Math.ceil(-Math.log10(step))) : 0; return Number(v).toFixed(d); }
  function clampN(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
  function rgb(hex) { var h = String(hex).replace('#', ''); return [parseInt(h.slice(0, 2), 16) / 255, parseInt(h.slice(2, 4), 16) / 255, parseInt(h.slice(4, 6), 16) / 255]; }
  function fmtCell(v) { if (typeof v !== 'number') return String(v); if (Number.isInteger(v)) return Math.abs(v) >= 10000 ? v.toLocaleString('en-US') : String(v); return String(Math.round(v * 10000) / 10000); }

  // -------- spec → cosmic tree --------
  function measure(n, w) {
    if (n.type === 'heading') { ctx.font = font(n.size || 22, 650); return drawTextWrap(ctx, n.text, 0, 0, Math.max(10, w), Math.round((n.size || 22) * 1.25), { draw: false }).height + 2; }
    if (n.type === 'text') { ctx.font = font(14, 400); return drawTextWrap(ctx, n.text, 0, 0, Math.max(10, w), 21, { draw: false }).height; }
    if (n.type === 'metric') return 78;
    if (n.type === 'sparkline') return (n.label ? 20 : 0) + (n.h || 90);
    if (n.type === 'slider') return 58;
    if (n.type === 'button') return n.shape === 'circle' ? (n.w || 42) : 44;
    if (n.type === 'swarm') return n.h || 180;
    if (n.type === 'field') return (n.label ? 20 : 0) + 44;
    if (n.type === 'table') return (n.label ? 20 : 0) + (n.h || Math.min(260, HEAD_H + Math.max(1, (n.rows || []).length) * ROW_H + 2));
    if (n.type === 'scene3d') return (n.label ? 20 : 0) + (n.h || 260);
    if (n.type === 'toggle') return 36;
    if (n.type === 'checkbox') return 30;
    if (n.type === 'select') return (n.label ? 20 : 0) + selRows(n, w) * 40 - 4;
    if (n.type === 'textarea') return (n.label ? 20 : 0) + (n.h || 112);
    if (n.type === 'bar') return (n.label ? 20 : 0) + (n.h || Math.max(26, n.items.length * 26));
    if (n.type === 'progress') return n.label ? 32 : 10;
    if (n.type === 'badge') return 24;
    if (n.type === 'code') return (n.label ? 20 : 0) + (n.h || 60);
    if (n.type === 'kv') return kvLayout(n, w).h;
    if (n.type === 'divider') return 1;
    if (n.type === 'tabbar') return 40;
    return 0;
  }
  // -------- v3 control state: every control (even ones inside inactive tabs) gets its local value up-front --------
  function activeTab(n) { var id = st.tabs[n.id]; for (var i = 0; i < n.tabs.length; i++) if (n.tabs[i].id === id) return n.tabs[i]; return n.tabs[0]; }
  function initCtl(n) {
    if (!n) return;
    var t = n.type;
    if (n.id != null && VALUED[t] && !st.ctl[n.id]) st.ctl[n.id] = n;
    if (t === 'slider' && st.values[n.id] == null) st.values[n.id] = n.value;
    if ((t === 'field' || t === 'textarea') && st.fields[n.id] == null) st.fields[n.id] = n.value == null ? '' : String(n.value);
    if (t === 'field' && n.filterTable && st.filters[n.filterTable] == null) st.filters[n.filterTable] = st.fields[n.id] || '';
    if (t === 'toggle' && st.bools[n.id] == null) st.bools[n.id] = !!n.value;
    if (t === 'checkbox' && st.bools[n.id] == null) st.bools[n.id] = !!n.checked;
    if (t === 'select' && st.choice[n.id] == null) st.choice[n.id] = n.value == null ? n.options[0] : n.value;
    if (t === 'select' && n.sortTable) setSortBy(n.sortTable, st.choice[n.id]);
    if (t === 'tabs' && st.tabs[n.id] == null) st.tabs[n.id] = n.active || n.tabs[0].id;
    (n.children || []).forEach(initCtl);
    if (t === 'tabs') n.tabs.forEach(function (tb) { initCtl(tb.child); });
  }
  function ctlValue(id) {
    var n = st.ctl[id]; if (!n) return null;
    var t = n.type;
    if (t === 'field' || t === 'textarea') return st.fields[id] == null ? '' : String(st.fields[id]);
    if (t === 'toggle' || t === 'checkbox') return !!st.bools[id];
    if (t === 'select') return st.choice[id] == null ? null : st.choice[id];
    if (t === 'slider') return st.values[id] == null ? null : st.values[id];
    return null;
  }

  // Safe pure reactive expression evaluator (zero eval / Function / prototype access)
  function evalExpr(src) {
    if (!src || typeof src !== 'string') return undefined;
    var i = 0, len = src.length;
    function sp() { while (i < len && src.charCodeAt(i) <= 32) i++; }
    function peek(tok) { sp(); return src.slice(i, i + tok.length) === tok; }
    function eat(tok) { if (peek(tok)) { i += tok.length; return true; } return false; }
    function pTern() {
      var c = pOr();
      if (eat('?')) { var a = pTern(); eat(':'); var b = pTern(); return c ? a : b; }
      return c;
    }
    function pOr() { var l = pAnd(); while (eat('||')) { var r = pAnd(); l = l || r; } return l; }
    function pAnd() { var l = pEq(); while (eat('&&')) { var r = pEq(); l = l && r; } return l; }
    function pEq() {
      var l = pRel();
      for (;;) {
        if (eat('==')) l = (l == pRel());
        else if (eat('!=')) l = (l != pRel());
        else break;
      }
      return l;
    }
    function pRel() {
      var l = pAdd();
      for (;;) {
        if (eat('<=')) l = Number(l) <= Number(pAdd());
        else if (eat('>=')) l = Number(l) >= Number(pAdd());
        else if (eat('<')) l = Number(l) < Number(pAdd());
        else if (eat('>')) l = Number(l) > Number(pAdd());
        else break;
      }
      return l;
    }
    function pAdd() {
      var l = pMul();
      for (;;) {
        if (eat('+')) { var r = pMul(); l = (typeof l === 'string' || typeof r === 'string') ? String(l) + String(r) : Number(l) + Number(r); }
        else if (eat('-')) l = Number(l) - Number(pMul());
        else break;
      }
      return l;
    }
    function pMul() {
      var l = pUn();
      for (;;) {
        if (eat('*')) l = Number(l) * Number(pUn());
        else if (eat('/')) { var d = Number(pUn()); l = d === 0 ? 0 : Number(l) / d; }
        else if (eat('%')) { var m = Number(pUn()); l = m === 0 ? 0 : Number(l) % m; }
        else break;
      }
      return l;
    }
    function pUn() {
      if (eat('!')) return !pUn();
      if (eat('-')) return -Number(pUn());
      return pPrim();
    }
    function pPrim() {
      sp();
      if (eat('(')) { var v = pTern(); eat(')'); return v; }
      var ch = src[i];
      if (ch === "'" || ch === '"') {
        var q = src[i++], out = '';
        while (i < len && src[i] !== q) { if (src[i] === '\\' && i + 1 < len) { i++; out += src[i++]; } else out += src[i++]; }
        if (i < len) i++;
        return out;
      }
      if (ch === '$') {
        i++; var id = '';
        while (i < len && /[A-Za-z0-9_.-]/.test(src[i])) id += src[i++];
        var v = ctlValue(id);
        if (typeof v === 'string' && v !== '' && !isNaN(Number(v))) return Number(v);
        return v == null ? 0 : v;
      }
      if (/[0-9.]/.test(ch || '')) {
        var ns = '';
        while (i < len && /[0-9.]/.test(src[i])) ns += src[i++];
        return Number(ns);
      }
      var nm = '';
      while (i < len && /[A-Za-z0-9_.]/.test(src[i])) nm += src[i++];
      if (nm.indexOf('Math.') === 0) nm = nm.slice(5);
      if (nm === 'true') return true;
      if (nm === 'false') return false;
      if (nm && eat('(')) {
        var args = [];
        if (!eat(')')) { do { args.push(pTern()); } while (eat(',')); eat(')'); }
        var a0 = Number(args[0] || 0), a1 = Number(args[1] || 0), a2 = Number(args[2] || 0);
        if (nm === 'min') return Math.min.apply(Math, args.map(Number));
        if (nm === 'max') return Math.max.apply(Math, args.map(Number));
        if (nm === 'round') return args.length > 1 ? Number(a0.toFixed(Math.max(0, Math.min(6, a1)))) : Math.round(a0);
        if (nm === 'floor') return Math.floor(a0);
        if (nm === 'ceil') return Math.ceil(a0);
        if (nm === 'abs') return Math.abs(a0);
        if (nm === 'clamp') return Math.max(a1, Math.min(a2, a0));
        if (nm === 'fixed') return a0.toFixed(Math.max(0, Math.min(6, a1)));
        if (nm === 'str') return String(args[0] == null ? '' : args[0]);
        return 0;
      }
      return 0;
    }
    try { var res = pTern(); return (typeof res === 'number' && !isFinite(res)) ? 0 : res; } catch (_) { return undefined; }
  }
  function rxStr(n, fb) {
    if (!n.expr) return fb;
    var v = evalExpr(n.expr);
    return v == null ? fb : String(v);
  }
  function rxNum(n, fb) {
    if (!n.expr) return fb;
    var v = Number(evalExpr(n.expr));
    return isFinite(v) ? v : fb;
  }
  function setSortBy(tid, colName) {
    var q = String(colName || '').trim().toLowerCase(), hit = false;
    for (var k in st.tables) {
      var t = st.tables[k];
      if (t.n.id !== tid) continue;
      var idx = -1;
      for (var c = 0; c < t.n.columns.length; c++) {
        var cn = String(t.n.columns[c]).trim().toLowerCase();
        if (cn === q || cn.indexOf(q) === 0 || q.indexOf(cn) === 0) { idx = c; break; }
      }
      if (idx >= 0) { t.col = idx; t.dir = 1; t.order = null; t.scroll = 0; hit = true; }
    }
    if (hit) wake();
    return hit;
  }
  function collect(ids) { var o = {}; for (var i = 0; i < (ids || []).length; i++) o[ids[i]] = ctlValue(ids[i]); return o; }
  function ctxState() {
    var s = { tabs: {}, select: {}, toggle: {}, checkbox: {}, filter: {} }, k;
    for (k in st.ctl) { var t = st.ctl[k].type; if (t === 'select') s.select[k] = st.choice[k]; else if (t === 'toggle') s.toggle[k] = !!st.bools[k]; else if (t === 'checkbox') s.checkbox[k] = !!st.bools[k]; }
    for (k in st.tabs) s.tabs[k] = st.tabs[k];
    for (k in st.filters) if (st.filters[k]) s.filter[k] = st.filters[k];
    for (k in s) if (!Object.keys(s[k]).length) delete s[k];
    return s;
  }
  // ui/update-model-context: silent fire-and-forget notification (hosts that ignore it simply drop it); deduped.
  function modelContext(reason) {
    var s = ctxState(), j = JSON.stringify(s);
    if (j === lastCtx) return false;
    lastCtx = j;
    st.ctxSent.push({ reason: reason || 'change', state: s });
    notify('ui/update-model-context', { content: [{ type: 'text', text: 'cosmic UI state' + (st.title ? ' (' + st.title + ')' : '') + ': ' + j }], structuredContent: { cosmic: s } });
    return true;
  }
  function ease(key, target, dt, eps, init) {
    var c = st.ease[key];
    if (c == null || !isFinite(c)) { if (init == null) { st.ease[key] = target; return target; } c = init; }
    var d = target - c;
    if (Math.abs(d) <= (eps || 0.002)) { st.ease[key] = target; return target; }
    c += d * Math.min(1, (dt || 16) / 55); st.ease[key] = c; st.moving = true;
    return c;
  }
  function toneC(t, P) { return t === 'good' ? P.good : t === 'bad' ? P.bad : t === 'warn' ? P.warn : t === 'mut' ? P.mut : P.acc; }
  function selLayout(n, w) {
    ctx.font = font(13, 500);
    var opts = n.options || [], rows = [], cur = [], curW = 0, i;
    for (i = 0; i < opts.length; i++) {
      var ow = Math.max(54, Math.ceil(ctx.measureText(String(opts[i])).width + 22));
      if (cur.length && curW + ow > w) { rows.push({ items: cur, tot: curW }); cur = []; curW = 0; }
      cur.push({ i: i, w: ow }); curW += ow;
    }
    if (cur.length) rows.push({ items: cur, tot: curW });
    return rows;
  }
  function selRows(n, w) { return Math.max(1, selLayout(n, w).length); }
  function selGeom(r, n) {
    var rows = selLayout(n, r.w), top = r.y + (n.label ? 20 : 0), out = new Array((n.options || []).length), ri, j;
    for (ri = 0; ri < rows.length; ri++) {
      var row = rows[ri], extra = Math.max(0, r.w - row.tot), x = r.x, scale = row.tot > r.w ? r.w / row.tot : 1;
      for (j = 0; j < row.items.length; j++) {
        var it = row.items[j];
        var sw = row.tot > r.w ? it.w * scale : it.w + (extra * (it.w / row.tot));
        out[it.i] = { x: x, y: top + ri * 40, w: sw, h: 36 };
        x += sw;
      }
    }
    return out;
  }
  function tabGeom(r, n) {
    ctx.font = font(13, 650);
    var ws = [], tot = 0, i, x = r.x + 4, out = [];
    for (i = 0; i < n.tabs.length; i++) { ws.push(ctx.measureText(n.tabs[i].label).width + 28); tot += ws[i]; }
    var fit = tot <= r.w - 8;
    for (i = 0; i < n.tabs.length; i++) { var w = fit ? ws[i] : (r.w - 8) / n.tabs.length; out.push({ x: x, y: r.y + 4, w: w, h: r.h - 8, id: n.tabs[i].id }); x += w; }
    return out;
  }
  function kvLayout(n, w) {
    var x = 0, y = 0, out = [];
    for (var i = 0; i < n.items.length; i++) {
      var it = n.items[i];
      ctx.font = font(11, 650); var kw = ctx.measureText(String(it.k).toUpperCase()).width;
      ctx.font = font(13, 500, true); var iw = kw + 8 + ctx.measureText(it.v).width;
      if (x > 0 && x + iw > w) { x = 0; y += 22; }
      out.push({ x: x, y: y, kw: kw, iw: iw }); x += iw + 20;
    }
    return { items: out, h: n.items.length ? y + 22 : 0 };
  }
  function taBox(r, n) { return { x: r.x, y: r.y + (n.label ? 20 : 0), w: r.w, h: n.h || 112 }; }
  function codeBox(r, n) { var top = r.y + (n.label ? 20 : 0); return { x: r.x, y: top, w: r.w, h: r.h - (top - r.y) }; }
  function copyBox(r, n) { var b = codeBox(r, n); return { x: b.x + b.w - 62, y: b.y + 6, w: 54, h: 22 }; }
  function inBox(b, px, py) { return px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h; }
  function build(n, path) {
    specs[path] = n;
    if (n.type === 'row' || n.type === 'col') {
      var kids = (n.children || []).map(function (k, i) { return build(k, path + '.' + i); });
      var p = { id: path, gap: n.gap == null ? 12 : n.gap, pad: n.pad != null ? n.pad : (n.card ? 14 : 0) };
      if (n.grow != null) p.grow = n.grow;
      if (n.w != null) p.w = n.w;
      if (n.type === 'row') { p.stackBelow = n.stackBelow == null ? 480 : n.stackBelow; var allCards = (n.children || []).length > 1 && (n.children || []).every(function (k) { return k && ((k.type === 'col' && k.card) || k.type === 'metric'); }); p.align = allCards ? 'stretch' : 'start'; return row(p, kids); }
      return col(p, kids);
    }
    if (n.type === 'tabs') {
      var at = activeTab(n), ti = n.tabs.indexOf(at);
      specs[path + '.h'] = { type: 'tabbar', tabs: n, id: n.id };
      var tp = { id: path, gap: 12, pad: 0 };
      if (n.grow != null) tp.grow = n.grow;
      if (n.w != null) tp.w = n.w;
      return col(tp, [{ id: path + '.h', grow: 1, h: function () { return 40; } }, build(at.child, path + '.t' + ti)]);
    }
    if (n.type === 'slider' && st.values[n.id] == null) st.values[n.id] = n.value;
    if (n.type === 'field' && st.fields[n.id] == null) st.fields[n.id] = n.value == null ? '' : String(n.value);
    var leaf = { id: path, grow: n.grow == null ? 1 : n.grow, h: function (w) { return measure(n, w); } };
    if (n.w != null) leaf.w = n.w;
    return leaf;
  }
  function hasAnim(n) { return !!n && (n.type === 'swarm' || n.type === 'scene3d' || (n.type === 'sparkline' && n.live) || (n.children || []).some(hasAnim) || (n.type === 'tabs' && hasAnim(activeTab(n).child))); }

  function relayout() {
    if (st.renderer === 'kumo' && kr) return kumoLayout();
    if (kumoOn) kumoOff();
    var w = Math.max(160, Math.round((host && host.getWidth ? host.getWidth() : 0) || HTML.clientWidth || W.innerWidth || 600));
    specs = {};
    st.ctl = {}; initCtl(st.spec);
    var kids = [];
    if (st.title) kids.push(build({ type: 'heading', text: st.title, size: 20 }, 'title'));
    if (st.spec) kids.push(build(st.spec, 'spec'));
    else kids.push(build({ type: 'text', text: 'waiting for cosmic_render tool input…', tone: 'mut' }, 'wait'));
    var root = col({ id: 'root', pad: 16, gap: 14 }, kids);
    lay = solveLayout(root, { x: 0, y: 0, w: w });
    var h = Math.max(Math.ceil(lay.height), st.height || 0, 60);
    dpr = Math.min(3, W.devicePixelRatio || 1);
    pendingBw = Math.round(w * dpr); pendingBh = Math.round(h * dpr);
    cv.style.height = h + 'px';
    st.w = w; st.h = h;
    HTML.setAttribute('data-theme', st.theme);
    var curP = pal();
    if (HTML && HTML.style) HTML.style.background = curP.bg;
    if (BODY && BODY.style) BODY.style.background = curP.bg;
    anim = hasAnim(st.spec);
    if (st.reported !== h) { st.reported = h; notify('ui/notifications/size-changed', { width: w, height: h }); }
    placeScenes();
    placeField();
    mirror();
    wake();
  }
  function mirror() {
    if (!sr) return;
    var out = [];
    (function walk(n) {
      if (!n) return;
      var t = n.type;
      if (t === 'field') out.push((n.ariaLabel || n.label || n.placeholder || n.id) + ' field: ' + (st.fields[n.id] || 'empty'));
      else if (t === 'textarea') out.push((n.ariaLabel || n.label || n.placeholder || n.id) + ' text area: ' + (st.fields[n.id] || 'empty'));
      else if (t === 'button') out.push((n.ariaLabel || n.label) + (n.disabled ? ' (disabled)' : ''));
      else if (t === 'table') { var fq = st.filters[n.id]; out.push((n.label ? n.label + ' — ' : '') + 'table, ' + (fq ? tableOrder(tableState(tablePath(n), n)).length + ' of ' : '') + n.rows.length + ' rows' + (fq ? ' matching "' + fq + '"' : '') + ', columns ' + n.columns.join(', ')); }
      else if (t === 'toggle') out.push(n.label + ' switch: ' + (st.bools[n.id] ? 'on' : 'off'));
      else if (t === 'checkbox') out.push(n.label + ' checkbox: ' + (st.bools[n.id] ? 'checked' : 'unchecked'));
      else if (t === 'select') out.push((n.label || n.id) + ': ' + st.choice[n.id] + ' (options ' + n.options.join(', ') + ')');
      else if (t === 'tabs') { var at = activeTab(n); out.push('tabs ' + n.tabs.map(function (x) { return x.label; }).join(', ') + '; active tab ' + at.label); walk(at.child); return; }
      else if (t === 'bar') out.push((n.label ? n.label + ' — ' : '') + 'bar chart: ' + n.items.map(function (it) { return it.label + ' ' + fmtCell(it.value); }).join(', '));
      else if (t === 'progress') out.push((n.label || 'progress') + ': ' + fmtCell(n.value) + ' of ' + fmtCell(isFinite(n.max) && n.max > 0 ? n.max : 100));
      else if (t === 'badge') out.push(n.text);
      else if (t === 'code') out.push((n.label ? n.label + ' — ' : '') + n.lang + ' code, ' + n.code.split('\n').length + ' lines');
      else if (t === 'kv') out.push(n.items.map(function (it) { return it.k + ': ' + it.v; }).join(', '));
      else if (t === 'divider') { /* decorative */ }
      else if (n.type === 'scene3d') out.push((n.label ? n.label + ' — ' : '') + '3D ' + n.mode + ' viewport, drag to orbit');
      else { if (n.text) out.push(n.text); if (n.label) out.push(n.label + (n.value != null ? ': ' + (n.type === 'slider' ? st.values[n.id] : n.value) + (n.unit || '') : '')); }
      (n.children || []).forEach(walk);
    })(st.spec);
    sr.textContent = (st.title ? st.title + '. ' : '') + out.join('. ');
  }

  // -------- painting --------
  function rr(x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
  function card(r, P, rad) { var dr = (st.tokens && typeof st.tokens.radius === 'number') ? st.tokens.radius : 12; rr(r.x, r.y, r.w, r.h, rad == null ? dr : rad); ctx.fillStyle = P.card; ctx.fill(); ctx.strokeStyle = P.line; ctx.lineWidth = 1; ctx.stroke(); }
  function seriesFor(path, n) { if (!st.live[path]) st.live[path] = { data: n.data.slice(), acc: 0 }; return st.live[path]; }
  function drawLeaf(r, n, path, P, now, dt) {
    var x = r.x, y = r.y, w = r.w, h = r.h;
    if (n.type === 'field') return drawField(r, n, path, P);
    if (n.type === 'table') return drawTable(r, n, path, P);
    if (n.type === 'scene3d') return drawScene(r, n, path, P, dt);
    if (n.type === 'tabbar') return drawTabbar(r, n, P, dt);
    if (n.type === 'toggle' || n.type === 'checkbox') return drawBool(r, n, P, dt);
    if (n.type === 'select') return drawSelect(r, n, P, dt);
    if (n.type === 'textarea') return drawTextarea(r, n, path, P);
    if (n.type === 'bar') return drawBar(r, n, path, P, dt);
    if (n.type === 'progress') return drawProgress(r, n, path, P, dt);
    if (n.type === 'badge') return drawBadge(r, n, P);
    if (n.type === 'code') return drawCode(r, n, path, P);
    if (n.type === 'kv') return drawKV(r, n, P);
    if (n.type === 'divider') { ctx.fillStyle = P.line; ctx.fillRect(x, y, w, 1); return; }
    if (n.type === 'heading') { ctx.fillStyle = P.fg; ctx.font = font(n.size || 22, 650); ctx.textBaseline = 'top'; drawTextWrap(ctx, n.text, x, y, w, Math.round((n.size || 22) * 1.25)); return; }
    if (n.type === 'text') { ctx.fillStyle = n.tone === 'mut' ? P.mut : n.tone === 'acc' ? P.acc : P.fg; ctx.font = font(14, 400); ctx.textBaseline = 'top'; drawTextWrap(ctx, rxStr(n, n.text), x, y + 2, w, 21); return; }
    if (n.type === 'metric') {
      card(r, P);
      ctx.textBaseline = 'top'; ctx.fillStyle = P.mut; ctx.font = font(11, 600); ctx.fillText(String(n.label).toUpperCase(), x + 14, y + 13);
      var mv = rxStr(n, String(n.value));
      ctx.fillStyle = P.fg; ctx.font = font(26, 700); ctx.fillText(mv, x + 14, y + 32);
      var vw = ctx.measureText(mv).width;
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
      var sMin = isFinite(n.min) ? n.min : 0, sMax = isFinite(n.max) ? n.max : 100, sStep = (isFinite(n.step) && n.step > 0) ? n.step : 1;
      var v = isFinite(st.values[n.id]) ? st.values[n.id] : (isFinite(n.value) ? n.value : sMin);
      var f = sMax === sMin ? 0 : Math.min(1, Math.max(0, (v - sMin) / (sMax - sMin))), tx = x + 9, tw = Math.max(10, w - 18), ty = y + 40;
      ctx.textBaseline = 'top'; ctx.fillStyle = P.fg; ctx.font = font(13, 500); ctx.fillText(n.label, x, y + 4);
      var vs = fmt(v, sStep) + (n.unit || ''); ctx.font = font(12.5, 500); ctx.fillStyle = P.mut; ctx.fillText(vs, x + w - ctx.measureText(vs).width, y + 4);
      rr(tx, ty - 3, tw, 6, 3); ctx.fillStyle = P.track; ctx.fill();
      rr(tx, ty - 3, Math.max(6, tw * f), 6, 3); ctx.fillStyle = P.acc; ctx.fill();
      ctx.beginPath(); ctx.arc(tx + tw * f, ty, st.drag && st.drag.id === n.id ? 8.5 : 6.5, 0, Math.PI * 2); ctx.fillStyle = P.acc; ctx.fill();
      return;
    }
    if (n.type === 'button') {
      var dis = !!n.disabled, pr = !dis && st.pressed === path;
      var danger = n.variant === 'danger', ghost = n.variant === 'ghost', primary = !ghost && !danger;
      var circle = n.shape === 'circle';
      var pRow = specs[path.slice(0, path.lastIndexOf('.'))];
      var alignBottom = !circle && pRow && pRow.type === 'row' && (pRow.children || []).some(function (k) { return k && (k.type === 'field' || k.type === 'select') && k.label; });
      var yOff = alignBottom ? 20 : 0;
      var by = y + yOff + (pr ? 1 : 0), bw = circle ? Math.min(w, h) : w, bh = circle ? Math.min(w, h) : h;
      var bx = circle ? x + (w - bw) / 2 : x, cy = by + bh / 2, cx = bx + bw / 2;
      ctx.save();
      if (dis) ctx.globalAlpha = 0.45;
      rr(bx, by, bw, bh, circle ? bw / 2 : 10);
      if (danger) {
        ctx.fillStyle = 'rgba(220,38,38,0.12)'; ctx.fill();
        ctx.strokeStyle = 'rgba(220,38,38,0.55)'; ctx.lineWidth = 1.5; ctx.stroke();
      } else if (primary) {
        ctx.fillStyle = P.acc; if (pr) ctx.globalAlpha *= 0.85; ctx.fill();
      } else {
        ctx.strokeStyle = circle ? P.line : P.acc; ctx.lineWidth = 1.5; ctx.stroke();
      }
      var ink = danger ? '#dc2626' : primary ? '#141312' : P.fg;
      ctx.strokeStyle = ink; ctx.fillStyle = ink; ctx.lineWidth = 1.8; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      if (n.icon === 'plus') {
        ctx.beginPath(); ctx.moveTo(cx - 6, cy); ctx.lineTo(cx + 6, cy); ctx.moveTo(cx, cy - 6); ctx.lineTo(cx, cy + 6); ctx.stroke();
      } else if (n.icon === 'wave') {
        var hs = [4, 9, 13, 8, 4];
        for (var wi = 0; wi < hs.length; wi++) {
          var wx = cx - 8 + wi * 4, wh = hs[wi] / 2;
          ctx.beginPath(); ctx.moveTo(wx, cy - wh); ctx.lineTo(wx, cy + wh); ctx.stroke();
        }
      } else if (n.icon === 'send') {
        ctx.beginPath(); ctx.moveTo(cx, cy + 6); ctx.lineTo(cx, cy - 6); ctx.moveTo(cx - 5, cy - 1); ctx.lineTo(cx, cy - 6); ctx.lineTo(cx + 5, cy - 1); ctx.stroke();
      } else if (n.icon === 'stop') {
        rr(cx - 5, cy - 5, 10, 10, 2); ctx.fill();
      } else if (n.icon === 'retry') {
        ctx.beginPath(); ctx.arc(cx, cy, 5.5, 0.35 * Math.PI, 1.9 * Math.PI); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(cx + 3, cy - 6); ctx.lineTo(cx + 6, cy - 2); ctx.lineTo(cx + 2, cy - 1); ctx.stroke();
      } else {
        ctx.fillStyle = danger ? '#dc2626' : primary ? '#141312' : P.acc;
        ctx.font = font(14, 650); ctx.textBaseline = 'middle';
        var bl = n.label; ctx.fillText(bl, cx - ctx.measureText(bl).width / 2, cy);
      }
      ctx.restore();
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


  // -------- v3 primitives: toggle / checkbox / select / tabs / textarea / bar / progress / badge / code / kv --------
  function drawTabbar(r, sn, P, dt) {
    var n = sn.tabs, g = tabGeom(r, n), act = activeTab(n).id, ai = 0, i;
    for (i = 0; i < g.length; i++) if (g[i].id === act) ai = i;
    rr(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1, 10); ctx.fillStyle = P.card; ctx.fill(); ctx.strokeStyle = P.line; ctx.lineWidth = 1; ctx.stroke();
    var ex = ease('tx:' + n.id, g[ai].x, dt, 0.3), ew = ease('tw:' + n.id, g[ai].w, dt, 0.3);
    rr(ex, g[ai].y, ew, g[ai].h, 8); ctx.fillStyle = P.acc; ctx.fill();
    ctx.font = font(13, 650); ctx.textBaseline = 'middle';
    for (i = 0; i < g.length; i++) {
      var lb = n.tabs[i].label, lw = ctx.measureText(lb).width;
      ctx.save(); ctx.beginPath(); ctx.rect(g[i].x, g[i].y, g[i].w, g[i].h); ctx.clip();
      ctx.fillStyle = i === ai ? '#141312' : P.mut; ctx.fillText(lb, g[i].x + Math.max(6, (g[i].w - lw) / 2), g[i].y + g[i].h / 2);
      ctx.restore();
    }
  }
  function drawBool(r, n, P, dt) {
    var on = !!st.bools[n.id], x = r.x, y = r.y, w = r.w, h = r.h;
    ctx.textBaseline = 'middle'; ctx.fillStyle = P.fg;
    if (n.type === 'toggle') {
      var k = ease('tg:' + n.id, on ? 1 : 0, dt), pw = 44, ph = 24, px = x + w - pw, py = y + (h - ph) / 2;
      ctx.font = font(14, 600); ctx.fillText(n.label, x, y + h / 2);
      rr(px, py, pw, ph, 12); ctx.fillStyle = P.track; ctx.fill();
      if (k > 0.001) { ctx.globalAlpha = k; rr(px, py, pw, ph, 12); ctx.fillStyle = P.acc; ctx.fill(); ctx.globalAlpha = 1; }
      ctx.beginPath(); ctx.arc(px + 12 + k * (pw - 24), py + 12, 9, 0, Math.PI * 2); ctx.fillStyle = '#ffffff'; ctx.fill();
      return;
    }
    var c = ease('cb:' + n.id, on ? 1 : 0, dt), bx = x + 0.5, by = y + (h - 20) / 2 + 0.5;
    rr(bx, by, 19, 19, 5); ctx.fillStyle = P.card; ctx.fill(); ctx.strokeStyle = on ? P.acc : P.mut; ctx.lineWidth = 1.5; ctx.stroke();
    if (c > 0.001) {
      ctx.globalAlpha = c; rr(bx, by, 19, 19, 5); ctx.fillStyle = P.acc; ctx.fill();
      ctx.beginPath(); ctx.moveTo(bx + 4.5, by + 10); ctx.lineTo(bx + 8, by + 13.5); ctx.lineTo(bx + 4.5 + 10 * c, by + 13.5 - 8 * c); ctx.strokeStyle = '#141312'; ctx.lineWidth = 2.2; ctx.stroke(); ctx.globalAlpha = 1;
    }
    ctx.fillStyle = P.fg; ctx.font = font(14, 500); ctx.fillText(n.label, x + 30, y + h / 2);
  }
  function drawSelect(r, n, P, dt) {
    var g = selGeom(r, n), ci = Math.max(0, n.options.indexOf(st.choice[n.id])), rows = selRows(n, r.w), i;
    if (n.label) { ctx.textBaseline = 'top'; ctx.fillStyle = P.fg; ctx.font = font(13, 500); ctx.fillText(n.label, r.x, r.y + 2); }
    for (i = 0; i < rows; i++) { rr(r.x + 0.5, g[0].y + i * 40 + 0.5, r.w - 1, 35, 10); ctx.fillStyle = P.card; ctx.fill(); ctx.strokeStyle = P.line; ctx.lineWidth = 1; ctx.stroke(); }
    var sx = ease('sx:' + n.id, g[ci].x, dt, 0.3), sy = ease('sy:' + n.id, g[ci].y, dt, 0.3), swp = ease('sw:' + n.id, g[ci].w, dt, 0.3);
    rr(sx + 3, sy + 3, Math.max(12, swp - 6), 30, 8); ctx.fillStyle = P.acc; ctx.fill();
    ctx.font = font(13, 600); ctx.textBaseline = 'middle';
    for (i = 0; i < g.length; i++) {
      var o = n.options[i], ow = ctx.measureText(o).width;
      ctx.save(); ctx.beginPath(); ctx.rect(g[i].x + 4, g[i].y, g[i].w - 8, g[i].h); ctx.clip();
      ctx.fillStyle = i === ci ? '#141312' : P.fg; ctx.fillText(o, g[i].x + Math.max(8, (g[i].w - ow) / 2), g[i].y + 18);
      ctx.restore();
    }
  }
  function drawTextarea(r, n, path, P) {
    var b = taBox(r, n), foc = st.focus === path, v = st.fields[n.id], empty = v == null || v === '';
    if (n.label) { ctx.textBaseline = 'top'; ctx.fillStyle = P.fg; ctx.font = font(13, 600); ctx.fillText(n.label, r.x, r.y + 2); }
    rr(b.x + 0.5, b.y + 0.5, b.w - 1, b.h - 1, 10); ctx.fillStyle = P.card; ctx.fill(); ctx.strokeStyle = foc ? P.acc : P.line; ctx.lineWidth = foc ? 2 : 1; ctx.stroke();
    if (!foc) {
      ctx.save(); ctx.beginPath(); ctx.rect(b.x + 8, b.y + 4, Math.max(0, b.w - 16), b.h - 8); ctx.clip();
      ctx.font = font(16, 400); ctx.textBaseline = 'top'; ctx.fillStyle = empty ? P.mut : P.fg;
      drawTextWrap(ctx, empty ? (n.placeholder || '') : String(v), b.x + 13, b.y + 11, Math.max(10, b.w - 26), 22);
      ctx.restore();
    }
    ctx.fillStyle = P.mut; ctx.font = font(10, 600, true); ctx.textBaseline = 'alphabetic'; ctx.fillText('\u2318\u21b5', b.x + b.w - 26, b.y + b.h - 8);
  }
  function drawBar(r, n, path, P, dt) {
    var top = r.y + (n.label ? 20 : 0), its = n.items, rh = its.length ? (r.h - (top - r.y)) / its.length : 0, gmax = 0, i;
    if (n.label) { ctx.textBaseline = 'top'; ctx.fillStyle = P.mut; ctx.font = font(12, 600); ctx.fillText(n.label, r.x, r.y); }
    for (i = 0; i < its.length; i++) gmax = Math.max(gmax, its[i].value);
    var labW = Math.min(140, r.w * 0.3), valW = 58, tx = r.x + labW + 8, tw = Math.max(10, r.w - labW - valW - 16);
    ctx.textBaseline = 'middle';
    for (i = 0; i < its.length; i++) {
      var it = its[i], m = it.max || gmax || 1, f = clampN(it.value / m, 0, 1), k = ease('bar:' + path + ':' + i, f, dt, 0.001, 0), cy = top + i * rh + rh / 2;
      ctx.save(); ctx.beginPath(); ctx.rect(r.x, cy - rh / 2, labW, rh); ctx.clip(); ctx.fillStyle = P.fg; ctx.font = font(12.5, 500); ctx.fillText(it.label, r.x, cy); ctx.restore();
      rr(tx, cy - 5, tw, 10, 5); ctx.fillStyle = P.track; ctx.fill();
      if (k > 0) { rr(tx, cy - 5, Math.max(6, tw * k), 10, 5); ctx.fillStyle = toneC(it.tone, P); ctx.fill(); }
      var vs = fmtCell(it.value); ctx.font = font(12, 600, true); ctx.fillStyle = P.mut; ctx.fillText(vs, r.x + r.w - ctx.measureText(vs).width, cy);
    }
  }
  function drawProgress(r, n, path, P, dt) {
    var pm = (typeof n.max === 'number' && n.max > 0) ? n.max : 100, pv = rxNum(n, n.value), f = clampN(pv / pm, 0, 1), k = ease('pg:' + path, f, dt, 0.001, 0), ty = r.y + (n.label ? 22 : 1);
    if (n.label) {
      ctx.textBaseline = 'top'; ctx.fillStyle = P.fg; ctx.font = font(13, 500); ctx.fillText(n.label, r.x, r.y + 1);
      var pc = Math.round(f * 100) + '%'; ctx.font = font(12.5, 500); ctx.fillStyle = P.mut; ctx.fillText(pc, r.x + r.w - ctx.measureText(pc).width, r.y + 1);
    }
    rr(r.x, ty, r.w, 8, 4); ctx.fillStyle = P.track; ctx.fill();
    if (k > 0) { rr(r.x, ty, Math.max(8, r.w * k), 8, 4); ctx.fillStyle = toneC(n.tone, P); ctx.fill(); }
  }
  function drawBadge(r, n, P) {
    var bt = rxStr(n, n.text); ctx.font = font(11.5, 700); var c = toneC(n.tone, P), bw = Math.min(r.w, ctx.measureText(bt).width + 20);
    var isMut = n.tone === 'mut';
    rr(r.x, r.y + 1, bw, 22, 11); ctx.fillStyle = isMut ? P.track : c; ctx.fill();
    ctx.fillStyle = isMut ? P.fg : (n.tone === 'bad' ? '#ffffff' : '#141312');
    ctx.textBaseline = 'middle'; ctx.fillText(bt, r.x + 10, r.y + 12);
  }
  var KW_BASE = 'const let var function return if else for while do break continue new class extends ' + 'IMPORT EXPORT'.toLowerCase() + ' from default async await try catch finally throw typeof instanceof in of this null undefined true false switch case yield delete void';
  var KW = { js: KW_BASE, ts: KW_BASE + ' interface type enum implements public private protected readonly as declare namespace keyof any number string boolean never unknown satisfies',
    rust: 'fn let mut pub struct enum impl trait use mod crate self Self super match if else loop while for in return break continue as ref move where async await dyn const static unsafe type true false Some None Ok Err', json: 'true false null', text: '', diff: '' };
  var KWS = {};
  function kwFor(lang) { if (!KWS[lang]) { KWS[lang] = {}; String(KW[lang] || '').split(' ').forEach(function (k) { if (k) KWS[lang][k] = 1; }); } return KWS[lang]; }
  function codeLine(line, lang) {
    if (lang === 'diff') { var c0 = line.charAt(0); return [[line, line.slice(0, 2) === '@@' ? 'hunk' : line.slice(0, 3) === '+++' || line.slice(0, 3) === '---' ? 'meta' : c0 === '+' ? 'add' : c0 === '-' ? 'del' : 'fg']]; }
    if (lang === 'text' || !lang) return [[line, 'fg']];
    var re = /(\/\/.*$|\/\*.*?\*\/)|("(?:[^"\\]|\\.)*"?|'(?:[^'\\]|\\.)*'|`(?:[^`\\]|\\.)*`?)|(\b\d[\w.]*)|([A-Za-z_$][\w$]*)|(\s+|.)/g, out = [], m, ks = kwFor(lang);
    while ((m = re.exec(line))) {
      if (m[1]) out.push([m[1], 'com']);
      else if (m[2]) out.push([m[2], lang === 'json' && /^\s*:/.test(line.slice(re.lastIndex)) ? 'key' : 'str']);
      else if (m[3]) out.push([m[3], 'num']);
      else if (m[4]) out.push([m[4], ks[m[4]] ? 'kw' : /^[A-Z]/.test(m[4]) && lang !== 'json' ? 'type' : 'fg']);
      else out.push([m[5], 'fg']);
      if (!m[0]) re.lastIndex++;
    }
    return out;
  }
  function codeColor(k, P) { return k === 'kw' ? P.acc : k === 'str' ? P.good : k === 'num' ? P.warn : k === 'com' ? P.mut : k === 'key' || k === 'type' || k === 'hunk' ? P.blue : k === 'add' ? P.good : k === 'del' ? P.bad : k === 'meta' ? P.mut : P.fg; }
  function codeTokens(path, n) {
    var c = st.codeTok[path];
    if (!c || c.src !== n.code || c.lang !== n.lang) c = st.codeTok[path] = { src: n.code, lang: n.lang, lines: n.code.split('\n').map(function (l) { return codeLine(l, n.lang); }) };
    return c.lines;
  }
  function drawCode(r, n, path, P) {
    var b = codeBox(r, n), lines = codeTokens(path, n), cb = copyBox(r, n), i, j;
    if (n.label) { ctx.textBaseline = 'top'; ctx.fillStyle = P.mut; ctx.font = font(12, 600); ctx.fillText(n.label + ' \u00b7 ' + n.lang, r.x, r.y); }
    rr(b.x + 0.5, b.y + 0.5, b.w - 1, b.h - 1, 10); ctx.fillStyle = P.card; ctx.fill(); ctx.strokeStyle = P.line; ctx.lineWidth = 1; ctx.stroke();
    ctx.save(); rr(b.x, b.y, b.w, b.h, 10); ctx.clip();
    ctx.font = font(12.5, 400, true); ctx.textBaseline = 'middle';
    var max = Math.min(lines.length, Math.ceil((b.h - 10) / 18));
    for (i = 0; i < max; i++) {
      var ly = b.y + 10 + i * 18, tk = lines[i], x = b.x + 12;
      if (n.lang === 'diff' && (tk[0][1] === 'add' || tk[0][1] === 'del')) { ctx.globalAlpha = 0.1; ctx.fillStyle = codeColor(tk[0][1], P); ctx.fillRect(b.x, ly, b.w, 18); ctx.globalAlpha = 1; }
      for (j = 0; j < tk.length; j++) { ctx.fillStyle = codeColor(tk[j][1], P); ctx.fillText(tk[j][0], x, ly + 9); x += ctx.measureText(tk[j][0]).width; if (x > b.x + b.w) break; }
    }
    ctx.restore();
    var done = st.copyT[path] && performance.now() - st.copyT[path] < 1500, lb = done ? '\u2713 copied' : 'copy';
    rr(cb.x, cb.y, cb.w, cb.h, 6); ctx.fillStyle = P.track; ctx.fill();
    ctx.font = font(11, 650); ctx.fillStyle = done ? P.good : P.fg; ctx.textBaseline = 'middle'; ctx.fillText(lb, cb.x + (cb.w - ctx.measureText(lb).width) / 2, cb.y + cb.h / 2);
  }
  function copyCode(n, path) {
    var s = n.code, ok = false, nav = W.navigator;
    try { if (nav && nav.clipboard && nav.clipboard.writeText) { var pr = nav.clipboard.writeText(s); if (pr && pr.catch) pr.catch(function () { /* blocked */ }); ok = true; } } catch (e) { ok = false; }
    if (!ok && D.createElement && D.body && D.execCommand) {
      try { var ta = D.createElement('textarea'); ta.value = s; ta.style.position = 'fixed'; ta.style.opacity = '0'; BODY.appendChild(ta); if (ta.select) ta.select(); ok = !!D.execCommand('copy'); D.body.removeChild(ta); } catch (e2) { ok = false; }
    }
    st.copied.push({ path: path, chars: s.length, ok: ok });
    st.copyT[path] = performance.now();
    st.toast = ok ? '\u2713 copied ' + s.split('\n').length + ' lines' : 'copy blocked by host'; st.toastT = performance.now();
    wake();
    return ok;
  }
  function drawKV(r, n, P) {
    var L = kvLayout(n, r.w), i;
    ctx.textBaseline = 'middle';
    for (i = 0; i < n.items.length; i++) {
      var it = n.items[i], p = L.items[i], x = r.x + p.x, cy = r.y + p.y + 11;
      ctx.font = font(11, 650); ctx.fillStyle = P.mut; ctx.fillText(String(it.k).toUpperCase(), x, cy);
      ctx.font = font(13, 500, true); ctx.fillStyle = it.tone ? toneC(it.tone, P) : P.fg; ctx.fillText(it.v, x + p.kw + 8, cy);
    }
  }
  // local interactions (zero round-trips); events fire only when the node has an event config
  function flipCtl(n) {
    var v = !st.bools[n.id]; st.bools[n.id] = v;
    modelContext(n.type);
    if (n.event) fire(n, n.type, v, 'cosmic: ' + n.label + ' (' + n.id + ') ' + (n.type === 'toggle' ? (v ? 'on' : 'off') : (v ? 'checked' : 'unchecked')));
    mirror(); wake();
  }
  function chooseCtl(n, opt) {
    if (n.options.indexOf(opt) < 0 || st.choice[n.id] === opt) return false;
    st.choice[n.id] = opt;
    if (n.sortTable) setSortBy(n.sortTable, opt);
    modelContext('select');
    if (n.event) fire(n, 'select', opt, 'cosmic: ' + (n.label || n.id) + ' (' + n.id + ') = ' + JSON.stringify(opt));
    mirror(); wake();
    return true;
  }
  function switchTab(n, id) {
    var tb = null; for (var i = 0; i < n.tabs.length; i++) if (n.tabs[i].id === id) tb = n.tabs[i];
    if (!tb || activeTab(n).id === id) return false;
    if (promo && promo.path) commitField(false);
    st.tabs[n.id] = id;
    relayout();
    modelContext('tabs');
    if (n.event) fire(n, 'tabs', id, 'cosmic: ' + n.id + ' tab \u2192 ' + tb.label + ' (' + id + ')');
    return true;
  }
  function findTabs(id) { var f = null; (function walk(n) { if (!n || f) return; if (n.type === 'tabs' && n.id === id) f = n; (n.children || []).forEach(walk); if (n.type === 'tabs') n.tabs.forEach(function (t) { walk(t.child); }); })(st.spec); return f; }
  function tablePath(n) { for (var k in specs) if (specs[k] === n) return k; for (var j in st.tables) if (st.tables[j].n === n) return j; return 'tbl:' + n.id; }
  function setFilter(tid, q) {
    q = q == null ? '' : String(q);
    if ((st.filters[tid] || '') === q) return false;
    st.filters[tid] = q;
    for (var k in st.tables) if (st.tables[k].n.id === tid) { st.tables[k].order = null; st.tables[k].scroll = 0; }
    modelContext('filter');
    mirror(); wake();
    return true;
  }
  function submitCtl(n) {
    if (promo && promo.path) commitField(false);
    var values = collect(n.submit);
    st.submits.push({ id: n.id, values: values });
    fire(n, 'submit', values, JSON.stringify({ cosmic: 'submit', id: n.id, label: n.label, values: values }));
    return values;
  }

  // -------- field: canvas-painted box → real native <input> on focus (16px: no iOS zoom) --------
  function fieldBox(r, n) { return { x: r.x, y: r.y + (n.label ? 20 : 0), w: r.w, h: 44 }; }
  function drawField(r, n, path, P) {
    var b = fieldBox(r, n), foc = st.focus === path, v = st.fields[n.id], empty = v == null || v === '';
    if (n.label) { ctx.textBaseline = 'top'; ctx.fillStyle = P.fg; ctx.font = font(13, 600); ctx.fillText(n.label, r.x, r.y + 2); }
    rr(b.x + 0.5, b.y + 0.5, b.w - 1, b.h - 1, 10); ctx.fillStyle = P.card; ctx.fill(); ctx.strokeStyle = foc ? P.acc : P.line; ctx.lineWidth = foc ? 2 : 1; ctx.stroke();
    if (!foc) {
      ctx.save(); ctx.beginPath(); ctx.rect(b.x + 12, b.y, Math.max(0, b.w - 48), b.h); ctx.clip();
      ctx.font = font(16, 400); ctx.textBaseline = 'middle'; ctx.fillStyle = empty ? P.mut : P.fg;
      ctx.fillText(empty ? (n.placeholder || '') : String(v), b.x + 13, b.y + b.h / 2);
      ctx.restore();
    }
    ctx.fillStyle = foc ? P.acc : P.mut; ctx.font = font(13, 600, true); ctx.textBaseline = 'middle'; ctx.fillText('\u21b5', b.x + b.w - 26, b.y + b.h / 2);
  }
  function placeField() {
    if (!promo || !promo.path || !lay) return;
    var r = lay.byId && lay.byId[promo.path], n = specs[promo.path];
    if (!r || !n || (n.type !== 'field' && n.type !== 'textarea')) { commitField(false); return; }
    var b = n.type === 'textarea' ? taBox(r, n) : fieldBox(r, n), s = promo.el.style, P = pal();
    s.left = (b.x + 2) + 'px'; s.top = (b.y + 2) + 'px'; s.width = Math.max(0, b.w - 4) + 'px'; s.height = (b.h - 4) + 'px';
    s.color = P.fg; s.caretColor = P.acc; if (s.setProperty) s.setProperty('--cf-mut', P.mut);
  }
  function promoEl(kind) {
    if (promoEls[kind]) return promoEls[kind];
    var el = kind === 'textarea' ? D.createElement('textarea') : D.createElement('input');
    el.className = kind === 'textarea' ? 'cf cta' : 'cf';
    if (el.setAttribute) { el.setAttribute('autocomplete', 'off'); if (kind === 'input') el.setAttribute('enterkeyhint', 'send'); }
    el.addEventListener('input', function () {
      if (!promo || !promo.path || promo.el !== el) return;
      st.fields[promo.n.id] = el.value;
      if (promo.n.filterTable) setFilter(promo.n.filterTable, el.value); // local binding: filter on every keystroke
      mirror();
    });
    el.addEventListener('keydown', function (e) {
      if (!promo || promo.el !== el) return;
      if (e.key === 'Escape') commitField(false);
      else if (e.key === 'Enter' && (kind === 'input' || e.metaKey || e.ctrlKey)) { if (e.preventDefault) e.preventDefault(); commitField(true); }
    });
    el.addEventListener('blur', function () { if (promo && promo.el === el) commitField(false); });
    BODY.appendChild(el);
    return (promoEls[kind] = el);
  }
  function promote(h) {
    if (!D.createElement || !D.body) return false;
    var n = h.n, ta = n.type === 'textarea', el = promoEl(ta ? 'textarea' : 'input');
    if (promo && promo.path && promo.el !== el) commitField(false);
    promo = promo || { el: el, path: null, n: null };
    promo.el = el; promo.path = h.path; promo.n = n;
    if (!ta) el.type = n.input || 'text';
    el.value = st.fields[n.id] == null ? '' : String(st.fields[n.id]);
    el.placeholder = n.placeholder || '';
    if (el.setAttribute) el.setAttribute('aria-label', n.ariaLabel || n.label || n.placeholder || n.id);
    st.focus = h.path;
    placeField();
    el.style.display = 'block';
    try { el.focus({ preventScroll: true }); } catch (e) { if (el.focus) el.focus(); }
    wake();
    return true;
  }
  function commitField(submit) {
    if (!promo || !promo.path) return;
    var n = promo.n, v = promo.el.value == null ? '' : String(promo.el.value);
    st.fields[n.id] = v;
    promo.path = null; st.focus = null;
    promo.el.style.display = 'none';
    if (promo.el.blur && D.activeElement === promo.el) promo.el.blur();
    if (n.filterTable) setFilter(n.filterTable, v);
    if (submit) fire(n, n.type, v, 'cosmic: ' + (n.label || n.id) + ' (' + n.id + ') = ' + JSON.stringify(v));
    mirror(); wake();
  }

  // -------- table: canvas-painted, virtualized (only visible rows paint), click headers to sort --------
  function tableState(path, n) { var t = st.tables[path]; if (!t || t.n !== n) t = st.tables[path] = { n: n, scroll: 0, col: -1, dir: 1, order: null, first: 0, last: 0 }; return t; }
  function tableBox(r, n) { var top = r.y + (n.label ? 20 : 0); return { x: r.x, y: top, w: r.w, h: r.h - (top - r.y) }; }
  function tableMax(t, b) { return Math.max(0, tableOrder(t).length * ROW_H - (b.h - HEAD_H)); }
  function rowMatches(row, q) { for (var c = 0; c < row.length; c++) { var v = row[c]; if (String(v).toLowerCase().indexOf(q) >= 0 || (typeof v === 'number' && fmtCell(v).toLowerCase().indexOf(q) >= 0)) return true; } return false; }
  function tableOrder(t) {
    var q = String(st.filters[t.n.id] || '').trim().toLowerCase();
    if (t.order && t.fq === q) return t.order;
    t.fq = q;
    var n = t.n, o = [], i;
    for (i = 0; i < n.rows.length; i++) if (!q || rowMatches(n.rows[i], q)) o.push(i);
    if (t.col >= 0) {
      var c = t.col, d = t.dir;
      o.sort(function (a, b) {
        var x = n.rows[a][c], y = n.rows[b][c];
        var r = typeof x === 'number' && typeof y === 'number' ? x - y : typeof x === 'number' ? -1 : typeof y === 'number' ? 1 : String(x).localeCompare(String(y), undefined, { numeric: true, sensitivity: 'base' });
        return r ? r * d : a - b;
      });
    }
    return (t.order = o);
  }
  function sortTable(path, c) {
    var t = st.tables[path]; if (!t || t.n.sortable === false || c < 0 || c >= t.n.columns.length) return;
    if (t.col === c) t.dir = -t.dir; else { t.col = c; t.dir = 1; }
    t.order = null; t.scroll = 0;
    st.toast = 'sorted by ' + t.n.columns[c] + (t.dir > 0 ? ' \u25b2' : ' \u25bc'); st.toastT = performance.now();
    wake();
  }
  function fitCell(s, maxW) {
    if (ctx.measureText(s).width <= maxW) return s;
    var lo = 0, hi = s.length;
    while (lo < hi) {
      var mid = (lo + hi + 1) >> 1;
      if (ctx.measureText(s.slice(0, mid) + '\u2026').width <= maxW) lo = mid; else hi = mid - 1;
    }
    return lo > 0 ? s.slice(0, lo) + '\u2026' : '\u2026';
  }
  function tableColWidths(n, totalW) {
    var cols = n.columns, nc = cols.length, minWs = [], sum = 0, i, r;
    for (i = 0; i < nc; i++) {
      ctx.font = font(11, 700);
      var mx = ctx.measureText(String(cols[i]).toUpperCase() + ' \u25b2').width + 20;
      ctx.font = font(13, 400);
      for (r = 0; r < Math.min(n.rows.length, 40); r++) {
        var tw = ctx.measureText(fmtCell(n.rows[r][i])).width + 20;
        if (tw > mx) mx = tw;
      }
      var w = Math.max(56, Math.min(320, Math.ceil(mx)));
      minWs.push(w); sum += w;
    }
    var avail = Math.floor(totalW);
    var needW = Math.max(avail, sum);
    var out = [], used = 0;
    for (i = 0; i < nc; i++) {
      var cw = i === nc - 1 ? Math.max(56, needW - used) : Math.max(56, Math.floor((minWs[i] / sum) * needW));
      out.push(cw); used += cw;
    }
    return { widths: out, total: used };
  }
  function drawTable(r, n, path, P) {
    var t = tableState(path, n), b = tableBox(r, n), cols = n.columns, nc = cols.length, ord = tableOrder(t), c, ri;
    var cwInfo = tableColWidths(n, b.w), widths = cwInfo.widths, maxX = Math.max(0, cwInfo.total - b.w);
    t.scrollX = clampN(t.scrollX || 0, 0, maxX);
    if (n.label) { ctx.textBaseline = 'top'; ctx.fillStyle = P.mut; ctx.font = font(12, 600); ctx.fillText(n.label + (t.fq ? ' \u00b7 ' + ord.length + ' / ' + n.rows.length : ''), r.x, r.y); }
    rr(b.x, b.y, b.w, b.h, 12); ctx.fillStyle = P.card; ctx.fill(); ctx.strokeStyle = P.line; ctx.lineWidth = 1; ctx.stroke();
    ctx.save(); rr(b.x, b.y, b.w, b.h, 12); ctx.clip();
    ctx.fillStyle = P.card; ctx.fillRect(b.x, b.y, b.w, HEAD_H);
    var bodyY = b.y + HEAD_H, bodyH = b.h - HEAD_H - (maxX > 0 ? 8 : 0), max = tableMax(t, b);
    t.scroll = clampN(t.scroll, 0, max);
    var first = Math.floor(t.scroll / ROW_H), last = Math.min(ord.length, Math.ceil((t.scroll + bodyH) / ROW_H));
    t.first = first; t.last = last;
    for (ri = first; ri < last; ri++) if (ri > first) { ctx.fillStyle = P.line; ctx.globalAlpha = 0.45; ctx.fillRect(b.x, bodyY + ri * ROW_H - t.scroll, b.w, 1); ctx.globalAlpha = 1; }
    ctx.textBaseline = 'middle';
    var curX = b.x - t.scrollX;
    for (c = 0; c < nc; c++) {
      var cw = widths[c], cx = curX; curX += cw;
      if (cx + cw < b.x || cx > b.x + b.w) continue;
      var colNum = n.rows.length > 0 && n.rows.every(function (row) {
        var cell = row[c];
        if (typeof cell === 'number') return true;
        var str = String(cell == null ? '' : cell).trim();
        return str.length > 0 && /^[+-]?\d/.test(str);
      });
      ctx.save(); ctx.beginPath(); ctx.rect(Math.max(b.x, cx + 6), b.y, Math.max(0, cw - 12), b.h); ctx.clip();
      ctx.font = font(12.5, 600); ctx.fillStyle = P.fg;
      var hTxt = String(cols[c]) + (t.col === c ? (t.dir > 0 ? ' \u25b2' : ' \u25bc') : '');
      var hFit = fitCell(hTxt, Math.max(24, cw - 16));
      ctx.fillText(hFit, colNum ? cx + cw - 10 - ctx.measureText(hFit).width : cx + 8, b.y + HEAD_H / 2);
      ctx.beginPath(); ctx.rect(Math.max(b.x, cx + 6), bodyY, Math.max(0, cw - 12), bodyH); ctx.clip();
      for (ri = first; ri < last; ri++) {
        var v = n.rows[ord[ri]][c], sv = fmtCell(v), ry = bodyY + ri * ROW_H - t.scroll + ROW_H / 2;
        ctx.font = font(13, 400); ctx.fillStyle = P.fg;
        var fitted = fitCell(sv, Math.max(24, cw - 16));
        ctx.fillText(fitted, colNum ? cx + cw - 10 - ctx.measureText(fitted).width : cx + 8, ry);
      }
      ctx.restore();
    }
    ctx.fillStyle = P.line; ctx.fillRect(b.x, bodyY - 1, b.w, 1);
    if (!ord.length) { ctx.fillStyle = P.mut; ctx.font = font(13, 400); ctx.fillText(t.fq ? 'no rows match \u201c' + t.fq + '\u201d' : 'no rows', b.x + 12, bodyY + 18); }
    if (max > 0) {
      var th = Math.max(24, bodyH * bodyH / (ord.length * ROW_H)), ty = bodyY + (bodyH - th) * (t.scroll / max);
      rr(b.x + b.w - 7, ty + 3, 4, th - 6, 2); ctx.fillStyle = P.mut; ctx.globalAlpha = 0.55; ctx.fill(); ctx.globalAlpha = 1;
    }
    if (maxX > 0) {
      var tw = Math.max(28, b.w * (b.w / cwInfo.total)), tx = b.x + (b.w - tw) * (t.scrollX / maxX);
      rr(tx + 3, b.y + b.h - 6, tw - 6, 4, 2); ctx.fillStyle = P.mut; ctx.globalAlpha = 0.55; ctx.fill(); ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  // -------- scene3d: zero-dep WebGL2 viewport pinned over its solveLayout() rect (Canvas2D fallback) --------
  var PT_VS = ['#version 300 es', 'precision highp float;', 'layout(location=0) in vec4 a;', 'uniform mat4 uM; uniform float uT; uniform int uMode; uniform float uPx;', 'out vec3 vC; out float vA;',
    'void main(){', '  vec3 p = a.xyz; float s = a.w; vec3 acc = vec3(0.953,0.502,0.125); vec3 col = acc;',
    '  if (uMode==0) { float r = length(p.xz); float g = uT*(0.25+0.6/(0.3+r*3.0)); float c = cos(g), sn = sin(g); p.xz = mat2(c,-sn,sn,c)*p.xz;',
    '    col = mix(vec3(1.0,0.88,0.66), acc, clamp(r*1.5,0.0,1.0)); col = mix(col, vec3(0.6,0.7,1.0), step(0.9,s)*0.7); }',
    '  else if (uMode==1) { float h = 0.18*sin(p.x*4.0+uT*0.9)*cos(p.z*3.5-uT*0.6) + 0.07*sin(p.x*11.0-uT*1.7+p.z*7.0) + 0.04*sin(length(p.xz)*14.0-uT*2.0); p.y = h;',
    '    col = mix(vec3(0.22,0.19,0.17), acc, clamp(h*2.6+0.5,0.0,1.0)); col = mix(col, vec3(1.0,0.94,0.82), smoothstep(0.18,0.28,h)); }',
    '  else { col = mix(acc, vec3(1.0,0.86,0.62), s); }',
    '  vec4 q = uM*vec4(p,1.0); gl_Position = q;',
    '  float base = uMode==1 ? 2.4 : uMode==2 ? 6.0 : (1.0+s*1.8);',
    '  gl_PointSize = clamp(uPx*base/max(0.3,q.w), 1.0, 28.0); vC = col; vA = uMode==0 ? 0.35+0.65*s : 1.0;', '}'].join('\n');
  var PT_FS = ['#version 300 es', 'precision mediump float;', 'in vec3 vC; in float vA; uniform int uAdd; out vec4 o;',
    'void main(){ vec2 d = gl_PointCoord-0.5; float r = dot(d,d); if (r>0.25) discard;',
    '  if (uAdd==1) o = vec4(vC*vA*(1.0-r*3.4), 1.0); else o = vec4(vC*(1.0-r*1.2), 1.0); }'].join('\n');
  var SDF_VS = ['#version 300 es', 'void main(){ vec2 p = vec2(float((gl_VertexID<<1)&2), float(gl_VertexID&2)); gl_Position = vec4(p*2.0-1.0, 0.0, 1.0); }'].join('\n');
  var SDF_FS = ['#version 300 es', 'precision highp float;', 'uniform vec2 uR; uniform float uT; uniform vec3 uEye; uniform vec3 uBg; out vec4 o;',
    'float smin(float a, float b, float k){ float h = clamp(0.5+0.5*(b-a)/k, 0.0, 1.0); return mix(b,a,h)-k*h*(1.0-h); }',
    'float obj(vec3 p){ float s = length(p-vec3(0.55*sin(uT), 0.22*sin(uT*1.3), 0.15*cos(uT*0.7)))-0.42;',
    '  vec3 q = p; float c = cos(uT*0.5), sn = sin(uT*0.5); q.xy = mat2(c,-sn,sn,c)*q.xy; float t = length(vec2(length(q.xz)-0.7, q.y))-0.17;',
    '  return smin(s, t, 0.3); }',
    'float map(vec3 p){ return min(obj(p), p.y+0.95); }',
    'vec3 nrm(vec3 p){ vec2 e = vec2(0.0015, 0.0); return normalize(vec3(map(p+e.xyy)-map(p-e.xyy), map(p+e.yxy)-map(p-e.yxy), map(p+e.yyx)-map(p-e.yyx))); }',
    'void main(){', '  vec2 uv = (gl_FragCoord.xy*2.0-uR)/uR.y;',
    '  vec3 ro = uEye, ww = normalize(-ro), uu = normalize(cross(ww, vec3(0.0,1.0,0.0))), vv = cross(uu, ww), rd = normalize(uv.x*uu+uv.y*vv+1.7*ww);',
    '  float t = 0.0; bool hit = false;', '  for (int i = 0; i < 100; i++) { float d = map(ro+rd*t); if (d < 0.001) { hit = true; break; } t += d; if (t > 24.0) break; }',
    '  vec3 col = uBg;',
    '  if (hit) { vec3 p = ro+rd*t, n = nrm(p), l = normalize(vec3(0.6,0.85,0.4)); float dif = clamp(dot(n,l), 0.0, 1.0);',
    '    float sh = 1.0; float k = 0.02; for (int j = 0; j < 32; j++) { float h = map(p+n*0.01+l*k); sh = min(sh, 10.0*h/k); k += clamp(h, 0.02, 0.2); if (h < 0.001 || k > 4.0) break; } sh = clamp(sh, 0.0, 1.0);',
    '    float rim = pow(1.0-clamp(dot(n,-rd), 0.0, 1.0), 3.0); bool floor_ = p.y < -0.94;',
    '    vec3 base = floor_ ? mix(uBg*1.7+0.03, uBg*1.2, step(0.0, sin(p.x*3.0)*sin(p.z*3.0))) : vec3(0.953,0.502,0.125);',
    '    col = base*(0.16+0.84*dif*sh) + (floor_ ? vec3(0.0) : rim*vec3(1.0,0.86,0.62)*0.55); col = mix(col, uBg, 1.0-exp(-0.012*t*t)); }',
    '  o = vec4(pow(col, vec3(0.92)), 1.0);', '}'].join('\n');
  function m4persp(f, a, nr, fr) { var t = 1 / Math.tan(f / 2); return [t / a, 0, 0, 0, 0, t, 0, 0, 0, 0, (fr + nr) / (nr - fr), -1, 0, 0, 2 * fr * nr / (nr - fr), 0]; }
  function m4look(e, c) {
    var zx = e[0] - c[0], zy = e[1] - c[1], zz = e[2] - c[2], zl = Math.sqrt(zx * zx + zy * zy + zz * zz) || 1; zx /= zl; zy /= zl; zz /= zl;
    var xx = zz, xy = 0, xz = -zx, xl = Math.sqrt(xx * xx + xz * xz) || 1; xx /= xl; xz /= xl; // up = +Y
    var yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
    return [xx, yx, zx, 0, xy, yy, zy, 0, xz, yz, zz, 0, -(xx * e[0] + xy * e[1] + xz * e[2]), -(yx * e[0] + yy * e[1] + yz * e[2]), -(zx * e[0] + zy * e[1] + zz * e[2]), 1];
  }
  function m4mul(a, b) { var o = new Array(16), i, j, k, sm; for (i = 0; i < 4; i++) for (j = 0; j < 4; j++) { sm = 0; for (k = 0; k < 4; k++) sm += a[k * 4 + j] * b[i * 4 + k]; o[i * 4 + j] = sm; } return o; }
  function sceneEye(s) { var cp = Math.cos(s.pitch); return [s.dist * cp * Math.sin(s.yaw), s.dist * Math.sin(s.pitch), s.dist * cp * Math.cos(s.yaw)]; }
  function sceneMatrix(s, aspect) { return m4mul(m4persp(0.9, aspect || 1, 0.05, 60), m4look(sceneEye(s), [0, 0, 0])); }
  function gauss() { return (Math.random() + Math.random() + Math.random() - 1.5) / 1.5; }
  function scenePoints(n) {
    var N, d, i, k = 0;
    if (n.mode === 'terrain') {
      var G = 150; N = G * G; d = new Float32Array(N * 4);
      for (var gz = 0; gz < G; gz++) for (var gx = 0; gx < G; gx++) { d[k++] = gx / (G - 1) * 2 - 1; d[k++] = 0; d[k++] = gz / (G - 1) * 2 - 1; d[k++] = Math.random(); }
      return { n: N, d: d };
    }
    if (n.mode === 'boids') {
      N = n.count || 320; d = new Float32Array(N * 4);
      var v = new Float32Array(N * 3);
      for (i = 0; i < N; i++) { d[i * 4] = (Math.random() - 0.5) * 1.4; d[i * 4 + 1] = (Math.random() - 0.5) * 1.0; d[i * 4 + 2] = (Math.random() - 0.5) * 1.4; d[i * 4 + 3] = Math.random(); v[i * 3] = (Math.random() - 0.5) * 0.6; v[i * 3 + 1] = (Math.random() - 0.5) * 0.3; v[i * 3 + 2] = (Math.random() - 0.5) * 0.6; }
      return { n: N, d: d, v: v };
    }
    N = n.count || 24000; d = new Float32Array(N * 4);
    for (i = 0; i < N; i++) {
      var core = Math.random() < 0.14, r = core ? Math.abs(gauss()) * 0.18 : 0.06 + Math.pow(Math.random(), 0.75) * 0.95;
      var th = core ? Math.random() * Math.PI * 2 : (i % 3) * Math.PI * 2 / 3 + r * 3.4 + gauss() * 0.32 * (1.1 - r * 0.5);
      d[k++] = Math.cos(th) * r; d[k++] = gauss() * (core ? 0.09 : 0.035 * (1.3 - r)); d[k++] = Math.sin(th) * r; d[k++] = Math.random();
    }
    return { n: N, d: d };
  }
  function boidsStep(b, dt) {
    var N = b.n, p = b.d, v = b.v, i, j;
    dt = Math.min(0.05, dt);
    for (i = 0; i < N; i++) {
      var i4 = i * 4, i3 = i * 3, k = 0, ax = 0, ay = 0, az = 0, cx = 0, cy = 0, cz = 0, sx = 0, sy = 0, sz = 0;
      for (j = 0; j < N; j++) {
        if (j === i) continue;
        var dx = p[j * 4] - p[i4], dy = p[j * 4 + 1] - p[i4 + 1], dz = p[j * 4 + 2] - p[i4 + 2], d2 = dx * dx + dy * dy + dz * dz;
        if (d2 < 0.04) { k++; ax += v[j * 3]; ay += v[j * 3 + 1]; az += v[j * 3 + 2]; cx += dx; cy += dy; cz += dz; if (d2 < 0.006) { var w = 1 / (d2 + 0.0005); sx -= dx * w; sy -= dy * w; sz -= dz * w; } }
      }
      if (k) { v[i3] += (ax / k - v[i3]) * 0.05 + cx / k * 1.2 * dt + sx * 0.0009; v[i3 + 1] += (ay / k - v[i3 + 1]) * 0.05 + cy / k * 1.2 * dt + sy * 0.0009; v[i3 + 2] += (az / k - v[i3 + 2]) * 0.05 + cz / k * 1.2 * dt + sz * 0.0009; }
      var px = p[i4], py = p[i4 + 1], pz = p[i4 + 2], rl = Math.sqrt(px * px + py * py * 2 + pz * pz);
      if (rl > 0.8) { v[i3] -= px * 1.4 * dt; v[i3 + 1] -= py * 2.2 * dt; v[i3 + 2] -= pz * 1.4 * dt; }
      v[i3] += -pz * 0.25 * dt; v[i3 + 2] += px * 0.25 * dt;
      var sp = Math.sqrt(v[i3] * v[i3] + v[i3 + 1] * v[i3 + 1] + v[i3 + 2] * v[i3 + 2]) || 1, cl = clampN(sp, 0.22, 0.55) / sp;
      v[i3] *= cl; v[i3 + 1] *= cl; v[i3 + 2] *= cl;
      p[i4] += v[i3] * dt; p[i4 + 1] += v[i3 + 1] * dt; p[i4 + 2] += v[i3 + 2] * dt;
    }
  }
  function terrainH(x, z, t) { return 0.18 * Math.sin(x * 4 + t * 0.9) * Math.cos(z * 3.5 - t * 0.6) + 0.07 * Math.sin(x * 11 - t * 1.7 + z * 7) + 0.04 * Math.sin(Math.sqrt(x * x + z * z) * 14 - t * 2); }
  function glProg(gl, vs, fs) {
    function sh(type, src) { var o = gl.createShader(type); gl.shaderSource(o, src); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error('shader: ' + gl.getShaderInfoLog(o)); return o; }
    var pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error('link: ' + gl.getProgramInfoLog(pr));
    return pr;
  }
  function glSetup(s) {
    var gl = s.gl, n = s.n, g = { vao: gl.createVertexArray() };
    if (n.mode === 'sdf') {
      g.prog = glProg(gl, SDF_VS, SDF_FS);
      g.u = { R: gl.getUniformLocation(g.prog, 'uR'), T: gl.getUniformLocation(g.prog, 'uT'), Eye: gl.getUniformLocation(g.prog, 'uEye'), Bg: gl.getUniformLocation(g.prog, 'uBg') };
      return g;
    }
    g.prog = glProg(gl, PT_VS, PT_FS);
    g.u = { M: gl.getUniformLocation(g.prog, 'uM'), T: gl.getUniformLocation(g.prog, 'uT'), Mode: gl.getUniformLocation(g.prog, 'uMode'), Px: gl.getUniformLocation(g.prog, 'uPx'), Add: gl.getUniformLocation(g.prog, 'uAdd') };
    gl.bindVertexArray(g.vao);
    g.buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, g.buf);
    gl.bufferData(gl.ARRAY_BUFFER, s.pts.d, n.mode === 'boids' ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);
    return g;
  }
  function sceneBox(r, n) { var top = r.y + (n.label ? 20 : 0); return { x: r.x, y: top, w: r.w, h: r.h - (top - r.y) }; }
  function sceneState(path, n) {
    var s = st.scenes[path];
    if (s && (s.n === n || (s.n.mode === n.mode && s.n.count === n.count))) { s.n = n; return s; }
    if (s) dropScene(s);
    s = st.scenes[path] = { n: n, path: path, yaw: 0.7, pitch: n.mode === 'terrain' ? 0.62 : n.mode === 'sdf' ? 0.32 : 0.42, dist: n.mode === 'terrain' ? 2.3 : n.mode === 'sdf' ? 3.4 : 2.4, t: 0, el: null, gl: null, gpu: null, gpuOk: false, err: null, drag: null, frames: 0 };
    s.pts = n.mode === 'sdf' ? null : scenePoints(n);
    initScene(s);
    return s;
  }
  function orbitStart(s, x, y) { s.drag = { x: x, y: y, yaw: s.yaw, pitch: s.pitch }; }
  function orbitMove(s, x, y) { if (!s.drag) return; s.yaw = s.drag.yaw - (x - s.drag.x) * 0.01; s.pitch = clampN(s.drag.pitch + (y - s.drag.y) * 0.008, -1.2, 1.45); wake(); }
  function initScene(s) {
    if (!D.createElement || !D.body) return;
    var el = D.createElement('canvas'), gl = null;
    try { gl = el.getContext && el.getContext('webgl2', { antialias: true, alpha: false, depth: true, premultipliedAlpha: false, powerPreference: 'high-performance' }); } catch (e) { gl = null; }
    if (!gl) { s.err = 'webgl2 unavailable'; return; }
    s.gl = gl;
    try { s.gpu = glSetup(s); } catch (e) { s.err = String((e && e.message) || e); s.gl = null; s.gpu = null; return; }
    el.className = 'g3';
    if (el.setAttribute) { el.setAttribute('role', 'img'); el.setAttribute('aria-label', (s.n.label ? s.n.label + ' — ' : '') + '3D ' + s.n.mode + ' viewport (drag to orbit)'); }
    el.addEventListener('pointerdown', function (e) { if (el.setPointerCapture) { try { el.setPointerCapture(e.pointerId); } catch (er) { /* synthetic */ } } orbitStart(s, e.clientX, e.clientY); el.style.cursor = 'grabbing'; if (e.preventDefault) e.preventDefault(); });
    el.addEventListener('pointermove', function (e) { orbitMove(s, e.clientX, e.clientY); });
    var end = function () { s.drag = null; el.style.cursor = 'grab'; };
    el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
    el.addEventListener('webglcontextlost', function (e) { if (e.preventDefault) e.preventDefault(); s.gl = null; s.gpu = null; s.gpuOk = false; s.err = 'context lost'; if (el.parentNode) el.parentNode.removeChild(el); s.el = null; wake(); });
    BODY.appendChild(el);
    s.el = el; s.gpuOk = true;
  }
  function dropScene(s) {
    var el = s.el; s.el = null;
    if (s.gl) { var ext = s.gl.getExtension && s.gl.getExtension('WEBGL_lose_context'); s.gl = null; s.gpu = null; if (ext) { try { ext.loseContext(); } catch (e) { /* gone */ } } }
    if (el && el.parentNode) el.parentNode.removeChild(el);
  }
  function placeScenes() {
    var seen = {}, i;
    if (lay) for (i = 0; i < lay.rects.length; i++) {
      var r = lay.rects[i], n = specs[r.id];
      if (!n || n.type !== 'scene3d') continue;
      var s = sceneState(r.id, n), b = sceneBox(r, n);
      seen[r.id] = 1;
      if (s.el) {
        var es = s.el.style, cw = Math.max(1, Math.round(b.w * dpr)), ch = Math.max(1, Math.round(b.h * dpr));
        es.left = b.x + 'px'; es.top = b.y + 'px'; es.width = b.w + 'px'; es.height = b.h + 'px';
        if (s.el.width !== cw) s.el.width = cw;
        if (s.el.height !== ch) s.el.height = ch;
      }
    }
    for (var k in st.scenes) if (!seen[k]) { dropScene(st.scenes[k]); delete st.scenes[k]; }
  }
  function renderGL(s) {
    var gl = s.gl, g = s.gpu, el = s.el, n = s.n, w = el.width, h = el.height, bg = rgb(pal().card);
    gl.viewport(0, 0, w, h);
    gl.clearColor(bg[0], bg[1], bg[2], 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(g.prog);
    if (n.mode === 'sdf') {
      gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
      var e = sceneEye(s);
      gl.uniform2f(g.u.R, w, h); gl.uniform1f(g.u.T, s.t); gl.uniform3f(g.u.Eye, e[0], e[1], e[2]); gl.uniform3f(g.u.Bg, bg[0], bg[1], bg[2]);
      gl.bindVertexArray(g.vao); gl.drawArrays(gl.TRIANGLES, 0, 3);
    } else {
      if (n.mode === 'galaxy') { gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); }
      else { gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); }
      gl.bindVertexArray(g.vao);
      if (n.mode === 'boids') { gl.bindBuffer(gl.ARRAY_BUFFER, g.buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, s.pts.d); }
      gl.uniformMatrix4fv(g.u.M, false, new Float32Array(sceneMatrix(s, w / h)));
      gl.uniform1f(g.u.T, s.t); gl.uniform1i(g.u.Mode, n.mode === 'galaxy' ? 0 : n.mode === 'terrain' ? 1 : 2);
      gl.uniform1f(g.u.Px, h / 300); gl.uniform1i(g.u.Add, n.mode === 'galaxy' ? 1 : 0);
      gl.drawArrays(gl.POINTS, 0, s.pts.n);
    }
    gl.bindVertexArray(null);
    s.frames++;
  }
  function drawScene2D(s, b, P) {
    var n = s.n, M = sceneMatrix(s, b.w / Math.max(1, b.h)), i;
    var proj = function (x, y, z) { var cw = M[3] * x + M[7] * y + M[11] * z + M[15]; if (cw <= 0.05) return null; return [b.x + ((M[0] * x + M[4] * y + M[8] * z + M[12]) / cw * 0.5 + 0.5) * b.w, b.y + (0.5 - (M[1] * x + M[5] * y + M[9] * z + M[13]) / cw * 0.5) * b.h, cw]; };
    rr(b.x, b.y, b.w, b.h, 12); ctx.fillStyle = P.card; ctx.fill(); ctx.strokeStyle = P.line; ctx.lineWidth = 1; ctx.stroke();
    ctx.save(); rr(b.x, b.y, b.w, b.h, 12); ctx.clip(); ctx.fillStyle = P.acc;
    if (n.mode === 'sdf') {
      var c1 = proj(0.55 * Math.sin(s.t), 0.22 * Math.sin(s.t * 1.3), 0.15 * Math.cos(s.t * 0.7));
      for (i = 0; i < 48; i++) { var a = i / 48 * Math.PI * 2, rp = proj(Math.cos(a) * 0.7 * Math.cos(s.t * 0.5), Math.cos(a) * 0.7 * Math.sin(s.t * 0.5), Math.sin(a) * 0.7); if (rp) { ctx.globalAlpha = 0.85; ctx.beginPath(); ctx.arc(rp[0], rp[1], Math.max(2, 0.17 * b.h / rp[2]), 0, Math.PI * 2); ctx.fill(); } }
      if (c1) { var rad = 0.42 * b.h / c1[2] * 1.1, gr = ctx.createRadialGradient ? ctx.createRadialGradient(c1[0] - rad * 0.35, c1[1] - rad * 0.35, rad * 0.1, c1[0], c1[1], rad) : null; if (gr && gr.addColorStop) { gr.addColorStop(0, '#ffd9a8'); gr.addColorStop(1, P.acc); ctx.fillStyle = gr; } ctx.globalAlpha = 1; ctx.beginPath(); ctx.arc(c1[0], c1[1], rad, 0, Math.PI * 2); ctx.fill(); }
    } else if (n.mode === 'terrain') {
      for (var gz = 0; gz < 44; gz++) for (var gx = 0; gx < 44; gx++) { var x = gx / 43 * 2 - 1, z = gz / 43 * 2 - 1, hh = terrainH(x, z, s.t), q = proj(x, hh, z); if (!q) continue; ctx.globalAlpha = clampN(0.25 + hh * 2.6 + 0.4, 0.15, 1); var sz = Math.max(1, 3 / q[2]); ctx.fillRect(q[0] - sz / 2, q[1] - sz / 2, sz, sz); }
    } else {
      var d = s.pts.d, lim = n.mode === 'boids' ? s.pts.n : Math.min(s.pts.n, 3000);
      for (i = 0; i < lim; i++) {
        var px = d[i * 4], py = d[i * 4 + 1], pz = d[i * 4 + 2], sd = d[i * 4 + 3];
        if (n.mode === 'galaxy') { var rr2 = Math.sqrt(px * px + pz * pz), ga = s.t * (0.25 + 0.6 / (0.3 + rr2 * 3)), cg = Math.cos(ga), sg = Math.sin(ga), nx = cg * px - sg * pz; pz = sg * px + cg * pz; px = nx; }
        var pq = proj(px, py, pz); if (!pq) continue;
        ctx.globalAlpha = n.mode === 'boids' ? 0.9 : 0.3 + 0.7 * sd; var ps = Math.max(1, (n.mode === 'boids' ? 5 : 1.4 + sd) / pq[2]); ctx.fillRect(pq[0] - ps / 2, pq[1] - ps / 2, ps, ps);
      }
    }
    ctx.globalAlpha = 1; ctx.restore();
    s.frames++;
  }
  function drawScene(r, n, path, P, dt) {
    var s = sceneState(path, n), b = sceneBox(r, n);
    s.t += dt / 1000 * (n.speed == null ? 1 : n.speed);
    if (!s.drag) s.yaw += dt * 0.00012 * (n.speed == null ? 1 : n.speed);
    if (n.mode === 'boids' && n.speed !== 0) boidsStep(s.pts, dt / 1000 * (n.speed == null ? 1 : n.speed));
    if (n.label) { ctx.textBaseline = 'top'; ctx.fillStyle = P.mut; ctx.font = font(12, 600); ctx.fillText(n.label + ' \u00b7 ' + (s.gl ? 'WebGL2' : 'Canvas2D') + ' \u00b7 drag to orbit', r.x, r.y); }
    if (s.gl && s.el) { rr(b.x, b.y, b.w, b.h, 12); ctx.fillStyle = P.card; ctx.fill(); renderGL(s); }
    else drawScene2D(s, b, P);
  }

  // -------- two-way events: tools/call (cosmic_emit_event or a custom tool) and/or ui/message --------
  function fire(n, kind, value, text) {
    var ev = n.event;
    if (ev && (ev.tool || ev.webhookUrl)) {
      var payload = { id: n.id, kind: kind, value: value === undefined ? null : value, label: n.label == null ? null : n.label };
      var name = ev.tool || 'cosmic_emit_event', args;
      if (name === 'cosmic_emit_event') args = { webhookUrl: ev.webhookUrl, eventType: ev.eventType || 'cosmic.' + kind, payload: payload };
      else { args = {}; var src = ev.args || {}; for (var key in src) args[key] = src[key]; args.id = n.id; args.kind = kind; args.value = payload.value; if (ev.eventType) args.eventType = ev.eventType; }
      var call = { name: name, arguments: args };
      st.calls.push(call);
      rpc('tools/call', call, 12000).then(function (res) {
        var ok = !!res && !res.isError;
        st.results.push({ name: name, ok: ok, result: res });
        st.toast = (ok ? '\u2713 ' : '\u2715 ') + name + (res ? '' : ' (no host reply)'); st.toastT = performance.now();
        wake();
      });
      if (ev.message === false) { st.toast = '\u2192 ' + name; st.toastT = performance.now(); mirror(); wake(); return; }
    }
    say(text, { kind: kind, id: n.id, label: n.label, value: value });
  }
  var lastT = 0, pendingBw = 0, pendingBh = 0;
  function draw(now) {
    if (!lay || kumoOn) return;
    if (pendingBw && pendingBh && (cv.width !== pendingBw || cv.height !== pendingBh)) {
      cv.width = pendingBw; cv.height = pendingBh;
    }
    var dt = lastT ? Math.min(64, now - lastT) : 16; lastT = now;
    var P = pal();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = P.bg; ctx.fillRect(0, 0, st.w, st.h);
    st.moving = false;
    for (var i = 0; i < lay.rects.length; i++) {
      var r = lay.rects[i], n = specs[r.id];
      if (!n) continue;
      if (n.type === 'row' || n.type === 'col' || n.type === 'tabs') { if (n.card) card(r, P, n.radius); continue; }
      drawLeaf(r, n, r.id, P, now, dt);
    }
    if (st.toast && now - st.toastT < 2200) {
      ctx.font = font(12, 600); var tFit = fitCell(st.toast, Math.max(40, st.w - 48)), tw = ctx.measureText(tFit).width + 24, tx = Math.max(12, st.w - tw - 12), ty = Math.max(10, st.h - 38);
      rr(tx, ty, tw, 28, 14); ctx.fillStyle = P.fg; ctx.globalAlpha = Math.min(1, (2200 - (now - st.toastT)) / 300); ctx.fill();
      ctx.fillStyle = P.bg; ctx.textBaseline = 'middle'; ctx.fillText(tFit, tx + 12, ty + 14); ctx.globalAlpha = 1;
    }
    st.frames++;
  }
  function frame(now) {
    raf = 0;
    draw(now || performance.now());
    var toastLive = st.toast && performance.now() - st.toastT < 2300;
    if ((anim || st.drag || toastLive || st.moving) && !D.hidden) raf = requestAnimationFrame(frame); // idle-sleep: static specs paint once
    else lastT = 0;
  }
  function wake() { if (!raf) raf = requestAnimationFrame(frame); }

  // -------- input → host --------
  var INTERACTIVE = { button: 1, slider: 1, field: 1, table: 1, scene3d: 1, toggle: 1, checkbox: 1, select: 1, tabbar: 1, textarea: 1, code: 1 };
  function hit(px, py) {
    if (!lay) return null;
    for (var i = lay.rects.length - 1; i >= 0; i--) {
      var r = lay.rects[i], n = specs[r.id];
      if (n && INTERACTIVE[n.type] && px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h) return { r: r, n: n, path: r.id };
    }
    return null;
  }
  function pos(e) { var b = cv.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top }; }
  function setSlider(h, px) {
    var n = h.n, sMin = isFinite(n.min) ? n.min : 0, sMax = isFinite(n.max) ? n.max : 100, sStep = (isFinite(n.step) && n.step > 0) ? n.step : 1;
    var tx = h.r.x + 9, tw = Math.max(10, h.r.w - 18), f = Math.min(1, Math.max(0, (px - tx) / tw));
    var v = sMin + f * (sMax - sMin); v = Math.round((v - sMin) / sStep) * sStep + sMin;
    st.values[n.id] = Math.min(sMax, Math.max(sMin, Number(v.toFixed(6))));
  }
  var kToastEl = null, kToastTimer = 0;
  function showKumoToast(msg) {
    if (!kumoOn || !kr) return;
    if (!kToastEl || !kToastEl.parentNode) {
      kToastEl = D.createElement('div');
      kToastEl.setAttribute('role', 'status');
      kToastEl.setAttribute('data-cosmic-toast', 'true');
      kToastEl.style.cssText = 'position:absolute;top:10px;right:12px;max-width:calc(100% - 24px);padding:5px 12px;border-radius:14px;font-size:12px;font-weight:600;background:var(--text-color-kumo-default);color:var(--color-kumo-canvas);pointer-events:none;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;z-index:10;transition:opacity .2s';
      kr.appendChild(kToastEl);
    }
    kToastEl.textContent = msg;
    kToastEl.style.opacity = '1';
    if (kToastTimer) clearTimeout(kToastTimer);
    kToastTimer = setTimeout(function () { if (kToastEl) kToastEl.style.opacity = '0'; }, 2200);
  }
  function say(text, data) {
    st.sent.push({ text: text, data: data });
    var toastMsg = (data && data.kind === 'submit')
      ? '\u2713 Sent: ' + (data.label || data.id || 'form')
      : (text.length > 60 ? text.slice(0, 57) + '…' : text);
    st.toast = toastMsg; st.toastT = performance.now();
    showKumoToast(toastMsg);
    rpc('ui/message', { role: 'user', content: [{ type: 'text', text: text }] });
    post({ type: 'my-ax:artifact-submit', value: text, send: false });
    mirror(); wake();
  }
  function tableCol(h, px) { return Math.min(h.n.columns.length - 1, Math.max(0, Math.floor((px - h.r.x) / (h.r.w / h.n.columns.length)))); }
  function inTableHead(h, py) { var b = tableBox(h.r, h.n); return py >= b.y && py < b.y + HEAD_H; }
  cv.addEventListener('pointerdown', function (e) {
    var p = pos(e), h = hit(p.x, p.y);
    if (promo && promo.path && (!h || h.path !== promo.path)) commitField(false);
    if (!h) return;
    var t = h.n.type;
    if (t === 'table') {
      if (inTableHead(h, p.y)) { st.pressed = h.path; st.pressCol = tableCol(h, p.x); }
      else if (e.pointerType !== 'touch') { var tb = tableState(h.path, h.n); st.tdrag = { t: tb, b: tableBox(h.r, h.n), y: p.y, s: tb.scroll }; }
      else return; // touch scroll is handled by the touch listeners below
    } else if (t === 'scene3d') { st.orbit = sceneState(h.path, h.n); orbitStart(st.orbit, p.x, p.y); }
    else if (t === 'slider') { st.drag = { id: h.n.id, h: h }; setSlider(h, p.x); }
    else st.pressed = h.path;
    if (cv.setPointerCapture) { try { cv.setPointerCapture(e.pointerId); } catch (err) { /* synthetic */ } }
    if (t !== 'field' && t !== 'textarea' && e.preventDefault) e.preventDefault();
    wake();
  });
  cv.addEventListener('pointermove', function (e) {
    var p = pos(e);
    if (st.drag) { setSlider(st.drag.h, p.x); wake(); return; }
    if (st.tdrag) { st.tdrag.t.scroll = clampN(st.tdrag.s - (p.y - st.tdrag.y), 0, tableMax(st.tdrag.t, st.tdrag.b)); wake(); return; }
    if (st.orbit) { orbitMove(st.orbit, p.x, p.y); return; }
    var h = hit(p.x, p.y);
    cv.style.cursor = !h ? 'default' : h.n.type === 'field' || h.n.type === 'textarea' ? 'text' : h.n.type === 'code' && !inBox(copyBox(h.r, h.n), p.x, p.y) ? 'default' : h.n.type === 'scene3d' ? 'grab' : h.n.type === 'table' && !inTableHead(h, p.y) ? 'default' : 'pointer';
  });
  function up(e) {
    var p = pos(e);
    if (st.tdrag) { st.tdrag = null; }
    else if (st.orbit) { st.orbit.drag = null; st.orbit = null; }
    else if (st.drag) {
      var n = st.drag.h.n; st.drag = null;
      fire(n, 'slider', st.values[n.id], 'cosmic: set ' + n.label + ' (' + n.id + ') to ' + fmt(st.values[n.id], n.step) + (n.unit || ''));
    } else if (st.pressed) {
      var path = st.pressed; st.pressed = null;
      var h = hit(p.x, p.y);
      if (h && h.path === path) {
        var ht = h.n.type, gi;
        if (ht === 'field' || ht === 'textarea') promote(h); // focus inside the pointerup gesture so iOS opens the keyboard
        else if (ht === 'table') { if (inTableHead(h, p.y) && tableCol(h, p.x) === st.pressCol) sortTable(h.path, st.pressCol); }
        else if (ht === 'toggle' || ht === 'checkbox') flipCtl(h.n);
        else if (ht === 'select') { var sg = selGeom(h.r, h.n); for (gi = 0; gi < sg.length; gi++) if (inBox(sg[gi], p.x, p.y)) { chooseCtl(h.n, h.n.options[gi]); break; } }
        else if (ht === 'tabbar') { var tg = tabGeom(h.r, h.n.tabs); for (gi = 0; gi < tg.length; gi++) if (p.x >= tg[gi].x && p.x < tg[gi].x + tg[gi].w) { switchTab(h.n.tabs, tg[gi].id); break; } }
        else if (ht === 'code') { if (inBox(copyBox(h.r, h.n), p.x, p.y)) copyCode(h.n, h.path); }
        else if (h.n.disabled) { /* disabled */ }
        else if (h.n.submit) submitCtl(h.n);
        else fire(h.n, 'button', h.n.id, 'cosmic: tapped ' + h.n.label + ' (' + h.n.id + ')');
      }
    }
    wake();
  }
  cv.addEventListener('pointerup', up);
  cv.addEventListener('pointercancel', function () { st.drag = null; st.pressed = null; st.tdrag = null; if (st.orbit) { st.orbit.drag = null; st.orbit = null; } wake(); });
  cv.addEventListener('wheel', function (e) {
    var p = pos(e), h = hit(p.x, p.y);
    if (!h || h.n.type !== 'table') return;
    var t = tableState(h.path, h.n), max = tableMax(t, tableBox(h.r, h.n));
    var ns = clampN(t.scroll + (e.deltaY || 0) * (e.deltaMode === 1 ? ROW_H : e.deltaMode === 2 ? 300 : 1), 0, max);
    if (ns !== t.scroll) { t.scroll = ns; if (e.preventDefault) e.preventDefault(); wake(); }
  }, { passive: false });
  var touch = null;
  cv.addEventListener('touchstart', function (e) {
    touch = null;
    var t0 = e.touches && e.touches[0]; if (!t0 || e.touches.length > 1) return;
    var p = pos(t0), h = hit(p.x, p.y);
    if (!h || h.n.type !== 'table' || inTableHead(h, p.y)) return;
    var tb = tableState(h.path, h.n), b = tableBox(h.r, h.n);
    if (tableMax(tb, b) > 0) touch = { t: tb, b: b, y: p.y, s: tb.scroll };
  }, { passive: true });
  cv.addEventListener('touchmove', function (e) {
    if (!touch) return;
    var p = pos(e.touches[0]), max = tableMax(touch.t, touch.b), ns = clampN(touch.s - (p.y - touch.y), 0, max);
    if (ns !== touch.t.scroll || (ns > 0 && ns < max)) { if (e.cancelable && e.preventDefault) e.preventDefault(); }
    touch.t.scroll = ns; wake();
  }, { passive: false });
  cv.addEventListener('touchend', function () { touch = null; });


  // -------- renderer: 'kumo' — the same spec compiled to real @cloudflare/kumo 2.19.0 DOM components --------
  // Class strings are copied from the @cloudflare/kumo 2.19.0 dist (KUMO_*_VARIANTS + component render sites); the
  // stylesheet is the unmodified kumo-standalone.css, shipped disabled (media="not all") so canvas mode never sees it.
  var kr = ROOT.getElementById('kumo-root'), kcss = ROOT.getElementById('kumo-css'), kumoOn = false, kBuilt = null, kW = 0, kTimer = 0, kRO = null, kTh = '', kRx = [];
  function kSyncRx() { for (var i = 0; i < kRx.length; i++) kRx[i](); }
  var kRefs = { tables: {}, sparks: [] };
  var SVGNS = 'http://www.w3.org/2000/svg';
  var K_BTN = 'group flex shrink-0 items-center font-medium select-none border-0 shadow-xs focus:ring-kumo-focus/50 focus:outline-hidden focus-visible:ring-2 focus-visible:ring-kumo-brand cursor-pointer disabled:cursor-not-allowed disabled:text-kumo-subtle';
  var K_BTN_BASE = 'h-9 gap-1.5 rounded-lg px-3 text-base leading-5', K_BTN_SM = 'h-6.5 gap-1 rounded-md px-2 text-xs';
  var K_EMPH = 'relative overflow-hidden bg-(--kumo-button-emphasis-bg) ring ring-(--kumo-button-emphasis-ring) focus:ring-(--kumo-button-emphasis-ring) focus-visible:ring-(--kumo-button-emphasis-ring) active:ring-(--kumo-button-emphasis-ring) disabled:opacity-50';
  var K_GHOST = 'text-kumo-default hover:bg-kumo-tint shadow-none';
  var K_SECONDARY = 'bg-kumo-base !text-kumo-default ring not-disabled:hover:bg-kumo-tint disabled:bg-kumo-base/50 disabled:!text-kumo-default/70 ring-kumo-line data-[state=open]:bg-kumo-base';
  var K_BADGE = 'inline-flex w-fit flex-none shrink-0 items-center justify-self-start gap-1 rounded-full px-2 py-0.5 text-xs/4 font-medium whitespace-nowrap';
  var K_BADGE_TONE = { brand: 'bg-kumo-badge-orange text-black', good: 'bg-kumo-success-tint text-kumo-success', warn: 'bg-kumo-warning-tint text-kumo-warning', bad: 'bg-kumo-danger-tint text-kumo-danger', mut: 'bg-kumo-fill text-kumo-badge-neutral-subtle' };
  var K_INPUT = 'border-0 bg-kumo-control text-kumo-default ring ring-kumo-line outline-none focus:outline-hidden kumo-input-placeholder disabled:text-kumo-inactive gap-1.5 rounded-lg px-3 text-base focus:ring-kumo-focus/50 focus:ring-[1.5px] w-full';
  var K_LABEL = 'm-0 text-base font-medium text-kumo-default select-none';
  var K_SURFACE = 'rounded-xl bg-kumo-elevated ring ring-kumo-line';
  var K_TABLE = 'isolate w-full [&_td]:p-3 [&_th]:border-b [&_th]:border-kumo-fill [&_th]:p-3 [&_th]:text-base [&_th]:font-semibold [&_th]:bg-kumo-base text-left text-base text-kumo-default';
  var K_ROW = 'even:bg-kumo-elevated [--kumo-table-row-bg:var(--color-kumo-base)] even:[--kumo-table-row-bg:var(--color-kumo-elevated)]';
  var K_TABS = 'kumo-tabs-list relative flex min-w-0 shrink items-stretch overflow-x-auto overflow-y-hidden rounded-lg bg-kumo-recessed px-0.5 h-9';
  var K_TAB = 'relative z-2 flex items-center justify-center rounded bg-transparent whitespace-nowrap border-0 focus:ring-kumo-focus/50 focus:outline-hidden focus-visible:ring-2 focus-visible:ring-kumo-brand cursor-pointer text-base my-0.5 text-kumo-subtle hover:text-kumo-default focus-visible:ring-inset aria-selected:text-kumo-default rounded-md px-2.5';
  var K_TAB_ON = 'bg-kumo-base shadow-sm ring ring-kumo-line';
  var K_SQUIRCLE = 'rounded-[5px] supports-[corner-shape:squircle]:rounded-[10px] [corner-shape:squircle]';
  var K_TONE_TXT = { brand: 'text-kumo-brand', good: 'text-kumo-success', warn: 'text-kumo-warning', bad: 'text-kumo-danger', mut: 'text-kumo-subtle', acc: 'text-kumo-brand', fg: 'text-kumo-default' };
  var K_TONE_BG = { brand: 'bg-kumo-brand', good: 'bg-kumo-success', warn: 'bg-kumo-warning', bad: 'bg-kumo-danger', mut: 'bg-kumo-fill' };
  function kcx() { return Array.prototype.filter.call(arguments, Boolean).join(' '); }
  function kel(tag, cls, attrs, kids) {
    var n = D.createElement(tag);
    if (cls) n.className = cls;
    if (attrs) for (var k in attrs) {
      var v = attrs[k];
      if (v == null || v === false) continue;
      if (k === 'text') n.textContent = String(v);
      else if (k === 'value') n.value = String(v);
      else if (k === 'style') { for (var s in v) kstyle(n, s, v[s]); }
      else if (k.slice(0, 2) === 'on' && typeof v === 'function') n.addEventListener(k.slice(2), v);
      else n.setAttribute(k, v === true ? '' : String(v));
    }
    if (kids) for (var i = 0; i < kids.length; i++) if (kids[i]) n.appendChild(kids[i]);
    return n;
  }
  function kstyle(n, k, v) { if (k.slice(0, 2) === '--') { if (n.style.setProperty) n.style.setProperty(k, v); else n.style[k] = v; } else n.style[k] = v; }
  function ksvg(tag, attrs) { var n = D.createElementNS ? D.createElementNS(SVGNS, tag) : D.createElement(tag); for (var k in attrs || {}) n.setAttribute(k, String(attrs[k])); return n; }
  function kclear(n) { if (!n) return; if (n.replaceChildren) n.replaceChildren(); else while (n.lastChild) n.removeChild(n.lastChild); }
  function kwidth() { return Math.max(160, Math.round((host && host.getWidth ? host.getWidth() : 0) || HTML.clientWidth || W.innerWidth || 600)); }
  function kemph() { return { '--kumo-button-emphasis-bg': 'var(--color-kumo-brand)', '--kumo-button-emphasis-ring': 'var(--color-kumo-brand)', background: 'var(--color-kumo-brand)', color: '#141312', fontWeight: '600', border: '1px solid var(--color-kumo-brand)' }; }
  function kbutton(label, variant, onclick, extra) {
    var primary = variant === 'primary', lab = kel('span', 'contents', { text: label });
    var stObj = primary ? kemph() : variant === 'ghost' ? { background: 'transparent', color: 'var(--text-color-kumo-default)', border: '1px solid var(--color-kumo-line)' } : { background: 'var(--color-kumo-elevated)', color: 'var(--text-color-kumo-default)', border: '1px solid var(--color-kumo-line)' };
    var a = { type: 'button', 'data-kumo-component': 'Button', 'data-variant': variant, onclick: onclick, style: stObj };
    for (var k in extra || {}) if (k !== 'small') a[k] = extra[k];
    var b = kel('button', kcx(K_BTN, (extra && extra.small) ? K_BTN_SM : K_BTN_BASE, 'w-max', primary ? K_EMPH : variant === 'ghost' ? K_GHOST : K_SECONDARY), a, [lab]);
    b.kLabel = lab;
    return b;
  }
  function kbadge(text, tone) {
    var tn = tone || 'brand';
    var stMap = {
      brand: { background: 'var(--color-kumo-brand)', color: '#141312' },
      good: { background: 'var(--color-kumo-success-tint)', color: 'var(--color-kumo-success)' },
      warn: { background: 'var(--color-kumo-warning-tint)', color: 'var(--color-kumo-warning)' },
      bad: { background: 'var(--color-kumo-danger-tint)', color: 'var(--color-kumo-danger)' },
      mut: { background: 'var(--color-kumo-fill)', color: 'var(--color-kumo-badge-neutral-subtle)' },
    };
    return kel('span', kcx(K_BADGE, K_BADGE_TONE[tn] || K_BADGE_TONE.brand), { 'data-kumo-component': 'Badge', 'data-tone': tn, text: text, style: stMap[tn] || stMap.brand });
  }
  function klabel(text, forId) { return text ? kel('label', K_LABEL, { for: forId, text: text }) : null; }
  function kfield(n, label, ctl) { return kel('div', 'grid gap-2 min-w-0', { 'data-cosmic-type': n.type, 'data-cosmic-id': n.id }, [klabel(label, ctl.id), ctl]); }
  function kid(n) { return 'k-' + String(n.id).replace(/[^\w-]/g, '_'); }

  function kNode(n, path, w) {
    if (!n || typeof n !== 'object') return kel('div');
    var t = n.type, el, i;
    var customFn = host && host.components && typeof host.components[t] === 'function' ? host.components[t] : null;
    if (customFn) {
      var wrap = kel('div', 'min-w-0', { 'data-cosmic-custom': t });
      try {
        var rendered = customFn(n, { state: collect(), theme: st.theme, emit: function (val) { fire(n.id || t, t, val, n.event); } });
        if (rendered && rendered.nodeType) wrap.appendChild(rendered);
      } catch (_) {}
      return wrap;
    }
    if (t === 'row' || t === 'col') {
      var kids = n.children || [];
      var allCompact = t === 'row' && kids.length > 0 && kids.every(function (k) { return k && (k.type === 'badge' || k.type === 'button'); });
      var minRowW = allCompact ? 0 : (n.stackBelow != null ? n.stackBelow : Math.min(480, Math.max(240, kids.length * 140)));
      var stack = t === 'col' || w < minRowW;
      var hasFieldAndBtn = !stack && t === 'row' && kids.some(function (k) { return k && (k.type === 'field' || k.type === 'select') && k.label; }) && kids.some(function (k) { return k && k.type === 'button'; });
      var cw = stack ? w - 2 * (n.pad || 0) : (w - 2 * (n.pad || 0) - (n.gap == null ? 12 : n.gap) * Math.max(0, kids.length - 1)) / Math.max(1, kids.length);
      var effRad = n.radius != null ? n.radius : (n.card && st.tokens && typeof st.tokens.radius === 'number' ? st.tokens.radius : null);
      var rowStyle = Object.assign({ gap: (n.gap == null ? 12 : n.gap) + 'px', padding: (n.pad != null ? n.pad : (n.card ? 14 : 0)) + 'px' }, effRad != null ? { borderRadius: effRad + 'px' } : {});
      if (allCompact) rowStyle.flexWrap = 'wrap';
      if (hasFieldAndBtn) rowStyle.alignItems = 'flex-end';
      el = kel('div', kcx('flex min-w-0', stack ? 'flex-col' : (hasFieldAndBtn ? 'items-end' : 'items-stretch'), n.card ? K_SURFACE : ''), { 'data-cosmic-type': t, 'data-kumo-component': n.card ? 'Surface' : null, style: rowStyle });
      for (i = 0; i < kids.length; i++) {
        var c = kNode(kids[i], path + '.' + i, cw);
        if (!stack) {
          if (allCompact || (hasFieldAndBtn && kids[i].type === 'button')) { c.style.flex = '0 0 auto'; }
          else { c.style.flex = kids[i].w != null ? '0 0 ' + kids[i].w + 'px' : (kids[i].grow == null ? 1 : kids[i].grow) + ' 1 0%'; c.style.minWidth = '0'; }
        }
        el.appendChild(c);
      }
      return el;
    }
    if (t === 'tabs') return kTabs(n, path, w);
    if (t === 'heading') return kel('h2', 'm-0 font-semibold text-kumo-default', { 'data-cosmic-type': t, text: n.text, style: { fontSize: (n.size || 22) + 'px', lineHeight: '1.25' } });
    if (t === 'text') { var tp = kel('p', kcx('m-0 text-base', K_TONE_TXT[n.tone] || K_TONE_TXT.fg), { 'data-cosmic-type': t, text: rxStr(n, n.text), style: { whiteSpace: 'pre-wrap' } }); if (n.expr) kRx.push(function () { tp.textContent = rxStr(n, n.text); }); return tp; }
    if (t === 'metric') {
      var delta = n.delta == null ? null : kbadge((n.delta > 0 ? '\u25b2 ' : n.delta < 0 ? '\u25bc ' : '') + Math.abs(n.delta) + '%', n.delta > 0 ? 'good' : n.delta < 0 ? 'bad' : 'mut');
      return kel('div', kcx(K_SURFACE, 'flex flex-col gap-1 p-4 min-w-0'), { 'data-kumo-component': 'Surface', 'data-cosmic-type': t }, [
        kel('span', 'text-xs font-semibold uppercase text-kumo-subtle', { text: n.label }),
        kel('div', 'flex flex-wrap items-baseline gap-2 min-w-0', { style: { gap: '4px 8px' } }, [(function () { var mv = kel('span', 'text-2xl font-semibold tabular-nums text-kumo-default shrink-0', { text: rxStr(n, String(n.value)) }); if (n.expr) kRx.push(function () { mv.textContent = rxStr(n, String(n.value)); }); return mv; })(), n.unit ? kel('span', 'text-sm text-kumo-subtle shrink-0', { text: n.unit }) : null, delta]),
      ]);
    }
    if (t === 'sparkline') return kSpark(n, path);
    if (t === 'slider') {
      var out = kel('span', 'text-sm tabular-nums text-kumo-subtle', { text: fmt(st.values[n.id], n.step) + (n.unit || '') });
      var rng = kel('input', 'w-full cursor-pointer', { type: 'range', id: kid(n), min: n.min, max: n.max, step: n.step, value: st.values[n.id], 'aria-label': n.label, 'data-kumo-component': 'Slider', style: { accentColor: 'var(--color-kumo-brand)' } });
      rng.addEventListener('input', function () { st.values[n.id] = Number(rng.value); out.textContent = fmt(st.values[n.id], n.step) + (n.unit || ''); kSyncRx(); mirror(); });
      rng.addEventListener('change', function () { st.values[n.id] = Number(rng.value); fire(n, 'slider', st.values[n.id], 'cosmic: set ' + n.label + ' (' + n.id + ') to ' + fmt(st.values[n.id], n.step) + (n.unit || '')); });
      return kel('div', 'grid gap-2 min-w-0', { 'data-cosmic-type': t, 'data-cosmic-id': n.id }, [kel('div', 'flex items-center justify-between gap-2', null, [klabel(n.label, kid(n)), out]), rng]);
    }
    if (t === 'button') {
      var kv = n.variant === 'danger' ? 'danger' : n.variant === 'ghost' ? 'ghost' : n.variant === 'primary' ? 'primary' : 'secondary';
      var kb = kbutton(n.icon ? '' : n.label, kv === 'danger' ? 'ghost' : kv, function () {
        if (n.disabled) return;
        if (n.submit) submitCtl(n); else fire(n, 'button', n.id, 'cosmic: tapped ' + n.label + ' (' + n.id + ')');
      }, Object.assign({ id: kid(n), 'data-cosmic-id': n.id, 'aria-label': n.ariaLabel || n.label }, n.disabled ? { disabled: true } : {}));
      if (n.disabled) { kb.disabled = true; kb.style.opacity = '0.45'; kb.style.pointerEvents = 'none'; }
      if (kv === 'danger') { kb.style.background = 'rgba(220,38,38,0.12)'; kb.style.border = '1.5px solid rgba(220,38,38,0.55)'; kb.style.color = '#dc2626'; }
      if (n.shape === 'circle') { var sz = (n.w || 42) + 'px'; kb.style.width = sz; kb.style.height = sz; kb.style.padding = '0'; kb.style.borderRadius = '9999px'; kb.style.display = 'inline-flex'; kb.style.alignItems = 'center'; kb.style.justifyContent = 'center'; }
      if (n.icon) {
        var svg = ksvg('svg', { width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' });
        if (n.icon === 'plus') { svg.appendChild(ksvg('path', { d: 'M12 5v14M5 12h14' })); }
        else if (n.icon === 'wave') { svg.appendChild(ksvg('path', { d: 'M4 10v4M8 7v10M12 4v16M16 7v10M20 10v4' })); }
        else if (n.icon === 'send') { svg.appendChild(ksvg('path', { d: 'M12 19V5M5 12l7-7 7 7' })); }
        else if (n.icon === 'stop') { svg.appendChild(ksvg('rect', { x: 6, y: 6, width: 12, height: 12, rx: 2, fill: 'currentColor', stroke: 'none' })); }
        else if (n.icon === 'retry') { svg.appendChild(ksvg('path', { d: 'M21 12a9 9 0 1 1-2.64-6.36M21 3v6h-6' })); }
        kb.innerHTML = ''; kb.appendChild(svg);
      }
      return kel('div', 'flex min-w-0 items-center', { 'data-cosmic-type': t }, [kb]);
    }
    if (t === 'field') {
      var inp = kel('input', kcx(K_INPUT, 'h-9'), { type: n.input || 'text', id: kid(n), placeholder: n.placeholder, value: st.fields[n.id] == null ? '' : st.fields[n.id], 'aria-label': n.ariaLabel || n.label || n.placeholder || n.id, 'data-kumo-component': 'Input', autocomplete: 'off', enterkeyhint: 'send', spellcheck: 'false' });
      inp.addEventListener('input', function () { st.fields[n.id] = inp.value; if (n.filterTable) kFilter(n.filterTable, inp.value); kSyncRx(); mirror(); });
      inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { if (e.preventDefault) e.preventDefault(); st.fields[n.id] = inp.value; fire(n, 'field', inp.value, 'cosmic: ' + (n.label || n.id) + ' (' + n.id + ') = ' + JSON.stringify(inp.value)); } });
      return kfield(n, n.label, inp);
    }
    if (t === 'textarea') {
      var ta = kel('textarea', kcx(K_INPUT, 'py-2'), { id: kid(n), placeholder: n.placeholder, value: st.fields[n.id] == null ? '' : st.fields[n.id], 'aria-label': n.ariaLabel || n.label || n.placeholder || n.id, 'data-kumo-component': 'InputArea', style: { height: (n.h || 112) + 'px', resize: 'vertical' } });
      ta.addEventListener('input', function () { st.fields[n.id] = ta.value; mirror(); });
      ta.addEventListener('keydown', function (e) { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { if (e.preventDefault) e.preventDefault(); st.fields[n.id] = ta.value; fire(n, 'textarea', ta.value, 'cosmic: ' + (n.label || n.id) + ' (' + n.id + ') = ' + JSON.stringify(ta.value)); } });
      return kfield(n, n.label, ta);
    }
    if (t === 'table') return kTable(n, path);
    if (t === 'toggle') return kSwitch(n);
    if (t === 'checkbox') return kCheck(n);
    if (t === 'select') {
      if (n.options.length > 0 && n.options.length <= 5) {
        var seg = kel('div', 'inline-flex flex-wrap gap-1 p-1 rounded-lg bg-kumo-control ring ring-kumo-line w-full', { role: 'radiogroup', 'aria-label': n.label || n.id, 'data-kumo-component': 'Select' }); seg.value = st.choice[n.id]; seg.addEventListener('change', function () { var opt = seg.value; chooseCtl(n, opt); segBtns.forEach(function (x) { var act = x.opt === opt; x.btn.setAttribute('aria-checked', act ? 'true' : 'false'); x.btn.className = kcx('flex-1 min-w-0 px-2.5 py-1.5 rounded-md text-xs font-semibold transition cursor-pointer border-0 whitespace-nowrap', act ? 'bg-kumo-brand !text-black shadow-xs' : 'bg-transparent text-kumo-subtle hover:text-kumo-default'); }); if (n.sortTable) kSort(n.sortTable, opt); kSyncRx(); });
        var segBtns = [];
        n.options.forEach(function (opt) {
          var on = opt === st.choice[n.id];
          var b = kel('button', kcx('flex-1 min-w-0 px-2.5 py-1.5 rounded-md text-xs font-semibold transition cursor-pointer border-0 whitespace-nowrap', on ? 'bg-kumo-brand shadow-xs' : 'bg-transparent text-kumo-subtle hover:text-kumo-default'), { type: 'button', role: 'radio', 'aria-checked': on ? 'true' : 'false', text: opt, style: on ? { background: 'var(--color-kumo-brand)', color: '#141312' } : { background: 'transparent', color: 'var(--text-color-kumo-subtle)' } });
          b.addEventListener('click', function () {
            seg.value = opt; chooseCtl(n, opt);
            segBtns.forEach(function (x) {
              var act = x.opt === opt;
              x.btn.setAttribute('aria-checked', act ? 'true' : 'false');
              x.btn.className = kcx('flex-1 min-w-0 px-2.5 py-1.5 rounded-md text-xs font-semibold transition cursor-pointer border-0 whitespace-nowrap', act ? 'bg-kumo-brand shadow-xs' : 'bg-transparent text-kumo-subtle hover:text-kumo-default');
              x.btn.style.background = act ? 'var(--color-kumo-brand)' : 'transparent'; x.btn.style.color = act ? '#141312' : 'var(--text-color-kumo-subtle)';
            });
            if (n.sortTable) kSort(n.sortTable, opt);
            kSyncRx();
          });
          segBtns.push({ opt: opt, btn: b });
          seg.appendChild(b);
        });
        return kfield(n, n.label, seg);
      }
      var sel = kel('select', kcx(K_BTN, K_BTN_BASE, 'w-full !text-kumo-default ring ring-kumo-line not-disabled:hover:bg-kumo-tint bg-kumo-control justify-between font-normal focus:ring-kumo-focus/50'), { id: kid(n), 'aria-label': n.label || n.id, 'data-kumo-component': 'Select' });
      for (i = 0; i < n.options.length; i++) { var o = kel('option', null, { value: n.options[i], text: n.options[i] }); if (n.options[i] === st.choice[n.id]) o.selected = true; sel.appendChild(o); }
      sel.value = st.choice[n.id];
      sel.addEventListener('change', function () { chooseCtl(n, sel.value); if (n.sortTable) kSort(n.sortTable, sel.value); kSyncRx(); });
      return kfield(n, n.label, sel);
    }
    if (t === 'bar') {
      var mx = 0; for (i = 0; i < n.items.length; i++) mx = Math.max(mx, n.items[i].max || n.items[i].value || 0);
      el = kel('div', 'grid gap-2 min-w-0', { 'data-cosmic-type': t, 'data-kumo-component': 'Meter' }, [n.label ? kel('span', K_LABEL, { text: n.label }) : null]);
      n.items.forEach(function (it) {
        var f = Math.max(0, Math.min(1, (it.value || 0) / ((it.max || mx) || 1)));
        el.appendChild(kel('div', 'flex items-center gap-3 min-w-0', null, [
          kel('span', 'text-sm text-kumo-subtle truncate', { text: it.label, style: { width: '30%', flex: '0 0 30%' } }),
          kel('div', 'h-2 flex-1 overflow-hidden rounded-full', { style: { background: 'var(--color-kumo-fill)' } }, [kel('div', kcx('h-2 rounded-full', K_TONE_BG[it.tone] || K_TONE_BG.brand), { style: { width: (f * 100).toFixed(1) + '%', background: 'var(--color-kumo-brand)' } })]),
          kel('span', 'text-sm tabular-nums text-kumo-default', { text: fmtCell(it.value), style: { minWidth: '3em', textAlign: 'right' } }),
        ]));
      });
      return el;
    }
    if (t === 'progress') {
      var pv = clampN(rxNum(n, n.value), 0, n.max || 100), pf = Math.max(0, Math.min(1, pv / (n.max || 100)));
      var pLbl = n.label ? kel('span', 'text-sm tabular-nums text-kumo-subtle', { text: Math.round(pf * 100) + '%' }) : null;
      var pBar = kel('div', kcx('h-2 rounded-full', K_TONE_BG[n.tone] || K_TONE_BG.brand), { style: { width: (pf * 100).toFixed(1) + '%', transition: 'width .12s ease' } });
      var pWrap = kel('div', 'grid gap-2 min-w-0', { 'data-cosmic-type': t, 'data-kumo-component': 'Meter', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': n.max, 'aria-valuenow': pv, 'aria-label': n.label || 'progress' }, [
        n.label ? kel('div', 'flex items-center justify-between gap-2', null, [kel('span', 'text-sm font-medium text-kumo-default', { text: n.label }), pLbl]) : null,
        kel('div', 'h-2 w-full overflow-hidden rounded-full', { style: { background: 'var(--color-kumo-fill)' } }, [pBar]),
      ]);
      if (n.expr) kRx.push(function () { var nv = clampN(rxNum(n, n.value), 0, n.max || 100), np = Math.max(0, Math.min(1, nv / (n.max || 100))); pWrap.setAttribute('aria-valuenow', nv); if (pLbl) pLbl.textContent = Math.round(np * 100) + '%'; pBar.style.width = (np * 100).toFixed(1) + '%'; });
      return pWrap;
    }
    if (t === 'badge') { var bd = kbadge(rxStr(n, n.text), n.tone); if (n.expr) kRx.push(function () { bd.textContent = rxStr(n, n.text); }); return kel('div', 'flex', { 'data-cosmic-type': t }, [bd]); }
    if (t === 'code') return kCode(n, path);
    if (t === 'kv') {
      el = kel('div', 'flex flex-wrap items-center min-w-0', { 'data-cosmic-type': t, style: { gap: '8px 20px' } });
      n.items.forEach(function (it) { el.appendChild(kel('span', 'inline-flex items-baseline gap-2', null, [kel('span', 'text-xs font-semibold uppercase text-kumo-subtle', { text: it.k }), kel('span', kcx('font-mono text-sm', K_TONE_TXT[it.tone] || K_TONE_TXT.fg), { text: it.v })])); });
      return el;
    }
    if (t === 'divider') return kel('hr', 'm-0 border-0 bg-kumo-line', { 'data-cosmic-type': t, style: { height: '1px', background: 'var(--color-kumo-line)' } });
    if (t === 'swarm' || t === 'scene3d') return kViz(n, path);
    return kel('div', null, { 'data-cosmic-type': t });
  }
  function kSwitch(n) {
    var thumb = kel('span', ''), track = kel('button', '', { type: 'button', role: 'switch', id: kid(n), 'aria-label': n.label, 'data-kumo-component': 'Switch', 'data-cosmic-id': n.id }, [thumb]);
    function paint() {
      var on = !!st.bools[n.id];
      track.className = 'relative inline-flex shrink-0 cursor-pointer items-center p-0 transition-colors duration-150 ease-out';
      track.style.cssText = 'width:36px;height:20px;border-radius:999px;border:1px solid ' + (on ? 'var(--color-kumo-brand)' : 'var(--text-color-kumo-subtle)') + ';background:' + (on ? 'var(--color-kumo-brand)' : 'var(--color-kumo-fill)') + ';';
      thumb.className = 'absolute transition-all duration-150 ease-out';
      thumb.style.cssText = 'width:14px;height:14px;border-radius:999px;top:2px;background:#fbf8f3;box-shadow:0 1px 2px rgba(0,0,0,.35);left:' + (on ? '18px' : '2px') + ';';
      track.setAttribute('aria-checked', String(on));
    }
    track.addEventListener('click', function () { flipCtl(n); paint(); kSyncRx(); });
    paint();
    return kel('label', 'relative m-0 inline-flex items-center gap-2 cursor-pointer', { 'data-cosmic-type': 'toggle', 'data-cosmic-id': n.id }, [track, kel('span', 'text-base font-medium text-kumo-default', { text: n.label })]);
  }
  function kCheck(n) {
    var mark = kel('span', 'text-xs font-semibold', { 'aria-hidden': 'true' }), box = kel('button', '', { type: 'button', role: 'checkbox', id: kid(n), 'aria-label': n.label, 'data-kumo-component': 'Checkbox', 'data-cosmic-id': n.id, style: { width: '18px', height: '18px' } }, [mark]);
    function paint() {
      var on = !!st.bools[n.id];
      box.className = 'inline-flex shrink-0 cursor-pointer items-center justify-center rounded-sm p-0';
      box.style.cssText = 'width:18px;height:18px;border:1.5px solid ' + (on ? 'var(--color-kumo-brand)' : 'var(--text-color-kumo-subtle)') + ';background:' + (on ? 'var(--color-kumo-brand)' : 'var(--color-kumo-control)') + ';color:#141312;';
      mark.textContent = on ? '\u2713' : '';
      box.setAttribute('aria-checked', String(on));
    }
    box.addEventListener('click', function () { flipCtl(n); paint(); kSyncRx(); });
    paint();
    return kel('label', 'relative m-0 inline-flex items-center gap-2 cursor-pointer', { 'data-cosmic-type': 'checkbox', 'data-cosmic-id': n.id }, [box, kel('span', 'text-base text-kumo-default', { text: n.label })]);
  }
  function kTabs(n, path, w) {
    var list = kel('div', K_TABS, { role: 'tablist', 'aria-label': n.id }), panel = kel('div', 'min-w-0', { role: 'tabpanel' }), btns = [];
    function paint() {
      var at = activeTab(n);
      btns.forEach(function (b) { var on = b.getAttribute('data-value') === at.id; b.setAttribute('aria-selected', String(on)); b.setAttribute('tabindex', on ? '0' : '-1'); b.className = kcx(K_TAB, on ? K_TAB_ON : ''); b.style.background = on ? 'var(--color-kumo-brand)' : 'transparent'; b.style.color = on ? '#141312' : 'var(--text-color-kumo-subtle)'; b.style.fontWeight = on ? '600' : '500'; });
      kclear(panel);
      var ti = n.tabs.indexOf(at);
      panel.appendChild(kNode(at.child, path + '.t' + ti, w));
    }
    n.tabs.forEach(function (tb) {
      var b = kel('button', K_TAB, { type: 'button', role: 'tab', 'data-value': tb.id, text: tb.label, 'data-cosmic-tab': tb.id });
      b.addEventListener('click', function () { kSwitchTab(n, tb.id); });
      btns.push(b); list.appendChild(b);
    });
    var root = kel('div', 'relative isolate flex flex-col gap-3 min-w-0 font-medium', { 'data-kumo-component': 'Tabs', 'data-cosmic-type': 'tabs', 'data-cosmic-id': n.id }, [list, panel]);
    (kRefs.tabs = kRefs.tabs || {})[n.id] = paint;
    paint();
    return root;
  }
  // local tab switch: zero round-trips, same model-context + event semantics as the canvas switchTab()
  function kSwitchTab(n, id) {
    var tb = null; for (var i = 0; i < n.tabs.length; i++) if (n.tabs[i].id === id) tb = n.tabs[i];
    if (!tb || activeTab(n).id === id) return false;
    st.tabs[n.id] = id;
    if (kRefs.tabs && kRefs.tabs[n.id]) kRefs.tabs[n.id]();
    modelContext('tabs');
    if (n.event) fire(n, 'tabs', id, 'cosmic: ' + n.id + ' tab \u2192 ' + tb.label + ' (' + id + ')');
    mirror(); ksize();
    return true;
  }
  function kTable(n, path) {
    var t = tableState(path, n), ths = [], tbody = kel('tbody'), cap = kel('span', 'text-sm text-kumo-subtle');
    var tr = kel('tr');
    n.columns.forEach(function (c, ci) {
      var th = kel('th', n.sortable === false ? '' : 'cursor-pointer select-none', { scope: 'col', 'aria-sort': 'none', text: c });
      if (n.sortable !== false) th.addEventListener('click', function () { sortTable(path, ci); kTableBody(rec); });
      ths.push(th); tr.appendChild(th);
    });
    var rec = { n: n, path: path, t: t, tbody: tbody, ths: ths, cap: cap };
    (kRefs.tables[n.id] = kRefs.tables[n.id] || []).push(rec);
    var tbl = kel('table', K_TABLE, { 'data-kumo-component': 'Table', 'data-cosmic-id': n.id }, [kel('thead', null, null, [tr]), tbody]);
    var wrap = kel('div', kcx(K_SURFACE, 'overflow-x-auto min-w-0'), n.rows.length > 20 ? { style: { maxHeight: (n.h || 360) + 'px', overflowY: 'auto' } } : null, [tbl]);
    kTableBody(rec);
    return kel('div', 'grid gap-2 min-w-0', { 'data-cosmic-type': 'table', 'data-cosmic-id': n.id }, [(n.label || st.filters[n.id] != null) ? kel('div', 'flex items-center justify-between gap-2', null, [n.label ? kel('span', K_LABEL, { text: n.label }) : kel('span'), cap]) : null, wrap]);
  }
  function kTableBody(rec) {
    var t = rec.t, n = rec.n, o = tableOrder(t), lim = Math.min(o.length, 1000);
    kclear(rec.tbody);
    var kColNum = n.columns.map(function (_, ci) { return n.rows.length > 0 && n.rows.every(function (rr) { var v = rr[ci]; if (typeof v === 'number') return true; var s = String(v == null ? '' : v).trim(); return s !== '' && /^[-+]?\$?[\d,.]+(?:%|ms|s|k|m|b|x|×)?$/i.test(s); }); });
    rec.ths.forEach(function (th, ci) { th.style.textAlign = kColNum[ci] ? 'right' : 'left'; });
    for (var i = 0; i < lim; i++) {
      var r = n.rows[o[i]], tr = kel('tr', K_ROW);
      for (var c = 0; c < n.columns.length; c++) {
        var vs = fmtCell(r[c]);
        var td = kel('td', kColNum[c] ? 'tabular-nums' : '', kColNum[c] ? { style: { textAlign: 'right' } } : null);
        var sem = '';
        if (/\b(winner|pass)\b/i.test(vs) || /^1\.00[×x]/.test(vs)) sem = 'font-semibold text-kumo-success bg-kumo-success/10 rounded px-2 py-0.5 inline-block';
        else if (/\bfail\b/i.test(vs) || /^1\.[6-9]\d*[×x]|^[2-9]\.\d*[×x]/.test(vs)) sem = 'font-semibold text-kumo-danger bg-kumo-danger/10 rounded px-2 py-0.5 inline-block';
        else if (/^1\.[2-5]\d*[×x]/.test(vs)) sem = 'font-semibold text-kumo-warning bg-kumo-warning/10 rounded px-2 py-0.5 inline-block';
        if (sem) td.appendChild(kel('span', sem, { text: vs }));
        else td.textContent = vs;
        tr.appendChild(td);
      }
      rec.tbody.appendChild(tr);
    }
    if (!o.length) rec.tbody.appendChild(kel('tr', null, null, [kel('td', 'text-kumo-subtle', { colspan: n.columns.length, text: 'no matching rows' })]));
    rec.ths.forEach(function (th, ci) { var on = t.col === ci; th.setAttribute('aria-sort', on ? (t.dir > 0 ? 'ascending' : 'descending') : 'none'); th.textContent = n.columns[ci] + (on ? (t.dir > 0 ? ' \u25b2' : ' \u25bc') : ''); });
    var fq = st.filters[n.id];
    rec.cap.textContent = (fq ? o.length + ' of ' : '') + n.rows.length + ' rows' + (lim < o.length ? ' (showing ' + lim + ')' : '');
    rec.count = o.length;
  }
  // field.filterTable: re-filter on every keystroke, purely local
  function kFilter(tid, q) {
    setFilter(tid, q);
    (kRefs.tables[tid] || []).forEach(function (rec) { rec.t.order = null; kTableBody(rec); });
    ksize();
  }
  function kSort(tid, colName) {
    setSortBy(tid, colName);
    (kRefs.tables[tid] || []).forEach(function (rec) { rec.t.order = null; kTableBody(rec); });
    ksize();
  }
  function kSpark(n, path) {
    var svg = ksvg('svg', { viewBox: '0 0 100 40', preserveAspectRatio: 'none', width: '100%', height: n.h || 90, 'aria-hidden': 'true' });
    var area = ksvg('path', { fill: 'var(--color-kumo-brand)', 'fill-opacity': '0.12', stroke: 'none' }), line = ksvg('polyline', { fill: 'none', stroke: 'var(--color-kumo-brand)', 'stroke-width': '1.5', 'vector-effect': 'non-scaling-stroke', 'stroke-linejoin': 'round' });
    svg.appendChild(area); svg.appendChild(line);
    var rec = { n: n, path: path, line: line, area: area };
    kRefs.sparks.push(rec); kSparkDraw(rec);
    return kel('div', kcx(K_SURFACE, 'grid gap-2 p-3 min-w-0'), { 'data-kumo-component': 'Surface', 'data-cosmic-type': 'sparkline' }, [n.label ? kel('span', 'text-xs font-semibold uppercase text-kumo-subtle', { text: n.label }) : null, svg]);
  }
  function kSparkDraw(rec) {
    var d = seriesFor(rec.path, rec.n).data, lo = Infinity, hi = -Infinity, i, pts = [];
    for (i = 0; i < d.length; i++) { lo = Math.min(lo, d[i]); hi = Math.max(hi, d[i]); }
    var span = hi - lo || 1;
    for (i = 0; i < d.length; i++) pts.push((i / Math.max(1, d.length - 1) * 100).toFixed(2) + ',' + (38 - (d[i] - lo) / span * 36).toFixed(2));
    rec.line.setAttribute('points', pts.join(' '));
    rec.area.setAttribute('d', pts.length ? 'M0,40 L' + pts.join(' L') + ' L100,40 Z' : '');
  }
  function kTick() {
    for (var i = 0; i < kRefs.sparks.length; i++) {
      var rec = kRefs.sparks[i]; if (!rec.n.live) continue;
      var s = seriesFor(rec.path, rec.n), last = s.data[s.data.length - 1];
      s.data.push(Math.max(0, last + (Math.random() - 0.5) * 9 + (50 - last) * 0.05)); if (s.data.length > Math.max(24, rec.n.data.length)) s.data.shift();
      kSparkDraw(rec);
    }
  }
  function kCode(n, path) {
    var P = pal(), pre = kel('pre', 'm-0 overflow-auto font-mono text-kumo-default', { style: { maxHeight: (n.h || 60) + 'px', padding: '10px 12px', fontSize: '12px', lineHeight: '1.5', whiteSpace: 'pre' } });
    var lines = codeTokens(path, n);
    for (var i = 0; i < lines.length; i++) {
      for (var j = 0; j < lines[i].length; j++) { var tk = lines[i][j]; pre.appendChild(tk[1] === 'fg' ? D.createTextNode ? D.createTextNode(tk[0]) : kel('span', null, { text: tk[0] }) : kel('span', null, { text: tk[0], style: { color: codeColor(tk[1], P) } })); }
      if (i < lines.length - 1) pre.appendChild(D.createTextNode ? D.createTextNode('\n') : kel('span', null, { text: '\n' }));
    }
    var copy = kbutton('Copy', 'secondary', function () { var ok = copyCode(n, path); copy.kLabel.textContent = ok ? 'Copied' : 'Blocked'; setTimeout(function () { copy.kLabel.textContent = 'Copy'; }, 1600); }, { small: true, 'aria-label': 'Copy code' });
    return kel('div', 'grid gap-2 min-w-0', { 'data-cosmic-type': 'code' }, [
      n.label ? kel('span', K_LABEL, { text: n.label }) : null,
      kel('div', kcx(K_SURFACE, 'min-w-0 bg-kumo-recessed overflow-hidden'), { 'data-kumo-component': 'CodeBlock', 'data-lang': n.lang }, [kel('div', 'flex items-center justify-between gap-2', { style: { padding: '6px 10px', borderBottom: '1px solid var(--color-kumo-line)' } }, [kbadge(n.lang, 'mut'), copy]), pre]),
    ]);
  }
  // swarm / scene3d: a Kumo Surface with a static 2D preview (the 60 FPS GPU path lives in renderer: canvas)
  function kViz(n, path) {
    var h = n.h || (n.type === 'swarm' ? 180 : 260), c = kel('canvas', 'block w-full', { 'aria-hidden': 'true', style: { height: h + 'px', width: '100%' } });
    var head = kel('div', 'flex items-center justify-between gap-2', null, [kel('span', 'text-xs font-semibold uppercase text-kumo-subtle', { text: n.label || (n.type === 'swarm' ? 'swarm' : 'scene3d') }), kbadge(n.type === 'swarm' ? n.count + ' agents' : n.mode, 'mut')]);
    var box = kel('div', kcx(K_SURFACE, 'grid gap-2 p-3 min-w-0'), { 'data-kumo-component': 'Surface', 'data-cosmic-type': n.type, 'data-cosmic-id': n.id }, [head, c]);
    (kRefs.viz = kRefs.viz || []).push({ n: n, c: c, h: h });
    return box;
  }
  function kVizDraw() {
    var P = pal();
    (kRefs.viz || []).forEach(function (v) {
      var c = v.c, w = Math.max(60, Math.round((c.getBoundingClientRect ? c.getBoundingClientRect().width : 0) || kW - 56)), g = c.getContext ? c.getContext('2d') : null;
      if (!g) return;
      var d = Math.min(3, W.devicePixelRatio || 1); c.width = Math.round(w * d); c.height = Math.round(v.h * d);
      g.setTransform(d, 0, 0, d, 0, 0); g.fillStyle = P.bg; g.fillRect(0, 0, w, v.h);
      var n = v.n, cnt = Math.min(n.type === 'swarm' ? n.count : 1600, 1600), seed = 7, i;
      function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
      for (i = 0; i < cnt; i++) {
        var x, y, col = P.acc;
        if (n.type === 'swarm' || n.mode === 'boids') { x = rnd() * w; y = rnd() * v.h; col = i % 5 ? P.acc : P.blue; }
        else if (n.mode === 'terrain') { var gx = i % 40, gz = Math.floor(i / 40); x = (gx + 0.5) / 40 * w; y = v.h * 0.35 + gz * (v.h * 0.6 / 40) - 18 * Math.sin(gx * 0.4) * Math.cos(gz * 0.3); col = P.good; }
        else if (n.mode === 'sdf') { var a = rnd() * 6.283, r = (0.25 + 0.1 * Math.sin(a * 5)) * Math.min(w, v.h); x = w / 2 + Math.cos(a) * r; y = v.h / 2 + Math.sin(a) * r; col = P.blue; }
        else { var arm = i % 3, rr = Math.pow(rnd(), 0.6), th = rr * 7 + arm * 2.094 + (rnd() - 0.5) * 0.5; x = w / 2 + Math.cos(th) * rr * w * 0.45; y = v.h / 2 + Math.sin(th) * rr * v.h * 0.42; col = rr < 0.2 ? P.warn : P.acc; }
        g.globalAlpha = 0.75; g.fillStyle = col; g.fillRect(x, y, 1.6, 1.6);
      }
      g.globalAlpha = 1;
    });
  }
  function ksize() {
    if (!kumoOn || !kr) return;
    var w = kwidth();
    var mh = Math.ceil(kr.scrollHeight || kr.offsetHeight || (kr.getBoundingClientRect ? kr.getBoundingClientRect().height : 0) || 0);
    var h = Math.max(mh, st.height || 0, 60);
    st.w = w; st.h = h;
    if (st.reported !== h) { st.reported = h; notify('ui/notifications/size-changed', { width: w, height: h }); }
  }
  function kumoBuild(w) {
    kclear(kr); kRx = [];
    kRefs = { tables: {}, sparks: [], tabs: {}, viz: [] };
    st.ctl = {}; initCtl(st.spec);
    var kp = pal(), kStyle = { gap: '14px' };
    if (st.tokens) {
      if (st.tokens.bg) kStyle['--color-kumo-canvas'] = kp.bg;
      if (st.tokens.card) { kStyle['--color-kumo-base'] = kp.card; kStyle['--color-kumo-elevated'] = kp.card; kStyle['--color-kumo-control'] = kp.card; }
      if (st.tokens.fg) { kStyle['--text-color-kumo-default'] = kp.fg; kStyle['--text-color-kumo-strong'] = kp.fg; }
      if (st.tokens.mut) kStyle['--text-color-kumo-subtle'] = kp.mut;
      if (st.tokens.brand || st.tokens.acc) { kStyle['--color-kumo-brand'] = kp.acc; kStyle['--text-color-kumo-brand'] = kp.acc; kStyle['--color-kumo-badge-orange'] = kp.acc; }
      if (st.tokens.line) { kStyle['--color-kumo-line'] = kp.line; kStyle['--color-kumo-hairline'] = kp.line; }
      if (st.tokens.good) kStyle['--color-kumo-success'] = kp.good;
      if (st.tokens.warn) kStyle['--color-kumo-warning'] = kp.warn;
      if (st.tokens.bad) kStyle['--color-kumo-danger'] = kp.bad;
    }
    var root = kel('div', 'flex flex-col min-w-0', { 'data-kumo-root': 'true', style: kStyle });
    if (st.title) root.appendChild(kel('h1', 'm-0 font-semibold text-kumo-default', { text: st.title, style: { fontSize: '20px', lineHeight: '1.25' } }));
    root.appendChild(st.spec ? kNode(st.spec, 'spec', w - 32) : kel('p', 'm-0 text-base text-kumo-subtle', { text: 'waiting for cosmic_render tool input\u2026' }));
    kr.appendChild(root);
    kBuilt = st.spec; kW = w; kTh = st.theme;
    kVizDraw();
    if (kTimer && typeof clearInterval === 'function') { clearInterval(kTimer); kTimer = 0; }
    if (kRefs.sparks.some(function (r) { return r.n.live; }) && typeof setInterval === 'function') kTimer = setInterval(function () { if (!D.hidden) kTick(); }, 250);
  }
  function kumoLayout() {
    var w = kwidth(), html = HTML;
    if (!kumoOn) {
      kumoOn = true; st.reported = 0;
      cv.style.display = 'none';
      for (var sk in st.scenes) if (st.scenes[sk].el) st.scenes[sk].el.style.display = 'none';
      for (var pk in promoEls) promoEls[pk].style.display = 'none';
      if (promo) promo.path = null;
      kr.hidden = false;
      if (kcss) kcss.media = 'all';
      html.setAttribute('data-renderer', 'kumo');
      if (!kRO && typeof ResizeObserver === 'function') { kRO = new ResizeObserver(function () { ksize(); }); kRO.observe(kr); }
    }
    html.setAttribute('data-theme', st.theme);
    html.setAttribute('data-mode', st.theme);
    kr.style.minHeight = st.height ? st.height + 'px' : '';
    anim = false;
    if (kBuilt !== st.spec || kW !== w || kTh !== st.theme || !kr.lastChild) kumoBuild(w);
    mirror();
    ksize();
  }
  function kumoOff() {
    kumoOn = false; kBuilt = null; st.reported = 0;
    if (kTimer && typeof clearInterval === 'function') { clearInterval(kTimer); kTimer = 0; }
    kclear(kr); kr.hidden = true;
    if (kcss) kcss.media = 'not all';
    cv.style.display = '';
    HTML.setAttribute('data-renderer', 'canvas');
  }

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
  function parsePartial(raw) {
    if (raw && typeof raw === 'object') return raw;
    if (typeof raw !== 'string') return null;
    var str = raw.trim();
    if (!str || (str[0] !== '{' && str[0] !== '[')) return null;
    try { return JSON.parse(str); } catch (_) {}
    var out = '', stack = [], inStr = false, esc = false;
    for (var i = 0; i < str.length; i++) {
      var ch = str[i];
      if (inStr) {
        out += ch;
        if (esc) esc = false;
        else if (ch === '\\') esc = true;
        else if (ch === '"') inStr = false;
        continue;
      }
      if (ch === '"') { inStr = true; out += ch; continue; }
      if (ch === '{' || ch === '[') { stack.push(ch === '{' ? '}' : ']'); out += ch; continue; }
      if (ch === '}' || ch === ']') { if (stack.length) stack.pop(); out += ch; continue; }
      out += ch;
    }
    if (inStr) { if (esc) out = out.slice(0, -1); out += '"'; }
    var trimmed = out.replace(/[,\s]+$/, '');
    for (var k = 0; k < 4; k++) {
      try { return JSON.parse(trimmed + stack.slice().reverse().join('')); } catch (_) {}
      var next = trimmed
        .replace(/,\s*"[^"]*"\s*:\s*$/, '')
        .replace(/,\s*"[^"]*"\s*$/, '')
        .replace(/\{\s*"[^"]*"\s*:\s*$/, '{')
        .replace(/\{\s*"[^"]*"\s*$/, '{')
        .replace(/[:,\s]+$/, '');
      if (next === trimmed) break;
      trimmed = next;
    }
    try { return JSON.parse(trimmed + stack.slice().reverse().join('')); } catch (_) { return null; }
  }
  function streamCosm(src, meta) {
    if (typeof src !== 'string' || !src.trim()) return false;
    var spec = cosmToJson(src);
    if (!spec || !spec.type) return false;
    var next = Object.assign({ renderer: st.renderer, theme: st.theme }, meta || {}, { spec: spec });
    apply(next, 'stream');
    return true;
  }
  function stream(raw) {
    if (typeof raw !== 'string' || !raw.trim()) return false;
    var parsed = parsePartial(raw);
    if (parsed && typeof parsed === 'object') {
      if (typeof parsed.cosm === 'string' && parsed.cosm.trim()) return streamCosm(parsed.cosm, parsed);
      if (parsed.spec && typeof parsed.spec === 'object') { apply(parsed, 'stream'); return true; }
      if (parsed.type) { apply({ spec: parsed, renderer: st.renderer, theme: st.theme }, 'stream'); return true; }
    }
    if (!/^\s*[{\[]/.test(raw)) return streamCosm(raw);
    return false;
  }
  function apply(a, source) {
    if (!a || typeof a !== 'object') return;
    if (!a.spec && typeof a.cosm === 'string' && a.cosm.trim()) a = Object.assign({}, a, { spec: cosmToJson(a.cosm) });
    if (typeof a.patch === 'string' && a.patch.trim()) {
      var base = a.spec || st.spec || COSMIC_DEFAULT.spec;
      a = Object.assign({}, a, { spec: applyCosmPatch(base, a.patch) });
      source = 'stream';
    }
    if (a.spec && typeof a.spec === 'object') {
      if (promo && promo.path) commitField(false);
      if (source === 'stream' && st.spec) {
        st.spec = a.spec;
      } else {
        for (var sk in st.scenes) dropScene(st.scenes[sk]);
        st.spec = a.spec; st.live = {}; st.swarms = {}; st.values = {}; st.fields = {}; st.tables = {}; st.scenes = {}; st.tdrag = null; st.orbit = null;
        st.bools = {}; st.choice = {}; st.tabs = {}; st.filters = {}; st.ease = {}; st.codeTok = {}; st.copyT = {}; lastCtx = null;
      }
      if (a.renderer === 'kumo' || a.renderer === 'canvas') st.renderer = a.renderer; kBuilt = null;
    }
    else if (!st.spec) { st.spec = COSMIC_DEFAULT.spec; lastCtx = null; }
    if (a.title != null) st.title = String(a.title); else if (!a.spec && !st.title) st.title = COSMIC_DEFAULT.title;
    if (a.theme === 'dark' || a.theme === 'light') st.theme = a.theme;
    else if (a.theme && typeof a.theme === 'object') {
      if (a.theme.mode === 'dark' || a.theme.mode === 'light') st.theme = a.theme.mode;
      st.tokens = Object.assign({}, a.theme, a.tokens || {});
    }
    if (a.tokens && typeof a.tokens === 'object') st.tokens = Object.assign({}, st.tokens || {}, a.tokens);
    if (!a.spec && (a.renderer === 'kumo' || a.renderer === 'canvas')) st.renderer = a.renderer;
    if (typeof a.height === 'number' && isFinite(a.height)) st.height = Math.max(0, Math.min(4000, a.height));
    st.source = source;
    relayout();
    if (lastCtx == null) lastCtx = JSON.stringify(ctxState()); // baseline: only real changes notify the model
  }
  W.addEventListener('message', function (e) {
    var m = e.data;
    if (!m || typeof m !== 'object' || m.jsonrpc !== '2.0') return;
    if (m.id != null && !m.method) { var cb = pending[m.id]; if (cb) { delete pending[m.id]; cb(m.error ? null : (m.result || {})); } return; }
    var p = m.params || {};
    if (m.method === 'ui/notifications/tool-input' || m.method === 'ui/notifications/tool-input-partial') { var arg = p.arguments != null ? p.arguments : p; var srcTag = m.method === 'ui/notifications/tool-input-partial' ? 'stream' : 'tool-input'; if (typeof arg === 'string') stream(arg); else apply(arg, srcTag); }
    else if (m.method === 'ui/notifications/tool-result') apply(extract(p), 'tool-result');
    else if (m.method === 'ui/notifications/host-context-changed') { if (p.theme === 'dark' || p.theme === 'light') { st.theme = p.theme; relayout(); } }
    else if (m.id != null && (m.method === 'ui/resource-teardown' || m.method === 'ping')) post({ jsonrpc: '2.0', id: m.id, result: {} });
  });
  W.addEventListener('resize', function () { relayout(); });
  D.addEventListener('visibilitychange', function () { if (!D.hidden) wake(); });
  var api = { state: st, apply: apply, stream: stream, streamCosm: streamCosm, patch: function (p) { if (!st.spec || typeof p !== 'string' || !p.trim()) return false; var next = applyCosmPatch(st.spec, p); if (!next || !next.__cosmPatchMatched) return false; apply({ spec: next }, 'stream'); return true; }, parsePartial: parsePartial, relayout: relayout, layout: function () { return lay; }, fire: fire, input: function () { return promo && promo.el; },
    sortTable: function (path, c) { sortTable(path, c); if (kumoOn) for (var k in kRefs.tables) kRefs.tables[k].forEach(function (r) { if (r.path === path) kTableBody(r); }); },
    kumo: function () { return kumoOn; }, kumoRoot: function () { return kr; }, kumoTable: function (tid) { var r = (kRefs.tables[tid] || [])[0]; return r ? r.count : null; },
    switchTab: function (tabsId, id) { var n = findTabs(tabsId); return n ? (kumoOn ? kSwitchTab(n, id) : switchTab(n, id)) : false; },
    setFilter: function (tid, q) { if (!kumoOn) return setFilter(tid, q); var ch = (st.filters[tid] || '') !== (q == null ? '' : String(q)); kFilter(tid, q); return ch; }, setSortBy: function (tid, col) { return kumoOn ? (kSort(tid, col), true) : setSortBy(tid, col); }, evalExpr: evalExpr, values: collect, context: ctxState, codeLine: codeLine, tableOrder: function (path) { var t = st.tables[path]; return t ? tableOrder(t) : null; },
    destroy: function () { if (kTimer && typeof clearInterval === 'function') { clearInterval(kTimer); kTimer = 0; } if (kRO) { try { kRO.disconnect(); } catch (e) {} } for (var sk in st.scenes) dropScene(st.scenes[sk]); } };
  if (!host) W.__cosmicApp = api;
  relayout();
  if (!host) {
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
  return api;
}

// Kumo theme bridge: cosmic warm obsidian / warm paper mapped onto Kumo tokens. Ships inside the disabled kumo stylesheet.
export const KUMO_THEME_CSS = "#kumo-root{box-sizing:border-box;padding:16px;font-family:ui-sans-serif,system-ui,-apple-system,\"Segoe UI\",Roboto,sans-serif;color:var(--text-color-kumo-default);-webkit-font-smoothing:antialiased}html[data-renderer=kumo],html[data-renderer=kumo] body{background:var(--color-kumo-canvas);overflow:hidden}#kumo-root table{border-collapse:collapse}#kumo-root th{position:sticky;top:0;z-index:1}#kumo-root select{-webkit-appearance:none;appearance:none}#kumo-root input,#kumo-root textarea{font-size:16px}#kumo-root{position:relative}:root[data-renderer=kumo][data-mode=dark]{color-scheme:dark;--color-kumo-canvas:#141312;--color-kumo-base:#1c1a18;--color-kumo-elevated:#1c1a18;--color-kumo-recessed:#171614;--color-kumo-control:#1c1a18;--color-kumo-tint:#24211e;--color-kumo-fill:#2e2a26;--color-kumo-line:#2e2a26;--color-kumo-hairline:#26231f;--color-kumo-brand:#f38020;--text-color-kumo-default:#f1ede6;--text-color-kumo-strong:#fbf8f3;--text-color-kumo-subtle:#9a928a;--text-color-kumo-brand:#f38020;--color-kumo-badge-orange:#f38020;--color-kumo-badge-neutral-subtle:#d6cfc7;--color-kumo-success:#5fbf7f;--color-kumo-success-tint:rgba(95,191,127,0.16);--color-kumo-warning:#f59e0b;--color-kumo-warning-tint:rgba(245,158,11,0.16);--color-kumo-danger:#f87171;--color-kumo-danger-tint:rgba(248,113,113,0.16)}:root[data-renderer=kumo][data-mode=light]{color-scheme:light;--color-kumo-canvas:#faf9f7;--color-kumo-base:#ffffff;--color-kumo-elevated:#ffffff;--color-kumo-recessed:#f3f1ed;--color-kumo-control:#ffffff;--color-kumo-tint:#f3f1ed;--color-kumo-fill:#e6e1da;--color-kumo-line:#e6e1da;--color-kumo-hairline:#eeeae4;--color-kumo-brand:#f38020;--text-color-kumo-default:#1c1a18;--text-color-kumo-strong:#0f0e0d;--text-color-kumo-subtle:#6f6860;--text-color-kumo-brand:#c2600f;--color-kumo-badge-orange:#f38020;--color-kumo-badge-neutral-subtle:#575049;--color-kumo-success:#15803d;--color-kumo-success-tint:rgba(21,128,61,0.12);--color-kumo-warning:#b45309;--color-kumo-warning-tint:rgba(180,83,9,0.12);--color-kumo-danger:#dc2626;--color-kumo-danger-tint:rgba(220,38,38,0.12)}";
// zero external URLs in ui://cosmic/app: the tailwind license banner keeps its text, minus the scheme.
const KUMO_CSS_INLINE = KUMO_CSS.replace(/https?:\/\//g, "");

export function appHTML() {
  const lib = [row, col, solveLayout, drawTextWrap, expandCosmComponents, cosmToJson, applyCosmPatch].map((f) => f.toString()).join('\n');
  const def = JSON.stringify({ title: DEFAULT_TITLE, spec: normalizeSpec(DEFAULT_SPEC) }).replace(/</g, '\\u003c');
  return `<!doctype html>
<html lang="en" data-theme="dark">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="dark light">
<title>cosmic Gen-UI Runtime</title>
<style>html,body{margin:0;padding:0;background:#141312;overflow:hidden}html[data-theme=light],html[data-theme=light] body{background:#faf9f7}canvas{display:block;width:100%;height:60px;touch-action:pan-y;outline:none;-webkit-tap-highlight-color:transparent}canvas.g3{position:absolute;width:auto;height:auto;border-radius:12px;touch-action:none;cursor:grab}.cf{position:absolute;display:none;box-sizing:border-box;margin:0;border:0;outline:none;background:transparent;font:400 16px ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;padding:0 34px 0 11px;border-radius:8px;-webkit-appearance:none;appearance:none}.cf::placeholder{color:var(--cf-mut,#9a928a);opacity:1}.cf.cta{padding:7px 11px 8px 11px;line-height:22px;resize:none;white-space:pre-wrap;overflow:auto}.sr{position:absolute;left:-9999px;top:0;width:1px;height:1px;overflow:hidden}#kumo-root[hidden]{display:none!important}</style>
<style id="kumo-css" media="not all">/* @cloudflare/kumo 2.19.0 kumo-standalone.css — enabled only when renderer: "kumo" */
${KUMO_CSS_INLINE}
${KUMO_THEME_CSS}</style>
</head>
<body>
<canvas id="c" tabindex="0" role="img" aria-label="cosmic generative UI"></canvas>
<div id="sr" class="sr" aria-live="polite"></div>
<div id="kumo-root" hidden></div>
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

export async function handleRpc(msg, opts) {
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
        instructions: 'Call cosmic_render to show a live, interactive canvas UI (or renderer: "kumo" for real @cloudflare/kumo 2.19.0 DOM components from the same spec) (metrics, live sparklines, sliders, buttons, toggles, selects, checkboxes, tabs, fields, textareas, bar charts, progress, badges, code blocks, kv strips, dividers, sortable filterable tables and WebGL2 scene3d viewports in col/row layouts). Local bindings: field.filterTable filters a table per keystroke; button.submit sends the listed controls as one JSON payload; tabs switch locally. The host renders it with the ui://cosmic/app MCP App; taps, slider commits and field submits arrive back as user messages, and controls with an event config call tools back (cosmic_emit_event POSTs a SEP-3415 MCP Events webhook).',
      });
    }
    case 'ping': return rpcOk(msg.id, {});
    case 'tools/list': return rpcOk(msg.id, { tools: MCP_TOOLS });
    case 'tools/call':
      if (p.name === COSMIC_RENDER_TOOL.name) return rpcOk(msg.id, callCosmicRender(p.arguments));
      if (p.name === EVENT_TOOL) return rpcOk(msg.id, await callEmitEvent(p.arguments, opts));
      return rpcErr(msg.id, -32602, `Unknown tool: ${p.name}`);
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
    tools: [{ name: COSMIC_RENDER_TOOL.name, description: COSMIC_RENDER_TOOL.description, resourceUri: MCP_UI_URI }, { name: EVENT_TOOL, description: COSMIC_EMIT_EVENT_TOOL.description, events: 'SEP-3415', allowedHosts: DEFAULT_EVENT_HOSTS }],
    resources: [MCP_RESOURCE],
    nodeTypes: MCP_NODE_TYPES,
    sceneModes: SCENE_MODES,
    renderers: RENDERERS,
    defaultRenderer: 'canvas',
    renderer: 'renderer: "canvas" | "kumo" — canvas = 60 FPS Canvas2D + WebGL2 (default); kumo = real @cloudflare/kumo 2.19.0 DOM components compiled from the same spec.',
    examples: {
      initialize: `curl -s ${url} -H 'content-type: application/json' -H 'accept: application/json, text/event-stream' -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"${MCP_PROTOCOL}","capabilities":{},"clientInfo":{"name":"curl","version":"1"}}}'`,
      toolsList: `curl -s ${url} -H 'content-type: application/json' -d '{"jsonrpc":"2.0","id":2,"method":"tools/list"}'`,
      render: `curl -s ${url} -H 'content-type: application/json' -d '{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"cosmic_render","arguments":{"title":"Hello","spec":{"type":"row","children":[{"type":"metric","label":"RPS","value":"12k"},{"type":"button","id":"go","label":"Go"}]}}}}'`,
      gadgets: `curl -s ${url} -H 'content-type: application/json' -d '{"jsonrpc":"2.0","id":5,"method":"tools/call","params":{"name":"cosmic_render","arguments":{"spec":{"type":"col","children":[{"type":"field","id":"q","label":"Ask","placeholder":"type and press Enter"},{"type":"table","columns":["city","rps"],"rows":[["SFO",1200],["LHR",980]]},{"type":"scene3d","mode":"galaxy"}]}}}}'`,
      controls: `curl -s ${url} -H 'content-type: application/json' -d '{"jsonrpc":"2.0","id":7,"method":"tools/call","params":{"name":"cosmic_render","arguments":{"spec":{"type":"tabs","id":"main","tabs":[{"id":"form","label":"Form","child":{"type":"col","children":[{"type":"field","id":"q","label":"Filter","filterTable":"t"},{"type":"table","id":"t","columns":["city","rps"],"rows":[["SFO",1200],["LHR",980]]},{"type":"toggle","id":"on","label":"Live"},{"type":"select","id":"env","options":["dev","prod"]},{"type":"button","id":"go","label":"Apply","submit":["q","on","env"]}]}},{"id":"stats","label":"Stats","child":{"type":"bar","items":[{"label":"SFO","value":1200},{"label":"LHR","value":980}]}}]}}}}'`,
      emitEvent: `curl -s ${url} -H 'content-type: application/json' -d '{"jsonrpc":"2.0","id":6,"method":"tools/call","params":{"name":"${EVENT_TOOL}","arguments":{"webhookUrl":"https://my.ax.cloudflare.dev/api/mcp-events/hook/mev_…","eventType":"cosmic.button","payload":{"id":"go"}}}}'`,
      kumo: `curl -s ${url} -H 'content-type: application/json' -d '{"jsonrpc":"2.0","id":8,"method":"tools/call","params":{"name":"cosmic_render","arguments":{"renderer":"kumo","title":"Hello Kumo","spec":{"type":"row","children":[{"type":"metric","label":"RPS","value":"12k"},{"type":"toggle","id":"live","label":"Live"},{"type":"button","id":"go","label":"Go"}]}}}}'`,
      readApp: `curl -s ${url} -H 'content-type: application/json' -d '{"jsonrpc":"2.0","id":4,"method":"resources/read","params":{"uri":"${MCP_UI_URI}"}}'`,
    },
  };
}

/** Streamable HTTP endpoint: POST JSON-RPC (single or batch), GET discovery JSON, OPTIONS preflight. */
export async function handleMcp(request, origin, opts) {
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
    const out = (await Promise.all(body.map((m) => handleRpc(m, opts)))).filter(Boolean);
    return out.length ? json(out) : new Response(null, { status: 202, headers: base });
  }
  const res = await handleRpc(body, opts);
  if (!res) return new Response(null, { status: 202, headers: base });
  return json(res);
}


export function parsePartialJson(raw) {
  if (raw && typeof raw === 'object') return raw;
  if (typeof raw !== 'string') return null;
  var s = raw.trim();
  if (!s || (s[0] !== '{' && s[0] !== '[')) return null;
  try { return JSON.parse(s); } catch (_) {}
  var out = '', stack = [], inStr = false, esc = false;
  for (var i = 0; i < s.length; i++) {
    var ch = s[i];
    if (inStr) {
      out += ch;
      if (esc) esc = false;
      else if (ch === '\\') esc = true;
      else if (ch === '"') inStr = false;
      continue;
    }
    if (ch === '"') { inStr = true; out += ch; continue; }
    if (ch === '{' || ch === '[') { stack.push(ch === '{' ? '}' : ']'); out += ch; continue; }
    if (ch === '}' || ch === ']') { if (stack.length) stack.pop(); out += ch; continue; }
    out += ch;
  }
  if (inStr) { if (esc) out = out.slice(0, -1); out += '"'; }
  var trimmed = out.replace(/[,\s]+$/, '');
  for (var k = 0; k < 4; k++) {
    var closed = trimmed + stack.slice().reverse().join('');
    try { return JSON.parse(closed); } catch (_) {}
    var next = trimmed
      .replace(/,\s*"[^"]*"\s*:\s*$/, '')
      .replace(/,\s*"[^"]*"\s*$/, '')
      .replace(/\{\s*"[^"]*"\s*:\s*$/, '{')
      .replace(/\{\s*"[^"]*"\s*$/, '{')
      .replace(/[:,\s]+$/, '');
    if (next === trimmed) break;
    trimmed = next;
  }
  try { return JSON.parse(trimmed + stack.slice().reverse().join('')); } catch (_) { return null; }
}

export function cosmicSpecSchema(origin = 'https://cosmic.customer0.dev') {
  return {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    $id: origin + '/schema.json',
    title: 'cosmic UI spec v0.1.0',
    description: 'Declarative, zero-code UI specification rendered to 60 FPS Canvas2D/WebGL2 or @cloudflare/kumo 2.19.0 DOM via MCP Apps (/mcp) or <cosmic-app> (/embed.js).',
    type: 'object',
    properties: COSMIC_RENDER_TOOL.inputSchema.properties,
    additionalProperties: false,
  };
}
