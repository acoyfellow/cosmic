// cosmic — a tiny zero-dependency canvas layout + rendering kit.
// Every export is self-contained so the Worker can ship it verbatim to the browser
// via Function.prototype.toString().

// Zero-dep syntax highlighter (tokenize → drawCode with a line-number gutter).
export { tokenize, drawCode, syntaxTheme } from './syntax.js';

/** Horizontal container. row(props?, ...children). Auto-stacks to a column below props.stackBelow px. */
export function row(props, ...children) {
  if (props && (props.type === 'row' || props.type === 'col' || props.type === 'box' || Array.isArray(props))) {
    children.unshift(props);
    props = {};
  }
  return { type: 'row', props: props || {}, children: children.flat().filter(Boolean) };
}

/** Vertical container. col(props?, ...children). Leaves are plain objects: { id, w?, h?, grow?, draw? }. */
export function col(props, ...children) {
  if (props && (props.type === 'row' || props.type === 'col' || props.type === 'box' || Array.isArray(props))) {
    children.unshift(props);
    props = {};
  }
  return { type: 'col', props: props || {}, children: children.flat().filter(Boolean) };
}

/**
 * Solve a row/col tree into absolute rects.
 * Returns { rects: [{ id, x, y, w, h, node, dir }], width, height }.
 * Sizes: fixed w/h, `grow` share of remaining space, function h(w) for content-measured leaves.
 * Rows with `stackBelow` become columns when the available width is below that value.
 */
export function solveLayout(root, box) {
  const rects = [];
  const num = (v, d) => (typeof v === 'number' && isFinite(v) ? v : d);
  function pad(p) {
    const v = p.pad;
    if (Array.isArray(v)) return { t: num(v[0], 0), r: num(v[1], 0), b: num(v[2], v[0] || 0), l: num(v[3], v[1] || 0) };
    const n = num(v, 0);
    return { t: n, r: n, b: n, l: n };
  }
  function measureH(node, w) {
    const p = node.props || node;
    if (typeof p.h === 'function') return num(p.h(w), 0);
    if (node.type === 'row' || node.type === 'col') {
      const dir = resolveDir(node, w);
      const pd = pad(p);
      const iw = Math.max(0, w - pd.l - pd.r);
      const gap = num(p.gap, 0);
      const kids = node.children || [];
      if (typeof p.h === 'number') return p.h;
      if (dir === 'col') {
        let s = 0;
        kids.forEach((k, i) => { s += measureH(k, crossW(k, iw)) + (i ? gap : 0); });
        return s + pd.t + pd.b;
      }
      const widths = mainSizes(kids, iw, gap, 'w');
      let m = 0;
      kids.forEach((k, i) => { m = Math.max(m, measureH(k, widths[i])); });
      return m + pd.t + pd.b;
    }
    return num(p.h, num(p.minH, 0));
  }
  function crossW(k, iw) {
    const p = k.props || k;
    return typeof p.w === 'number' ? Math.min(p.w, iw) : iw;
  }
  function resolveDir(node, w) {
    const p = node.props || {};
    if (node.type === 'row' && typeof p.stackBelow === 'number' && w < p.stackBelow) return 'col';
    return node.type === 'row' ? 'row' : 'col';
  }
  function mainSizes(kids, avail, gap, key) {
    const sizes = new Array(kids.length).fill(0);
    let fixed = 0;
    let grow = 0;
    kids.forEach((k, i) => {
      const p = k.props || k;
      if (typeof p[key] === 'number') { sizes[i] = p[key]; fixed += p[key]; }
      else grow += num(p.grow, 1);
    });
    const rest = Math.max(0, avail - fixed - gap * Math.max(0, kids.length - 1));
    kids.forEach((k, i) => {
      const p = k.props || k;
      if (typeof p[key] !== 'number') sizes[i] = grow ? (rest * num(p.grow, 1)) / grow : 0;
    });
    return sizes;
  }
  function place(node, x, y, w, h) {
    const p = node.props || node;
    const isBox = node.type !== 'row' && node.type !== 'col';
    const dir = isBox ? 'box' : resolveDir(node, w);
    rects.push({ id: p.id || null, x, y, w, h, node, dir });
    if (isBox) return;
    const pd = pad(p);
    const ix = x + pd.l;
    const iy = y + pd.t;
    const iw = Math.max(0, w - pd.l - pd.r);
    const ih = Math.max(0, h - pd.t - pd.b);
    const gap = num(p.gap, 0);
    const kids = node.children || [];
    if (dir === 'row') {
      const ws = mainSizes(kids, iw, gap, 'w');
      let cx = ix;
      kids.forEach((k, i) => {
        const kp = k.props || k;
        const kh = typeof kp.h === 'number' ? kp.h : (p.align === 'start' ? measureH(k, ws[i]) : ih);
        place(k, cx, iy, ws[i], kh);
        cx += ws[i] + gap;
      });
    } else {
      const hs = kids.map((k) => measureH(k, crossW(k, iw)));
      const g = kids.reduce((a, k) => a + num((k.props || k).grow, 0), 0);
      const extra = ih - hs.reduce((a, b) => a + b, 0) - gap * Math.max(0, kids.length - 1);
      if (g > 0 && extra > 0 && isFinite(extra)) {
        kids.forEach((k, i) => { const kp = k.props || k; if (typeof kp.h !== 'number') hs[i] += (extra * num(kp.grow, 0)) / g; });
      }
      let cy = iy;
      kids.forEach((k, i) => {
        const kw = crossW(k, iw);
        const off = p.align === 'center' ? (iw - kw) / 2 : 0;
        place(k, ix + off, cy, kw, hs[i]);
        cy += hs[i] + gap;
      });
    }
  }
  const w = num(box && box.w, 0);
  const h = box && typeof box.h === 'number' ? box.h : measureH(root, w);
  place(root, num(box && box.x, 0), num(box && box.y, 0), w, h);
  const height = rects.reduce((m, r) => Math.max(m, r.y + r.h), 0);
  return { rects, width: w, height, byId: Object.fromEntries(rects.filter((r) => r.id).map((r) => [r.id, r])) };
}

/**
 * Word-wrap text onto a 2D context (or anything with measureText). Pass draw:false to only measure.
 * Returns { lines: string[], height, width }.
 */
export function drawTextWrap(ctx, text, x, y, maxW, lineH, opts) {
  const o = opts || {};
  const out = [];
  const paras = String(text == null ? '' : text).split('\n');
  for (const para of paras) {
    const words = para.split(/\s+/).filter(Boolean);
    if (!words.length) { out.push(''); continue; }
    let line = '';
    for (const word of words) {
      const test = line ? line + ' ' + word : word;
      if (line && ctx.measureText(test).width > maxW) { out.push(line); line = word; }
      else line = test;
    }
    if (line) out.push(line);
  }
  const lines = o.maxLines && out.length > o.maxLines ? out.slice(0, o.maxLines) : out;
  let width = 0;
  lines.forEach((ln, i) => {
    width = Math.max(width, ctx.measureText(ln).width);
    if (o.draw !== false && ctx.fillText) ctx.fillText(ln, x, y + i * lineH);
  });
  return { lines, height: lines.length * lineH, width };
}

/** Parse a tiny inline-markdown subset into spans: **bold** → { s, b: true }, `code` → { s, code: true }, else { s }. */
export function parseInline(src) {
  const s = String(src == null ? '' : src);
  const out = [];
  let i = 0, buf = '';
  const flush = () => { if (buf) { out.push({ s: buf }); buf = ''; } };
  while (i < s.length) {
    if (s[i] === '`') {
      const j = s.indexOf('`', i + 1);
      if (j > i + 1) { flush(); out.push({ s: s.slice(i + 1, j), code: true }); i = j + 1; continue; }
    }
    if (s[i] === '*' && s[i + 1] === '*') {
      const j = s.indexOf('**', i + 2);
      if (j > i + 2) { flush(); out.push({ s: s.slice(i + 2, j), b: true }); i = j + 2; continue; }
    }
    buf += s[i++];
  }
  flush();
  return out;
}

/**
 * Word-wrap mixed inline spans ([{ s, b?, code? }]) into lines no wider than maxW.
 * Breaks at whitespace; any unbroken run wider than the box (SHA-256 hashes, long URLs) is
 * hard-broken by character via binary search, so nothing ever overflows the clip rect.
 * opts: { fonts: { plain, bold, code }, lineH, codePad, cache (Map of measured widths) }.
 * Returns { lines: [{ runs: [{ s, st, x, w, font }], w }], height, width, lineH }.
 */
export function layoutRich(ctx, spans, maxW, opts) {
  const o = opts || {};
  const fonts = o.fonts || {};
  const fPlain = fonts.plain || ctx.font, fBold = fonts.bold || fPlain, fCode = fonts.code || fPlain;
  const lh = o.lineH || 20, pad = o.codePad == null ? 4 : o.codePad, cache = o.cache;
  const W = Math.max(1, maxW);
  let curFont = null;
  const meas = (f, str, keep) => {
    const key = keep && cache ? f + '\u0001' + str : null;
    if (key) { const v = cache.get(key); if (v !== undefined) return v; }
    if (curFont !== f) { ctx.font = f; curFont = f; }
    const w = ctx.measureText(str).width;
    if (key) { if (cache.size > 4000) cache.clear(); cache.set(key, w); }
    return w;
  };
  const lines = [];
  let line = { runs: [], w: 0 }, x = 0, gap = 0;
  const brk = () => { line.w = x; lines.push(line); line = { runs: [], w: 0 }; x = 0; gap = 0; };
  const place = (str, st, f, w, ex) => {
    const rx = line.runs.length ? x + gap : 0;
    line.runs.push({ s: str, st, x: rx, w: w + ex, font: f });
    x = rx + w + ex; gap = 0;
  };
  const list = spans || [];
  for (let si = 0; si < list.length; si++) {
    const sp = list[si];
    const st = sp.code ? 'code' : sp.b ? 'bold' : 'plain';
    const f = st === 'code' ? fCode : st === 'bold' ? fBold : fPlain;
    const ex = st === 'code' ? pad * 2 : 0;
    const parts = String(sp.s == null ? '' : sp.s).split(/(\s+)/);
    for (let pi = 0; pi < parts.length; pi++) {
      const part = parts[pi];
      if (!part) continue;
      if (!part.trim()) {
        if (part.indexOf('\n') !== -1) brk();
        else if (line.runs.length) gap = meas(f, ' ', true);
        continue;
      }
      const w = meas(f, part, true);
      const g = line.runs.length ? gap : 0;
      if (x + g + w + ex <= W) { place(part, st, f, w, ex); continue; }
      if (w + ex <= W) { brk(); place(part, st, f, w, ex); continue; }
      // unbroken run wider than the box (SHA-256, long URL): hard-break by character
      let rest = part;
      while (rest) {
        const g2 = line.runs.length ? gap : 0;
        const avail = W - x - g2 - ex;
        let lo = 0, hi = rest.length;
        while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (meas(f, rest.slice(0, mid), false) <= avail) lo = mid; else hi = mid - 1; }
        if (line.runs.length && lo < Math.min(6, rest.length)) { brk(); continue; }
        if (lo === 0) lo = 1;
        const piece = rest.slice(0, lo);
        place(piece, st, f, meas(f, piece, false), ex);
        rest = rest.slice(lo);
        if (rest) brk();
      }
    }
  }
  if (line.runs.length || !lines.length) brk();
  let width = 0;
  for (let i = 0; i < lines.length; i++) if (lines[i].w > width) width = lines[i].w;
  return { lines, height: lines.length * lh, width, lineH: lh };
}

/**
 * Paint a layoutRich() result at (x, y). Adjacent code runs share one rounded pill.
 * opts: { colors: { plain, bold, code, codeBg }, codePad, codeH }. Returns the painted height.
 */
export function drawRich(ctx, lay, x, y, opts) {
  const o = opts || {};
  const c = o.colors || {};
  const lh = lay.lineH || 20, pad = o.codePad == null ? 4 : o.codePad;
  const ph = Math.min(lh - 2, o.codeH || lh - 4);
  ctx.textBaseline = 'middle';
  for (let i = 0; i < lay.lines.length; i++) {
    const runs = lay.lines[i].runs, cy = y + i * lh + lh / 2;
    if (c.codeBg) {
      ctx.beginPath();
      for (let j = 0; j < runs.length; j++) {
        if (runs[j].st !== 'code') continue;
        let k = j;
        while (k + 1 < runs.length && runs[k + 1].st === 'code') k++;
        const x0 = x + runs[j].x, x1 = x + runs[k].x + runs[k].w;
        if (ctx.roundRect) ctx.roundRect(x0, cy - ph / 2, x1 - x0, ph, 4); else ctx.rect(x0, cy - ph / 2, x1 - x0, ph);
        j = k;
      }
      ctx.fillStyle = c.codeBg; ctx.fill();
    }
    for (let j = 0; j < runs.length; j++) {
      const r = runs[j];
      ctx.font = r.font; ctx.fillStyle = c[r.st] || c.plain || ctx.fillStyle;
      ctx.fillText(r.s, x + r.x + (r.st === 'code' ? pad : 0), cy);
    }
  }
  return lay.height;
}

/**
 * Mount a DPR-aware, resize-aware render loop on a canvas.
 * render(ctx, { w, h, t, dt, pointer }) is called every frame; returns an api with hit-testing regions.
 */
export function createCosmic(canvas, options) {
  const o = options || {};
  const ctx = canvas.getContext('2d');
  const state = { w: 0, h: 0, dpr: 1, t: 0, dt: 0, pointer: { x: -1, y: -1, down: false }, regions: [], running: true };
  let last = 0;
  function resize() {
    const dpr = Math.min(3, (typeof devicePixelRatio === 'number' && devicePixelRatio) || 1);
    const r = canvas.getBoundingClientRect();
    state.w = r.width; state.h = r.height; state.dpr = dpr;
    canvas.width = Math.round(r.width * dpr);
    canvas.height = Math.round(r.height * dpr);
    if (o.onResize) o.onResize(state);
  }
  function hit(x, y) {
    for (let i = state.regions.length - 1; i >= 0; i--) {
      const g = state.regions[i];
      if (x >= g.x && x <= g.x + g.w && y >= g.y && y <= g.y + g.h) return g;
    }
    return null;
  }
  function frame(ts) {
    if (!state.running) return;
    state.dt = last ? Math.min(0.1, (ts - last) / 1000) : 0;
    last = ts; state.t = ts / 1000;
    state.regions.length = 0;
    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
    o.render(ctx, state, api);
    canvas.style.cursor = hit(state.pointer.x, state.pointer.y) ? 'pointer' : 'default';
    requestAnimationFrame(frame);
  }
  const pos = (e) => { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  canvas.addEventListener('pointermove', (e) => { Object.assign(state.pointer, pos(e)); });
  canvas.addEventListener('pointerdown', (e) => { Object.assign(state.pointer, pos(e), { down: true }); });
  canvas.addEventListener('pointerup', (e) => {
    const p = pos(e); state.pointer.down = false;
    const g = hit(p.x, p.y);
    if (g && g.onTap) g.onTap(p, e);
  });
  const api = {
    ctx, state, resize, hit,
    region(r) { state.regions.push(r); return r; },
    stop() { state.running = false; },
  };
  addEventListener('resize', resize);
  resize();
  requestAnimationFrame(frame);
  return api;
}
