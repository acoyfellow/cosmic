// status-card.mjs — Universal COSM Status/Audit Card Generator for *.customer0.dev. Zero-dep ESM.
export const MAX_CARD_LINES = 35;

const TAG_MAP = {
  col: 'col', row: 'row', h: 'heading', heading: 'heading', t: 'text', text: 'text',
  m: 'metric', metric: 'metric', btn: 'button', button: 'button', sld: 'slider', slider: 'slider',
  tgl: 'toggle', toggle: 'toggle', sel: 'select', select: 'select', chk: 'checkbox', checkbox: 'checkbox',
  fld: 'field', field: 'field', ta: 'textarea', textarea: 'textarea', tbl: 'table', table: 'table',
  bar: 'bar', kv: 'kv', prog: 'progress', progress: 'progress', bdg: 'badge', b: 'badge', badge: 'badge',
  spk: 'sparkline', sparkline: 'sparkline', code: 'code', hr: 'divider', divider: 'divider',
  link: 'link', a: 'link', video: 'video', vid: 'video', s3d: 'scene3d', scene3d: 'scene3d',
  swarm: 'swarm', tabs: 'tabs', tab: 'tab',
};
const CONTAINERS = new Set(['col', 'row', 'table', 'kv', 'bar', 'tabs']);
const ID_RE = /^[A-Za-z][A-Za-z0-9_-]{0,47}$/;
const BARE_RE = /^[^\s"'=#|:]+$/;
const SERVICE_ALIASES = { scout: 'scout', audit: 'scout', site: 'scout', worker: 'worker', health: 'worker', edge: 'worker', api: 'worker', assay: 'assay', run: 'assay', attempt: 'assay', warden: 'assay', spore: 'spore', cell: 'spore', do: 'spore' };

const isObj = (v) => v != null && typeof v === 'object' && !Array.isArray(v);
const asArr = (v) => (Array.isArray(v) ? v : []);
const pick = (o, ...keys) => { if (!isObj(o)) return undefined; for (const k of keys) if (o[k] !== undefined && o[k] !== null && o[k] !== '') return o[k]; return undefined; };
const asNum = (v, fb = null) => { if (typeof v === 'number' && Number.isFinite(v)) return v; if (typeof v === 'string') { const n = Number(v.replace(/[, ]+/g, '')); if (Number.isFinite(n)) return n; } return fb; };
const asStr = (v, max = 240) => String(v ?? '').replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
const asBool = (v) => (v === true || v === 'true' || v === 1 ? true : v === false || v === 'false' || v === 0 ? false : undefined);
const quote = (s) => JSON.stringify(asStr(s, 400));
const scalar = (v) => (typeof v === 'number' && Number.isFinite(v) ? String(v) : typeof v === 'boolean' ? String(v) : BARE_RE.test(asStr(v, 80)) ? asStr(v, 80) : quote(v));
const utf8Bytes = (s) => new TextEncoder().encode(String(s)).length;

function fmtNum(n) {
  if (!Number.isFinite(n)) return '—';
  const abs = Math.abs(n); const trim = (x) => String(Math.round(x * 10) / 10);
  if (abs >= 1e9) return trim(n / 1e9) + 'B';
  if (abs >= 1e6) return trim(n / 1e6) + 'M';
  if (abs >= 1e5) return trim(n / 1e3) + 'K';
  return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}
function fmtUptime(sec) {
  const n = asNum(sec, null); if (n == null) return '';
  const d = Math.floor(n / 86400), h = Math.floor((n % 86400) / 3600), m = Math.floor((n % 3600) / 60);
  return d > 0 ? `${d}d ${h}h` : h > 0 ? `${h}h ${m}m` : `${m}m ${Math.floor(n % 60)}s`;
}
function fmtBytes(n) {
  const v = asNum(n, null); if (v == null) return '';
  return v < 1024 ? `${Math.round(v)} B` : v < 1048576 ? `${(v / 1024).toFixed(1)} KB` : `${(v / 1048576).toFixed(1)} MB`;
}
function statusTone(status) {
  const s = String(status ?? '').toLowerCase();
  if (/(fail|down|error|bad|critical|dead|unhealthy)/.test(s)) return 'bad';
  if (/(warn|degrad|slow|pending|stale|partial)/.test(s)) return 'warn';
  if (/(run|busy|active|live|progress)/.test(s)) return 'brand';
  if (/(pass|ok|healthy|ready|up|good|clean|success|complete|idle)/.test(s)) return 'good';
  return 'mut';
}
function makeIdFactory() {
  const used = new Set();
  return (base) => {
    let s = String(base ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 32) || 'n';
    if (!/^[a-z]/.test(s)) s = 'n-' + s;
    let out = s, i = 2;
    while (used.has(out)) out = s + '-' + i++;
    used.add(out); return out;
  };
}

function tokenizeLine(line) {
  const out = []; let i = 0, error = null; const n = line.length;
  while (i < n) {
    while (i < n && (line[i] === ' ' || line[i] === '\t')) i++;
    if (i >= n) break;
    if (line[i] === '"' || line[i] === "'") {
      const q = line[i++]; let buf = '', closed = false;
      while (i < n) { if (line[i] === '\\' && i + 1 < n) { buf += line[i + 1]; i += 2; continue; } if (line[i] === q) { closed = true; i++; break; } buf += line[i++]; }
      if (!closed) error = 'unterminated quoted string';
      out.push({ q: true, v: buf });
    } else {
      const s = i;
      while (i < n && line[i] !== ' ' && line[i] !== '\t') {
        if ((line[i] === '"' || line[i] === "'") && i > s && line[i - 1] === '=') {
          const q = line[i++]; let closed = false;
          while (i < n) { if (line[i] === '\\' && i + 1 < n) { i += 2; continue; } if (line[i] === q) { closed = true; i++; break; } i++; }
          if (!closed) error = 'unterminated quoted prop value';
        } else i++;
      }
      out.push({ q: false, v: line.slice(s, i) });
    }
  }
  return { tokens: out, error };
}
function parseVal(v) {
  if (v === 'true') return true; if (v === 'false') return false;
  if (/^-?\d+(\.\d+)?$/.test(v)) return Number(v);
  return v;
}
function splitProps(tokens) {
  const pos = [], props = {};
  for (const tok of tokens) {
    if (!tok.q && tok.v.startsWith('#') && tok.v.length > 1) props.id = tok.v.slice(1);
    else if (!tok.q && tok.v.includes('=') && !tok.v.startsWith('=')) {
      const eq = tok.v.indexOf('='); const k = tok.v.slice(0, eq); let raw = tok.v.slice(eq + 1);
      if ((raw.startsWith('"') && raw.endsWith('"')) || (raw.startsWith("'") && raw.endsWith("'"))) raw = raw.slice(1, -1);
      if (k) props[k] = parseVal(raw);
    } else pos.push(tok);
  }
  return { pos, props };
}

export function parseCosm(src, opts = {}) {
  const maxLines = opts.maxLines ?? Infinity; const fragment = opts.fragment === true;
  const errors = []; const rawLines = String(src ?? '').replace(/\r\n?/g, '\n').split('\n');
  const root = { type: 'col', children: [], __root: true }; const stack = [{ indent: -1, node: root }];
  const seenIds = new Set(); let lineCount = 0;
  for (let li = 0; li < rawLines.length; li++) {
    const raw = rawLines[li]; const trimmed = raw.trim();
    if (!trimmed || trimmed.startsWith('//')) continue;
    lineCount++;
    const indent = raw.match(/^[ \t]*/)[0].length;
    while (stack.length > 1 && stack[stack.length - 1].indent >= indent) stack.pop();
    const parent = stack[stack.length - 1].node;
    if (parent.type === 'table') { parent.rows.push(trimmed.split('|').map((c) => parseVal(c.trim()))); continue; }
    if (parent.type === 'kv') { const idx = trimmed.indexOf(':'); if (idx >= 0) parent.items.push({ k: trimmed.slice(0, idx).trim(), v: trimmed.slice(idx + 1).trim() }); continue; }
    const firstWord = trimmed.split(/\s+/)[0]; const type = TAG_MAP[firstWord];
    if (!type) { errors.push({ line: li + 1, message: `unknown tag "${firstWord}"` }); continue; }
    const rest = trimmed.slice(firstWord.length); let node;
    if (type === 'table' && rest.includes('|')) {
      const pipe = rest.indexOf('|'); const { props } = splitProps(tokenizeLine(rest.slice(0, pipe)).tokens);
      node = { type, ...props, columns: rest.slice(pipe + 1).split('|').map((s) => s.trim()).filter(Boolean), rows: [] };
    } else {
      const { pos, props } = splitProps(tokenizeLine(rest).tokens); node = { type, ...props };
      if (type === 'col' || type === 'row') node.children = [];
      else if (type === 'heading' || type === 'text') node.text = pos.map((t) => t.v).join(' ');
      else if (type === 'metric') { node.label = pos[0]?.v; node.value = pos[1] ? parseVal(pos[1].v) : '—'; for (let k = 2; k < pos.length; k++) { const v = pos[k].v; if (/^[+-]\d+(\.\d+)?%$/.test(v)) node.delta = Number(v.slice(0, -1)); else if (!node.unit) node.unit = v; } }
      else if (type === 'badge') { node.text = pos[0]?.v; if (pos[1]) node.tone = pos[1].v; }
      else if (type === 'kv') node.items = [];
    }
    if (node.id !== undefined) {
      if (!ID_RE.test(node.id)) errors.push({ line: li + 1, message: `invalid id "#${node.id}"` });
      else if (seenIds.has(node.id)) errors.push({ line: li + 1, message: `duplicate id "#${node.id}"` });
      else seenIds.add(node.id);
    }
    if (Array.isArray(parent.children)) { parent.children.push(node); if (CONTAINERS.has(node.type)) stack.push({ indent, node }); }
  }
  if (!fragment && lineCount > maxLines) errors.push({ line: 0, message: `card has ${lineCount} lines (max ${maxLines})` });
  return { spec: root.children.length === 1 ? root.children[0] : root, errors, lineCount, ids: [...seenIds] };
}

export function validateCosm(src, opts = {}) {
  const parsed = parseCosm(src, opts);
  return { valid: parsed.errors.length === 0, errors: parsed.errors, lineCount: parsed.lineCount, bytes: utf8Bytes(src), ids: parsed.ids, spec: parsed.spec };
}

function extraProps(node, skip) {
  return Object.entries(node).filter(([k, v]) => !skip.includes(k) && v !== undefined && v !== null && typeof v !== 'object').map(([k, v]) => ` ${k}=${typeof v === 'string' && !BARE_RE.test(v) ? quote(v) : v}`).join('');
}
export function specToCosm(node, depth = 0) {
  if (!isObj(node)) return '';
  const pad = '  '.repeat(depth); const id = node.id ? ` #${node.id}` : '';
  if (node.type === 'col' || node.type === 'row') return [`${pad}${node.type}${id}${extraProps(node, ['type', 'id', 'children'])}`, ...(node.children || []).map((c) => specToCosm(c, depth + 1)).filter(Boolean)].join('\n');
  if (node.type === 'heading') return `${pad}h${id} ${quote(node.text)}`;
  if (node.type === 'text') return `${pad}t${id} ${quote(node.text)}${node.tone && node.tone !== 'fg' ? ` tone=${node.tone}` : ''}`;
  if (node.type === 'metric') return `${pad}m${id} ${quote(node.label ?? 'Metric')} ${typeof node.value === 'number' ? node.value : scalar(node.value ?? '—')}${node.unit ? ' ' + scalar(node.unit) : ''}${typeof node.delta === 'number' ? ` ${node.delta >= 0 ? '+' : ''}${node.delta}%` : ''}`;
  if (node.type === 'badge') return `${pad}b${id} ${quote(node.text ?? '')}${node.tone ? ' ' + node.tone : ''}`;
  if (node.type === 'table') return [`${pad}tbl${id} | ${(node.columns || []).join(' | ')}`, ...(node.rows || []).map((r) => `${pad}  ${r.join(' | ')}`)].join('\n');
  if (node.type === 'kv') return [`${pad}kv${id}`, ...(node.items || []).map((it) => `${pad}  ${it.k}: ${it.v}`)].join('\n');
  return `${pad}${node.type}${id}`;
}

function findById(node, id) {
  if (!isObj(node)) return null;
  if (node.id === id) return node;
  for (const c of node.children || []) { const hit = findById(c, id); if (hit) return hit; }
  return null;
}
function deleteById(node, id) {
  if (!isObj(node) || !Array.isArray(node.children)) return false;
  const idx = node.children.findIndex((c) => c && c.id === id);
  if (idx !== -1) { node.children.splice(idx, 1); return true; }
  return node.children.some((c) => deleteById(c, id));
}

export function applyCardPatch(cosm, patchText) {
  const parsed = parseCosm(cosm);
  if (parsed.errors.length) return { cosm, valid: false, applied: [], errors: parsed.errors };
  const root = JSON.parse(JSON.stringify(parsed.spec)); const applied = []; const errors = [];
  for (const rawLine of String(patchText ?? '').split(/\r?\n/)) {
    const line = rawLine.trim(); if (!line || line.startsWith('//')) continue;
    const mSet = line.match(/^set\s+#([^\s]+)\s+(.+)$/i);
    if (mSet) {
      const target = findById(root, mSet[1]); if (!target) { errors.push({ message: `not found: #${mSet[1]}` }); continue; }
      for (const tok of tokenizeLine(mSet[2]).tokens) {
        const eq = !tok.q ? tok.v.indexOf('=') : -1;
        if (eq > 0) { const k = tok.v.slice(0, eq); let v = tok.v.slice(eq + 1); if (v.startsWith('"') && v.endsWith('"')) v = v.slice(1, -1); target[k] = ['text', 'label', 'tone', 'unit'].includes(k) ? v : parseVal(v); }
        else if (tok.q) { if (target.type === 'text' || target.type === 'heading' || target.type === 'badge') target.text = tok.v; else target.label = tok.v; }
      }
      applied.push(`set #${mSet[1]}`); continue;
    }
    const mDel = line.match(/^del\s+#([^\s]+)$/i);
    if (mDel) { if (deleteById(root, mDel[1])) applied.push(`del #${mDel[1]}`); else errors.push({ message: `not found: #${mDel[1]}` }); continue; }
    const mAdd = line.match(/^add\s+(?:under\s+#([^\s]+)\s+)?(.+)$/i);
    if (mAdd) {
      const parent = mAdd[1] ? findById(root, mAdd[1]) : root;
      if (parent && Array.isArray(parent.children)) { parent.children.push(parseCosm(mAdd[2], { fragment: true }).spec); applied.push(`add under #${mAdd[1] || 'root'}`); }
    }
  }
  const next = specToCosm(root); const check = validateCosm(next);
  return { cosm: next, valid: check.valid && errors.length === 0, applied, errors: [...errors, ...check.errors] };
}

function detectService(r) {
  const d = String(pick(r, 'service', 'kind', 'source', 'type') ?? '').toLowerCase();
  if (SERVICE_ALIASES[d]) return SERVICE_ALIASES[d];
  if (pick(r, 'layers', 'findings', 'score', 'grade') !== undefined) return 'scout';
  if (pick(r, 'cellId', 'checkpoints', 'vfs', 'receipts', 'ifc') !== undefined) return 'spore';
  if (pick(r, 'attempts', 'runId', 'warden', 'kilnClean', 'chainDigest') !== undefined) return 'assay';
  if (pick(r, 'healthy', 'uptimeSec', 'colo', 'routes', 'checks') !== undefined) return 'worker';
  return 'generic';
}

export function normalizeReport(report) {
  const r = isObj(report) ? report : {};
  const kind = detectService(r); const idf = makeIdFactory();
  const m = { kind, title: '', subtitle: '', metrics: [], badges: [], blocks: [] };
  if (kind === 'scout') {
    const slug = asStr(pick(r, 'slug', 'host', 'domain', 'name'), 80) || 'scout';
    const score = asNum(pick(r, 'score', 'overallScore'), null); const grade = asStr(pick(r, 'grade'), 8);
    const layers = asArr(r.layers).filter(isObj);
    const passed = layers.filter((l) => /^(pass|ok)$/i.test(String(l.status ?? (l.ok ? 'PASS' : '')))).length;
    m.title = `${slug} — ${grade ? grade + ' ' : ''}(${score ?? '—'}/100) · scout`;
    m.metrics.push({ id: idf('score'), label: 'Scout Score', value: score ?? '—', unit: '/100' }, { id: idf('passing'), label: 'Layers Passing', value: `${passed}/${layers.length}` });
    m.badges.push({ id: idf('grade'), text: `Grade ${grade || '—'}`, tone: score >= 90 ? 'good' : score >= 70 ? 'warn' : 'bad' });
    if (layers.length) m.blocks.push({ type: 'table', id: idf('layers'), columns: ['Layer', 'Status', 'Time'], rows: layers.map((l) => [asStr(l.layer || l.name, 40), asStr(l.status || (l.ok ? 'PASS' : 'FAIL'), 12), l.ms != null ? `${Math.round(l.ms)}ms` : '—']), priority: 10 });
  } else if (kind === 'worker') {
    const name = asStr(pick(r, 'name', 'worker', 'host'), 80) || 'worker';
    const status = asStr(pick(r, 'status', 'health'), 16) || (asBool(r.healthy) ? 'healthy' : 'down');
    m.title = `${name} — ${status} · worker`;
    if (r.requests != null) m.metrics.push({ id: idf('requests'), label: 'Requests', value: fmtNum(Number(r.requests)) });
    if (r.p99 != null) m.metrics.push({ id: idf('p99'), label: 'p99', value: Math.round(Number(r.p99)), unit: 'ms' });
    m.badges.push({ id: idf('status'), text: status, tone: statusTone(status) });
    if (r.colo || r.uptimeSec != null) m.blocks.push({ type: 'kv', id: idf('meta'), items: [...(r.colo ? [{ k: 'Colo', v: r.colo }] : []), ...(r.uptimeSec != null ? [{ k: 'Uptime', v: fmtUptime(r.uptimeSec) }] : [])], priority: 1 });
  } else if (kind === 'assay') {
    const runId = asStr(pick(r, 'runId', 'id'), 40) || 'run';
    const status = asStr(pick(r, 'status', 'verdict'), 16) || (r.exitCode === 0 ? 'passed' : 'failed');
    m.title = `assay · ${runId} — ${status.toUpperCase()}`;
    const attempts = asArr(r.attempts).filter(isObj);
    m.metrics.push({ id: idf('tries'), label: 'Attempts', value: attempts.length || 1 });
    if (r.exitCode != null) m.metrics.push({ id: idf('exit'), label: 'Exit Code', value: Number(r.exitCode) });
    m.badges.push({ id: idf('verdict'), text: status.toUpperCase(), tone: statusTone(status) });
    if (attempts.length) m.blocks.push({ type: 'table', id: idf('attempts'), columns: ['#', 'Branch', 'Verdict'], rows: attempts.map((a, i) => [String(i + 1), asStr(a.branch || '—', 32), asStr(a.verdict || a.status || '—', 12)]), priority: 9 });
  } else if (kind === 'spore') {
    const cellId = asStr(pick(r, 'cellId', 'id'), 40) || 'cell';
    const status = asStr(pick(r, 'status', 'state'), 16) || 'ready';
    const cps = asArr(r.checkpoints); const vfs = asArr(r.vfs);
    m.title = `spore cell ${cellId} — ${status}`;
    m.metrics.push({ id: idf('cp-count'), label: 'Checkpoints', value: cps.length }, { id: idf('files'), label: 'VFS Files', value: vfs.length });
    m.badges.push({ id: idf('state'), text: status, tone: statusTone(status) });
    if (vfs.length) m.blocks.push({ type: 'table', id: idf('vfs'), columns: ['Path', 'Bytes'], rows: vfs.map((f) => [asStr(f.path || f, 48), f.bytes != null ? fmtBytes(f.bytes) : '—']), priority: 7 });
  } else {
    m.title = `${asStr(pick(r, 'name', 'id'), 60) || 'service'} — ${asStr(pick(r, 'status'), 16) || 'ok'}`;
    m.badges.push({ id: idf('status'), text: asStr(pick(r, 'status'), 16) || 'ok', tone: 'good' });
  }
  return m;
}

export function toCosmCard(serviceReport, opts = {}) {
  const maxLines = opts.maxLines ?? MAX_CARD_LINES;
  const m = normalizeReport(serviceReport);
  const lines = ['col #card gap=12', `  h #title ${quote(m.title)}`];
  if (m.metrics.length || m.badges.length) {
    lines.push('  row #metrics');
    for (const x of m.metrics) lines.push(`    m #${x.id} ${quote(x.label)} ${typeof x.value === 'number' ? x.value : scalar(x.value)}${x.unit ? ' ' + scalar(x.unit) : ''}`);
    for (const b of m.badges) lines.push(`    b #${b.id} ${quote(b.text)} ${b.tone}`);
  }
  for (const b of m.blocks) {
    if (lines.length >= maxLines - 1) break;
    if (b.type === 'table' && b.rows.length) {
      lines.push(`  tbl #${b.id} | ${b.columns.join(' | ')}`);
      for (const row of b.rows) { if (lines.length >= maxLines) break; lines.push(`    ${row.join(' | ')}`); }
    } else if (b.type === 'kv' && b.items.length) {
      lines.push(`  kv #${b.id}`);
      for (const it of b.items) { if (lines.length >= maxLines) break; lines.push(`    ${it.k}: ${it.v}`); }
    }
  }
  return lines.slice(0, maxLines).join('\n');
}

export function buildCard(serviceReport, opts = {}) {
  const maxLines = opts.maxLines ?? MAX_CARD_LINES;
  const model = normalizeReport(serviceReport);
  const cosm = toCosmCard(serviceReport, { maxLines });
  const v = validateCosm(cosm, { maxLines });
  return { service: model.kind, title: model.title, cosm, lines: v.lineCount, bytes: v.bytes, ids: v.ids, valid: v.valid, errors: v.errors };
}
