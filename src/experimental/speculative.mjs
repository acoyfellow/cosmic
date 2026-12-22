// speculative.mjs — Experiment #5: Negative-Latency Hover-Speculative Pre-Paint.
// Zero-dependency ESM.

const num = (v, d) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
const nowNs = () => process.hrtime.bigint();
const toMicros = (dtNs) => Number(dtNs) / 1000;

const TAG_MAP = {
  col: 'col', row: 'row', h: 'heading', heading: 'heading', t: 'text', text: 'text',
  m: 'metric', metric: 'metric', btn: 'button', button: 'button', sld: 'slider', slider: 'slider',
  tgl: 'toggle', toggle: 'toggle', sel: 'select', select: 'select', chk: 'checkbox', checkbox: 'checkbox',
  fld: 'field', field: 'field', ta: 'textarea', textarea: 'textarea', tbl: 'table', table: 'table',
  bar: 'bar', kv: 'kv', prog: 'progress', progress: 'progress', bdg: 'badge', b: 'badge', badge: 'badge',
  spk: 'sparkline', sparkline: 'sparkline', code: 'code', hr: 'divider', divider: 'divider',
  link: 'link', a: 'link', tabs: 'tabs', tab: 'tab',
};
const TONE_WORDS = new Set(['brand', 'good', 'warn', 'bad', 'mut', 'fg', 'acc']);
const STACKABLE = new Set(['col', 'row', 'tabs', 'tab', 'table', 'kv', 'bar']);

export function parseVal(v) {
  if (v === 'true') return true;
  if (v === 'false') return false;
  if (/^[+-]?\d+(\.\d+)?%$/.test(v)) return Number(v.slice(0, -1));
  if (/^[+-]?\d+(\.\d+)?$/.test(v)) return Number(v);
  return v;
}

export function tokenizeLine(line) {
  const out = []; let i = 0; const n = line.length;
  while (i < n) {
    while (i < n && (line[i] === ' ' || line[i] === '\t')) i++;
    if (i >= n) break;
    const c = line[i];
    if (c === '"' || c === "'") {
      const q = c; i++; let buf = '';
      while (i < n && line[i] !== q) { if (line[i] === '\\' && i + 1 < n) { i++; buf += line[i++]; } else buf += line[i++]; }
      if (i < n && line[i] === q) i++;
      out.push({ q: true, v: buf });
    } else {
      const start = i;
      while (i < n && line[i] !== ' ' && line[i] !== '\t') {
        if ((line[i] === '"' || line[i] === "'") && i > start && line[i - 1] === '=') {
          const q = line[i++]; while (i < n && line[i] !== q) { if (line[i] === '\\') i++; i++; } if (i < n) i++;
        } else i++;
      }
      out.push({ q: false, v: line.slice(start, i) });
    }
  }
  return out;
}

function splitProps(tokens) {
  const pos = []; const props = {};
  for (const tok of tokens) {
    if (!tok.q && tok.v.startsWith('#') && tok.v.length > 1) props.id = tok.v.slice(1);
    else if (!tok.q && tok.v.includes('=') && !tok.v.startsWith('=')) {
      const eq = tok.v.indexOf('='); const k = tok.v.slice(0, eq); let raw = tok.v.slice(eq + 1);
      if ((raw.startsWith('"') && raw.endsWith('"')) || (raw.startsWith("'") && raw.endsWith("'"))) raw = raw.slice(1, -1);
      props[k] = parseVal(raw);
    } else pos.push(tok.v);
  }
  return { pos, props };
}

function buildNode(tag, pos, props, rawLine) {
  const type = TAG_MAP[tag] ?? 'text';
  const n = { type, ...props };
  if (n.id != null) n.id = String(n.id);
  if (type === 'col' || type === 'row') { n.gap = num(n.gap, 12); n.pad = num(n.pad, n.card ? 14 : 0); if (type === 'row') n.stackBelow = num(n.stackBelow, 480); n.children = []; }
  else if (type === 'heading') { n.text = pos[0] ?? n.text ?? 'Untitled'; n.size = num(n.size, 22); }
  else if (type === 'text') { n.text = pos[0] ?? n.text ?? ''; n.tone = TONE_WORDS.has(n.tone) ? n.tone : (TONE_WORDS.has(pos[1]) ? pos[1] : 'fg'); }
  else if (type === 'metric') { n.label = pos[0] ?? n.label ?? 'Metric'; n.value = pos[1] ?? n.value ?? '—'; if (pos[2] != null) n.unit = pos[2]; }
  else if (type === 'badge') { n.text = pos[0] ?? n.text ?? n.label ?? 'badge'; if (TONE_WORDS.has(pos[1])) n.tone = pos[1]; }
  else if (type === 'button') { n.label = pos[0] ?? n.label ?? 'Button'; if (pos[1] === 'primary' || pos[1] === 'ghost') n.variant = pos[1]; }
  else if (type === 'table') {
    const pipe = rawLine.indexOf('|');
    n.columns = pipe >= 0 ? rawLine.slice(pipe + 1).split('|').map((s) => parseVal(s.trim())) : (Array.isArray(n.columns) ? n.columns : []);
    n.rows = [];
  } else if (type === 'kv' || type === 'bar') n.items = [];
  else if (type === 'tabs' || type === 'tab') n.children = [];
  return n;
}

export function cosmToJson(src) {
  const root = { type: 'col', gap: 0, pad: 0, children: [] };
  const stack = [{ indent: -1, node: root }];
  for (const raw of String(src ?? '').replace(/\r\n?/g, '\n').split('\n')) {
    const trimmed = raw.trim();
    if (!trimmed || trimmed.startsWith('//')) continue;
    const indent = raw.length - raw.trimStart().length;
    while (stack.length > 1 && stack[stack.length - 1].indent >= indent) stack.pop();
    const parent = stack[stack.length - 1].node;
    if (parent.type === 'table' && trimmed.includes('|')) { parent.rows.push(trimmed.split('|').map((c) => parseVal(c.trim()))); continue; }
    if (parent.type === 'kv' && trimmed.includes(':')) { const i = trimmed.indexOf(':'); parent.items.push({ k: trimmed.slice(0, i).trim(), v: trimmed.slice(i + 1).trim() }); continue; }
    if (parent.type === 'bar') { const { pos } = splitProps(tokenizeLine(trimmed)); if (pos.length) { parent.items.push({ label: String(pos[0]), value: parseVal(String(pos[1] ?? 0)) }); continue; } }
    const toks = tokenizeLine(trimmed);
    if (!toks.length) continue;
    const { pos, props } = splitProps(toks.slice(1));
    const node = buildNode(String(toks[0].v).toLowerCase(), pos, props, trimmed);
    parent.children.push(node);
    if (STACKABLE.has(node.type)) stack.push({ indent, node });
  }
  return root;
}

export function renumber(spec) {
  let n = 0;
  (function walk(node) {
    if (!node || typeof node !== 'object') return;
    if (node.id == null || String(node.id).startsWith('~')) node.id = `~${node.type}${++n}`;
    if (Array.isArray(node.children)) for (const c of node.children) walk(c);
  })(spec);
  return spec;
}

function findById(node, id) {
  if (!node || typeof node !== 'object') return null;
  if (node.id === id) return node;
  if (Array.isArray(node.children)) { for (const c of node.children) { const h = findById(c, id); if (h) return h; } }
  return null;
}

function deleteById(node, id) {
  if (!node || typeof node !== 'object' || !Array.isArray(node.children)) return false;
  const idx = node.children.findIndex((c) => c && c.id === id);
  if (idx !== -1) { node.children.splice(idx, 1); return true; }
  for (const c of node.children) if (deleteById(c, id)) return true;
  return false;
}

export function applyCosmPatch(spec, patchText) {
  if (!spec || typeof spec !== 'object' || typeof patchText !== 'string' || !patchText.trim()) return spec;
  const root = structuredClone(spec);
  for (const rawLine of patchText.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('//') || line.startsWith('#')) continue;
    const mSet = line.match(/^(?:set|@)\s+#([^\s]+)\s+(.+)$/i);
    if (mSet) {
      const target = findById(root, mSet[1]); if (!target) continue;
      for (const tok of tokenizeLine(mSet[2])) {
        const eq = !tok.q ? tok.v.indexOf('=') : -1;
        if (eq > 0) {
          const k = tok.v.slice(0, eq); let v = tok.v.slice(eq + 1);
          if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
          target[k] = (k === 'text' || k === 'label' || k === 'tone' || k === 'unit' || k === 'expr') ? v : parseVal(v);
        } else if (tok.q) { if (target.type === 'text' || target.type === 'heading' || target.type === 'badge') target.text = tok.v; else target.label = tok.v; }
        else if (TONE_WORDS.has(tok.v)) target.tone = tok.v;
        else if (/^[+-]\d+(\.\d+)?%$/.test(tok.v)) target.delta = Number(tok.v.slice(0, -1));
      }
      continue;
    }
    const mDel = line.match(/^(?:del|rm|-)\s+#([^\s]+)$/i);
    if (mDel) { deleteById(root, mDel[1]); continue; }
    const mAdd = line.match(/^(?:add|\+)\s+(?:under\s+#([^\s]+)\s+)?(.+)$/i);
    if (mAdd) {
      const parent = mAdd[1] ? findById(root, mAdd[1]) : root; if (!parent) continue;
      const kids = cosmToJson(mAdd[2]).children;
      if (kids.length) { if (!Array.isArray(parent.children)) parent.children = []; parent.children.push(kids.length === 1 ? kids[0] : { type: 'col', gap: 12, pad: 0, children: kids }); }
    }
  }
  return root;
}

function measureNode(n, w, memo) {
  const width = Math.max(1, w);
  if (memo) { const hit = memo.get(n); if (hit !== undefined && hit.w === width) return hit.h; }
  let h = 40;
  if (n.type === 'col' || n.type === 'row') {
    const pad = num(n.pad, 0); const gap = num(n.gap, 12); const inner = Math.max(1, width - pad * 2); const kids = n.children || [];
    if (!kids.length) h = pad * 2;
    else if (n.type === 'col' || inner < num(n.stackBelow, 480)) { h = pad * 2 + kids.reduce((s, k, i) => s + measureNode(k, inner, memo) + (i < kids.length - 1 ? gap : 0), 0); }
    else { const avail = Math.max(1, inner - gap * (kids.length - 1)); const kw = avail / kids.length; h = pad * 2 + Math.max(...kids.map((k) => measureNode(k, kw, memo))); }
  } else if (n.type === 'heading') h = Math.max(num(n.size, 22) * 1.3, 28);
  else if (n.type === 'text') h = Math.max(21, Math.ceil(String(n.text || '').length / Math.max(12, width / 7.5)) * 21);
  else if (n.type === 'metric') h = 78;
  else if (n.type === 'badge') h = 24;
  else if (n.type === 'button') h = 44;
  else if (n.type === 'table') h = 28 + (n.rows || []).length * 24;
  else if (n.type === 'kv') h = 8 + (n.items || []).length * 22;
  else if (n.type === 'bar') h = 8 + (n.items || []).length * 26;
  else if (n.type === 'divider') h = 1;
  if (memo) memo.set(n, { w: width, h });
  return h;
}

function layoutNode(n, x, y, w, out, memo) {
  const rect = Object.freeze({ id: n.id, type: n.type, x, y, w, h: measureNode(n, w, memo) });
  out.push(rect);
  if (n.type !== 'col' && n.type !== 'row') return;
  const pad = num(n.pad, 0); const gap = num(n.gap, 12); const inner = Math.max(1, w - pad * 2); const kids = n.children || [];
  if (!kids.length) return;
  if (n.type === 'col' || inner < num(n.stackBelow, 480)) {
    let cy = y + pad;
    for (const kid of kids) { const kh = measureNode(kid, inner, memo); layoutNode(kid, x + pad, cy, inner, out, memo); cy += kh + gap; }
  } else {
    const avail = Math.max(1, inner - gap * (kids.length - 1)); const kw = avail / kids.length;
    let cx = x + pad;
    for (const kid of kids) { layoutNode(kid, cx, y + pad, kw, out, memo); cx += kw + gap; }
  }
}

export function solveLayout(spec, width = 960) {
  const out = []; const memo = new Map();
  layoutNode(spec, 0, 0, width, out, memo);
  const byId = new Map();
  for (const r of out) if (r.id != null) byId.set(r.id, r);
  return Object.freeze({ width, height: out.length ? out[0].h : 0, rects: Object.freeze(out), byId });
}

export class SpeculativeSolver {
  constructor(base, opts = {}) {
    this.width = num(opts.width, 960);
    this.predictions = Object.freeze({ ...(opts.predictions || {}) });
    this.yieldFn = typeof opts.yield === 'function' ? opts.yield : () => Promise.resolve();
    this.now = typeof opts.now === 'function' ? opts.now : nowNs;
    this.spec = typeof base === 'string' ? cosmToJson(base) : structuredClone(base);
    renumber(this.spec);
    this.version = 0; this.cache = new Map(); this.inflight = new Map();
    this.stats = { hovers: 0, dedupedHovers: 0, unknownTargets: 0, preSolves: 0, stalePreSolves: 0, solves: 0, coldSolves: 0, hits: 0, misses: 0, swaps: 0 };
    this.current = this._solve(this.spec, null, null, 0);
  }
  get hitRate() { const t = this.stats.hits + this.stats.misses; return t ? this.stats.hits / t : 0; }
  get frame() { return this.current; }
  cachedIds() { return [...this.cache.keys()]; }
  _solve(spec, patch, targetId, baseVersion) {
    const t0 = this.now(); const layout = solveLayout(spec, this.width); this.stats.solves++;
    return Object.freeze({ version: baseVersion + 1, width: this.width, height: layout.height, rects: layout.rects, byId: layout.byId, spec, patch, targetId, solveMicros: toMicros(this.now() - t0) });
  }
  onHover(id) {
    this.stats.hovers++;
    if (!this.current.byId.has(id)) { this.stats.unknownTargets++; return Promise.resolve(null); }
    const patch = this.predictions[id]; if (patch == null) return Promise.resolve(null);
    const cached = this.cache.get(id); if (cached && cached.baseVersion === this.version) { this.stats.dedupedHovers++; return Promise.resolve(cached); }
    const pending = this.inflight.get(id); if (pending) { this.stats.dedupedHovers++; return pending; }
    const baseVersion = this.version; const baseSpec = this.spec;
    const p = (async () => {
      try {
        await this.yieldFn();
        if (this.version !== baseVersion) { this.stats.stalePreSolves++; return null; }
        const t0 = this.now();
        const spec = applyCosmPatch(baseSpec, patch); renumber(spec);
        const frame = this._solve(spec, patch, id, baseVersion);
        if (this.version !== baseVersion) { this.stats.stalePreSolves++; return null; }
        const entry = Object.freeze({ targetId: id, patch, baseVersion, spec, frame, solveMicros: toMicros(this.now() - t0) });
        this.cache.set(id, entry); this.stats.preSolves++; return entry;
      } catch { return null; }
    })();
    this.inflight.set(id, p);
    const done = () => { if (this.inflight.get(id) === p) this.inflight.delete(id); };
    p.then(done, done);
    return p;
  }
  onPointerDown(id) {
    const t0 = this.now();
    const entry = this.cache.get(id);
    if (entry !== undefined && entry.baseVersion === this.version) {
      this.spec = entry.spec; this.current = entry.frame; this.version++; this.cache.clear();
      this.stats.hits++; this.stats.swaps++;
      return { hit: true, targetId: id, frame: entry.frame, patch: entry.patch, swapMicros: toMicros(this.now() - t0) };
    }
    const patch = this.predictions[id]; let frame;
    if (patch != null) {
      const spec = applyCosmPatch(this.spec, patch); renumber(spec);
      frame = this._solve(spec, patch, id, this.version);
      this.spec = spec; this.current = frame; this.version++; this.cache.clear(); this.stats.coldSolves++;
    } else frame = this.current;
    this.stats.misses++; this.stats.swaps++;
    return { hit: false, targetId: id, frame, patch: patch ?? null, swapMicros: toMicros(this.now() - t0) };
  }
}
