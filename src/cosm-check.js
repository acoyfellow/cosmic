// cosm-check.js — zero-dependency COSM/2 linter + semantic minimal-patch differ.

import { cosmToJson } from './cosm.js';

function walkSpec(node, fn) {
  if (!node || typeof node !== 'object') return;
  fn(node);
  if (Array.isArray(node.children)) {
    for (const c of node.children) walkSpec(c, fn);
  }
  if (Array.isArray(node.tabs)) {
    for (const t of node.tabs) if (t && t.child) walkSpec(t.child, fn);
  }
}

function q(v) {
  if (typeof v === 'number' || typeof v === 'boolean') return String(v);
  return '"' + String(v ?? '').replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\r?\n/g, ' ') + '"';
}

/**
 * Lint a COSM/2 source string for syntax, duplicate #ids, and broken references
 * in filterTable, sortTable, submit=[...], and expr ($id).
 */
export function lintCosm(source) {
  const src = String(source || '');
  const errors = [];
  const warnings = [];

  if (!src.trim()) {
    return {
      ok: false,
      errors: [{ code: 'empty_source', message: 'COSM/2 source is empty' }],
      warnings,
      stats: { bytes: 0, nodes: 0, ids: 0 },
    };
  }

  let spec;
  try {
    spec = cosmToJson(src);
  } catch (err) {
    return {
      ok: false,
      errors: [{ code: 'parse_error', message: String(err?.message || err) }],
      warnings,
      stats: { bytes: new TextEncoder().encode(src).length, nodes: 0, ids: 0 },
    };
  }

  const ids = new Map();
  let nodes = 0;

  walkSpec(spec, (n) => {
    nodes++;
    if (n.id) {
      if (ids.has(n.id)) {
        errors.push({ code: 'duplicate_id', id: n.id, message: `Duplicate #${n.id} declaration` });
      } else {
        ids.set(n.id, n);
      }
    }
  });

  walkSpec(spec, (n) => {
    if (n.filterTable && !ids.has(n.filterTable)) {
      errors.push({ code: 'missing_ref', id: n.filterTable, message: `filterTable references missing #${n.filterTable}` });
    } else if (n.filterTable && ids.get(n.filterTable).type !== 'table') {
      warnings.push({ code: 'wrong_ref_type', id: n.filterTable, message: `filterTable #${n.filterTable} is not a table` });
    }
    if (n.sortTable && !ids.has(n.sortTable)) {
      errors.push({ code: 'missing_ref', id: n.sortTable, message: `sortTable references missing #${n.sortTable}` });
    }
    if (Array.isArray(n.submit)) {
      for (const ref of n.submit) {
        if (!ids.has(ref)) {
          errors.push({ code: 'missing_ref', id: ref, message: `submit=[...] references missing #${ref}` });
        }
      }
    }
    if (typeof n.expr === 'string') {
      const refs = n.expr.match(/\$([A-Za-z_][A-Za-z0-9_-]*)/g) || [];
      for (const raw of refs) {
        const ref = raw.slice(1);
        if (!ids.has(ref)) {
          errors.push({ code: 'missing_expr_ref', id: ref, message: `expr references missing $${ref}` });
        }
      }
    }
  });

  const bytes = new TextEncoder().encode(src).length;
  return {
    ok: errors.length === 0,
    errors,
    warnings,
    stats: { bytes, nodes, ids: ids.size },
  };
}

const PATCH_KEYS = ['text', 'label', 'value', 'unit', 'delta', 'tone', 'variant', 'disabled', 'checked', 'placeholder', 'expr'];

/**
 * Compute minimal COSM/2 patch ops (`set #id k=v`, `del #id`) between two COSM/2 sources.
 */
export function diffCosm(beforeSrc, afterSrc) {
  const beforeSpec = cosmToJson(String(beforeSrc || ''));
  const afterSpec = cosmToJson(String(afterSrc || ''));
  const bMap = new Map();
  const aMap = new Map();

  walkSpec(beforeSpec, (n) => { if (n.id) bMap.set(n.id, n); });
  walkSpec(afterSpec, (n) => { if (n.id) aMap.set(n.id, n); });

  const ops = [];
  const added = [];
  const removed = [];
  const changed = [];

  for (const [id, an] of aMap.entries()) {
    const bn = bMap.get(id);
    if (!bn) {
      added.push(id);
      continue;
    }
    const sets = [];
    for (const k of PATCH_KEYS) {
      if (an[k] !== bn[k] && an[k] !== undefined) {
        sets.push(`${k}=${q(an[k])}`);
      }
    }
    if (sets.length) {
      changed.push(id);
      ops.push(`set #${id} ${sets.join(' ')}`);
    }
  }

  for (const id of bMap.keys()) {
    if (!aMap.has(id)) {
      removed.push(id);
      ops.push(`del #${id}`);
    }
  }

  const patch = ops.join('\n');
  const fullBytes = new TextEncoder().encode(String(afterSrc || '')).length;
  const patchBytes = new TextEncoder().encode(patch).length;

  return {
    patch,
    ops,
    summary: { added, removed, changed },
    stats: {
      fullBytes,
      patchBytes,
      savedPct: fullBytes > 0 ? Math.max(0, Math.round((1 - patchBytes / fullBytes) * 100)) : 0,
    },
  };
}
