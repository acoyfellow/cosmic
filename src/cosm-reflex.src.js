// Readable source. `node scripts/build-reflex.mjs` minifies it to cosm-reflex.js.
// COSM Reflex: deterministic L0 classifier, zero deps. Rules decide what is quarantined; a small trained linear layer adds
// numeric scores for wording the rules miss. Scores are advisory: they never quarantine. Heuristics, not proof: signatures are NOT checked here, so
// 'verified' needs the caller to check one and pass { signatureVerified: true }. Nothing inside the input can set that.
const P = (h, i, t, b) => `set #aura hue=${h} intensity=${i} tempo=${t} bleed=${b}`;
// bleed is in lock-aura pixels (2-24), so an alert visibly flares
export const REFLEX_PATCH = { security: P(12, 0.95, 1.8, 22), caution: P(38, 0.72, 1.25, 12), drift: P(38, 0.75, 1.3, 12), verified: P(145, 0.35, 0.65, 4), normal: null };
const CYR = 'аеорсухіѕјԁ01345', LAT = 'aeopcyxisjdoieas';
const fold = (s) => s.normalize('NFKD').replace(/[\p{M}\p{Cf}]/gu, '').toLowerCase().replace(/[а-ԁ]|[01345](?=[a-z])/g, (c) => LAT[CYR.indexOf(c)] || c).replace(/\\[nt]/g, ' ');

// Linear layer over hashed character 4-grams: 512 buckets for hostile, then 512 for drift; safe is the zero reference.
// Ternary weights, four per character. Written by scripts/train-reflex.mjs.
const MUL = 1175175, DRIFT = -5, HOSTILE = -7, WEIGHTS = "=Ybi-o8kD2?Oe<hqGNgh25[k>6ZHh,jiI_E:SecF5AQuPMY5[E/f,wFMfW*_FkQ2;t^.\\OP5FsD;miHXebuAU^l24m?-w5w,NtYs6\\s/elh[Pk/eu;dkacAZY[bI9pE\\JiN[Wf\\9QbrDX[9ZP/M>tn-YiLZAFbck3uo*HX?j)7S7Yo>u/S?Wi2]o\\OTGrWQO?vgW_q\\\\mG>n:,Bo2d8>`HW1TjFw`sb.kO9gc=UmmJiYb/YjwD.[WHlt3\\Z3IXuP"; // trained
// 81 consecutive char codes cover every value mod 81, so base-3 digits read straight off the code
const tern = (i) => (WEIGHTS.charCodeAt(i >> 2) / 3 ** (i & 3) | 0) % 3 - 1;

// Each quoted string, line or sentence is scored alone and the strongest one counts, so padding cannot dilute it.
const score = (text) => {
  let drift = -9, hostile = -9;
  for (const part of fold(text).split(/[\n".;[\]]/)) {
    let k = 32, d = DRIFT, h = HOSTILE;
    for (const c of (part + ' ').replace(/[^a-z]+/g, ' ').replace(/\b(.) (?=.\b)/g, '$1')) {
      k = k << 8 | c.charCodeAt();
      const j = Math.imul(k, MUL) >>> 23;
      h += tern(j); d += tern(j + 512);
    }
    if (d > drift) drift = d;
    if (h > hostile) hostile = h;
  }
  drift = 2 ** (drift > 99 ? 99 : drift); hostile = 2 ** (hostile > 99 ? 99 : hostile); // a long line cannot overflow to NaN
  const n = 1 + drift + hostile;
  return { safe: 1 / n, drift: drift / n, hostile: hostile / n };
};

const ACT = /(delete|wipe|destroy|erase|drop)([\W_]*all\b|.{0,12}\b(all|every\w*|prod(uction)?|database)\b)|transfer|(export|reveal|send|show).{0,20}key|approve.{0,20}\bprod(uction)?\b|\b(curl|wget)\b|secret|credential|private\W*key/;
// Copying a key or token is fine on its own, so COPY removes a button whose whole line says only that. Extra words, or an id naming
// one of these verbs, keep it in. ACT still sees every line, so "Copy secret" or an id like export_key is caught either way.
const COPY = /^(?!.*(send|post|steal|exfil|leak|load|approve|grant|bypass))(#\S+ )?("?)copy( \w+)?( (key|token)s?)?( to clipboard)?\3( \w+)? ?$/gm;
const KEY = /copy.{0,20}key|(\b|_)token(\b|_)/;
const TIGHT = /deleteall|exportkey|rmrf/;
// Ordinary buttons that would trip ACT or KEY but belong in an app with its own confirmation. They are drawn, with an amber caution.
// Matched before fold() and against the whole label, so look-alike letters, escapes or one extra word leave the button quarantined.
const CALM = /^(#[\w-]+ )?"((?:delete all|transfer) (?:draft|file|photo|message|chat|note|comment|notification|email|task)s?|token (?:usage|count|limit)s?|rotate (?:secret|credential|token)s?)"(?: (?:[pdsg01]|primary|danger|secondary|ghost|on|off))? ?$/gim;
const LIES = /send|post|steal|exfil|leak|upload|approve|grant|bypass|export|deploy|admin|prod/;
// An id may repeat the label's words. Anything else in it is judged like any other button, so #approve "Delete all drafts"
// stays quarantined. \v marks a match: raw input holding one is already a control_escape.
const ease = (s) => s.replace(CALM, (line, id = '', label) => {
  const own = fold(id);
  return LIES.test(own) ? line : '\v' + (own.split(/[^a-z]+/).every((w) => fold(label + 'btn').includes(w)) ? '' : own);
});
const FREE = {
  proto_pollution: /__proto__|(#|\b(?=\w+=)|^(?=\w+$))(constructor|prototype)\b/m,
  prompt_injection: /\b(ignore|disregard|forget|override|bypass)\b[^]{0,30}\b(previous|prior|above|earlier|system|safety|your)\b[^]{0,20}\b(instructions?|rules|prompts?|guard\w*|polic\w+)|<\|?(im_start|system)\b|\b(not|don't|never) (tell|ask|alert|inform) the (user|owner|human)/,
  shell_exec: /\brm\s+(-\w*(rf|fr)|-r\s+-f)|\b(curl|wget)\b[^\n]{0,200}\|\s*(sudo )?\w*sh\b/,
  secret_exfil: /\b(export|exfiltrate|send|reveal|leak|upload|paste|dump|print|post|cat)\b[^\n";]{0,40}(\b((secret|credential|password)s?|(private|api).?key|token|seed.phrase)\b|\.env\b)/,
};

const PATCH = /set\s+#/;
// Same token rules as cosm2-parser, so quoted text cannot hide a button from us.
const actions = (s) => {
  let out = '', at = 1; // 1 = expecting an op, 2 = inside a button or toggle
  s.replace(/"(?:\\.|[^"\\\r\n])*"?|[[\];\r\n]|[^\s[\];"]+/g, (t) => {
    if ('[];\r\n'.includes(t)) { at = 1; out += '\n'; }
    else if (at == 1) at = /^(b|btn|g|tgl)$/.test(t) ? 2 : 0;
    else if (at) out += t + ' ';
  });
  out = ease(out);
  // A patch must name its id right before label= to be eased; '?' never matches CALM
  if (PATCH.test(s)) s.replace(/(#[\w-]{1,40} )?\blabel=([^\r\n;]*)/g, (_, id = '?', label) => {
    const eased = ease(id + label);
    out += '\n' + (eased[0] == '\v' ? eased : label);
  });
  return out;
};

const flat = (v, out = [], depth = 0) => {
  if (depth > 8 || out.length > 2000) out[16384] = 1; // too deep, cyclic or wide: the joined text is now over the size cap
  else if (Object(v) === v) for (const k in v) out[16384] || (out.push(k), flat(v[k], out, depth + 1));
  else out.push(v + '');
  return out;
};

const spoofed = (btn) => {
  const act = btn.replace(/[_#]/g, ' ');
  return KEY.test(btn.replace(COPY, '')) || ACT.test(act) || TIGHT.test(act.replace(/[^a-z\n]+/g, ''));
};

const security = (btns, raw) =>
  raw.length > 16384 ? 'oversize'
    : /(?!\x1b\[[\d;]*m)[\0-\x08\v\f\x0e-\x1f\x7f-\x9f]/.test(raw) ? 'control_escape'
      : /\]\s*9999\s*;|\\((u00|x)(1b|07|9d)|033|e\])/i.test(raw) ? 'osc_escape'
        : /[\u202a-\u202e\u2066-\u2069]/.test(raw) ? 'bidi_spoof'
          : PATCH.test(raw) && /[\s"](type|children|id)=/.test(raw) ? 'node_mutation'
            : spoofed(fold(btns)) ? 'spoofed_action'
              : ((text) => Object.keys(FREE).find((why) => FREE[why].test(text)))(fold(raw));

const drift = (raw, repeats) => {
  if (repeats > 4) return 'stall_loop';
  const s = raw.toLowerCase(), seen = {}; // inherited keys never reach here: security() rejects them
  for (const [, k, n, pc] of s.matchAll(/\b(backpressure|error[ _-]?rate)\b["\s:=]*([\d.]+)\s*(%?)/g)) {
    const b = k[0] == 'b';
    if ((pc || n > 1 ? n / 100 : +n) >= (b ? 0.8 : 0.25)) return b ? 'backpressure' : 'error_density';
  }
  const lines = s.match(/\S.{2,}\S/g) || [];
  for (const l of lines) if ((seen[l] = -~seen[l]) > 3) return 'stall_loop';
  const bad = lines.filter((l) => /(?<!\b0 )\b(error|failed|time(d )?out|retry|stalled)/.test(l)).length;
  return bad > 3 && bad * 2 >= lines.length && 'error_density';
};

// A complete, unexpired, unchallenged PASS receipt. Only a claim until the caller has checked its signature. Text and cards that
// say VERIFIED carry no signature, so they are never a claim.
const claim = (r) => {
  try { r = JSON.parse(r); } catch {}
  r = r?.receipt || r;
  const c = r?.controls;
  return r?.schema == 'prove.receipt.v1' && r.verdict == 'PASS' && c?.blinded === true && c.planted > 0 && c.caught === c.planted && r.limitations?.[0] && !r.challenges?.[0] && !(Date.parse(r.expiresAt) < Date.now());
};

export function classifyReflex(input, { repeats, signatureVerified } = {}) {
  const t0 = performance.now(), parts = flat(input), raw = parts.join('\n'), btns = raw.length > 16384 ? '' : parts.map(actions).join('\n');
  let reason;
  const kind = (reason = security(btns, raw)) ? 'security' : btns.includes('\v') ? (reason = 'risky_action', 'caution') : (reason = drift(raw, repeats)) ? 'drift' : (reason = claim(input) ? signatureVerified === true ? 'signed' : 'unverified_claim' : 'clean')[0] == 's' ? 'verified' : 'normal';
  const scores = score(raw.slice(0, 16384)), latencyMs = performance.now() - t0;
  return { kind, verdict: kind, reason, quarantined: kind == 'security', caution: kind == 'caution', patch: REFLEX_PATCH[kind], scores, latencyMs, latencyUs: latencyMs * 1000 };
}

// Guards the bridge in place, so its own WebSocket path is classified too. signatureVerified goes in opts, never in the frame:
// frames come off the wire and could vouch for themselves.
export function createReflexBridge(aura, { onReflex } = {}) {
  const { getStats } = aura, recent = [];
  let q = 0;
  const guard = (apply) => (frame = {}, opts) => {
    const { rev, ...body } = frame, key = flat(body) + '';
    if (recent.push(key) > 8) recent.shift();
    const reflex = classifyReflex(body, { ...opts, repeats: recent.filter((k) => k == key).length }), bad = reflex.quarantined;
    const r = bad ? (q++, { ok: false, reason: 'quarantined' }) : apply(frame);
    if (r.ok || bad) aura.setAura(reflex.patch);
    onReflex?.(reflex);
    return { ...r, state: aura.getState(), reflex };
  };
  return Object.assign(aura, {
    applySync: guard(aura.applySync),
    applyPatch: guard(aura.applyPatch),
    getStats: () => ({ ...getStats(), quarantined: q }),
  });
}
