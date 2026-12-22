// assay-cockpit.mjs — zero-dep ESM live COSM cockpit for Assay multi-worktree grading.
export const SEAT_STATUSES = ['RUN', 'PASS', 'WARN', 'FAIL'];
export const TONES = ['brand', 'good', 'warn', 'bad', 'mut', 'fg', 'acc'];
export const STATUS_TONE = { RUN: 'brand', PASS: 'good', WARN: 'warn', FAIL: 'bad' };

const TAG_MAP = {
  col: 'col', row: 'row', h: 'heading', heading: 'heading', t: 'text', text: 'text',
  m: 'metric', metric: 'metric', b: 'badge', bdg: 'badge', badge: 'badge',
  btn: 'button', button: 'button', tbl: 'table', table: 'table', kv: 'kv',
  hr: 'divider', divider: 'divider', prog: 'progress', progress: 'progress',
  spk: 'sparkline', sparkline: 'sparkline',
};
const ALLOWED_TYPES = new Set(Object.values(TAG_MAP));
const STRING_PROPS = ['text', 'label', 'tone', 'unit', 'expr'];
const byteLen = (s) => Buffer.byteLength(s, 'utf8');

function tokenizeLine(line) {
  const out = []; let i = 0; const n = line.length;
  while (i < n) {
    while (i < n && (line[i] === ' ' || line[i] === '\t')) i++;
    if (i >= n) break;
    if (line[i] === '"' || line[i] === "'") {
      const q = line[i++]; let buf = '';
      while (i < n && line[i] !== q) { if (line[i] === '\\' && i + 1 < n) { i++; buf += line[i++]; } else buf += line[i++]; }
      if (i < n && line[i] === q) i++;
      out.push({ q: true, v: buf });
    } else {
      const s = i;
      while (i < n && line[i] !== ' ' && line[i] !== '\t') {
        if ((line[i] === '"' || line[i] === "'") && i > s && line[i - 1] === '=') {
          const q = line[i++]; while (i < n && line[i] !== q) { if (line[i] === '\\' && i + 1 < n) i++; i++; } if (i < n) i++;
        } else i++;
      }
      out.push({ q: false, v: line.slice(s, i) });
    }
  }
  return out;
}

function parseVal(v) {
  if (v === 'true') return true;
  if (v === 'false') return false;
  if (/^[+-]?\d+(\.\d+)?%$/.test(v)) return Number(v.slice(0, -1));
  if (/^[+-]?\d+(\.\d+)?$/.test(v)) return Number(v);
  return v;
}

function splitProps(tokens) {
  const pos = []; const props = {};
  for (const tok of tokens) {
    if (!tok.q && tok.v.startsWith('#') && tok.v.length > 1) props.id = tok.v.slice(1);
    else if (!tok.q && tok.v.includes('=') && !tok.v.startsWith('=')) {
      const eq = tok.v.indexOf('='); const k = tok.v.slice(0, eq); let raw = tok.v.slice(eq + 1);
      if ((raw.startsWith('"') && raw.endsWith('"')) || (raw.startsWith("'") && raw.endsWith("'"))) raw = raw.slice(1, -1);
      props[k] = STRING_PROPS.includes(k) ? raw : parseVal(raw);
    } else pos.push(tok);
  }
  return { pos, props };
}

export function cosmToJson(src) {
  const lines = String(src ?? '').replace(/\r\n?/g, '\n').split('\n');
  const root = { type: 'col', children: [] };
  const stack = [{ indent: -1, node: root }];
  for (const raw of lines) {
    if (!raw.trim() || raw.trim().startsWith('//')) continue;
    const indent = raw.match(/^\s*/)[0].length;
    const trimmed = raw.trim();
    while (stack.length > 1 && stack[stack.length - 1].indent >= indent) stack.pop();
    const parent = stack[stack.length - 1].node;
    if (parent.type === 'table' && trimmed.includes('|')) { parent.rows.push(trimmed.split('|').map((c) => parseVal(c.trim()))); continue; }
    if (parent.type === 'kv' && trimmed.includes(':')) { const idx = trimmed.indexOf(':'); parent.items.push({ k: trimmed.slice(0, idx).trim(), v: trimmed.slice(idx + 1).trim() }); continue; }
    const firstWord = trimmed.split(/\s+/)[0];
    const type = TAG_MAP[firstWord];
    if (!type) throw new Error(`COSM: unknown node tag "${firstWord}" in line: ${trimmed}`);
    let node;
    if (type === 'table' && trimmed.includes('|')) {
      const pipeIdx = trimmed.indexOf('|');
      const { props } = splitProps(tokenizeLine(trimmed.slice(firstWord.length, pipeIdx)));
      node = { type: 'table', ...props, columns: trimmed.slice(pipeIdx + 1).split('|').map((s) => s.trim()).filter(Boolean), rows: [] };
    } else {
      const { pos, props } = splitProps(tokenizeLine(trimmed.slice(firstWord.length)));
      node = { type, ...props };
      if (type === 'col' || type === 'row') node.children = [];
      else if (type === 'heading' || type === 'text') {
        const rest = [...pos];
        if (type === 'text' && rest.length >= 2 && !rest[rest.length - 1].q && ['fg', 'mut', 'acc'].includes(rest[rest.length - 1].v)) node.tone = rest.pop().v;
        node.text = rest.map((t) => t.v).join(' ');
      } else if (type === 'metric') {
        if (pos[0]) node.label = pos[0].v;
        if (pos[1]) node.value = parseVal(pos[1].v);
        for (let k = 2; k < pos.length; k++) { const v = pos[k].v; if (/^[+-]\d+(\.\d+)?%$/.test(v)) node.delta = Number(v.slice(0, -1)); else if (!node.unit) node.unit = v; }
      } else if (type === 'badge') { if (pos[0]) node.text = pos[0].v; if (pos[1]) node.tone = pos[1].v; }
      else if (type === 'button') { if (pos[0]) node.label = pos[0].v; if (pos[1] && ['primary', 'ghost', 'danger'].includes(pos[1].v)) node.variant = pos[1].v; }
      else if (type === 'progress') { if (pos[0]) node.label = pos[0].v; if (pos[1]) node.value = parseVal(pos[1].v); }
      else if (type === 'sparkline') { if (pos[0]) node.label = pos[0].v; }
      else if (type === 'table') { node.columns = []; node.rows = []; }
      else if (type === 'kv') { node.items = []; }
    }
    if (Array.isArray(parent.children)) { parent.children.push(node); if (['col', 'row', 'table', 'kv'].includes(node.type)) stack.push({ indent, node }); }
    else throw new Error(`COSM: node "${type}" cannot nest under "${parent.type}"`);
  }
  return root.children.length === 1 ? root.children[0] : root;
}

export function jsonToCosm(node, depth = 0) {
  if (!node || typeof node !== 'object') return '';
  const pad = '  '.repeat(depth);
  const q = (s) => { const str = String(s ?? ''); return (/[\s"'=|#]/.test(str) || str === '') ? JSON.stringify(str) : str; };
  const id = node.id ? ` #${node.id}` : '';
  const extra = (skip) => Object.entries(node).filter(([k, v]) => !skip.includes(k) && v !== undefined && v !== null && typeof v !== 'object').map(([k, v]) => ` ${k}=${typeof v === 'string' && /[\s"']/.test(v) ? JSON.stringify(v) : v}`).join('');
  switch (node.type) {
    case 'col': case 'row': return [`${pad}${node.type}${id}${extra(['type', 'id', 'children'])}`, ...(node.children || []).map((c) => jsonToCosm(c, depth + 1)).filter(Boolean)].join('\n');
    case 'heading': return `${pad}h${id} ${q(node.text)}${extra(['type', 'id', 'text'])}`;
    case 'text': return `${pad}t${id} ${q(node.text)}${extra(['type', 'id', 'text', 'tone'])}${node.tone ? ' ' + node.tone : ''}`;
    case 'metric': return `${pad}m${id} ${q(node.label ?? '')} ${node.value ?? 0}${node.unit ? ' ' + q(node.unit) : ''}${typeof node.delta === 'number' ? ` ${node.delta >= 0 ? '+' : ''}${node.delta}%` : ''}${extra(['type', 'id', 'label', 'value', 'unit', 'delta'])}`;
    case 'badge': return `${pad}b${id} ${q(node.text ?? node.label ?? '')}${node.tone ? ' ' + node.tone : ''}${extra(['type', 'id', 'text', 'label', 'tone'])}`;
    case 'button': return `${pad}btn${id} ${q(node.label ?? '')}${node.variant ? ' ' + node.variant : ''}${extra(['type', 'id', 'label', 'variant'])}`;
    case 'table': return [`${pad}tbl${id}${extra(['type', 'id', 'columns', 'rows'])} | ${(node.columns || []).join(' | ')}`, ...(node.rows || []).map((r) => `${pad}  ${r.join(' | ')}`)].join('\n');
    case 'kv': return [`${pad}kv${id}${extra(['type', 'id', 'items'])}`, ...(node.items || []).map((it) => `${pad}  ${it.k}: ${it.v}`)].join('\n');
    case 'divider': return `${pad}hr`;
    default: return `${pad}${node.type}${id}${extra(['type', 'id'])}`;
  }
}

function findById(node, id) {
  if (!node || typeof node !== 'object') return null;
  if (node.id === id) return node;
  if (Array.isArray(node.children)) { for (const c of node.children) { const h = findById(c, id); if (h) return h; } }
  return null;
}
function lineId(line) {
  const t = line.trim(); if (!t) return null;
  for (const tok of tokenizeLine(t)) if (!tok.q && tok.v.startsWith('#') && tok.v.length > 1) return tok.v.slice(1);
  return null;
}

export function seatTone(status) { const tone = STATUS_TONE[status]; if (!tone) throw new Error(`seatTone: unknown status "${status}"`); return tone; }
export function formatScore(score) { const n = Number(score); if (!Number.isFinite(n)) throw new Error(`formatScore: not finite: ${score}`); const r = Math.round(n * 10) / 10; return Number.isInteger(r) ? String(r) : r.toFixed(1); }
export function formatSeatText({ status, score, ms }) {
  if (!SEAT_STATUSES.includes(status)) throw new Error(`formatSeatText: unknown status "${status}"`);
  if (!Number.isFinite(Number(score)) || Number(score) < 0 || Number(score) > 100) throw new Error(`formatSeatText: score out of range 0..100: ${score}`);
  if (!Number.isFinite(Number(ms)) || Number(ms) < 0) throw new Error(`formatSeatText: bad ms: ${ms}`);
  return `${status} ${formatScore(score)} ${Math.round(Number(ms))}ms`;
}
export function parseSeatText(text) {
  const m = /^(RUN|PASS|WARN|FAIL) (\d+(?:\.\d+)?) (\d+)ms$/.exec(String(text ?? ''));
  return m ? { status: m[1], score: Number(m[2]), ms: Number(m[3]) } : null;
}

export function emitBoard({ seats = 6, title = 'Assay - Live Multi-Worktree Grading Cockpit', subtitle } = {}) {
  if (!Number.isInteger(seats) || seats < 1) throw new Error(`emitBoard: seats must be a positive integer, got ${seats}`);
  const sub = subtitle ?? `${seats} worktree seats | live grade ticks | 1-line COSM patches`;
  const seatNodes = Array.from({ length: seats }, (_, i) => ({ type: 'badge', id: `seat-${i + 1}`, text: 'queued', tone: 'brand' }));
  return jsonToCosm({ type: 'col', id: 'cockpit', card: true, gap: 12, children: [{ type: 'heading', id: 'title', text: title }, { type: 'text', id: 'sub', text: sub, tone: 'mut' }, { type: 'row', id: 'seats', gap: 8, stackBelow: 520, children: seatNodes }] });
}

export function patchForEvent(event) {
  if (!event || typeof event !== 'object') throw new Error('patchForEvent: event must be an object');
  const { seat, status, score, ms } = event;
  if (!Number.isInteger(seat) || seat < 1) throw new Error(`patchForEvent: seat must be a positive integer, got ${seat}`);
  return `set #seat-${seat} text="${formatSeatText({ status, score, ms })}" ${seatTone(status)}`;
}

export function applyPatch(wire, patchText) {
  if (typeof wire !== 'string') throw new TypeError('applyPatch: wire must be a COSM string');
  if (typeof patchText !== 'string' || !patchText.trim()) throw new Error('applyPatch: empty patch');
  const spec = cosmToJson(wire);
  const lines = wire.split('\n');
  let changed = false;
  for (const rawPatch of patchText.split(/\r?\n/)) {
    const line = rawPatch.trim();
    if (!line || line.startsWith('//')) continue;
    const m = /^(?:set|@)\s+#([^\s]+)\s+(.+)$/i.exec(line);
    if (!m) throw new Error(`applyPatch: unsupported patch line: ${line}`);
    const id = m[1]; const target = findById(spec, id);
    if (!target) throw new Error(`applyPatch: no node with id #${id}`);
    for (const tok of tokenizeLine(m[2])) {
      if (tok.q) { if (target.type === 'text' || target.type === 'heading') target.text = tok.v; else target.label = tok.v; }
      else if (tok.v.includes('=') && !tok.v.startsWith('=')) {
        const eq = tok.v.indexOf('='); const k = tok.v.slice(0, eq); let v = tok.v.slice(eq + 1);
        if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
        target[k] = STRING_PROPS.includes(k) ? v : parseVal(v);
      } else if (TONES.includes(tok.v)) target.tone = tok.v;
      else if (/^[+-]\d+(\.\d+)?%$/.test(tok.v)) target.delta = Number(tok.v.slice(0, -1));
      else throw new Error(`applyPatch: unsupported token "${tok.v}" in set for #${target.id}`);
    }
    const idx = lines.findIndex((l) => lineId(l) === id);
    if (idx === -1) throw new Error(`applyPatch: no wire line for #${id}`);
    lines[idx] = lines[idx].match(/^\s*/)[0] + jsonToCosm(target, 0).split('\n')[0];
    changed = true;
  }
  if (!changed) throw new Error('applyPatch: patch contained no operations');
  const out = lines.join('\n');
  const check = validateBoard(cosmToJson(out));
  if (!check.ok) throw new Error(`applyPatch: board invalid after patch: ${check.errors.join('; ')}`);
  return out;
}

export function validateBoard(input, opts = {}) {
  const errors = []; let spec;
  try { spec = typeof input === 'string' ? cosmToJson(input) : input; } catch (e) { return { ok: false, errors: [String(e.message || e)], seats: [] }; }
  const ids = new Set(); const seats = [];
  if (!spec || typeof spec !== 'object') return { ok: false, errors: ['board is not an object'], seats: [] };
  if (spec.type !== 'col' && spec.type !== 'row') errors.push(`root must be col or row, got ${spec.type}`);
  (function walk(n) {
    if (!n || typeof n !== 'object') { errors.push('node is not an object'); return; }
    if (!ALLOWED_TYPES.has(n.type)) errors.push(`unknown node type "${n.type}"`);
    if (n.id) { if (ids.has(n.id)) errors.push(`duplicate id #${n.id}`); ids.add(n.id); }
    for (const [k, v] of Object.entries(n)) if (typeof v === 'number' && !Number.isFinite(v)) errors.push(`node #${n.id ?? '?'} has non-finite ${k}`);
    if (n.type === 'badge') {
      const text = n.text ?? n.label;
      if (typeof text !== 'string' || !text.trim()) errors.push(`badge #${n.id ?? '?'} has empty text`);
      if (n.tone !== undefined && !TONES.includes(n.tone)) errors.push(`badge #${n.id ?? '?'} has invalid tone "${n.tone}"`);
      if (typeof n.id === 'string' && /^seat-\d+$/.test(n.id)) {
        if (text === 'queued') {
          if (n.tone !== 'brand') errors.push(`queued seat badge #${n.id} must use tone "brand"`);
          seats.push({ seat: Number(n.id.slice(5)), id: n.id, status: 'QUEUED', score: 0, ms: 0, tone: n.tone });
        } else {
          const parsed = parseSeatText(text);
          if (!parsed) errors.push(`seat badge #${n.id} text "${text}" invalid`);
          else {
            if (n.tone !== STATUS_TONE[parsed.status]) errors.push(`seat badge #${n.id} tone "${n.tone}" mismatch`);
            seats.push({ seat: Number(n.id.slice(5)), id: n.id, ...parsed, tone: n.tone });
          }
        }
      }
    }
    if (Array.isArray(n.children)) n.children.forEach(walk);
  })(spec);
  seats.sort((a, b) => a.seat - b.seat);
  if (opts.seats != null && seats.length !== opts.seats) errors.push(`expected ${opts.seats} seat badges, found ${seats.length}`);
  return { ok: errors.length === 0, errors, seats };
}

export function readSeats(wire) { const v = validateBoard(wire); if (!v.ok) throw new Error(v.errors.join('; ')); return v.seats; }

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export function simulateCockpit({ seats = 6, ticks = 60, seed = 0x5ea7 } = {}) {
  if (!Number.isInteger(seats) || seats < 1) throw new Error(`bad seats ${seats}`);
  if (!Number.isInteger(ticks) || ticks < 1) throw new Error(`bad ticks ${ticks}`);
  const initialWire = emitBoard({ seats });
  const initialBoardBytes = byteLen(initialWire + '\n');
  const rng = mulberry32(seed >>> 0);
  let wire = initialWire; let patchBytes = 0; let fullReemitBytes = 0; let maxPatchBytes = 0;
  const eventsLog = [];
  for (let t = 0; t < ticks; t++) {
    const seat = (t % seats) + 1;
    const r = rng();
    const status = r < 0.08 ? 'FAIL' : r < 0.28 ? 'WARN' : 'PASS';
    const score = Math.round((status === 'FAIL' ? rng() * 45 : status === 'WARN' ? 50 + rng() * 40 : 70 + rng() * 30) * 10) / 10;
    const ms = Math.round(20 + rng() * 580);
    const ev = { seat, status, score, ms };
    eventsLog.push(ev);
    const patch = patchForEvent(ev);
    const pb = byteLen(patch + '\n');
    patchBytes += pb;
    if (pb > maxPatchBytes) maxPatchBytes = pb;
    wire = applyPatch(wire, patch);
    fullReemitBytes += byteLen(wire + '\n');
  }
  const finalCheck = validateBoard(wire, { seats });
  const totalPatchPathBytes = initialBoardBytes + patchBytes;
  return {
    seats, ticks, events: eventsLog.length, patches: eventsLog.length,
    initialBoardBytes, patchBytes, patchBytesWithInitial: totalPatchPathBytes,
    avgPatchBytes: Math.round((patchBytes / eventsLog.length) * 100) / 100,
    maxPatchBytes, avgBoardBytes: Math.round((fullReemitBytes / ticks) * 100) / 100,
    fullReemitBytes, savingsMultiplier: Math.round((fullReemitBytes / patchBytes) * 100) / 100,
    savingsMultiplierWithInitial: Math.round((fullReemitBytes / totalPatchPathBytes) * 100) / 100,
    finalSeats: finalCheck.seats, finalWire: wire, eventsLog,
  };
}
