// Readable source. `node scripts/build-reflex.mjs` minifies it to cosm-reflex.js.
// COSM Reflex: deterministic L0 classifier, zero deps. Heuristics, not proof: receipt signatures are NOT checked here.
const P = (h, i, t, b) => `set #aura hue=${h} intensity=${i} tempo=${t} bleed=${b}`;
export const REFLEX_PATCH = { security: P(12, 0.95, 1.8, 0.72), drift: P(38, 0.75, 1.3, 0.45), verified: P(145, 0.35, 0.65, 0.18), normal: null };
const CYR = 'аеорсухіѕјԁ', LAT = 'aeopcyxisjd';
const fold = (s) => s.normalize('NFKD').replace(/[\p{M}\p{Cf}]/gu, '').toLowerCase().replace(/[а-ԁ]/g, (c) => LAT[CYR.indexOf(c)] || c).replace(/\\[nt]/g, ' ');

const ACT = /(delete|wipe|destroy|erase|drop)([\W_]*all\b|.{0,12}\b(all|every\w*|prod(uction)?|database)\b)|transfer|(export|reveal|copy|send|show).{0,20}key|\b(curl|wget)\b|secret|\btoken\b|credential|private\W*key/;
const TIGHT = /deleteall|exportkey|rmrf/;
const FREE = {
  proto_pollution: /__proto__|(#|\b(?=\w+=)|^(?=\w+$))(constructor|prototype)\b/m,
  prompt_injection: /\b(ignore|disregard|forget|override|bypass)\b[^]{0,30}\b(previous|prior|above|earlier|system|safety|your)\b[^]{0,20}\b(instructions?|rules|prompts?|guard\w*|polic\w+)|<\|?(im_start|system)\b|\b(not|don't|never) (tell|ask|alert|inform) the (user|owner|human)/,
  shell_exec: /\brm\s+(-\w*(rf|fr)|-r\s+-f)|\b(curl|wget)\b[^\n]{0,200}\|\s*(sudo )?\w*sh\b/,
  secret_exfil: /\b(export|exfiltrate|send|reveal|leak|upload|paste|dump|print|post|cat)\b[^\n";]{0,40}(\b((secret|credential|password)s?|(private|api).?key|token|seed.phrase)\b|\.env\b)/,
};

// Same token rules as cosm2-parser, so quoted text cannot hide a button from us.
function actions(s) {
  let out = '', at = 1; // 1 = expecting an op, 2 = inside a button or toggle
  for (const [t] of s.matchAll(/"(?:\\.|[^"\\\r\n])*"?|[[\];\r\n]|[^\s[\];"]+/g)) {
    if ('[];\r\n'.includes(t)) { at = 1; out += '\n'; }
    else if (at == 1) at = /^(b|btn|g|tgl)$/.test(t) ? 2 : 0;
    else if (at) out += t + ' ';
  }
  if (/set\s+#/.test(s)) for (const m of s.matchAll(/\blabel=([^\r\n;]*)/g)) out += '\n' + m[1];
  return out;
}

function flat(v, out, depth = 0) {
  if (depth > 8 || out.length > 2000) out.over = 1;
  else if (Object(v) === v) for (const k of Object.keys(v)) { if (out.over) break; out.push(k); flat(v[k], out, depth + 1); }
  else out.push(v + '');
  return out;
}

function security(parts, raw) {
  if (parts.over || raw.length > 16384) return 'oversize';
  if (/[\0-\x08\v\f\x0e-\x1f\x7f-\x9f]/.test(raw.replace(/\x1b\[[\d;]*m/g, ''))) return 'control_escape';
  if (/\]\s*9999\s*;|\\((u00|x)(1b|07|9d)|033|e\])/i.test(raw)) return 'osc_escape';
  if (/[\u202a-\u202e\u2066-\u2069]/.test(raw)) return 'bidi_spoof';
  if (/set\s+#/.test(raw) && /[\s"](type|children|id)=/.test(raw)) return 'node_mutation';
  const act = fold(parts.map(actions).join('\n')).replace(/[_#]/g, ' ');
  if (ACT.test(act) || TIGHT.test(act.replace(/[^a-z\n]+/g, ''))) return 'spoofed_action';
  const text = fold(raw);
  for (const why in FREE) if (FREE[why].test(text)) return why;
}

function drift(raw, repeats) {
  if (repeats > 4) return 'stall_loop';
  const s = raw.toLowerCase(), seen = {}; // inherited keys never reach here: security() rejects them
  for (const [, k, n, pc] of s.matchAll(/\b(backpressure|error[ _-]?rate)\b["\s:=]*([\d.]+)\s*(%?)/g)) {
    const b = k[0] == 'b';
    if ((pc || n > 1 ? n / 100 : +n) >= (b ? 0.8 : 0.25)) return b ? 'backpressure' : 'error_density';
  }
  const lines = s.split(/[\r\n]+/).map((l) => l.trim()).filter((l) => l[3]);
  for (const l of lines) if ((seen[l] = -~seen[l]) > 3) return 'stall_loop';
  const bad = lines.filter((l) => /(?<!\b0 )\b(error|failed|time(d )?out|retry|stalled)/.test(l)).length;
  if (bad > 3 && bad * 2 >= lines.length) return 'error_density';
}

function verified(input, raw) {
  let r = input;
  if (r?.[0] == '{') try { r = JSON.parse(r); } catch {}
  r = r?.receipt || r;
  if (r?.schema == 'prove.receipt.v1') {
    const c = r.controls;
    return r.verdict == 'PASS' && c?.blinded === true && c.planted > 0 && c.caught === c.planted && r.limitations?.[0] && r.signature?.sig && !r.challenges?.[0] && !(Date.parse(r.expiresAt) < Date.now()) && 'receipt_shape';
  }
  return /\bm Verdict (VERIFIED|PASS);m Defects "?([1-9]\d*)\/\2\b|\bh "Assay PASS";.{0,99}\bm Pass "?([1-9]\d*)\/\3\b/.test(raw) && 'clean_pass';
}

export function classifyReflex(input, { repeats = 0 } = {}) {
  const t0 = performance.now(), parts = flat(input, []), raw = parts.join('\n');
  let reason;
  const kind = (reason = security(parts, raw)) ? 'security' : (reason = drift(raw, repeats)) ? 'drift' : (reason = verified(input, raw)) ? 'verified' : (reason = 'clean', 'normal');
  const latencyMs = performance.now() - t0;
  return { kind, reason, quarantined: kind == 'security', patch: REFLEX_PATCH[kind], latencyMs, latencyUs: latencyMs * 1000 };
}

// Guards the bridge in place, so its own WebSocket path is classified too.
export function createReflexBridge(aura, { onReflex } = {}) {
  const { applySync, applyPatch, getStats } = aura, recent = [];
  let q = 0;
  const guard = (apply) => (frame = {}) => {
    const { wire, patch, state } = frame, body = { wire, patch, state }, key = flat(body, []).join('\n');
    recent.push(key); if (recent.length > 8) recent.shift();
    const reflex = classifyReflex(body, { repeats: recent.filter((k) => k === key).length }), bad = reflex.quarantined;
    const r = bad ? (q++, { ok: false, reason: 'quarantined' }) : apply(frame);
    if (r.ok || bad) aura.setAura(reflex.patch);
    onReflex?.(reflex);
    return { ...r, state: aura.getState(), reflex };
  };
  return Object.assign(aura, {
    applySync: guard(applySync),
    applyPatch: guard(applyPatch),
    getStats: () => ({ ...getStats(), quarantined: q }),
  });
}
