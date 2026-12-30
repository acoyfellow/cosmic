// html2cosm.js — deterministic, zero-dependency HTML -> COSM/2 compiler.
// Strips scripts, styles, comments, SVG noise, and wrapper <div> soup;
// emits clean, Reflex-safe COSM/2 syntax + compression receipt.

const VOID_TAGS = new Set([
  'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input',
  'link', 'meta', 'param', 'source', 'track', 'wbr',
]);

const SKIP_TAGS = new Set([
  'script', 'style', 'noscript', 'svg', 'template', 'iframe', 'head', 'canvas', 'object', 'embed',
]);

const ENTITIES = {
  '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'", '&apos;': "'", '&nbsp;': ' ',
};

function decodeEntities(s) {
  return String(s || '')
    .replace(/&(?:amp|lt|gt|quot|#39|apos|nbsp);/g, (m) => ENTITIES[m] || m)
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)));
}

function cleanText(s) {
  return decodeEntities(s).replace(/\s+/g, ' ').trim();
}

function q(s) {
  return '"' + String(s ?? '').replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\r?\n/g, ' ') + '"';
}

function slugId(raw, used, prefix = 'el') {
  const base = String(raw || '')
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 24) || prefix;
  let id = /^[a-z]/.test(base) ? base : `${prefix}-${base}`;
  let n = 2;
  while (used.has(id)) id = `${base.slice(0, 20)}-${n++}`;
  used.add(id);
  return id;
}

function parseAttrs(raw) {
  const out = Object.create(null);
  const re = /([a-zA-Z_:][-a-zA-Z0-9_:.]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  let m;
  while ((m = re.exec(raw))) {
    const k = m[1].toLowerCase();
    // Never carry inline JS event handlers (onclick, onload, etc.) into COSM/2
    if (k.startsWith('on')) continue;
    out[k] = m[2] ?? m[3] ?? m[4] ?? '';
  }
  return out;
}

/** Tiny zero-dep HTML tokenizer + tree builder (safe on messy real-world HTML). */
export function parseHtmlTree(html) {
  const src = String(html || '');
  const root = { tag: '#root', attrs: {}, children: [] };
  const stack = [root];
  let droppedTags = 0;

  // Strip comments and DOCTYPE first
  const cleaned = src
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<!doctype[^>]*>/gi, '');

  // Strip skipped tag blocks (script/style/svg/head/noscript/template)
  const stripped = cleaned.replace(
    /<(script|style|noscript|svg|template|head|iframe|object)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,
    () => { droppedTags++; return ''; }
  );

  const re = /<(\/)?([a-zA-Z][a-zA-Z0-9:-]*)([^>]*?)(\/)?>|([^<]+)/g;
  let m;
  while ((m = re.exec(stripped))) {
    const parent = stack[stack.length - 1];
    if (m[5] !== undefined) {
      const txt = cleanText(m[5]);
      if (txt) parent.children.push({ tag: '#text', text: txt });
      continue;
    }
    const isClose = Boolean(m[1]);
    const tag = m[2].toLowerCase();
    const selfClose = Boolean(m[4]) || VOID_TAGS.has(tag);

    if (SKIP_TAGS.has(tag)) { droppedTags++; continue; }

    if (isClose) {
      for (let i = stack.length - 1; i > 0; i--) {
        if (stack[i].tag === tag) { stack.length = i; break; }
      }
      continue;
    }

    const attrs = parseAttrs(m[3] || '');
    const hidden =
      'hidden' in attrs ||
      attrs['aria-hidden'] === 'true' ||
      /display\s*:\s*none/i.test(attrs.style || '');
    const node = { tag, attrs, children: [], hidden };
    if (!hidden) parent.children.push(node);
    else droppedTags++;
    if (!selfClose) stack.push(node);
  }
  return { root, droppedTags };
}

function textOf(node) {
  if (!node) return '';
  if (node.tag === '#text') return node.text || '';
  return cleanText((node.children || []).map(textOf).join(' '));
}

function findFirst(node, tag) {
  if (!node || !node.children) return null;
  for (const ch of node.children) {
    if (ch.tag === tag) return ch;
    const hit = findFirst(ch, tag);
    if (hit) return hit;
  }
  return null;
}

function collectLabels(node, map) {
  if (!node || !node.children) return;
  for (const ch of node.children) {
    if (ch.tag === 'label' && ch.attrs.for) {
      const t = textOf(ch);
      if (t) map.set(ch.attrs.for, t);
    }
    collectLabels(ch, map);
  }
}

function isHorizontalHint(node) {
  const cls = String(node.attrs?.class || '').toLowerCase();
  const sty = String(node.attrs?.style || '').toLowerCase();
  return (
    /\b(row|flex-row|grid-cols-[2-6]|btn-group|actions|toolbar|nav|tabs|metrics|kpi)\b/.test(cls) ||
    (/display\s*:\s*flex/.test(sty) && !/flex-direction\s*:\s*column/.test(sty))
  );
}

function isCardHint(node) {
  const cls = String(node.attrs?.class || '').toLowerCase();
  return node.tag === 'article' || /\b(card|panel|box|tile|widget)\b/.test(cls);
}

/**
 * Compile HTML string into clean COSM/2 syntax + stats.
 * @param {string} html
 * @param {{ maxNodes?: number, title?: string }} [opts]
 */
export function htmlToCosm(html, opts = {}) {
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const maxNodes = opts.maxNodes ?? 120;
  const { root, droppedTags } = parseHtmlTree(html);
  const labelMap = new Map();
  collectLabels(root, labelMap);

  const usedIds = new Set();
  const lines = [];
  let nodeCount = 0;

  function emit(indent, line) {
    if (nodeCount >= maxNodes) return;
    lines.push('  '.repeat(indent) + line);
    nodeCount++;
  }

  function convertTable(node, indent) {
    const rows = [];
    let headers = [];
    function walkRows(n) {
      if (!n || !n.children) return;
      for (const ch of n.children) {
        if (ch.tag === 'tr') {
          const cells = ch.children
            .filter((c) => c.tag === 'th' || c.tag === 'td')
            .map((c) => textOf(c).replace(/\|/g, '/'));
          const allTh = ch.children.some((c) => c.tag === 'th') && !ch.children.some((c) => c.tag === 'td');
          if (allTh && !headers.length) headers = cells;
          else if (cells.length) rows.push(cells);
        } else {
          walkRows(ch);
        }
      }
    }
    walkRows(node);
    if (!headers.length && rows.length) headers = rows.shift();
    if (!headers.length) return;
    const id = slugId(node.attrs.id || 'table', usedIds, 'tbl');
    emit(indent, `table #${id}`);
    emit(indent + 1, `| ${headers.join(' | ')}`);
    for (const r of rows.slice(0, 25)) {
      emit(indent + 1, `| ${r.join(' | ')}`);
    }
  }

  function convertFormControl(node, indent, formFieldIds, wrappedLabel) {
    const tag = node.tag;
    const a = node.attrs || {};
    const type = (a.type || 'text').toLowerCase();
    if (type === 'hidden') return;

    const rawLabel =
      wrappedLabel ||
      (a.id && labelMap.get(a.id)) ||
      a['aria-label'] ||
      a.placeholder ||
      a.name ||
      a.id ||
      '';

    if (tag === 'input' && (type === 'submit' || type === 'button')) {
      const label = a.value || rawLabel || 'Submit';
      const id = slugId(a.id || a.name || label, usedIds, 'btn');
      const sub = formFieldIds && formFieldIds.length ? ` submit=[${formFieldIds.join(',')}]` : '';
      emit(indent, `btn #${id} ${q(label)} primary${sub}`);
      return;
    }

    if (tag === 'input' && type === 'range') {
      const id = slugId(a.id || a.name || rawLabel, usedIds, 'sl');
      if (formFieldIds) formFieldIds.push(id);
      const min = Number.isFinite(Number(a.min)) && a.min !== '' ? Number(a.min) : 0;
      const max = Number.isFinite(Number(a.max)) && a.max !== '' ? Number(a.max) : 100;
      const val = Number.isFinite(Number(a.value)) && a.value !== '' ? Number(a.value) : Math.round((min + max) / 2);
      emit(indent, `sld #${id} ${q(rawLabel || id)} ${min}..${max} ${val}`);
      return;
    }

    if (tag === 'input' && type === 'checkbox') {
      const id = slugId(a.id || a.name || rawLabel, usedIds, 'tgl');
      if (formFieldIds) formFieldIds.push(id);
      const on = 'checked' in a ? ' on' : '';
      emit(indent, `tgl #${id} ${q(rawLabel || id)}${on}`);
      return;
    }

    if (tag === 'textarea') {
      const id = slugId(a.id || a.name || rawLabel, usedIds, 'ta');
      if (formFieldIds) formFieldIds.push(id);
      const ph = a.placeholder ? ` placeholder=${q(a.placeholder)}` : '';
      emit(indent, `ta #${id} ${q(rawLabel || id)}${ph}`);
      return;
    }

    if (tag === 'select') {
      const id = slugId(a.id || a.name || rawLabel, usedIds, 'sel');
      if (formFieldIds) formFieldIds.push(id);
      const opts = [];
      let selected = '';
      for (const ch of node.children || []) {
        if (ch.tag === 'option') {
          const ot = textOf(ch);
          if (ot) {
            opts.push(ot.replace(/\|/g, '/'));
            if ('selected' in (ch.attrs || {})) selected = ot;
          }
        }
      }
      if (!opts.length) return;
      const selAttr = selected ? ` value=${q(selected)}` : '';
      emit(indent, `sel #${id} ${q(rawLabel || id)} ${q(opts.join('|'))}${selAttr}`);
      return;
    }

    // Default text / email / search / url / number input
    const id = slugId(a.id || a.name || rawLabel, usedIds, 'in');
    if (formFieldIds) formFieldIds.push(id);
    const ph = a.placeholder && a.placeholder !== rawLabel ? ` placeholder=${q(a.placeholder)}` : '';
    const val = a.value ? ` value=${q(a.value)}` : '';
    emit(indent, `in #${id} ${q(rawLabel || id)}${ph}${val}`);
  }

  function walk(node, indent, formFieldIds = null) {
    if (!node || nodeCount >= maxNodes) return;
    const tag = node.tag;

    if (tag === '#text') {
      if (node.text && node.text.length >= 2) emit(indent, `t ${q(node.text)}`);
      return;
    }

    if (/^h[1-6]$/.test(tag)) {
      const txt = textOf(node);
      if (txt) {
        const size = tag === 'h1' ? ' size=24' : tag === 'h2' ? ' size=18' : tag === 'h3' ? ' size=15' : '';
        emit(indent, `h ${q(txt)}${size}`);
      }
      return;
    }

    if (tag === 'p' || tag === 'blockquote') {
      const txt = textOf(node);
      if (txt) emit(indent, `t ${q(txt)}`);
      return;
    }

    if (tag === 'hr') { emit(indent, 'hr'); return; }

    if (tag === 'button') {
      const txt = textOf(node) || node.attrs['aria-label'] || 'Action';
      const id = slugId(node.attrs.id || node.attrs.name || txt, usedIds, 'btn');
      const cls = String(node.attrs.class || '').toLowerCase();
      const variant = /danger|delete|remove/.test(cls) ? ' danger' : /primary|submit|cta|accent/.test(cls) || node.attrs.type === 'submit' ? ' primary' : ' ghost';
      const sub = (formFieldIds && formFieldIds.length && (node.attrs.type === 'submit' || !node.attrs.type))
        ? ` submit=[${formFieldIds.join(',')}]`
        : '';
      emit(indent, `btn #${id} ${q(txt)}${variant}${sub}`);
      return;
    }

    if (tag === 'a') {
      const txt = textOf(node);
      if (!txt) return;
      const cls = String(node.attrs.class || '').toLowerCase();
      if (node.attrs.role === 'button' || /\b(btn|button|cta)\b/.test(cls)) {
        const id = slugId(node.attrs.id || txt, usedIds, 'link');
        emit(indent, `btn #${id} ${q(txt)} ghost`);
      } else {
        emit(indent, `t ${q(txt)} mut`);
      }
      return;
    }

    if (tag === 'label') {
      // If label wraps a form control, pass label text directly to the control
      const ctrl = findFirst(node, 'input') || findFirst(node, 'select') || findFirst(node, 'textarea');
      if (ctrl) {
        const lbl = cleanText(node.children.filter((c) => c.tag === '#text').map((c) => c.text).join(' ')) || textOf(node);
        convertFormControl(ctrl, indent, formFieldIds, lbl);
      }
      return;
    }

    if (tag === 'input' || tag === 'select' || tag === 'textarea') {
      convertFormControl(node, indent, formFieldIds, '');
      return;
    }

    if (tag === 'progress') {
      const val = Number(node.attrs.value) || 0;
      const max = Number(node.attrs.max) || 100;
      const pct = Math.max(0, Math.min(100, Math.round((val / max) * 100)));
      const lbl = node.attrs['aria-label'] || textOf(node) || 'Progress';
      emit(indent, `prog ${q(lbl)} ${pct}`);
      return;
    }

    if (tag === 'pre') {
      const codeNode = findFirst(node, 'code') || node;
      const codeText = textOf(codeNode).slice(0, 400);
      if (codeText) emit(indent, `t ${q(codeText)} mut`);
      return;
    }

    if (tag === 'table') {
      convertTable(node, indent);
      return;
    }

    if (tag === 'ul' || tag === 'ol') {
      for (const ch of node.children || []) {
        if (ch.tag === 'li') {
          const txt = textOf(ch);
          if (txt) emit(indent, `t ${q('- ' + txt)}`);
        }
      }
      return;
    }

    if (tag === 'span' || tag === 'strong' || tag === 'em' || tag === 'small' || tag === 'output') {
      const txt = textOf(node);
      if (!txt) return;
      const cls = String(node.attrs.class || '').toLowerCase();
      if (/\b(badge|pill|tag|chip|status)\b/.test(cls)) {
        const tone = /good|ok|live|success|green/.test(cls) ? ' good' : /warn|amber|yellow/.test(cls) ? ' warn' : /bad|err|fail|red|danger/.test(cls) ? ' bad' : '';
        emit(indent, `b ${q(txt)}${tone}`);
      } else {
        emit(indent, `t ${q(txt)}`);
      }
      return;
    }

    if (tag === 'form') {
      const fields = [];
      const startLen = lines.length;
      emit(indent, 'col card pad=14 gap=10');
      for (const ch of node.children || []) walk(ch, indent + 1, fields);
      if (lines.length === startLen + 1) { lines.pop(); nodeCount--; }
      return;
    }

    // Container tags (div, section, main, article, header, footer, nav, body, html, #root)
    const kids = node.children || [];
    if (!kids.length) return;

    // Flatten single-child wrapper div soup
    if ((tag === 'div' || tag === 'body' || tag === 'html' || tag === 'main') && kids.length === 1 && !isCardHint(node)) {
      walk(kids[0], indent, formFieldIds);
      return;
    }

    const horiz = isHorizontalHint(node);
    const card = isCardHint(node);
    if (horiz || card) {
      const startLen = lines.length;
      const hdr = `${horiz ? 'row' : 'col'}${card ? ' card pad=14' : ''} gap=10`;
      emit(indent, hdr);
      for (const ch of kids) walk(ch, indent + 1, formFieldIds);
      // Drop empty container if nothing meaningful was emitted inside
      if (lines.length === startLen + 1) { lines.pop(); nodeCount--; }
      return;
    }

    for (const ch of kids) walk(ch, indent, formFieldIds);
  }

  // Prefer <main> or <body> if present
  const entry = findFirst(root, 'main') || findFirst(root, 'body') || root;
  emit(0, 'col gap=12');
  if (opts.title) emit(1, `h ${q(opts.title)} size=24`);
  walk(entry, 1, null);

  const cosm = lines.join('\n');
  const htmlBytes = new TextEncoder().encode(String(html || '')).length;
  const cosmBytes = new TextEncoder().encode(cosm).length;
  const parseUs = Math.round(((typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0) * 1000);

  return {
    cosm,
    stats: {
      htmlBytes,
      cosmBytes,
      ratio: cosmBytes > 0 ? Number((htmlBytes / cosmBytes).toFixed(1)) : 0,
      nodes: nodeCount,
      droppedTags,
      parseUs,
    },
  };
}
