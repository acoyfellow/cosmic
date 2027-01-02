// Deterministic machine grader for COSM/2 Model Floor Gym.
// Uses real cosmToJson(), applyCosmPatch(), lintCosm(), and normalizeRenderArgs() — zero LLM judges.
import { cosmToJson, applyCosmPatch } from '../../src/cosm.js';
import { lintCosm } from '../../src/cosm-check.js';
import { normalizeRenderArgs } from '../../src/mcp.js';
import { PATCH_BASE_SPEC } from './tasks.mjs';

export function stripFences(raw) {
  const s = String(raw || '').trim();
  const fenced = /^```[a-z0-9_-]*\r?\n([\s\S]*?)\r?\n```$/i.exec(s);
  if (fenced) return { text: fenced[1].trim(), clean: false };
  const inner = /```[a-z0-9_-]*\r?\n([\s\S]*?)\r?\n```/i.exec(s);
  if (inner) return { text: inner[1].trim(), clean: false };
  return { text: s, clean: true };
}

export function flattenNodes(node, out = []) {
  if (!node || typeof node !== 'object') return out;
  out.push(node);
  if (Array.isArray(node.children)) for (const c of node.children) flattenNodes(c, out);
  if (Array.isArray(node.tabs)) for (const t of node.tabs) if (t && t.child) flattenNodes(t.child, out);
  return out;
}

export function gradeOutput(task, rawText) {
  const { text, clean } = stripFences(rawText);
  const bytes = Buffer.byteLength(text, 'utf8');
  if (!text) return { pass: false, clean, bytes, reason: 'empty_output' };

  if (task.mode === 'patch') {
    try {
      const patched = applyCosmPatch(structuredClone(PATCH_BASE_SPEC), text);
      normalizeRenderArgs({ spec: patched });
      const all = flattenNodes(patched);
      const ok = Boolean(task.check(patched, all));
      return { pass: ok, clean, bytes, reason: ok ? 'ok' : 'patch_postcondition_failed' };
    } catch (err) {
      return { pass: false, clean, bytes, reason: 'patch_error: ' + err.message };
    }
  }

  try {
    const lint = lintCosm(text);
    const spec = cosmToJson(text);
    const norm = normalizeRenderArgs({ spec });
    const all = flattenNodes(norm.spec);
    const structural = Boolean(task.check(norm.spec, all));
    const lintOk = lint.ok;
    const pass = structural && lintOk;
    return {
      pass,
      clean,
      bytes,
      lintErrors: lint.errors.length,
      reason: pass ? 'ok' : (!lintOk ? 'lint: ' + lint.errors.map((e) => e.code).join(',') : 'structural_mismatch'),
    };
  } catch (err) {
    return { pass: false, clean, bytes, reason: 'parse_or_schema: ' + err.message };
  }
}
