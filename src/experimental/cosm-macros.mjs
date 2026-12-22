// cosm-macros.mjs — zero-dependency ESM parameterized COSM macros (@use)
export const DEFAULT_MAX_DEPTH = 8;

export class MacroError extends Error {
  constructor(message, info = {}) {
    super(message);
    this.name = 'MacroError';
    this.code = info.code || 'MACRO_ERROR';
    this.macro = info.macro ?? null;
    this.line = info.line ?? null;
    this.depth = info.depth ?? null;
    this.chain = info.chain ?? null;
  }
}

export class CosmParseError extends Error {
  constructor(message, line = null) {
    super(message);
    this.name = 'CosmParseError';
    this.line = line;
  }
}

function readQuoted(src, start) {
  let i = start + 1;
  let out = '';
  while (i < src.length) {
    const c = src[i];
    if (c === '\\') {
      const n = src[i + 1];
      if (n === undefined) throw new CosmParseError('unterminated escape in quoted string');
      if (n === 'n') out += '\n';
      else if (n === 't') out += '\t';
      else out += n;
      i += 2;
      continue;
    }
    if (c === '"') return { value: out, next: i + 1 };
    out += c;
    i++;
  }
  throw new CosmParseError('unterminated quoted string');
}

function parseUseArgs(str, macroName, line) {
  const named = Object.create(null);
  const positional = [];
  const s = str ?? '';
  let i = 0;
  const readValue = () => {
    while (i < s.length && /\s/.test(s[i])) i++;
    if (s[i] === '"') { const q = readQuoted(s, i); i = q.next; return q.value; }
    const start = i;
    while (i < s.length && !/\s/.test(s[i])) i++;
    return s.slice(start, i);
  };
  while (i < s.length) {
    while (i < s.length && /\s/.test(s[i])) i++;
    if (i >= s.length) break;
    if (s[i] === '"') { const q = readQuoted(s, i); i = q.next; positional.push(q.value); continue; }
    const start = i;
    while (i < s.length && !/[\s=]/.test(s[i]) && s[i] !== '"') i++;
    const word = s.slice(start, i);
    if (s[i] === '=') {
      i++;
      if (!word) throw new MacroError(`@use ${macroName}: empty parameter name (line ${line})`, { code: 'MACRO_BAD_ARGS', macro: macroName, line });
      named[word] = readValue();
    } else if (s[i] === '"' && word === '') {
      const q = readQuoted(s, i); i = q.next; positional.push(q.value);
    } else {
      positional.push(word);
    }
  }
  return { named, positional };
}

function getEntry(registry, name) {
  if (!registry) return undefined;
  if (registry instanceof Map) return registry.get(name);
  if (Object.prototype.hasOwnProperty.call(registry, name)) return registry[name];
  return undefined;
}

function normalizeEntry(entry, name) {
  if (typeof entry === 'string') return { template: entry, defaults: {}, params: [], strict: true };
  if (typeof entry === 'function') return { render: entry, defaults: {}, params: [], strict: false };
  if (entry && typeof entry === 'object') {
    const defaults = entry.defaults && typeof entry.defaults === 'object' ? { ...entry.defaults } : {};
    const params = Array.isArray(entry.params) ? [...entry.params] : [];
    if (typeof entry.render === 'function') return { render: entry.render, defaults, params, strict: entry.strict !== false };
    if (typeof entry.template === 'string') return { template: entry.template, defaults, params, strict: entry.strict !== false };
  }
  throw new MacroError(`macro "${name}" has an invalid registry entry`, { code: 'MACRO_BAD_ENTRY', macro: name });
}

function renderTemplate(template, values, info) {
  const used = new Set();
  const out = template.replace(/(\\)?\{\{\s*([A-Za-z_][A-Za-z0-9_-]*)\s*(?:=\s*([^}]*?))?\s*\}\}/g, (full, escaped, key, def) => {
    if (escaped) return full.slice(1);
    used.add(key);
    if (Object.prototype.hasOwnProperty.call(values, key)) return String(values[key]);
    if (def !== undefined) return def;
    throw new MacroError(`@use ${info.name}: missing required param "${key}" (line ${info.line})`, { code: 'MACRO_MISSING_PARAM', macro: info.name, line: info.line });
  });
  return { text: out, used };
}

function renderMacro(entry, name, args, line, strictOption) {
  const spec = normalizeEntry(entry, name);
  const values = Object.create(null);
  for (const k of Object.keys(spec.defaults)) values[k] = spec.defaults[k];
  if (args.positional.length) {
    if (!spec.params.length) throw new MacroError(`@use ${name}: unexpected positional argument "${args.positional[0]}" (line ${line})`, { code: 'MACRO_BAD_ARGS', macro: name, line });
    if (args.positional.length > spec.params.length) throw new MacroError(`@use ${name}: too many positional arguments (${args.positional.length} > ${spec.params.length}) (line ${line})`, { code: 'MACRO_BAD_ARGS', macro: name, line });
    args.positional.forEach((v, idx) => { values[spec.params[idx]] = v; });
  }
  for (const k of Object.keys(args.named)) values[k] = args.named[k];
  if (spec.render) return String(spec.render({ ...values }, { name, line }));
  const { text, used } = renderTemplate(spec.template, values, { name, line });
  const strict = strictOption !== false && spec.strict !== false;
  if (strict) {
    const allowed = new Set([...used, ...Object.keys(spec.defaults), ...spec.params]);
    for (const k of Object.keys(args.named)) {
      if (!allowed.has(k)) throw new MacroError(`@use ${name}: unknown param "${k}" (allowed: ${[...allowed].sort().join(', ') || 'none'}) (line ${line})`, { code: 'MACRO_UNKNOWN_PARAM', macro: name, line });
    }
  }
  return text;
}

const USE_RE = /^([ \t]*)@use[ \t]+([A-Za-z][A-Za-z0-9_-]*)(?:[ \t]+(.*))?$/;

function expandText(text, registry, opts, depth, stack, trace) {
  const lines = text.replace(/\r\n?/g, '\n').split('\n');
  const out = [];
  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    const m = USE_RE.exec(raw);
    if (!m) { out.push(raw); continue; }
    const baseIndent = m[1];
    const name = m[2];
    const argStr = m[3] ?? '';
    const lineNo = i + 1;
    const entry = getEntry(registry, name);
    if (entry === undefined) {
      if (opts.onMissing === 'keep') { out.push(raw); continue; }
      throw new MacroError(`@use ${name}: unknown macro (line ${lineNo})`, { code: 'MACRO_NOT_FOUND', macro: name, line: lineNo });
    }
    if (stack.includes(name)) {
      const chain = [...stack, name];
      throw new MacroError(`macro cycle detected: ${chain.join(' -> ')} (line ${lineNo})`, { code: 'MACRO_CYCLE', macro: name, line: lineNo, chain });
    }
    const nextDepth = depth + 1;
    if (nextDepth > opts.maxDepth) {
      throw new MacroError(`macro depth ${nextDepth} exceeds maxDepth ${opts.maxDepth} at "${name}" (line ${lineNo})`, { code: 'MACRO_DEPTH_EXCEEDED', macro: name, line: lineNo, depth: nextDepth });
    }
    const args = parseUseArgs(argStr, name, lineNo);
    const body = renderMacro(entry, name, args, lineNo, opts.strict);
    if (trace) {
      trace.expansions++;
      trace.macrosUsed[name] = (trace.macrosUsed[name] || 0) + 1;
      trace.maxDepth = Math.max(trace.maxDepth, nextDepth);
    }
    const expandedBody = expandText(body, registry, opts, nextDepth, [...stack, name], trace);
    for (const bl of expandedBody.split('\n')) {
      if (bl.trim() === '') continue;
      out.push(baseIndent + bl);
    }
  }
  return out.join('\n');
}

function normalizeOptions(options = {}) {
  return {
    maxDepth: Number.isInteger(options.maxDepth) && options.maxDepth > 0 ? options.maxDepth : DEFAULT_MAX_DEPTH,
    onMissing: options.onMissing === 'keep' ? 'keep' : 'error',
    strict: options.strict !== false,
  };
}

export function expandMacros(cosmText, registry = defaultRegistry, options = {}) {
  if (typeof cosmText !== 'string') throw new TypeError('expandMacros expects a COSM string');
  return expandText(cosmText, registry ?? {}, normalizeOptions(options), 0, [], null);
}

export function expandMacrosDetailed(cosmText, registry = defaultRegistry, options = {}) {
  if (typeof cosmText !== 'string') throw new TypeError('expandMacrosDetailed expects a COSM string');
  const trace = { expansions: 0, macrosUsed: {}, maxDepth: 0 };
  const text = expandText(cosmText, registry ?? {}, normalizeOptions(options), 0, [], trace);
  return { text, stats: trace };
}

const RANGE_RE = /^[+-]?\d+(?:\.\d+)?\.\.[+-]?\d+(?:\.\d+)?/;
const DELTA_RE = /^[+-]\d+(?:\.\d+)?%?/;
const NUM_RE = /^\d+(?:\.\d+)?%?/;
const PROP_RE = /^([A-Za-z_][A-Za-z0-9_-]*)=/;
const ID_RE = /^#([A-Za-z0-9_.:-]+)/;
const KIND_RE = /^([A-Za-z_][A-Za-z0-9_-]*)/;

function parseArgsInto(node, rest) {
  let i = 0;
  while (i < rest.length) {
    while (i < rest.length && /\s/.test(rest[i])) i++;
    if (i >= rest.length) break;
    const c = rest[i];
    if (c === '"') { const q = readQuoted(rest, i); node.args.push({ t: 'str', v: q.value }); i = q.next; continue; }
    const idm = ID_RE.exec(rest.slice(i));
    if (idm) { node.args.push({ t: 'id', v: idm[1] }); i += idm[0].length; continue; }
    const pm = PROP_RE.exec(rest.slice(i));
    if (pm) {
      const key = pm[1]; i += pm[0].length;
      let val;
      if (rest[i] === '"') { const q = readQuoted(rest, i); val = q.value; i = q.next; }
      else { const start = i; while (i < rest.length && !/\s/.test(rest[i])) i++; val = rest.slice(start, i); }
      node.props[key] = val;
      continue;
    }
    const slice = rest.slice(i);
    let m;
    if ((m = RANGE_RE.exec(slice))) { node.args.push({ t: 'range', v: m[0] }); i += m[0].length; continue; }
    if ((m = DELTA_RE.exec(slice))) { node.args.push({ t: 'delta', v: m[0] }); i += m[0].length; continue; }
    if ((m = NUM_RE.exec(slice))) { node.args.push({ t: 'num', v: m[0] }); i += m[0].length; continue; }
    const start = i;
    while (i < rest.length && !/\s/.test(rest[i])) i++;
    node.args.push({ t: 'word', v: rest.slice(start, i) });
  }
}

export function parseCosm(src) {
  if (typeof src !== 'string') throw new TypeError('parseCosm expects a COSM string');
  const root = { kind: 'root', args: [], props: {}, children: [] };
  const stack = [{ indent: -1, node: root }];
  const lines = src.replace(/\r\n?/g, '\n').split('\n');
  for (let idx = 0; idx < lines.length; idx++) {
    const raw = lines[idx];
    const trimmed = raw.trim();
    if (!trimmed || trimmed.startsWith('//')) continue;
    const indentRaw = /^[ \t]*/.exec(raw)[0];
    if (indentRaw.includes('\t')) throw new CosmParseError(`line ${idx + 1}: tabs are not allowed for indentation`, idx + 1);
    const indent = indentRaw.length;
    while (stack.length > 1 && indent <= stack[stack.length - 1].indent) stack.pop();
    const parent = stack[stack.length - 1].node;
    if (parent.kind === 'tbl' && trimmed.includes('|')) {
      parent.children.push({ kind: 'tr', cells: trimmed.split('|').map((c) => c.trim()), args: [], props: {}, children: [] });
      continue;
    }
    if (trimmed.startsWith('"')) {
      const node = { kind: 'bar-item', args: [], props: {}, children: [] };
      parseArgsInto(node, trimmed);
      parent.children.push(node);
      stack.push({ indent, node });
      continue;
    }
    const km = KIND_RE.exec(trimmed);
    if (!km) throw new CosmParseError(`line ${idx + 1}: expected node kind, got "${trimmed}"`, idx + 1);
    const kind = km[1];
    let rest = trimmed.slice(kind.length);
    let header;
    if (kind === 'tbl') {
      const bar = rest.indexOf('|');
      if (bar !== -1) { header = rest.slice(bar + 1).split('|').map((c) => c.trim()); rest = rest.slice(0, bar); }
    }
    const node = { kind, args: [], props: {}, children: [] };
    if (header) node.header = header;
    parseArgsInto(node, rest);
    parent.children.push(node);
    stack.push({ indent, node });
  }
  return root;
}

export function serializeCosm(ast) {
  const out = [];
  const walk = (node, depth) => {
    const pad = '  '.repeat(depth);
    for (const child of node.children) {
      if (child.kind === 'tr') { out.push(pad + child.cells.join(' | ')); continue; }
      let line = child.kind === 'bar-item' ? pad : pad + child.kind;
      for (const [k, v] of Object.entries(child.props)) line += ` ${k}=${/^[^\s"]+$/.test(String(v)) ? String(v) : JSON.stringify(String(v))}`;
      for (const a of child.args) line += ' ' + (a.t === 'str' ? JSON.stringify(a.v) : a.t === 'id' ? '#' + a.v : a.v);
      if (child.header) line += ' | ' + child.header.join(' | ');
      out.push(line);
      walk(child, depth + 1);
    }
  };
  walk(ast, 0);
  return out.join('\n');
}

const TOKEN_RE = /[A-Za-z_]+|\d+(?:\.\d+)?%?|[^\sA-Za-z\d]|\n/g;
export function tokenProxy(text) { const m = text.match(TOKEN_RE); return m ? m.length : 0; }
export function cosmMetrics(text) {
  const bytes = new TextEncoder().encode(text).length;
  const trimmed = text.trim();
  return { bytes, words: trimmed ? trimmed.split(/\s+/).length : 0, tokens: tokenProxy(text), lines: text ? text.split('\n').length : 0 };
}
export function measureCompression(source, registry = defaultRegistry, options = {}) {
  const expanded = expandMacros(source, registry, options);
  const before = cosmMetrics(source);
  const after = cosmMetrics(expanded);
  const r = (a, b) => (b === 0 ? 0 : a / b);
  const s = (a, b) => (b === 0 ? 0 : (1 - a / b) * 100);
  return {
    source, expanded,
    bytes: { before: before.bytes, after: after.bytes, ratio: r(after.bytes, before.bytes), savedPct: s(after.bytes, before.bytes) },
    words: { before: before.words, after: after.words, ratio: r(after.words, before.words), savedPct: s(after.words, before.words) },
    tokens: { before: before.tokens, after: after.tokens, ratio: r(after.tokens, before.tokens), savedPct: s(after.tokens, before.tokens) },
  };
}
export function averageCompression(patterns = PATTERNS, registry = defaultRegistry, options = {}) {
  const results = patterns.map((p) => ({ name: p.name, ...measureCompression(p.source, registry, options) }));
  const avg = (k) => results.reduce((sum, r) => sum + r[k].ratio, 0) / (results.length || 1);
  return { results, average: { bytesRatio: avg('bytes'), wordsRatio: avg('words'), tokensRatio: avg('tokens') } };
}

function splitCells(s) { return String(s ?? '').split('|').map((c) => c.trim()); }

export const defaultRegistry = {
  'kpi-row': { params: ['rps', 'p99', 'err'], template: 'row #kpis gap=8\n  m "RPS" {{rps}} req/s\n  m "p99" {{p99}} ms\n  m "err" {{err}}%' },
  dashboard: { params: ['title', 'rps', 'p99', 'err'], template: 'col #dashboard gap=12\n  h "{{title}}"\n  @use kpi-row rps={{rps}} p99={{p99}} err={{err}}\n  bar\n    "RPS" {{rps}}\n    "p99" {{p99}}\n  row\n    btn #refresh "Refresh" ghost\n    btn #deploy "Deploy" primary' },
  composer: { defaults: { model: 'Opus 5.6' }, template: 'row #composer gap=8\n  btn #attach "Attach" ghost\n  inp #msg "{{placeholder}}" grow\n  chip "{{model}}"\n  btn #send "Send" primary' },
  'audit-card': { params: ['service', 'status', 'score', 'passed', 'total'], template: 'col #audit gap=8\n  h "{{service}} · {{status}}"\n  row #scores\n    m "score" {{score}}\n    m "checks" {{passed}}/{{total}}\n  tbl #checks | Check | Result\n    schema | {{status}}\n    replay | {{status}}\n  row\n    btn #view "View audit" ghost\n    btn #rerun "Re-run" primary' },
  form: { defaults: { id: 'form' }, template: 'col #{{id}} gap=8\n  h "{{title}}"\n  inp #name "{{name}}"\n  inp #email "{{email}}"\n  sld #limit "Max RPS" 100..5000 1500\n  row\n    btn #save "Save" primary\n    btn #cancel "Cancel" ghost' },
  table: (p) => {
    const id = p.id || 'table';
    const cols = splitCells(p.cols || 'Col|Value');
    const rows = String(p.rows || '').split(';').map((r) => r.trim()).filter(Boolean);
    return [`col #${id}-card gap=8`, `  h "${p.title || id}"`, '  row #toolbar', '    btn #export "Export" ghost', '    btn #refresh "Refresh" ghost', `  tbl #${id} | ${cols.join(' | ')}`, ...rows.map((r) => `    ${splitCells(r).join(' | ')}`), '  row #foot', `    m "rows" ${rows.length}`].join('\n');
  },
};

export const PATTERNS = [
  { name: 'dashboard', source: '@use dashboard title="Edge Rate Limiter" rps=1420 p99=11.2 err=0.08' },
  { name: 'composer-pill', source: '@use composer placeholder="Message My AX"' },
  { name: 'audit-card', source: '@use audit-card service=scout status=ok score=98 passed=41 total=41' },
  { name: 'form', source: '@use form id=quota title="Quota Config" name="Rate Limit" email=ops@customer0.dev' },
  { name: 'table', source: '@use table id=colos title="Colo Latency" cols="Colo|p50|p99|Status" rows="EWR|4.1|9.8|ok;FRA|6.2|12.4|ok;SIN|7.9|14.1|ok;IAD|5.3|10.9|ok"' },
];
