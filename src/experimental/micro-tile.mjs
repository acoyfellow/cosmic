// micro-tile.mjs — Native COSM micro-tile layout solver for the 4 sidebar budgets. Zero-dep ESM.
export const BUDGETS = Object.freeze({
  small: Object.freeze({ name: 'small', w: 104, h: 24, pad: 1, gap: 1, cellGap: 2 }),
  medium: Object.freeze({ name: 'medium', w: 232, h: 30, pad: 2, gap: 2, cellGap: 2 }),
  large: Object.freeze({ name: 'large', w: 232, h: 74, pad: 4, gap: 3, cellGap: 3 }),
  xlarge: Object.freeze({ name: 'xlarge', w: 232, h: 170, pad: 6, gap: 4, cellGap: 4 }),
});
export const BUDGET_ORDER = Object.freeze(['small', 'medium', 'large', 'xlarge']);
export const SPEC_FIELDS = Object.freeze(['tile', 'title', 'metric', 'detail', 'trend', 'action']);
export const EXAMPLE_SPEC = `tile: seismo-feed\ntitle: Seismo Feed\nmetric: 42 events\ndetail: 3 sources, 12m ago\ntrend: +8% vs 1h\naction: open feed`;

const NARROW = new Set(Array.from(' .,:;!\'|`iljI[](){}-/\\"'));
const WIDE = new Set(Array.from('mwMW@%&'));
function charRatio(ch) {
  const cp = ch.codePointAt(0);
  if (cp > 0x2e7f) return 1.0;
  if (NARROW.has(ch)) return 0.33;
  if (WIDE.has(ch)) return 0.92;
  if (cp >= 48 && cp <= 57) return 0.58;
  if (cp >= 65 && cp <= 90) return 0.68;
  if (cp >= 97 && cp <= 122) return 0.53;
  return 0.6;
}
export function textWidth(str, size, weight = 400) {
  let sum = 0; for (const ch of String(str ?? '')) sum += charRatio(ch);
  return Math.ceil(sum * size * (weight >= 700 ? 1.06 : weight >= 600 ? 1.03 : 1));
}
export function fitText(text, maxW, size, weight = 400) {
  const full = String(text ?? '');
  if (maxW <= 0) return { text: '', width: 0, truncated: full.length > 0 };
  const fullW = textWidth(full, size, weight);
  if (fullW <= maxW) return { text: full, width: fullW, truncated: false };
  const ELL = '\u2026'; const chars = Array.from(full);
  let lo = 0, hi = chars.length, best = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const cand = chars.slice(0, mid).join('').trimEnd() + ELL;
    if (textWidth(cand, size, weight) <= maxW) { best = mid; lo = mid + 1; } else hi = mid - 1;
  }
  if (best < 0) return { text: '', width: 0, truncated: true };
  const out = chars.slice(0, best).join('').trimEnd() + ELL;
  return { text: out, width: textWidth(out, size, weight), truncated: true };
}

export function parseSpec(input) {
  if (input && typeof input === 'object') {
    const spec = {};
    for (const f of SPEC_FIELDS) spec[f] = input[f] == null ? '' : String(input[f]).trim();
    for (const f of ['tile', 'title', 'metric']) if (!spec[f]) throw new Error(`COSM spec: missing required field "${f}"`);
    return spec;
  }
  const lines = String(input ?? '').split('\n').map((l) => l.trim()).filter((l) => l.length > 0 && !l.startsWith('#'));
  if (lines.length !== 6) throw new Error(`COSM tile spec must have exactly 6 lines, got ${lines.length}`);
  const spec = {};
  for (const line of lines) {
    const i = line.indexOf(':');
    if (i < 1) throw new Error(`COSM spec: invalid line "${line}"`);
    const key = line.slice(0, i).trim().toLowerCase(); const val = line.slice(i + 1).trim();
    if (!SPEC_FIELDS.includes(key)) throw new Error(`COSM spec: unknown field "${key}"`);
    if (Object.hasOwn(spec, key)) throw new Error(`COSM spec: duplicate field "${key}"`);
    spec[key] = val;
  }
  for (const f of ['tile', 'title', 'metric']) if (!spec[f]) throw new Error(`COSM spec: missing required field "${f}"`);
  return spec;
}

const ROW_PRIORITY = { 'title-row': 3, 'metric-row': 3, 'detail-row': 2, 'action-row': 1, 'meter-row': 1, 'footer-row': 0 };
const MIN_TRUNCATION_SHARE = 0.6;
const PLANS = {
  small: [
    { id: 'title-row', h: 9, grow: 0, cells: [{ flex: 1, lines: [{ field: 'title', size: 8, lh: 9, weight: 700 }] }] },
    { id: 'metric-row', h: 11, grow: 1, cells: [{ flex: 3, lines: [{ field: 'metric', size: 11, lh: 11, weight: 700 }] }, { flex: 2, lines: [{ field: 'detail', size: 8, lh: 9, weight: 400, optional: true }] }] },
  ],
  medium: [
    { id: 'title-row', h: 11, grow: 0, cells: [{ flex: 1, lines: [{ field: 'title', size: 9, lh: 11, weight: 700 }] }, { w: 46, lines: [{ field: 'trend', size: 8, lh: 10, weight: 600, optional: true }] }] },
    { id: 'metric-row', h: 13, grow: 1, cells: [{ w: 64, lines: [{ field: 'metric', size: 12, lh: 13, weight: 700 }] }, { flex: 1, lines: [{ field: 'detail', size: 8, lh: 9, weight: 400, optional: true }] }, { w: 54, lines: [{ field: 'action', size: 8, lh: 10, weight: 600, optional: true }] }] },
  ],
  large: [
    { id: 'title-row', h: 12, grow: 0, cells: [{ flex: 1, lines: [{ field: 'title', size: 10, lh: 12, weight: 700 }] }, { w: 58, lines: [{ field: 'trend', size: 9, lh: 11, weight: 600, optional: true }] }] },
    { id: 'metric-row', h: 22, grow: 2, cells: [{ w: 104, lines: [{ field: 'metric', size: 18, lh: 22, weight: 700 }] }, { flex: 1, lines: [{ field: 'detail', size: 9, lh: 11, weight: 400, optional: true }] }] },
    { id: 'action-row', h: 14, grow: 0, cells: [{ flex: 1, lines: [{ field: 'action', size: 9, lh: 11, weight: 600, optional: true }] }] },
    { id: 'meter-row', h: 8, grow: 1, cells: [{ flex: 1, meter: true }] },
  ],
  xlarge: [
    { id: 'title-row', h: 16, grow: 1, cells: [{ flex: 1, lines: [{ field: 'title', size: 12, lh: 16, weight: 700 }] }, { w: 66, lines: [{ field: 'trend', size: 10, lh: 12, weight: 600, optional: true }] }] },
    { id: 'metric-row', h: 40, grow: 3, cells: [{ flex: 1, lines: [{ field: 'metric', size: 30, lh: 40, weight: 700 }] }] },
    { id: 'detail-row', h: 14, grow: 0, cells: [{ flex: 1, lines: [{ field: 'detail', size: 11, lh: 14, weight: 400, optional: true }] }] },
    { id: 'action-row', h: 16, grow: 1, cells: [{ flex: 1, lines: [{ field: 'action', size: 10, lh: 12, weight: 600, optional: true }] }] },
    { id: 'meter-row', h: 12, grow: 1, cells: [{ flex: 1, meter: true }] },
    { id: 'footer-row', h: 14, grow: 0, cells: [{ flex: 1, lines: [{ field: 'tile', size: 8, lh: 10, weight: 400, muted: true, optional: true }] }] },
  ],
};

function meterRatio(trend) {
  if (!trend) return null;
  const m = /([+-]?\d+(?:\.\d+)?)\s*%/.exec(String(trend));
  if (!m) return null;
  const n = Math.abs(Number(m[1]));
  return Number.isFinite(n) ? Math.min(1, Math.max(0, n / 100)) : null;
}

function resolveRows(spec, size) {
  const rows = [];
  for (const row of PLANS[size]) {
    const cells = [];
    for (const cell of row.cells) {
      if (cell.meter) { const ratio = meterRatio(spec.trend); if (ratio !== null) cells.push({ flex: cell.flex ?? 1, meter: true, ratio }); continue; }
      const lines = cell.lines.filter((l) => spec[l.field] && String(spec[l.field]).length > 0);
      if (lines.length) cells.push(cell.flex ? { flex: cell.flex, lines } : { w: cell.w, lines });
    }
    if (cells.length) rows.push({ id: row.id, h: row.h, grow: row.grow, cells });
  }
  return rows;
}

function fitHeights(rows, innerH, gap) {
  const list = rows.map((r) => ({ ...r }));
  const total = (ls) => ls.reduce((a, r) => a + r.h, 0) + gap * Math.max(0, ls.length - 1);
  while (list.length && total(list) > innerH) {
    let idx = -1, best = Infinity;
    list.forEach((r, i) => { const p = ROW_PRIORITY[r.id] ?? 0; if (p <= best) { best = p; idx = i; } });
    list.splice(idx, 1);
  }
  const slack = innerH - total(list);
  const growTotal = list.reduce((a, r) => a + (r.grow || 0), 0);
  if (slack > 0 && growTotal > 0) {
    let assigned = 0;
    for (const r of list) { const add = Math.floor((slack * (r.grow || 0)) / growTotal); r.h += add; assigned += add; }
    let rem = slack - assigned;
    const order = list.map((r, i) => ({ r, i })).filter((x) => x.r.grow > 0).sort((a, b) => b.r.grow - a.r.grow || a.i - b.i).map((x) => x.r);
    for (let k = 0; rem > 0 && order.length; k++, rem--) order[k % order.length].h += 1;
  }
  return list;
}

function layoutRowWidths(cells, innerW, cellGap) {
  const n = cells.length; if (!n) return [];
  const gaps = cellGap * (n - 1);
  const fixed = cells.reduce((a, c) => a + (c.flex ? 0 : c.w), 0);
  const flexTotal = cells.reduce((a, c) => a + (c.flex || 0), 0);
  let remaining = Math.max(0, innerW - gaps - fixed);
  const widths = cells.map((c) => (c.flex ? 0 : c.w));
  if (flexTotal > 0) {
    let assigned = 0;
    cells.forEach((c, i) => { if (c.flex) { const w = Math.floor((remaining * c.flex) / flexTotal); widths[i] = w; assigned += w; } });
    let rem = remaining - assigned;
    const flexIdx = cells.map((c, i) => (c.flex ? i : -1)).filter((i) => i >= 0);
    for (let k = 0; rem > 0 && flexIdx.length; k++, rem--) widths[flexIdx[k % flexIdx.length]] += 1;
  }
  const sum = widths.reduce((a, w) => a + w, 0) + gaps;
  if (sum > innerW) {
    const budget = Math.max(0, innerW - gaps); let assigned = 0;
    widths.forEach((w, i) => { const nw = Math.floor((w * budget) / sum); widths[i] = nw; assigned += nw; });
    for (let i = 0, rem = budget - assigned; rem > 0; i++, rem--) widths[i % widths.length] += 1;
  }
  return widths.map((w) => Math.max(0, w));
}

function planRow(row, spec, frameW, cellGap) {
  let cells = row.cells.slice();
  for (let attempt = 0; attempt < 4; attempt++) {
    const widths = layoutRowWidths(cells, frameW, cellGap);
    const placed = []; let dropped = false;
    cells.forEach((cell, i) => {
      const cw = widths[i]; if (cw <= 0) { dropped = true; return; }
      if (cell.meter) { placed.push({ cell, cw, meter: true, ratio: cell.ratio }); return; }
      const lines = [];
      for (const line of cell.lines) {
        const value = String(spec[line.field] ?? '');
        const fullW = textWidth(value, line.size, line.weight);
        const fit = fitText(value, cw, line.size, line.weight);
        if (line.optional && fit.truncated && fit.width < MIN_TRUNCATION_SHARE * fullW) { dropped = true; continue; }
        lines.push({ ...line, value, fullW, fit });
      }
      if (!lines.length) { dropped = true; return; }
      placed.push({ cell, cw, lines });
    });
    if (!dropped) return placed;
    cells = placed.map((p) => p.cell);
    if (!cells.length) return [];
  }
  return [];
}

export function ariaSummary(spec, size, result) {
  const shown = new Set(result.rects.map((r) => r.field).filter(Boolean));
  const parts = ['title', 'metric', 'detail'].filter((f) => shown.has(f)).map((f) => spec[f]);
  if (shown.has('trend')) parts.push(`trend ${spec.trend}`);
  if (shown.has('action')) parts.push(`action ${spec.action}`);
  return `COSM ${size} tile ${result.budget.w}\u00d7${result.budget.h}: ${parts.join(', ')}`;
}

export function verifyLayout(result) {
  const violations = []; const { budget, frame, rects, rows, gap } = result;
  for (const r of rects) {
    if (r.x < 0 || r.y < 0 || r.x + r.w > budget.w || r.y + r.h > budget.h) violations.push({ type: 'overflow', id: r.id });
    if (r.x < frame.x || r.y < frame.y || r.x + r.w > frame.x + frame.w || r.y + r.h > frame.y + frame.h) violations.push({ type: 'frame-overflow', id: r.id });
    if (r.w <= 0 || r.h <= 0) violations.push({ type: 'degenerate', id: r.id });
    if (r.kind === 'text' || r.kind === 'action') {
      const tw = textWidth(r.text, r.fontSize, r.fontWeight);
      if (tw > r.w) violations.push({ type: 'clipped', id: r.id });
      if (r.lineHeight > r.h) violations.push({ type: 'clipped-height', id: r.id });
    }
  }
  for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) {
    const a = rects[i], b = rects[j];
    if (Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > 0 && Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > 0) violations.push({ type: 'overlap', a: a.id, b: b.id });
  }
  const used = rows.reduce((a, r) => a + r.h, 0) + gap * Math.max(0, rows.length - 1);
  if (used > frame.h) violations.push({ type: 'vertical-overflow' });
  const checks = {
    overflow: violations.filter((v) => ['overflow', 'frame-overflow', 'vertical-overflow', 'degenerate'].includes(v.type)).length,
    clipped: violations.filter((v) => ['clipped', 'clipped-height'].includes(v.type)).length,
    overlap: violations.filter((v) => v.type === 'overlap').length,
  };
  return { ok: violations.length === 0, violations, checks };
}

export function solveTile(specInput, size) {
  const budget = BUDGETS[size]; if (!budget) throw new Error(`unknown budget "${size}"`);
  const spec = parseSpec(specInput);
  const frame = { x: budget.pad, y: budget.pad, w: budget.w - 2 * budget.pad, h: budget.h - 2 * budget.pad };
  let rows = fitHeights(resolveRows(spec, size), frame.h, budget.gap);
  let planned = [];
  for (let pass = 0; pass < 4; pass++) {
    planned = rows.map((row) => ({ row, placed: planRow(row, spec, frame.w, budget.cellGap) }));
    const kept = planned.filter((p) => p.placed.length > 0);
    if (kept.length === planned.length) break;
    rows = fitHeights(kept.map((p) => p.row), frame.h, budget.gap); planned = [];
  }
  const rects = []; let y = frame.y;
  for (const { row, placed } of planned) {
    let x = frame.x;
    for (const item of placed) {
      const { cw } = item;
      if (item.meter) rects.push({ id: `${row.id}-meter`, kind: 'meter', field: 'trend', x, y, w: cw, h: row.h, ratio: item.ratio, fillW: Math.min(cw, Math.max(1, Math.round(cw * item.ratio))) });
      else {
        const stackH = item.lines.reduce((a, l) => a + l.lh, 0);
        let ly = y + Math.floor((row.h - stackH) / 2);
        for (const line of item.lines) {
          rects.push({ id: `${row.id}-${line.field}`, kind: line.field === 'action' ? 'action' : 'text', field: line.field, text: line.fit.text, fullText: line.value, x, y: ly, w: cw, h: line.lh, fontSize: line.size, lineHeight: line.lh, fontWeight: line.weight, width: line.fit.width, truncated: line.fit.truncated });
          ly += line.lh;
        }
      }
      x += cw + budget.cellGap;
    }
    y += row.h + budget.gap;
  }
  const result = { size, budget, frame, gap: budget.gap, rows: rows.map((r) => ({ id: r.id, h: r.h })), rects, spec, aria: { role: 'group', label: '', summary: '' } };
  result.aria.label = result.aria.summary = ariaSummary(spec, size, result);
  result.verify = verifyLayout(result);
  result.stats = { rects: rects.length, overflow: result.verify.checks.overflow, clipped: result.verify.checks.clipped, overlap: result.verify.checks.overlap };
  return result;
}

export function solveAll(specInput) {
  const spec = parseSpec(specInput);
  return Object.fromEntries(BUDGET_ORDER.map((s) => [s, solveTile(spec, s)]));
}
