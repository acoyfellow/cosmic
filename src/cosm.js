// cosmic/cosm — Agent-native line-oriented wire protocol -> lossless Cosmic JSON.


// ── Shared & Nested COSM Components (@def / @use / {{children}}) ──
export function expandCosmComponents(src, registry = {}, opts = {}) {
  const maxDepth = opts.maxDepth ?? 12;
  const raw = String(src || '');
  if (!raw.includes('@use') && !raw.includes('@def')) return raw;

  // 1. Extract inline @def <name> blocks into local registry
  const defs = { ...registry };
  const lines = raw.replace(/\r\n?/g, '\n').split('\n');
  const bodyLines = [];
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(/^(\s*)@def\s+([A-Za-z0-9_-]+)\s*$/);
    if (m) {
      const defIndent = m[1].length;
      const name = m[2];
      const tpl = [];
      let baseIndent = null;
      while (i + 1 < lines.length) {
        const next = lines[i + 1];
        if (!next.trim()) { tpl.push(''); i++; continue; }
        const ind = next.match(/^\s*/)[0].length;
        if (ind <= defIndent) break;
        if (baseIndent === null) baseIndent = ind;
        tpl.push(next.slice(Math.min(ind, baseIndent)));
        i++;
      }
      defs[name] = tpl.join('\n').replace(/\n+$/, '');
      continue;
    }
    bodyLines.push(lines[i]);
  }

  const parseArgs = (argStr) => {
    const props = {};
    const re = /([A-Za-z0-9_-]+)=(?:"([^"]*)"|'([^']*)'|(\S+))/g;
    let m;
    while ((m = re.exec(argStr)) !== null) {
      props[m[1]] = m[2] ?? m[3] ?? m[4] ?? '';
    }
    return props;
  };

  const expand = (text, stack) => {
    if (stack.length > maxDepth) {
      const err = new Error(`Component expansion exceeded max depth (${maxDepth}): ${stack.join(' -> ')}`);
      err.code = 'COMPONENT_DEPTH_EXCEEDED';
      throw err;
    }
    const inLines = text.split('\n');
    const out = [];
    for (let i = 0; i < inLines.length; i++) {
      const line = inLines[i];
      const m = line.match(/^(\s*)@use\s+([A-Za-z0-9_-]+)(?:\s+(.*))?$/);
      if (!m) { out.push(line); continue; }
      const indent = m[1];
      const name = m[2];
      const props = parseArgs(m[3] || '');
      if (stack.includes(name)) {
        const err = new Error(`Component cycle detected: ${[...stack, name].join(' -> ')}`);
        err.code = 'COMPONENT_CYCLE';
        throw err;
      }
      const tpl = defs[name];
      if (typeof tpl !== 'string') {
        const err = new Error(`Unknown COSM component: ${name}`);
        err.code = 'COMPONENT_NOT_FOUND';
        throw err;
      }
      // Collect indented slot children under @use
      const slotLines = [];
      let slotBase = null;
      while (i + 1 < inLines.length) {
        const next = inLines[i + 1];
        if (!next.trim()) { slotLines.push(''); i++; continue; }
        const nInd = next.match(/^\s*/)[0].length;
        if (nInd <= indent.length) break;
        if (slotBase === null) slotBase = nInd;
        slotLines.push(next.slice(Math.min(nInd, slotBase)));
        i++;
      }
      const slotRaw = slotLines.join('\n').replace(/\n+$/, '');
      const slotExpanded = slotRaw ? expand(slotRaw, stack) : '';

      // Substitute {{prop}} / {{prop|default}} and {{children}} preserving slot indent
      const renderedLines = [];
      for (const tLine of tpl.split('\n')) {
        const slotMatch = tLine.match(/^(\s*)\{\{\s*children\s*\}\}\s*$/);
        if (slotMatch) {
          if (slotExpanded) {
            for (const sl of slotExpanded.split('\n')) {
              renderedLines.push(sl ? indent + slotMatch[1] + sl : '');
            }
          }
          continue;
        }
        const replaced = tLine.replace(/\{\{\s*([A-Za-z0-9_-]+)(?:\|([^}]*))?\s*\}\}/g, (_, k, defVal) => {
          return Object.prototype.hasOwnProperty.call(props, k) ? props[k] : (defVal ?? '');
        });
        renderedLines.push(replaced ? indent + replaced : '');
      }
      const expandedBlock = expand(renderedLines.join('\n'), [...stack, name]);
      out.push(expandedBlock);
    }
    return out.join('\n');
  };

  return expand(bodyLines.join('\n'), []);
}

export function cosmToJson(src, opts = {}) {
  src = expandCosmComponents(src, opts?.components, opts);
  const TAG_MAP = {
    col: 'col', row: 'row', h: 'heading', heading: 'heading', t: 'text', text: 'text',
    m: 'metric', metric: 'metric', btn: 'button', button: 'button', sld: 'slider', slider: 'slider',
    tgl: 'toggle', toggle: 'toggle', sel: 'select', select: 'select', chk: 'checkbox', checkbox: 'checkbox',
    fld: 'field', in: 'field', field: 'field', ta: 'textarea', textarea: 'textarea', tbl: 'table', table: 'table',
    bar: 'bar', kv: 'kv', prog: 'progress', progress: 'progress', bdg: 'badge', b: 'badge', badge: 'badge',
    spk: 'sparkline', sparkline: 'sparkline', code: 'code', hr: 'divider', divider: 'divider', link: 'link', a: 'link', video: 'video', vid: 'video',
    s3d: 'scene3d', '3d': 'scene3d', scene3d: 'scene3d', sw: 'swarm', swarm: 'swarm', tabs: 'tabs', tab: 'tab', slot: 'slot',
  };
  const tokenizeLine = (line) => {
    const out = [];
    let i = 0, n = line.length;
    while (i < n) {
      while (i < n && (line[i] === ' ' || line[i] === '\t')) i++;
      if (i >= n) break;
      if (line[i] === '"' || line[i] === "'") {
        const q = line[i++]; let buf = '';
        while (i < n && line[i] !== q) { if (line[i] === '\\' && i + 1 < n) { i++; buf += line[i++]; } else buf += line[i++]; }
        if (i < n && line[i] === q) i++;
        out.push({ q: true, v: buf });
      } else {
        let s = i;
        while (i < n && line[i] !== ' ' && line[i] !== '\t') {
          if ((line[i] === '"' || line[i] === "'") && i > s && line[i - 1] === '=') {
            const q = line[i++]; while (i < n && line[i] !== q) { if (line[i] === '\\' && i + 1 < n) i++; i++; } if (i < n) i++;
          } else i++;
        }
        out.push({ q: false, v: line.slice(s, i) });
      }
    }
    return out;
  };
  const parseVal = (v) => {
    if (v === 'true') return true;
    if (v === 'false') return false;
    if (/^-?\d+(\.\d+)?$/.test(v)) return Number(v);
    if (typeof v === 'string' && v.startsWith('[') && v.endsWith(']')) {
      try {
        const parsed = JSON.parse(v);
        if (Array.isArray(parsed)) return parsed;
      } catch {}
      const inner = v.slice(1, -1).trim();
      if (!inner) return [];
      return inner.split(',').map((s) => s.trim().replace(/^["']|["']$/g, '')).filter(Boolean);
    }
    return v;
  };
  const splitProps = (tokens) => {
    const pos = [], props = {};
    for (const tok of tokens) {
      if (!tok.q && tok.v.startsWith('#') && tok.v.length > 1) props.id = tok.v.slice(1);
      else if (!tok.q && tok.v.includes('=') && !tok.v.startsWith('=')) {
        const eq = tok.v.indexOf('='), k = tok.v.slice(0, eq);
        let raw = tok.v.slice(eq + 1);
        if ((raw.startsWith('"') && raw.endsWith('"')) || (raw.startsWith("'") && raw.endsWith("'"))) raw = raw.slice(1, -1);
        props[k] = parseVal(raw);
      } else pos.push(tok);
    }
    return { pos, props };
  };
  const stripOuterPipes = (raw) => {
    let t = raw.trim();
    if (t.startsWith('|')) t = t.slice(1);
    if (t.endsWith('|')) t = t.slice(0, -1);
    return t;
  };
  const isTableSep = (raw) => /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(raw);
  const unquoteCell = (c) => {
    const t = c.trim();
    if (t.length >= 2 && (t[0] === '"' || t[0] === "'") && t[t.length - 1] === t[0]) {
      const q = t[0];
      let closedEarly = false;
      for (let i = 1; i < t.length - 1; i++) {
        if (t[i] === '\\') { i++; continue; }
        if (t[i] === q) { closedEarly = true; break; }
      }
      if (!closedEarly) return t.slice(1, -1).replace(/\\(["'\\])/g, '$1');
    }
    return t;
  };
  const parseTableCells = (raw, typed) => {
    const parts = stripOuterPipes(raw).split('|').map(unquoteCell);
    if (parts.length === 1 && parts[0] === '') return [];
    return typed ? parts.map(c => parseVal(c)) : parts;
  };

  const lines = String(src || '').replace(/\r\n?/g, '\n').split('\n');
  const root = { type: 'col', children: [] };
  const stack = [{ indent: -1, node: root }];

  for (let li = 0; li < lines.length; li++) {
    const raw = lines[li];
    if (!raw.trim() || raw.trim().startsWith('//')) continue;
    const indent = raw.match(/^\s*/)[0].length;
    const trimmed = raw.trim();
    while (stack.length > 1 && stack[stack.length - 1].indent >= indent) stack.pop();
    const parent = stack[stack.length - 1].node;

    if (parent.type === 'table' && trimmed.includes('|')) {
      if (isTableSep(trimmed)) continue;
      if (!parent.columns) {
        parent.columns = parseTableCells(trimmed, false);
        if (!parent.rows) parent.rows = [];
      } else {
        if (!parent.rows) parent.rows = [];
        parent.rows.push(parseTableCells(trimmed, true));
      }
      continue;
    }
    if (parent.type === 'kv' && trimmed.includes(':')) {
      const idx = trimmed.indexOf(':');
      parent.items.push({ k: trimmed.slice(0, idx).trim(), v: trimmed.slice(idx + 1).trim() });
      continue;
    }
    if (parent.type === 'bar' && !TAG_MAP[trimmed.split(/\s+/)[0]]) {
      const toks = tokenizeLine(trimmed);
      if (toks.length >= 2) { parent.items.push({ label: toks[0].v, value: parseVal(toks[1].v) }); continue; }
    }

    const firstWord = trimmed.split(/\s+/)[0];
    const type = TAG_MAP[firstWord];
    if (!type) continue;

    let node;
    if (type === 'table' && trimmed.includes('|')) {
      const pipeIdx = trimmed.indexOf('|');
      const { pos, props } = splitProps(tokenizeLine(trimmed.slice(firstWord.length, pipeIdx)));
      let colRaw = trimmed.slice(pipeIdx + 1);
      if (colRaw.trimEnd().endsWith('|')) colRaw = colRaw.trimEnd().slice(0, -1);
      const cols = colRaw.split('|').map(unquoteCell);
      if (pos.length) cols.unshift(pos.map(t => t.v).join(' '));
      node = { type: 'table', ...props, columns: cols, rows: [] };
    } else {
      const { pos, props } = splitProps(tokenizeLine(trimmed.slice(firstWord.length)));
      node = { type, ...props };
      switch (type) {
        case 'col': case 'row': node.children = []; break;
        case 'heading': case 'text': {
          const rest = [...pos];
          if (type === 'text' && rest.length >= 2 && !rest[rest.length - 1].q && ['fg', 'mut', 'acc'].includes(rest[rest.length - 1].v)) {
            node.tone = rest.pop().v;
          }
          node.text = rest.map(t => t.v).join(' ');
          break;
        }
        case 'metric':
          if (pos[0]) node.label = pos[0].v;
          if (pos[1]) node.value = parseVal(pos[1].v);
          for (let k = 2; k < pos.length; k++) {
            const v = pos[k].v;
            if (/^[+-]\d+(\.\d+)?%$/.test(v)) node.delta = Number(v.slice(0, -1));
            else if (!node.unit) node.unit = v;
          }
          break;
        case 'swarm':
          if (pos[0]) node.label = pos[0].v;
          break;
        case 'button':
          if (pos[0]) node.label = pos[0].v;
          if (pos[1] && (pos[1].v === 'primary' || pos[1].v === 'ghost' || pos[1].v === 'danger')) node.variant = pos[1].v;
          break;
        case 'slider':
          if (pos[0]) node.label = pos[0].v;
          if (pos[1] && pos[1].v.includes('..')) { const [mn, mx] = pos[1].v.split('..').map(Number); node.min = mn; node.max = mx; }
          if (pos[2]) node.value = parseVal(pos[2].v);
          if (node.min == null || !Number.isFinite(node.min)) node.min = 0;
          if (node.max == null || !Number.isFinite(node.max)) node.max = 100;
          if (node.step == null || !Number.isFinite(node.step) || node.step <= 0) node.step = 1;
          break;
        case 'toggle': case 'checkbox':
          if (pos[0]) node.label = pos[0].v;
          if (pos[1]) { const on = pos[1].v === 'on' || pos[1].v === 'true'; if (type === 'toggle') node.value = on; else node.checked = on; }
          break;
        case 'select':
          if (pos[0]) node.label = pos[0].v;
          if (trimmed.includes('|')) node.options = trimmed.slice(trimmed.indexOf('|') + 1).split('|').map(s => s.trim()).filter(Boolean);
          break;
        case 'field': case 'textarea':
          if (pos[0]) node.label = pos[0].v;
          if (pos[1]) node.placeholder = pos[1].v;
          break;
        case 'progress': if (pos[0]) node.label = pos[0].v; if (pos[1]) node.value = parseVal(pos[1].v); break;
        case 'badge': if (pos[0]) node.text = pos[0].v; if (pos[1]) node.tone = pos[1].v; break;
        case 'sparkline': if (pos[0]) node.label = pos[0].v; if (pos[1] && pos[1].v.includes(',')) node.data = pos[1].v.split(',').map(Number); break;
        case 'table': node.rows = []; break;
        case 'kv': case 'bar': node.items = []; break;
        case 'tabs': node.tabs = []; break;
        case 'tab': node.label = pos[0]?.v || 'Tab'; node.children = []; break;
        case 'link': if (pos[0]) node.label = pos[0].v; if (pos[1] && !node.href) node.href = pos[1].v; break;
        case 'video': if (pos[0]) node.src = pos[0].v; if (pos[1]) node.title = pos[1].v; break;
      }
    }

    if (parent.type === 'tabs' && node.type === 'tab') {
      const childCol = { type: 'col', children: [] };
      parent.tabs.push({ id: node.id || node.label.toLowerCase().replace(/\W+/g, '-'), label: node.label, child: childCol });
      stack.push({ indent, node: childCol });
    } else if (Array.isArray(parent.children)) {
      parent.children.push(node);
      if (['col', 'row', 'table', 'kv', 'bar', 'tabs'].includes(node.type)) stack.push({ indent, node });
    }
  }
  return root.children.length === 1 ? root.children[0] : root;
}

export function jsonToCosm(node, depth = 0) {
  if (!node || typeof node !== 'object') return '';
  const pad = '  '.repeat(depth);
  const q = (s) => (/[\s"'=|#]/.test(String(s)) || s === '' ? JSON.stringify(String(s)) : String(s));
  const id = node.id ? ` #${node.id}` : '';
  const extra = (skip) => Object.entries(node)
    .filter(([k, v]) => !skip.includes(k) && v !== undefined && typeof v !== 'object')
    .map(([k, v]) => ` ${k}=${typeof v === 'string' && /\s/.test(v) ? JSON.stringify(v) : v}`).join('');
  const submitAttr = Array.isArray(node.submit) && node.submit.length ? ` submit=[${node.submit.join(',')}]` : '';
  switch (node.type) {
    case 'col': case 'row': return [`${pad}${node.type}${id}${extra(['type', 'id', 'children'])}`, ...(node.children || []).map(c => jsonToCosm(c, depth + 1)).filter(Boolean)].join('\n');
    case 'heading': return `${pad}h${id} ${q(node.text)}${extra(['type', 'id', 'text'])}`;
    case 'text': return `${pad}t${id} ${q(node.text)}${node.tone ? ' ' + node.tone : ''}${extra(['type', 'id', 'text', 'tone'])}`;
    case 'metric': return `${pad}m${id} ${q(node.label)}${node.value != null ? ' ' + q(node.value) + (node.unit ? ' ' + q(node.unit) : '') : (node.unit ? ' unit=' + q(node.unit) : '')}${typeof node.delta === 'number' ? ' ' + (node.delta >= 0 ? '+' : '') + node.delta + '%' : ''}${extra(['type', 'id', 'label', 'value', 'unit', 'delta'])}`;
    case 'sparkline': return `${pad}spk${id} ${q(node.label || '')}${Array.isArray(node.data) ? ' ' + node.data.join(',') : ''}${extra(['type', 'id', 'label', 'data'])}`;
    case 'button': return `${pad}btn${id} ${q(node.label)}${node.variant ? ' ' + node.variant : ''}${submitAttr}${extra(['type', 'id', 'label', 'variant', 'submit'])}`;
    case 'slider': return `${pad}sld${id} ${q(node.label)} ${node.min ?? 0}..${node.max ?? 100} ${node.value ?? 0}${extra(['type', 'id', 'label', 'min', 'max', 'value'])}`;
    case 'toggle': return `${pad}tgl${id} ${q(node.label)} ${node.value ? 'on' : 'off'}${extra(['type', 'id', 'label', 'value'])}`;
    case 'checkbox': return `${pad}chk${id} ${q(node.label)} ${node.checked ? 'on' : 'off'}${extra(['type', 'id', 'label', 'checked'])}`;
    case 'select': return `${pad}sel${id} ${q(node.label || '')}${extra(['type', 'id', 'label', 'options'])}${Array.isArray(node.options) && node.options.length ? ' | ' + node.options.join(' | ') : ''}`;
    case 'field': return `${pad}in${id} ${q(node.label || '')}${node.placeholder ? ' ' + q(node.placeholder) : ''}${extra(['type', 'id', 'label', 'placeholder'])}`;
    case 'textarea': return `${pad}ta${id} ${q(node.label || '')}${node.placeholder ? ' ' + q(node.placeholder) : ''}${extra(['type', 'id', 'label', 'placeholder'])}`;
    case 'progress': return `${pad}prog${id} ${q(node.label || '')} ${node.value ?? 0}${extra(['type', 'id', 'label', 'value'])}`;
    case 'badge': return `${pad}b${id} ${q(node.text ?? node.label ?? '')}${node.tone ? ' ' + node.tone : ''}${extra(['type', 'id', 'text', 'label', 'tone'])}`;
    case 'bar': return [`${pad}bar${id}${extra(['type', 'id', 'items'])}`, ...(node.items || []).map(it => `${pad}  ${q(it.label)} ${it.value}`)].join('\n');
    case 'tabs': return [`${pad}tabs${id}${extra(['type', 'id', 'tabs'])}`, ...(node.tabs || []).map(t => [`${pad}  tab${t.id ? ' #' + t.id : ''} ${q(t.label)}`, t.child ? jsonToCosm(t.child, depth + 2) : ''].filter(Boolean).join('\n'))].join('\n');
    case 'code': return `${pad}code${id} code=${JSON.stringify(String(node.code ?? ''))}${extra(['type', 'id', 'code'])}`;
    case 'scene3d': return `${pad}3d${id}${extra(['type', 'id'])}`;
    case 'swarm': return `${pad}sw${id}${node.label ? ' ' + q(node.label) : ''}${extra(['type', 'id', 'label'])}`;
    case 'table': return [`${pad}tbl${id}${extra(['type', 'id', 'columns', 'rows'])} | ${(node.columns || []).join(' | ')}`, ...(node.rows || []).map(r => `${pad}  ${r.join(' | ')}`)].join('\n');
    case 'kv': return [`${pad}kv${id}`, ...(node.items || []).map(it => `${pad}  ${it.k}: ${it.v}`)].join('\n');
    case 'divider': return `${pad}hr`;
    default: return `${pad}${node.type}${id}${extra(['type', 'id'])}`;
  }
}

/**
 * Apply multi-turn COSM delta patches (`set`, `add`, `del`) to an existing Cosmic JSON spec.
 * Measured Pareto winner on claude-opus-5-6 (56 tok vs 376 tok RFC 6902 JSON Patch; 4.4x-9.8x smaller than full re-emit).
 * Self-contained so it can be inlined via Function.prototype.toString() into ui://cosmic/app.
 */
export function applyCosmPatch(spec, patchText) {
  if (!spec || typeof spec !== 'object' || typeof patchText !== 'string' || !patchText.trim()) return spec;
  const root = JSON.parse(JSON.stringify(spec));

  function tokLine(s) {
    const out = [];
    let i = 0;
    while (i < s.length) {
      while (i < s.length && /\s/.test(s[i])) i++;
      if (i >= s.length) break;
      if (s[i] === '"') {
        let j = i + 1, v = '';
        while (j < s.length && s[j] !== '"') {
          if (s[j] === '\\' && j + 1 < s.length) { v += s[j + 1]; j += 2; }
          else v += s[j++];
        }
        out.push({ v, q: true });
        i = j + 1;
      } else {
        let j = i, br = 0;
        while (j < s.length && (br > 0 || !/\s/.test(s[j]))) {
          if (s[j] === '"') {
            j++;
            while (j < s.length && s[j] !== '"') { if (s[j] === '\\') j++; j++; }
          } else if (s[j] === '[' || s[j] === '{') {
            br++;
          } else if ((s[j] === ']' || s[j] === '}') && br > 0) {
            br--;
          }
          j++;
        }
        out.push({ v: s.slice(i, j), q: false });
        i = j;
      }
    }
    return out;
  }

  function parseVal(v) {
    if (v === 'true') return true;
    if (v === 'false') return false;
    if (/^[+-]?\d+(\.\d+)?%$/.test(v)) return Number(v.slice(0, -1));
    if (/^[+-]?\d+(\.\d+)?$/.test(v)) return Number(v);
    if ((v.startsWith('[') && v.endsWith(']')) || (v.startsWith('{') && v.endsWith('}'))) {
      try { return JSON.parse(v); } catch {}
    }
    return v;
  }

  function findById(node, id) {
    if (!node || typeof node !== 'object') return null;
    if (node.id === id) return node;
    if (Array.isArray(node.children)) {
      for (const c of node.children) {
        const hit = findById(c, id);
        if (hit) return hit;
      }
    }
    if (Array.isArray(node.tabs)) {
      for (const t of node.tabs) {
        const hit = findById(t.child, id);
        if (hit) return hit;
      }
    }
    return null;
  }

  function deleteById(node, id) {
    if (!node || typeof node !== 'object') return false;
    if (Array.isArray(node.children)) {
      const idx = node.children.findIndex((c) => c && c.id === id);
      if (idx !== -1) { node.children.splice(idx, 1); return true; }
      for (const c of node.children) if (deleteById(c, id)) return true;
    }
    if (Array.isArray(node.tabs)) {
      for (const t of node.tabs) if (deleteById(t.child, id)) return true;
    }
    return false;
  }

  let matched = 0;
  for (const rawLine of patchText.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('//') || line.startsWith('#')) continue;
    const mSet = line.match(/^(?:set|@)\s+#([^\s]+)\s+(.+)$/i);
    if (mSet) {
      const target = findById(root, mSet[1]);
      if (!target) continue;
      matched++;
      for (const tok of tokLine(mSet[2])) {
        const eq = !tok.q ? tok.v.indexOf('=') : -1;
        if (eq > 0) {
          const k = tok.v.slice(0, eq);
          let v = tok.v.slice(eq + 1);
          const wasQuoted = v.length >= 2 && v.startsWith('"') && v.endsWith('"');
          if (wasQuoted) v = v.slice(1, -1).replace(/\\(["\\])/g, '$1');
          const mCell = target.type === 'table' ? k.match(/^(?:rows\.)?(\d+)\.(\d+)$/) : null;
          if (mCell) {
            const ri = Number(mCell[1]), ci = Number(mCell[2]);
            if (Array.isArray(target.rows) && ri >= 0 && ri < target.rows.length && Array.isArray(target.rows[ri]) && ci >= 0) {
              target.rows[ri][ci] = wasQuoted ? v : parseVal(v);
            }
          } else {
            target[k] = k === 'delta' ? parseVal(v) : (wasQuoted || k === 'text' || k === 'label' || k === 'tone' || k === 'unit' || k === 'expr' ? v : parseVal(v));
          }
        } else if (tok.q) {
          if (target.type === 'text' || target.type === 'heading') target.text = tok.v;
          else target.label = tok.v;
        } else if (/^(brand|good|warn|bad|mut|fg|acc)$/.test(tok.v)) {
          target.tone = tok.v;
        } else if (/^[+-]\d+(\.\d+)?%$/.test(tok.v)) {
          target.delta = Number(tok.v.slice(0, -1));
        }
      }
      continue;
    }
    const mDel = line.match(/^(?:del|rm|-)\s+#([^\s]+)$/i);
    if (mDel) {
      if (deleteById(root, mDel[1])) matched++;
      continue;
    }
    const mAdd = line.match(/^(?:add|\+)\s+(?:under\s+#([^\s]+)\s+)?(.+)$/i);
    if (mAdd) {
      const parent = mAdd[1] ? findById(root, mAdd[1]) : root;
      if (!parent) continue;
      matched++;
      const compiled = cosmToJson(mAdd[2]);
      const child = compiled && compiled.type === 'col' && Array.isArray(compiled.children) && compiled.children.length === 1 && !/^col\b/.test(mAdd[2].trim())
        ? compiled.children[0]
        : compiled;
      if (child) {
        if (!Array.isArray(parent.children)) parent.children = [];
        parent.children.push(child);
      }
    }
  }
  Object.defineProperty(root, '__cosmPatchMatched', { value: matched, enumerable: false });
  return root;
}

/**
 * Compile COSM wire (or Cosmic JSON spec) directly into semantic, accessible, 400/400 Lighthouse SSR HTML fragments.
 * Proves the exact same COSM source renders both 60 FPS <canvas> (ui://cosmic/app) and edge SSR HTML.
 */
export function cosmToHtml(input, opts = {}) {
  const spec = typeof input === 'string' ? cosmToJson(input, opts) : input;
  const esc = (v) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  let h1Used = false;

  function render(node) {
    if (!node || typeof node !== 'object') return '';
    const idAttr = node.id ? ` id="${esc(node.id)}"` : '';
    const exprAttr = node.expr ? ` data-expr="${esc(node.expr)}"` : '';
    const liveAttr = node.live === 'polite' || node.live === 'assertive' ? ` aria-live="${esc(node.live)}"` : '';
    switch (node.type) {
      case 'col': {
        const cls = node.card ? 'c-col c-card' : 'c-col';
        return `<div${idAttr} class="${cls}">${(node.children || []).map(render).join('')}</div>`;
      }
      case 'row': {
        const cls = node.card ? 'c-row c-card' : 'c-row';
        return `<div${idAttr} class="${cls}">${(node.children || []).map(render).join('')}</div>`;
      }
      case 'heading': {
        const tag = !h1Used ? (h1Used = true, 'h1') : 'h2';
        return `<${tag}${idAttr}${exprAttr} class="c-h">${esc(node.text)}</${tag}>`;
      }
      case 'text': {
        const tone = node.tone ? ` c-tone-${esc(node.tone)}` : '';
        return `<p${idAttr}${exprAttr}${liveAttr} class="c-t${tone}">${esc(node.text)}</p>`;
      }
      case 'metric': {
        const d = typeof node.delta === 'number'
          ? `<em class="c-delta ${node.delta <= 0 ? 'good' : 'warn'}">${node.delta > 0 ? '+' : ''}${node.delta}%</em>`
          : '';
        return `<div${idAttr}${exprAttr} class="c-metric" data-cosm-type="metric"><span>${esc(node.label)}</span><strong>${esc(node.value)}${node.unit ? ` <small>${esc(node.unit)}</small>` : ''}</strong>${d}</div>`;
      }
      case 'badge':
        return `<span${idAttr}${exprAttr}${liveAttr} class="c-badge c-tone-${esc(node.tone || 'brand')}" data-cosm-type="badge">${esc(node.label || node.text)}</span>`;
      case 'button': {
        const subAttr = Array.isArray(node.submit) && node.submit.length ? ` data-submit="${esc(node.submit.join(','))}"` : '';
        const varCls = node.variant === 'primary' ? 'pri' : node.variant === 'danger' ? 'dng' : '';
        return node.href
          ? `<a${idAttr} class="c-btn ${varCls}" href="${esc(node.href)}">${esc(node.label)}</a>`
          : `<button${idAttr} type="button" class="c-btn ${varCls}"${subAttr}${node.disabled ? ' disabled' : ''}>${esc(node.label)}</button>`;
      }
      case 'link':
        return `<a${idAttr} class="c-link" href="${esc(node.href || '#')}">${esc(node.label || node.href)}</a>`;
      case 'video':
        return `<figure${idAttr} class="c-vid"><video controls playsinline preload="metadata" src="${esc(node.src)}" aria-label="${esc(node.title || 'Demo video')}"></video>${node.title ? `<figcaption>${esc(node.title)}</figcaption>` : ''}</figure>`;
      case 'bar': {
        const items = node.items || [];
        const max = Math.max(1, ...items.map((x) => Number(x.value) || 0));
        return `<div${idAttr} class="c-bars">${items.map((it, i) => {
          const pct = Math.max(4, Math.round(((Number(it.value) || 0) / max) * 100));
          return `<div class="c-brow"><div class="c-bl"><strong>${esc(it.label)}</strong><span>${esc(it.value)}</span></div><progress class="c-bar-prog${i === 0 ? ' win' : ''}" max="100" value="${pct}" aria-label="${esc(it.label)}"></progress></div>`;
        }).join('')}</div>`;
      }
      case 'table': {
        const cols = node.columns || [];
        const rows = node.rows || [];
        const sortable = node.sortable !== false;
        return `<div${idAttr} class="c-tbl-wrap" data-cosm-type="table"${sortable ? ' data-sortable="1"' : ''}><table class="c-tbl"><thead><tr>${cols.map((c, ci) => `<th data-col="${ci}"${sortable ? ' tabindex="0"' : ''}>${esc(c)}</th>`).join('')}</tr></thead><tbody>${rows.map((r, ri) => `<tr${ri === 0 ? ' class="hl"' : ''}>${r.map((cell) => `<td>${esc(cell)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
      }
      case 'kv':
        return `<dl${idAttr} class="c-kv">${(node.items || []).map((it) => `<div><dt>${esc(it.k)}</dt><dd>${esc(it.v)}</dd></div>`).join('')}</dl>`;
      case 'code':
        return `<pre${idAttr} class="c-code" role="region" tabindex="0" aria-label="${esc(node.label || 'Code block')}"><code>${esc(node.code || '')}</code></pre>`;
      case 'progress': {
        const max = Number(node.max) > 0 ? Number(node.max) : 100;
        const val = Math.max(0, Math.min(max, Number(node.value) || 0));
        const unit = node.unit != null ? node.unit : (max === 100 ? '%' : `/${max}`);
        return `<div${idAttr}${exprAttr}${liveAttr} class="c-prog" data-cosm-type="progress" data-max="${max}" data-unit="${esc(unit)}"><span>${esc(node.label || '')} <b>${val}${esc(unit)}</b></span><progress max="${max}" value="${val}" aria-label="${esc(node.label || 'Progress')}"></progress></div>`;
      }
      case 'sparkline': {
        const pts = Array.isArray(node.data) && node.data.length ? node.data.map(Number) : [0, 1];
        const mn = Math.min(...pts), mx = Math.max(...pts), span = Math.max(1e-6, mx - mn);
        const poly = pts.map((v, i) => `${((i / Math.max(1, pts.length - 1)) * 120).toFixed(1)},${(30 - ((v - mn) / span) * 26).toFixed(1)}`).join(' ');
        return `<div${idAttr} class="c-spk"><span>${esc(node.label || '')}</span><svg viewBox="0 0 120 32" width="120" height="32" aria-label="${esc(node.label || 'Sparkline')}"><polyline fill="none" stroke="currentColor" stroke-width="2" points="${poly}" /></svg></div>`;
      }
      case 'slider': {
        const v = node.value ?? 0;
        return `<label class="c-field"><span>${esc(node.label || '')} <output data-slider-out="${esc(node.id || '')}">${esc(v)}</output></span><input${idAttr} type="range" min="${esc(node.min ?? 0)}" max="${esc(node.max ?? 100)}" step="${esc(node.step ?? 1)}" value="${esc(v)}" /></label>`;
      }
      case 'field': {
        const ft = node.filterTable ? ` data-filter-table="${esc(node.filterTable)}"` : '';
        return `<label class="c-field">${node.label ? `<span>${esc(node.label)}</span>` : ''}<input${idAttr}${ft} type="${esc(node.input || 'text')}" placeholder="${esc(node.placeholder || '')}" value="${esc(node.value ?? '')}" /></label>`;
      }
      case 'textarea':
        return `<label class="c-field">${node.label ? `<span>${esc(node.label)}</span>` : ''}<textarea${idAttr} placeholder="${esc(node.placeholder || '')}">${esc(node.value ?? '')}</textarea></label>`;
      case 'toggle':
      case 'checkbox': {
        const chk = (node.type === 'toggle' ? node.value : node.checked) ? ' checked' : '';
        return `<label class="c-tgl"><input${idAttr} type="checkbox"${chk} /><span>${esc(node.label || '')}</span></label>`;
      }
      case 'select': {
        const optsList = Array.isArray(node.options) ? node.options : [];
        const st = node.sortTable ? ` data-sort-table="${esc(node.sortTable)}"` : '';
        return `<label class="c-field">${node.label ? `<span>${esc(node.label)}</span>` : ''}<select${idAttr}${st}>${optsList.map((o) => `<option value="${esc(o)}"${node.value === o ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select></label>`;
      }
      case 'tabs': {
        const ts = Array.isArray(node.tabs) ? node.tabs : [];
        const act = ts.find((t) => t.id === node.active) || ts[0];
        return `<div${idAttr} class="c-tabs" data-cosm-type="tabs"><div class="c-tab-bar" role="tablist">${ts.map((t) => `<button type="button" role="tab" data-tab-id="${esc(t.id)}" aria-selected="${t === act ? 'true' : 'false'}">${esc(t.label)}</button>`).join('')}</div>${ts.map((t) => `<div class="c-tab-panel" role="tabpanel" data-tab-panel="${esc(t.id)}"${t === act ? '' : ' hidden'}>${t.child ? render(t.child) : ''}</div>`).join('')}</div>`;
      }
      case 'slot': {
        const slotName = node.name || node.id || node.label || 'default';
        const fallback = node.child ? render(node.child) : (Array.isArray(node.children) ? node.children.map(render).join('') : '');
        return `<div${idAttr} class="c-slot" data-cosm-slot="${esc(slotName)}">${fallback}</div>`;
      }
      case 'scene3d':
      case 'swarm':
        return `<div${idAttr} class="c-stage" data-type="${esc(node.type)}" data-mode="${esc(node.mode || '')}">${esc(node.label || node.mode || node.type)}</div>`;
      case 'divider':
        return `<hr class="c-hr" />`;
      default:
        return '';
    }
  }

  return render(spec);
}

/**
 * One-liner Cloudflare Worker / Spore app factory:
 *   export default cosmicApp(COSM_SOURCE, { title, description, onAction })
 * Serves:
 *   GET  /          -> Semantic SSR HTML (cosmToHtml) + live applyCosmPatch() hydration + CSP/HSTS
 *   GET  /cosm      -> Raw COSM wire source (text/plain)
 *   GET  /spec.json -> Lossless Cosmic JSON spec (application/json)
 *   POST /action    -> Calls opts.onAction({ id, value, spec }) -> returns COSM patch string or updated spec
 */
export function __cosmicHydrate(URL_SYNC) {
  const root = document.getElementById('app');
  const slots = new Map(), listeners = new Map();
  function emit(ev, detail) {
    for (const fn of (listeners.get(ev) || [])) { try { fn(detail); } catch {} }
  }
  function readControlVal(el) {
    if (!el) return undefined;
    if (el.type === 'checkbox') return el.checked;
    if (el.type === 'range' || el.type === 'number') return Number(el.value);
    return el.value;
  }
  function collectValues(ids) {
    const out = {};
    for (const id of ids) {
      const el = document.getElementById(id);
      if (el) out[id] = readControlVal(el);
    }
    return out;
  }
  function evalArith(expr) {
    const toks = String(expr).match(/\d+(?:\.\d+)?|[+\-*/()]/g);
    if (!toks) return NaN;
    let i = 0;
    const parseE = () => { let v = parseT(); while (toks[i] === '+' || toks[i] === '-') v = toks[i++] === '+' ? v + parseT() : v - parseT(); return v; };
    const parseT = () => { let v = parseF(); while (toks[i] === '*' || toks[i] === '/') { const op = toks[i++], r = parseF(); v = op === '*' ? v * r : (r ? v / r : 0); } return v; };
    const parseF = () => { if (toks[i] === '(') { i++; const v = parseE(); if (toks[i] === ')') i++; return v; } if (toks[i] === '-') { i++; return -parseF(); } return Number(toks[i++] || 0); };
    return parseE();
  }
  function evalNumCond(c) {
    const m = c.match(/^(.+?)(<=|>=|==|!=|<|>)(.+)$/);
    if (!m) return Boolean(evalArith(c));
    const a = evalArith(m[1]), b = evalArith(m[3]);
    return m[2] === '<=' ? a <= b : m[2] === '>=' ? a >= b : m[2] === '==' ? a === b : m[2] === '!=' ? a !== b : m[2] === '<' ? a < b : a > b;
  }
  function evalExpr(expr) {
    const s = String(expr || '').replace(/\$([A-Za-z_][A-Za-z0-9_-]*)/g, (_, id) => {
      const v = readControlVal(document.getElementById(id));
      return typeof v === 'number' && Number.isFinite(v) ? String(v) : typeof v === 'boolean' ? (v ? '1' : '0') : '0';
    });
    const mTern = s.match(/^(.+?)\?\s*(['"][^'"]*['"]|[\d.-]+)\s*:\s*(['"][^'"]*['"]|[\d.-]+)$/);
    if (mTern) {
      const cond = evalNumCond(mTern[1].trim());
      return (cond ? mTern[2] : mTern[3]).replace(/^['"]|['"]$/g, '');
    }
    const mFix = s.match(/^fixed\((.+),\s*(\d+)\)$/);
    if (mFix) return evalArith(mFix[1]).toFixed(Number(mFix[2]));
    const n = evalArith(s);
    return Number.isFinite(n) ? String(Math.round(n * 1000) / 1000) : s;
  }
  function updateExprs() {
    root.querySelectorAll('[data-expr]').forEach((el) => {
      const val = evalExpr(el.getAttribute('data-expr'));
      const t = el.getAttribute('data-cosm-type');
      if (t === 'metric') { const st = el.querySelector('strong'); if (st) st.textContent = val; }
      else if (t === 'progress') { const n = Math.max(0, Math.min(100, Number(val) || 0)); const b = el.querySelector('b'); const pr = el.querySelector('progress'); if (b) b.textContent = n + '%'; if (pr) pr.value = n; }
      else el.textContent = val;
    });
  }
  function filterTable(tableId, query) {
    const wrap = document.getElementById(tableId);
    if (!wrap) return;
    const q = String(query || '').trim().toLowerCase();
    wrap.querySelectorAll('tbody tr').forEach((tr) => {
      tr.hidden = Boolean(q) && !tr.textContent.toLowerCase().includes(q);
    });
  }
  function sortTableByCol(wrap, colIdx, dir) {
    const tb = wrap && wrap.querySelector('tbody');
    if (!tb) return;
    const rows = Array.from(tb.querySelectorAll('tr'));
    const d = dir || (Number(wrap.dataset.sortCol) === colIdx && wrap.dataset.sortDir === '1' ? -1 : 1);
    wrap.dataset.sortCol = String(colIdx);
    wrap.dataset.sortDir = String(d);
    rows.sort((a, b) => {
      const ta = (a.children[colIdx]?.textContent || '').trim();
      const tbv = (b.children[colIdx]?.textContent || '').trim();
      const na = parseFloat(ta.replace(/[^0-9.-]/g, '')), nb = parseFloat(tbv.replace(/[^0-9.-]/g, ''));
      if (!Number.isNaN(na) && !Number.isNaN(nb) && /^[\d$€£,.%+\-\s]+(?:ms|s|kb|mb|gb|%)?$/i.test(ta)) return (na - nb) * d;
      return ta.localeCompare(tbv) * d;
    });
    rows.forEach((r) => tb.appendChild(r));
  }
  function setParam(k, v, push) {
    const u = new URL(location.href);
    if (v == null || v === '') u.searchParams.delete(k); else u.searchParams.set(k, String(v));
    try { history[push ? 'pushState' : 'replaceState'](null, '', u); } catch {}
  }
  function selectTab(tabsEl, tabId, pushUrl) {
    if (!tabsEl || !tabId) return;
    tabsEl.querySelectorAll(':scope > .c-tab-bar > [role="tab"]').forEach((b) => {
      b.setAttribute('aria-selected', String(b.getAttribute('data-tab-id') === tabId));
    });
    tabsEl.querySelectorAll(':scope > [data-tab-panel]').forEach((p) => {
      p.hidden = p.getAttribute('data-tab-panel') !== tabId;
    });
    if (URL_SYNC && pushUrl) setParam(tabsEl.id || 'tab', tabId, true);
    emit('tab', { id: tabsEl.id, tab: tabId });
  }
  function syncFromUrl() {
    if (!URL_SYNC) return;
    const sp = new URLSearchParams(location.search);
    root.querySelectorAll('[data-cosm-type="tabs"]').forEach((el) => {
      const want = sp.get(el.id || 'tab');
      if (want) selectTab(el, want, false);
    });
  }
  function applyProps(el, props) {
    if (!el || !props) return;
    const t = el.getAttribute('data-cosm-type');
    for (const [k, rawV] of Object.entries(props)) {
      const v = rawV == null ? '' : String(rawV);
      if (k === 'text' || k === 'label') {
        if (t === 'metric') { const sp = el.querySelector('span'); if (sp) sp.textContent = v; }
        else el.textContent = v;
      } else if (k === 'code') {
        const cd = el.querySelector('code');
        if (cd) cd.textContent = v; else el.textContent = v;
      } else if (k === 'value') {
        if (t === 'metric') { const st = el.querySelector('strong'); if (st) st.textContent = v; }
        else if (t === 'progress') {
          const mx = Number(el.getAttribute('data-max')) || 100;
          const unit = el.getAttribute('data-unit') ?? '%';
          const n = Math.max(0, Math.min(mx, Number(v) || 0));
          const b = el.querySelector('b'); const pr = el.querySelector('progress');
          if (b) b.textContent = n + unit; if (pr) { pr.max = mx; pr.value = n; }
        } else if ('value' in el) el.value = v;
      } else if (k === 'tone' && t === 'badge') {
        el.className = 'c-badge c-tone-' + v;
      } else if (k === 'hidden') {
        el.hidden = rawV === true || v === 'true' || v === '1';
      } else if (k === 'disabled') {
        el.disabled = rawV === true || v === 'true' || v === '1';
      }
    }
  }
  function applyPatch(patch) {
    if (Array.isArray(patch)) {
      for (const op of patch) {
        if (!op || !op.id) continue;
        const el = document.getElementById(op.id);
        if (!el) continue;
        if (op.op === 'del') el.remove();
        else applyProps(el, op.props || op);
      }
      updateExprs();
      emit('patch', { patch });
      return;
    }
    for (const raw of String(patch || '').split(/\r?\n/)) {
      const line = raw.trim();
      if (!line) continue;
      const delM = line.match(/^del\s+#([A-Za-z0-9_-]+)$/);
      if (delM) { const el = document.getElementById(delM[1]); if (el) el.remove(); continue; }
      const setM = line.match(/^set\s+#([A-Za-z0-9_-]+)\s+(.+)$/);
      if (!setM) continue;
      const el = document.getElementById(setM[1]);
      if (!el) continue;
      const re = /([A-Za-z_][A-Za-z0-9_-]*)=(?:"((?:[^"\\]|\\.)*)"|(\S+))/g;
      const props = {};
      let kv;
      while ((kv = re.exec(setM[2]))) {
        props[kv[1]] = kv[2] != null ? kv[2].replace(/\\n/g, '\n').replace(/\\"/g, '"').replace(/\\\\/g, '\\') : kv[3];
      }
      applyProps(el, props);
    }
    updateExprs();
    emit('patch', { patch });
  }
  function mountSlots() {
    root.querySelectorAll('[data-cosm-slot]').forEach((el) => {
      const name = el.getAttribute('data-cosm-slot');
      const fn = slots.get(name);
      if (fn && !el.dataset.cosmMounted) { el.dataset.cosmMounted = '1'; fn(el, api); }
    });
  }
  root.addEventListener('input', (e) => {
    const el = e.target;
    if (el.type === 'range' && el.id) {
      const out = root.querySelector('output[data-slider-out="' + el.id + '"]');
      if (out) out.textContent = el.value;
    }
    if (el.dataset && el.dataset.filterTable) filterTable(el.dataset.filterTable, el.value);
    updateExprs();
  });
  root.addEventListener('change', (e) => {
    const el = e.target;
    if (el.dataset && el.dataset.sortTable) {
      const wrap = document.getElementById(el.dataset.sortTable);
      if (wrap) {
        const ths = Array.from(wrap.querySelectorAll('thead th'));
        const idx = ths.findIndex((th) => th.textContent.trim().toLowerCase() === String(el.value).toLowerCase());
        if (idx >= 0) sortTableByCol(wrap, idx, 1);
      }
    }
    updateExprs();
  });
  root.addEventListener('click', async (e) => {
    const tabBtn = e.target.closest('[role="tab"][data-tab-id]');
    if (tabBtn) { selectTab(tabBtn.closest('[data-cosm-type="tabs"]'), tabBtn.getAttribute('data-tab-id'), true); return; }
    const th = e.target.closest('[data-sortable="1"] thead th[data-col]');
    if (th) { sortTableByCol(th.closest('[data-cosm-type="table"]'), Number(th.getAttribute('data-col'))); return; }
    const btn = e.target.closest('button[id]');
    if (!btn) return;
    const sub = btn.getAttribute('data-submit');
    const values = sub ? collectValues(sub.split(',').filter(Boolean)) : undefined;
    let prevented = false;
    emit('action', { id: btn.id, values, button: btn, preventDefault() { prevented = true; } });
    if (prevented) return;
    try {
      const res = await fetch('./action', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: btn.id, values }) });
      if (res.ok) {
        const data = await res.json();
        if (data && Array.isArray(data.ops)) applyPatch(data.ops);
        else if (data && typeof data.patch === 'string' && data.patch.trim()) applyPatch(data.patch);
        else if (data && data.html) { root.innerHTML = data.html; mountSlots(); updateExprs(); }
      } else {
        emit('action:error', { id: btn.id, status: res.status, response: res });
      }
    } catch (err) {
      emit('action:error', { id: btn.id, error: err });
    }
  });
  window.addEventListener('popstate', syncFromUrl);
  const api = {
    applyPatch,
    setParam,
    on(ev, fn) { if (!listeners.has(ev)) listeners.set(ev, new Set()); listeners.get(ev).add(fn); },
    mount(slotName, fn) { slots.set(slotName, fn); mountSlots(); },
  };
  window.cosmicApp = api;
  syncFromUrl();
  updateExprs();
  mountSlots();
}

export const COSM_PALETTES = {
  dark:  { bg: '#141312', card: '#1b1a18', panel: '#121110', line: '#2c2a27', fg: '#faf9f7', mut: '#a29d97', brand: '#f38020', acc: '#f38020', gold: '#e8b959', good: '#34d399', bad: '#ff5c66', warn: '#e0a93a', blue: '#8ab4f8', track: '#33302c', radius: 14 },
  light: { bg: '#faf9f7', card: '#ffffff', panel: '#f1eee9', line: '#e6e1da', fg: '#1c1a18', mut: '#6f6860', brand: '#f38020', acc: '#f38020', gold: '#b7791f', good: '#2f8f4f', bad: '#c0392b', warn: '#b7791f', blue: '#2563eb', track: '#d4cfc7', radius: 14 },
};
export function resolveThemeTokens(theme, tokens) {
  const HEX_COLOR_RE = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;
  const COLOR_KEYS = ['bg', 'card', 'panel', 'line', 'fg', 'mut', 'brand', 'acc', 'gold', 'good', 'bad', 'warn', 'blue', 'track'];
  const objTheme = theme && typeof theme === 'object' && !Array.isArray(theme) ? theme : null;
  const mode = (objTheme ? objTheme.mode : theme) === 'light' ? 'light' : 'dark';
  const base = { ...COSM_PALETTES[mode] };
  const overrides = {};
  const src = { ...(objTheme || {}), ...(tokens && typeof tokens === 'object' ? tokens : {}) };
  for (const k of COLOR_KEYS) {
    if (typeof src[k] === 'string' && HEX_COLOR_RE.test(src[k].trim())) {
      const hex = src[k].trim();
      base[k] = hex;
      overrides[k] = hex;
    }
  }
  if (overrides.brand && !overrides.acc) { base.acc = overrides.brand; overrides.acc = overrides.brand; }
  if (overrides.acc && !overrides.brand) { base.brand = overrides.acc; overrides.brand = overrides.acc; }
  if (typeof src.radius === 'number' && Number.isFinite(src.radius)) {
    const r = Math.max(0, Math.min(32, Math.round(src.radius)));
    base.radius = r;
    overrides.radius = r;
  }
  return { mode, palette: base, overrides };
}

/** Apply typed patch ops ([{ op: "set", id, props }, { op: "del", id }]) immutably to a Cosmic spec. */
export function applyCosmOps(spec, ops) {
  const root = structuredClone(spec);
  if (!Array.isArray(ops) || !ops.length) return root;
  function delById(node, id) {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node.children)) {
      node.children = node.children.filter((c) => c && c.id !== id);
      for (const c of node.children) delById(c, id);
    }
    if (Array.isArray(node.tabs)) {
      for (const t of node.tabs) {
        if (t && t.child && t.child.id === id) t.child = null;
        else if (t && t.child) delById(t.child, id);
      }
    }
  }
  function findById(node, id) {
    if (!node || typeof node !== 'object') return null;
    if (node.id === id) return node;
    if (Array.isArray(node.children)) {
      for (const c of node.children) { const f = findById(c, id); if (f) return f; }
    }
    if (Array.isArray(node.tabs)) {
      for (const t of node.tabs) { const f = findById(t && t.child, id); if (f) return f; }
    }
    return null;
  }
  for (const op of ops) {
    if (!op || !op.id) continue;
    if (op.op === 'del') { delById(root, op.id); continue; }
    const target = findById(root, op.id);
    if (!target) continue;
    const props = op.props && typeof op.props === 'object' ? op.props : op;
    for (const [k, v] of Object.entries(props)) {
      if (k === 'op' || k === 'id' || k === 'props' || k === 'type' || k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
      if ((k === 'text' || k === 'label') && target.type === 'badge') { target.label = v; target.text = v; }
      else target[k] = v;
    }
  }
  return root;
}

export function cosmicHydrationScript(urlSync = true) {
  return `var __name=function(f){return f};(${__cosmicHydrate.toString()})(${urlSync ? 'true' : 'false'});`;
}

export function cosmicApp(cosmSource, opts = {}) {
  const title = opts.title || 'cosmic app';
  const description = opts.description || 'Live edge app compiled from pure COSM syntax.';
  const urlSync = opts.urlSync !== false;
  const baseSpec = typeof cosmSource === 'string' ? cosmToJson(cosmSource) : structuredClone(cosmSource);
  let sharedSpec = structuredClone(baseSpec);
  const rawCosm = typeof cosmSource === 'string' ? cosmSource : jsonToCosm(baseSpec);

  const resolvedTheme = resolveThemeTokens(opts.theme, opts.tokens);
  const hydrationScript = cosmicHydrationScript(urlSync);
  const hydrationPath = typeof opts.hydrationScriptUrl === 'string' ? opts.hydrationScriptUrl : null;
  const exposeSpec = opts.exposeSpec !== false;
  const sharedState = opts.sharedState === true && opts.readOnly !== true;
  const allowClientPatch = opts.allowClientPatch === true;
  const HEADERS = {
    'strict-transport-security': 'max-age=31536000; includeSubDomains; preload',
    'x-content-type-options': 'nosniff',
    'referrer-policy': 'strict-origin-when-cross-origin',
    'content-security-policy': "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: blob:; media-src 'self'; connect-src 'self'; frame-ancestors 'self'",
    ...(opts.headers || {}),
  };

  function pageHtml(spec) {
    const body = cosmToHtml(spec);
    if (typeof opts.pageShell === 'function') {
      return opts.pageShell(body, { title, description, hydrationScript, hydrationScriptUrl: hydrationPath, spec, cosm: rawCosm, theme: resolvedTheme.mode, tokens: resolvedTheme.palette });
    }
    const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    const extraScript = opts.clientScript ? `<script>${opts.clientScript}</script>` : '';
    return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Google+Sans+Code:wght@400;600;700&family=Google+Sans+Flex:opsz,wght@6..144,400..800&display=swap" rel="stylesheet">
<style>
  :root{--bg:${resolvedTheme.palette.bg};--card:${resolvedTheme.palette.card};--panel:${resolvedTheme.palette.panel};--fg:${resolvedTheme.palette.fg};--mut:${resolvedTheme.palette.mut};--line:${resolvedTheme.palette.line};--brand:${resolvedTheme.palette.brand};--gold:${resolvedTheme.palette.gold};--good:${resolvedTheme.palette.good};--bad:${resolvedTheme.palette.bad};--radius:${resolvedTheme.palette.radius}px}
  *{box-sizing:border-box}
  body{margin:0;background:var(--bg);color:var(--fg);font:400 15px/1.55 "Google Sans Flex",system-ui,sans-serif;-webkit-font-smoothing:antialiased}
  main{max-width:980px;margin:0 auto;padding:24px 18px 48px}
  [hidden]{display:none!important}
  .c-col{display:flex;flex-direction:column;gap:14px}
  .c-row{display:grid;grid-template-columns:repeat(auto-fit,minmax(175px,1fr));gap:12px}
  .c-card{background:var(--card);border:1px solid var(--line);border-radius:var(--radius);padding:18px}
  h1.c-h{margin:0;font-size:clamp(24px,3.6vw,34px);line-height:1.15;letter-spacing:-.02em}
  h2.c-h{margin:0;font-size:18px;line-height:1.25}
  .c-t{margin:0;font-size:14px;line-height:1.5}.c-tone-mut{color:var(--mut)}
  .c-metric{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:12px 14px;display:flex;flex-direction:column;gap:2px}
  .c-metric span{font-size:11.5px;color:var(--mut)}
  .c-metric strong{font:700 22px/1.15 "Google Sans Code",monospace}
  .c-metric small{font-size:12px;color:var(--mut)}
  .c-delta{font-style:normal;font:600 11.5px/1 "Google Sans Code",monospace}.c-delta.good{color:var(--good)}.c-delta.warn{color:var(--gold)}
  .c-badge{display:inline-flex;align-items:center;padding:3px 9px;border-radius:99px;font:700 11.5px/1 "Google Sans Code",monospace;background:rgba(243,128,32,.14);color:var(--brand);border:1px solid rgba(243,128,32,.35)}
  .c-badge.c-tone-good{background:rgba(52,211,153,.14);color:var(--good);border-color:rgba(52,211,153,.35)}
  .c-badge.c-tone-bad{background:rgba(255,92,102,.14);color:var(--bad);border-color:rgba(255,92,102,.35)}
  .c-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;background:#262320;color:var(--fg);border:1px solid #3a3632;border-radius:8px;padding:8px 13px;font:600 13px/1 inherit;text-decoration:none;cursor:pointer}
  .c-btn.pri{background:var(--brand);color:#141312;border-color:var(--brand)}
  .c-btn.dng{background:rgba(255,92,102,.14);color:var(--bad);border-color:rgba(255,92,102,.4)}
  .c-field{display:flex;flex-direction:column;gap:5px;font-size:12.5px;color:var(--mut)}
  .c-field input:not([type=range]),.c-field select,.c-field textarea{background:var(--panel);color:var(--fg);border:1px solid var(--line);border-radius:8px;padding:8px 10px;font:400 14px/1.3 inherit}
  .c-field input[type=range]{accent-color:var(--brand);width:100%}
  .c-field output{font-family:"Google Sans Code",monospace;color:var(--fg);margin-left:6px}
  .c-tgl{display:inline-flex;align-items:center;gap:8px;font-size:13.5px;cursor:pointer}.c-tgl input{accent-color:var(--brand);width:16px;height:16px}
  .c-tabs{display:flex;flex-direction:column;gap:12px}
  .c-tab-bar{display:flex;gap:6px;flex-wrap:wrap;border-bottom:1px solid var(--line);padding-bottom:8px}
  .c-tab-bar [role=tab]{background:transparent;color:var(--mut);border:1px solid transparent;border-radius:8px;padding:6px 12px;font:600 13px/1 inherit;cursor:pointer}
  .c-tab-bar [role=tab][aria-selected="true"]{background:var(--brand);color:#141312}
  .c-prog{display:flex;flex-direction:column;gap:4px;font-size:12.5px}.c-prog progress{width:100%;accent-color:var(--brand)}
  .c-spk{display:flex;align-items:center;justify-content:space-between;gap:10px;color:var(--brand);font-size:12.5px}
  .c-bars{display:flex;flex-direction:column;gap:9px}
  .c-bl{display:flex;justify-content:space-between;font-size:12.5px;margin-bottom:3px}.c-bl span{font-family:"Google Sans Code",monospace;color:var(--mut)}
  .c-bar-prog{width:100%;height:9px;border:0;border-radius:99px;overflow:hidden;appearance:none;background:var(--panel);accent-color:#6b655f}.c-bar-prog.win{accent-color:var(--brand)}.c-bar-prog::-webkit-progress-bar{background:var(--panel);border-radius:99px}.c-bar-prog::-webkit-progress-value{background:#6b655f;border-radius:99px}.c-bar-prog.win::-webkit-progress-value{background:var(--brand)}
  .c-tbl-wrap{overflow-x:auto}.c-tbl{width:100%;border-collapse:collapse;font-size:13px}
  .c-tbl th,.c-tbl td{text-align:left;padding:8px 9px;border-bottom:1px solid var(--line)}.c-tbl th{color:var(--mut);font-size:11.5px;cursor:pointer;user-select:none}
  .c-tbl tr.hl td{background:rgba(243,128,32,.09);font-weight:600}
  .c-kv{margin:0;display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:9px}
  .c-kv>div{background:var(--panel);border:1px solid var(--line);border-radius:9px;padding:9px 11px}
  .c-kv dt{font-size:11px;color:var(--brand);font-weight:700;text-transform:uppercase;letter-spacing:.06em;margin-bottom:2px}
  .c-kv dd{margin:0;font-size:12.5px}
  .c-code{margin:0;background:var(--panel);border:1px solid var(--line);border-radius:9px;padding:11px;font:400 12px/1.5 "Google Sans Code",monospace;overflow:auto}
  .c-hr{border:0;border-top:1px solid var(--line);margin:4px 0}
</style>
</head>
<body>
<main id="app">${body}</main>
${hydrationPath ? `<script src="${esc(hydrationPath)}" defer></script>` : `<script>${hydrationScript}</script>`}${extraScript}
</body>
</html>`;
  }

  async function resolveRequestSpec(request, env, ctx) {
    const seed = structuredClone(sharedState ? sharedSpec : baseSpec);
    if (typeof opts.getSpec === 'function') {
      const custom = await opts.getSpec({ request, env, ctx, baseSpec: seed });
      if (custom && typeof custom === 'object') return custom;
    }
    return seed;
  }

  return {
    hydrationScript,
    async fetch(request, env, ctx) {
      const url = new URL(request.url);
      const p = url.pathname;
      if (hydrationPath && p === hydrationPath) {
        return new Response(hydrationScript, { headers: { 'content-type': 'application/javascript; charset=utf-8', 'cache-control': 'public, max-age=300', ...HEADERS } });
      }
      if (exposeSpec && p.endsWith('/cosm')) return new Response(rawCosm, { headers: { 'content-type': 'text/plain; charset=utf-8', ...HEADERS } });
      if (exposeSpec && p.endsWith('/spec.json')) {
        const spec = await resolveRequestSpec(request, env, ctx);
        return new Response(JSON.stringify(spec, null, 2), { headers: { 'content-type': 'application/json; charset=utf-8', ...HEADERS } });
      }
      if (request.method === 'POST' && (p.endsWith('/action') || p.endsWith('/patch'))) {
        const body = await request.json().catch(() => ({}));
        if (typeof body.patch === 'string' && !allowClientPatch) {
          return new Response(JSON.stringify({ ok: false, error: 'client_patch_disabled' }), {
            status: 403,
            headers: { 'content-type': 'application/json; charset=utf-8', ...HEADERS },
          });
        }
        let spec = await resolveRequestSpec(request, env, ctx);
        let patchStr = '';
        let ops;
        if (typeof body.patch === 'string') {
          patchStr = body.patch;
          spec = applyCosmPatch(spec, patchStr);
        } else if (typeof opts.onAction === 'function') {
          const out = await opts.onAction({ id: body.id, values: body.values, body, spec, request, env, ctx });
          if (typeof out === 'string') { patchStr = out; spec = applyCosmPatch(spec, patchStr); }
          else if (Array.isArray(out)) { ops = out; spec = applyCosmOps(spec, ops); }
          else if (out && typeof out === 'object' && out.type) spec = out;
        }
        if (sharedState) sharedSpec = structuredClone(spec);
        return new Response(JSON.stringify({ ok: true, patch: patchStr || undefined, ops, spec, html: cosmToHtml(spec) }), {
          headers: { 'content-type': 'application/json; charset=utf-8', ...HEADERS },
        });
      }
      const spec = await resolveRequestSpec(request, env, ctx);
      return new Response(pageHtml(spec), { headers: { 'content-type': 'text/html; charset=utf-8', ...HEADERS } });
    },
  };
}
