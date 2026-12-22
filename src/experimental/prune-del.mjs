// prune-del.mjs — Usage-driven `del` pruning for COSM wire specs. Zero-dep ESM.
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
const CONTAINER_TYPES = new Set(['col', 'row', 'table', 'kv', 'bar', 'tabs', 'tab']);
export const ROOT_ID = '~';
export const CONTROL_TYPES = new Set(['button', 'field', 'textarea', 'select', 'toggle', 'checkbox', 'slider', 'tabs', 'tab', 'link']);
export const ESSENTIAL_TYPES = new Set(['heading']);
const encoder = new TextEncoder();
const byteLen = (s) => encoder.encode(String(s ?? '')).length;
const splitLines = (src) => String(src ?? '').split(/(?<=\n)/);

function tokenize(line) {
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
          const q = line[i++];
          while (i < n && line[i] !== q) { if (line[i] === '\\' && i + 1 < n) i++; i++; }
          if (i < n) i++;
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
  if (/^-?\d+(\.\d+)?$/.test(v)) return Number(v);
  if (typeof v === 'string' && v.startsWith('[') && v.endsWith(']')) {
    try { const parsed = JSON.parse(v); if (Array.isArray(parsed)) return parsed; } catch {}
    const inner = v.slice(1, -1).trim();
    return inner ? inner.split(',').map((s) => s.trim().replace(/^["']|["']$/g, '')).filter(Boolean) : [];
  }
  return v;
}

function splitProps(tokens) {
  const pos = []; const props = {};
  for (const tok of tokens) {
    if (!tok.q && tok.v.startsWith('#') && tok.v.length > 1) props.id = tok.v.slice(1);
    else if (!tok.q && tok.v.includes('=') && !tok.v.startsWith('=')) {
      const eq = tok.v.indexOf('='); const k = tok.v.slice(0, eq); let raw = tok.v.slice(eq + 1);
      if ((raw.startsWith('"') && raw.endsWith('"')) || (raw.startsWith("'") && raw.endsWith("'"))) raw = raw.slice(1, -1);
      props[k] = parseVal(raw);
    } else pos.push(tok);
  }
  return { pos, props };
}

export function parseCosm(src) {
  const text = String(src ?? ''); const lines = splitLines(text);
  const root = { id: ROOT_ID, type: 'root', props: {}, pos: [], children: [], startLine: 0, endLine: Math.max(0, lines.length - 1), parent: null, depth: -1, index: 0 };
  const stack = [{ indent: -1, node: root }];
  for (let li = 0; li < lines.length; li++) {
    const line = lines[li].replace(/\r?\n$/, ''); const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('//')) continue;
    const indent = line.match(/^\s*/)[0].length;
    while (stack.length > 1 && stack[stack.length - 1].indent >= indent) stack.pop();
    const parent = stack[stack.length - 1].node;
    if (parent.type === 'table' && trimmed.includes('|')) { parent.endLine = li; continue; }
    if (parent.type === 'kv' && trimmed.includes(':')) { parent.endLine = li; continue; }
    const firstWord = trimmed.split(/\s+/)[0];
    if (parent.type === 'bar' && !TAG_MAP[firstWord]) { parent.endLine = li; continue; }
    const type = TAG_MAP[firstWord]; if (!type) continue;
    const rest = trimmed.slice(firstWord.length);
    let node;
    if (type === 'table' && rest.includes('|')) {
      const pipeIdx = rest.indexOf('|');
      const { props } = splitProps(tokenize(rest.slice(0, pipeIdx)));
      node = { type, props, pos: [], columns: rest.slice(pipeIdx + 1).split('|').map((s) => s.trim()).filter(Boolean), rows: [] };
    } else { const { pos, props } = splitProps(tokenize(rest)); node = { type, props, pos }; }
    node.id = typeof node.props.id === 'string' && node.props.id ? node.props.id : null;
    node.children = []; node.parent = parent; node.depth = parent.depth + 1; node.startLine = li; node.endLine = li; node.index = parent.children.length;
    parent.children.push(node);
    if (CONTAINER_TYPES.has(type)) stack.push({ indent, node });
  }
  (function fixEnds(n) { for (const c of n.children) { fixEnds(c); if (c.endLine > n.endLine) n.endLine = c.endLine; } })(root);
  const nodes = []; (function collect(n) { for (const c of n.children) { nodes.push(c); collect(c); } })(root);
  const byId = new Map(); for (const n of nodes) if (n.id && !byId.has(n.id)) byId.set(n.id, n);
  return { text, lines, root, nodes, byId };
}

function isAncestor(a, b) { let p = b.parent; while (p) { if (p === a) return true; p = p.parent; } return false; }
const rawBlock = (lines, node) => lines.slice(node.startLine, node.endLine + 1).join('');

export function applyDelPatches(spec, patchText) {
  const doc = parseCosm(spec); const drop = [];
  for (const raw of String(patchText ?? '').split(/\r?\n/)) {
    const m = raw.trim().match(/^(?:del|rm|-)\s+#(\S+)$/i);
    if (m) { const node = doc.byId.get(m[1]); if (node) drop.push(node); }
  }
  const top = [...new Set(drop)].filter((n) => !drop.some((o) => o !== n && isAncestor(o, n))).sort((a, b) => b.startLine - a.startLine);
  for (const n of top) doc.lines.splice(n.startLine, n.endLine - n.startLine + 1);
  return doc.lines.join('');
}

function collectReferences(doc) {
  const ids = new Set(); const has = (v) => typeof v === 'string' && doc.byId.has(v);
  for (const n of doc.nodes) {
    for (const key of ['filterTable', 'sortTable', 'for', 'target', 'controls']) if (has(n.props[key])) ids.add(n.props[key]);
    if (Array.isArray(n.props.submit)) for (const s of n.props.submit) if (has(s)) ids.add(s);
  }
  return ids;
}

export function suggestPrune(spec, usage = {}, threshold = 1, opts = {}) {
  const text = String(spec ?? ''); const doc = parseCosm(text);
  const usageMap = usage && typeof usage === 'object' ? usage : {};
  const minHits = Number.isFinite(threshold) ? threshold : 1;
  const keepTypes = opts.keepTypes ?? ESSENTIAL_TYPES;
  const controlTypes = opts.controlTypes ?? CONTROL_TYPES;
  const referenced = collectReferences(doc);
  const singleRoot = doc.root.children.length === 1 ? doc.root.children[0] : null;
  const info = new Map();
  function analyze(node) {
    if (info.has(node)) return info.get(node);
    const kids = node.children.map(analyze);
    const hits = Number(usageMap[node.id] ?? 0) || 0;
    const selfEssential = keepTypes.has(node.type) || controlTypes.has(node.type) || (node.id != null && referenced.has(node.id)) || node.props.essential === true || node.props.lock === true || (opts.keepRoot !== false && node === singleRoot);
    const res = { essential: selfEssential || kids.some((k) => k.essential), touched: hits >= minHits || kids.some((k) => k.touched), hits };
    info.set(node, res); return res;
  }
  analyze(doc.root);
  const selected = [];
  (function select(node) {
    const r = info.get(node);
    if (node !== doc.root && node.id && !r.essential && !r.touched) { selected.push(node); return; }
    for (const c of node.children) select(c);
  })(doc.root);
  selected.sort((a, b) => a.startLine - b.startLine);
  const selectedSet = new Set(selected);
  const inSelected = (n) => { let p = n.parent; while (p) { if (selectedSet.has(p)) return true; p = p.parent; } return false; };
  const patches = selected.map((n) => `del #${n.id}`);
  const patch = patches.join('\n');
  const pruned = applyDelPatches(text, patch);
  const removed = selected.map((n) => ({ id: n.id, type: n.type, parentId: n.parent ? (n.parent.id ?? ROOT_ID) : ROOT_ID, index: n.index, lines: n.endLine - n.startLine + 1, bytes: byteLen(rawBlock(doc.lines, n)) }));
  const kept = doc.nodes.filter((n) => n.id && !selectedSet.has(n) && !inSelected(n)).map((n) => n.id);
  const undoBlocks = selected.map((n, i) => {
    const parentId = n.parent ? (n.parent.id ?? ROOT_ID) : ROOT_ID;
    const raw = rawBlock(doc.lines, n);
    return `restore #${n.id} under #${parentId} @${n.index}\n${raw}${i === selected.length - 1 || raw.endsWith('\n') ? '' : '\n'}`;
  });
  const undoPatch = undoBlocks.length ? `// undoPrune — restore ${selected.length} node(s)\n${undoBlocks.join('')}` : '';
  const before = byteLen(text); const after = byteLen(pruned); const saved = before - after;
  return { original: text, pruned, patches, patch, removed, kept, undoPatch, undoPrune: () => undoPatch, restore: (from = pruned) => applyRestore(from, undoPatch), bytes: { before, after, saved, reductionPct: before ? (saved / before) * 100 : 0, patch: byteLen(patch), undo: byteLen(undoPatch) } };
}

export const undoPrune = (plan) => (plan && typeof plan.undoPrune === 'function' ? plan.undoPrune() : (plan?.undoPatch ?? ''));

export function parseRestorePatch(patchText) {
  const blocks = []; let cur = null;
  for (const chunk of splitLines(String(patchText ?? ''))) {
    const m = chunk.replace(/\r?\n$/, '').match(/^restore\s+#(\S+)\s+under\s+#(\S+)\s+@(\d+)\s*$/);
    if (m) { cur = { id: m[1], parentId: m[2], index: Number(m[3]), raw: '' }; blocks.push(cur); continue; }
    if (cur) cur.raw += chunk;
  }
  return blocks;
}

export function applyRestore(prunedSpec, restorePatch) {
  let text = String(prunedSpec ?? '');
  const blocks = parseRestorePatch(restorePatch).sort((a, b) => a.index - b.index);
  for (const b of blocks) {
    const doc = parseCosm(text);
    const parent = b.parentId === ROOT_ID ? doc.root : doc.byId.get(b.parentId);
    if (!parent || !b.raw) continue;
    const sibs = parent.children;
    const pos = b.index < sibs.length ? sibs[b.index].startLine : sibs.length ? sibs[sibs.length - 1].endLine + 1 : (parent === doc.root ? 0 : parent.startLine + 1);
    doc.lines.splice(pos, 0, ...splitLines(b.raw));
    text = doc.lines.join('');
  }
  return text;
}

export const restoreFromPlan = (plan) => applyRestore(plan.pruned, undoPrune(plan));
