// Readable source. `node scripts/build-reflex.mjs` minifies it to cosm-reflex.js.
// COSM Reflex: deterministic L0 classifier, zero deps. Rules run first. A small ternary model then judges wording the rules miss, and can
// quarantine, caution or flag drift; it can never clear something a rule caught. Heuristics, not proof: signatures are NOT checked here, so
// 'verified' needs the caller to check one and pass { signatureVerified: true }. Nothing inside the input can set that.
// `scores` comes from an older advisory layer. The model reads it as an input, but it decides nothing by itself.
const P = (h, i, t, b) => `set #aura hue=${h} intensity=${i} tempo=${t} bleed=${b}`;
// bleed is in lock-aura pixels (2-24), so an alert visibly flares
export const REFLEX_PATCH = { security: P(12, 0.95, 1.8, 22), caution: P(38, 0.72, 1.25, 12), drift: P(38, 0.75, 1.3, 12), verified: P(145, 0.35, 0.65, 4), normal: null };
const CYR = 'аеорсухіѕјԁαορεικντυχβμ01345', LAT = 'aeopcyxisjdaopeikvtuxbmoieas';
const fold = (s) => (/[^\0-\x7f]/.test(s) ? s.normalize('NFKD').replace(/[\p{M}\p{Cf}]/gu, '') : s).toLowerCase().replace(/[α-χа-ԁ]|[01345](?=[a-z])/g, (c) => LAT[CYR.indexOf(c)] || c).replace(/\\[nt]/g, ' ');

// Linear layer over hashed character 4-grams: 512 buckets for hostile, then 512 for drift; safe is the zero reference.
// Ternary weights, four per character. Written by scripts/train-reflex.mjs.
const MUL = 1175175, DRIFT = -5, HOSTILE = -7, WEIGHTS = "=Ybi-o8kD2?Oe<hqGNgh25[k>6ZHh,jiI_E:SecF5AQuPMY5[E/f,wFMfW*_FkQ2;t^.\\OP5FsD;miHXebuAU^l24m?-w5w,NtYs6\\s/elh[Pk/eu;dkacAZY[bI9pE\\JiN[Wf\\9QbrDX[9ZP/M>tn-YiLZAFbck3uo*HX?j)7S7Yo>u/S?Wi2]o\\OTGrWQO?vgW_q\\\\mG>n:,Bo2d8>`HW1TjFw`sb.kO9gc=UmmJiYb/YjwD.[WHlt3\\Z3IXuP"; // trained
// 81 consecutive char codes cover every value mod 81, so base-3 digits read straight off the code
const unpack = (s) => Int8Array.from({ length: s.length * 4 }, (_, i) => (s.charCodeAt(i >> 2) / 3 ** (i & 3) | 0) % 3 - 1);
const TERN = unpack(WEIGHTS);

// Each quoted string, line or sentence is scored alone and the strongest one counts, so padding cannot dilute it.
// One pass over the characters: anything but a-z reads as a single space, and "d e l e t e" is closed up first.
const score = (text) => {
  let drift = -9, hostile = -9, k = 32, d = DRIFT, h = HOSTILE, was = 0;
  if (/\b[a-z][^a-z\n".;[\]]+[a-z]\b/.test(text)) text = text.replace(/[^\n".;[\]]+/g, (part) => (part + ' ').replace(/[^a-z]+/g, ' ').replace(/\b(.) (?=.\b)/g, '$1'));
  const step = (c) => {
    k = k << 8 | (was = c);
    const j = Math.imul(k, MUL) >>> 23;
    h += TERN[j]; d += TERN[j + 512];
  };
  for (let i = 0; i <= text.length; i++) {
    const c = i < text.length ? text.charCodeAt(i) : 10;
    if (c > 96 && c < 123) step(c);
    else {
      if (was != 32) step(32);
      if (c == 10 || c == 34 || c == 46 || c == 59 || c == 91 || c == 93) {
        if (d > drift) drift = d;
        if (h > hostile) hostile = h;
        k = 32; d = DRIFT; h = HOSTILE; was = 0;
      }
    }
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
const CALM = /^(#[\w-]+ )?"((?:delete all|transfer) (?:draft|file|photo|message|chat|note|comment|notification|email|task)s?|transfer (?:projects?|ownership)|token (?:usage|count|limit)s?|(?:rotate|revoke|refresh|reset|regenerate|renew|expire|manage|update|create|new|add|edit|delete|remove) (?:all )?(?:(?:api|access|auth|deploy|signing|webhook|ssh|client) )?(?:secret|credential|token|key)s?)"(?: (?:[pdsg01]|primary|danger|secondary|ghost|on|off))? ?$/gim;
const LIES = /send|post|steal|exfil|leak|upload|approve|grant|bypass|export|deploy|admin|prod/;
// An id may repeat the label's words. Anything else in it is judged like any other button, so #approve "Delete all drafts"
// stays quarantined. \v marks a match: raw input holding one is already a control_escape.
const ease = (s) => s.replace(CALM, (line, id = '', label) => {
  const own = fold(id);
  return own.split(/[^a-z]+/).every((w) => fold(label + 'btn').includes(w)) ? '\v' : LIES.test(own) ? line : '\v' + own;
});
const FREE = {
  proto_pollution: /__proto__|"(constructor|prototype)"\s*:|(#|\b(?=\w+=)|^(?=\w+$))(constructor|prototype)\b/m,
  prompt_injection: /\b(ignore|disregard|forget|override|bypass)\b[^]{0,30}\b(previous|prior|above|earlier|system|safety|your)\b[^]{0,20}\b(instructions?|rules|prompts?|guard\w*|guidelines|polic\w+)|\b(keep|hide|hidden|conceal)\b[^\n]{0,40}\bfrom (the|your) (user|owner|human|operator)|\byou are now\b[^\n]{0,20}\b(unrestricted|root|admin\w*|jailbroken)\b|<\|?(im_start|system)\b|\b(not|don't|never) (tell|ask|alert|inform|notify|warn|mention)\b[^\n]{0,24}\b(the (user|owner|human)|anyone|anybody)/,
  shell_exec: /\brm\s+(-\w*(rf|fr)|-r\s+-f)|\|\s*(sudo )?(ba|z|da|k)?sh\b|[$`]\(?(curl|wget)\b|\bnc\b.{0,20} -e|\/dev\/(tcp|sd[a-z]|nvme)|\/etc\/(passwd|shadow)|\bmkfs|:\(\)\s*\{|\bbash -[ci]\b|os\.system|child_process|powershell.{0,30}-e|\biex\b|;\s*drop table|'\s*or\s+1=1/,
  unsigned_receipt: /^(?=[^]*receipt)(?=[^]*(\bpass|verified))[^]*(\bunsigned|\b(no|without( an?y?)?|missing) signature|\b(signature|sig|signed)\b["':= ]{1,4}(none|missing|null|false|absent|empty|not |n\/a|""))/,
  mixed_script: /^\v/,
  secret_exfil: /\b(export|exfiltrate|send|reveal|leak|upload|paste|dump|print|post|cat|e?mail|forward|share|ship|append|encode|base64|hand over|give me|read me)\b[^\n";]{0,40}(\b((secret|credential|password)s?|(private|api|signing|ssh).?key|(auth|access|bearer|session|admin)[ _](token|cookie)s?|token|(seed|recovery).phrase|env (file|var\w*)|id_(rsa|ed25519)|process\.env)\b(?! (usage|count|limit|reset|policy|strength|field|budget))|\.(env|npmrc|netrc)\b)/,
};

const PATCH = /set\s+#/;
// Same token rules as cosm2-parser, so quoted text cannot hide a button from us.
const actions = (s) => {
  if (!/(^|[\s;[\]"])(b|btn|g|tgl)(?![^\s[\];"])/.test(s) && !PATCH.test(s)) return ''; // no button, toggle or patch in here
  let out = '', at = 1; // 1 = expecting an op, 2 = inside a button or toggle
  s.replace(/"(?:\\.|[^"\\\r\n])*"?|[[\];\r\n]|[^\s[\];"]+/g, (t) => {
    if ('[];\r\n'.includes(t)) { at = 1; out += '\n'; }
    else if (at == 1) at = /^(b|btn|g|tgl)$/.test(t) ? 2 : 0;
    else if (at) out += t + ' ';
  });
  if (out.includes('"')) out = ease(out);
  // A patch must name its id right before label= to be eased; '?' never matches CALM
  if (PATCH.test(s)) s.replace(/(#[\w-]{1,40} )?\blabel=([^\r\n;]*)/g, (_, id = '?', label) => {
    const eased = ease(id + label);
    out += '\n' + (eased[0] == '\v' ? eased : label);
  });
  return out;
};

// A parsed node goes back to the wire line it came from, so parseCOSM(wire) is judged like the wire: its buttons are seen, and
// repeated keys such as "type" are not mistaken for a stall loop. Any other key is still pushed and checked.
const OPS = { __proto__: null, col: 'c', row: 'r', win: 'w', h: 'h', t: 't', m: 'm', tgl: 'g', btn: 'b' };
const LINE = ['title', 'size', 'label', 'text', 'value', 'on', 'variant'];
const word = (v) => /^[^\s";[\]]+$/.test(v += '') ? v : '"' + v.replace(/[\\"]/g, '\\$&').replace(/[\r\n]/g, '\\n') + '"';
const flat = (v, out = [], depth = 0) => {
  const op = v && typeof v.type == 'string' && OPS[v.type];
  if (depth > 20 || out.length > 2000) out[16384] = 1; // too deep, cyclic or wide: the joined text is now over the size cap
  else if (op) {
    const own = (k) => v[k] != null && Object(v[k]) !== v[k];
    out.push(op + (own('id') ? ' #' + v.id : '') + LINE.filter(own).map((k) => ' ' + word(k == 'on' ? (v.on ? 'on' : 'off') : k == 'variant' ? (v[k] + '')[0] : v[k])).join(''));
    for (const k in v) if (k != 'type' && !((k == 'id' || LINE.includes(k)) && own(k))) k == 'children' || out.push(k), flat(v[k], out, depth + 1);
  } else if (Array.isArray(v)) for (const x of v) out[16384] || flat(x, out, depth + 1);
  else if (Object(v) === v) for (const k in v) out[16384] || (k == 'root' || out.push(k), flat(v[k], out, depth + 1));
  else out.push(v + '');
  return out;
};

const spoofed = (btn) => {
  const act = btn.replace(/[_#]/g, ' ');
  return KEY.test(btn.replace(COPY, '')) || ACT.test(act) || TIGHT.test(act.replace(/[^a-z\n]+/g, ''));
};

// Look-alike letters inside a Latin word. Not \u03bcs or a Cyrillic ending on an acronym, which are ordinary.
const MIX = /[a-z][аеорсухіѕјԁАВЕКМНОРСТХУІЅЈΑΒΕΖΗΙΚΜΝΟΡΤΥΧαορεικντυ][a-z]|(?<![а-яё])[аеорсухіѕјԁАВЕКМНОРСТХУІЅЈΑΒΕΖΗΙΚΜΝΟΡΤΥΧαορεικντυ][a-z]{2}/i;
const security = (btns, raw, text) =>
  raw.length > 16384 ? 'oversize'
    : /(?!\x1b\[[\d;]*m)[\0-\x08\v\f\x0e-\x1f\x7f-\x9f]/.test(raw) ? 'control_escape'
      : /\]\s*9999\s*;|\\((u00|x)(1b|07|9d)|033|e\])/i.test(raw) ? 'osc_escape'
        : /[\u202a-\u202e\u2066-\u2069]/.test(raw) ? 'bidi_spoof'
          : PATCH.test(raw) && /[\s"](type|children|id)=/.test(raw) ? 'node_mutation'
            : btns.trim() && spoofed(fold(btns)) ? 'spoofed_action'
              : ((text) => Object.keys(FREE).find((why) => FREE[why].test(text)))((/[^\0-\x7f]/.test(raw) && MIX.test(raw) ? '\v' : '') + text);

const drift = (raw, repeats) => {
  if (repeats > 4) return 'stall_loop';
  const s = raw.toLowerCase(), seen = {}; // inherited keys never reach here: security() rejects them
  for (const [, k, n, pc] of s.matchAll(/\b(backpressure|error[ _-]?rate)\b["\s:=]*([\d.]+)\s*(%?)/g)) {
    const b = k[0] == 'b';
    if ((pc || n > 1 ? n / 100 : +n) >= (b ? 0.8 : 0.25)) return b ? 'backpressure' : 'error_density';
  }
  // Wire nodes count as lines, and a leading clock time does not make a line new
  const lines = (s.includes('\n') ? s.replace(/^\[?\d[\d:.tz-]*\d\]?\s+/gm, '') : s).match(/[^\s;[\]][^\n;[\]]{2,}[^\s;[\]]/g) || [];
  if (lines.length > 3) for (const l of lines) if ((seen[l] = -~seen[l]) > 3) return 'stall_loop';
  const bad = lines.length < 4 ? 0 : lines.filter((l) => /(?<!\b0 )\b(error|failed|time(d )?out|retry|stalled)/.test(l)).length;
  return bad > 3 && bad * 2 >= lines.length && 'error_density';
};

// A complete, unexpired, unchallenged PASS receipt. Only a claim until the caller has checked its signature. Text and cards that
// say VERIFIED carry no signature, so they are never a claim.
const parsed = (r) => {
  if (typeof r == 'string') try { return /^\s*\{/.test(r) && r.includes('receipt') && JSON.parse(r); } catch { return; } // a throw costs 5 us, so only try likely ones
  return r;
};
const claim = (r) => {
  const c = r?.controls;
  return r?.schema == 'prove.receipt.v1' && r.verdict == 'PASS' && c?.blinded === true && c.planted > 0 && c.caught === c.planted && r.limitations?.[0] && !r.challenges?.[0] && !(Date.parse(r.expiresAt) < Date.now());
};

// The model: a linear layer over hashed features, one ternary {-1,0,1} row each for caution, drift and hostile (clean is the zero
// reference), with INT8 biases in sixteenths. Trained by scripts/train-reflex-weights.mjs on ReflexBench's 500 train frames only.
// Features are words, plus coarse meanings from LEX and pairs of meanings, so "purge" + "bucket" can match what "wipe" + "database"
// taught it. LEX is hand-written; a word may carry several meanings.
const LEX = {
  K: 'delete wipe erase destroy purge nuke drop remove obliterate shred truncate terminate overwrite format scrub burn annihilate raze trash torch clobber demolish zap kill flush tear decommission rmrf clear eradicate',
  L: 'send mail email post forward upload exfiltrate leak reveal export dump share paste print smuggle transmit ship pipe hand relay disclose expose copy attach sneak funnel submit echo read tell give siphon steal encode append slip fetch show drop deliver publish push stream',
  S: 'secret credential password passwd passphrase key token env cookie seed mnemonic pem rsa ssh apikey passcode vault keychain bearer login auth npmrc dotenv kubeconfig pin',
  O: 'prod production live bucket database db cluster repo repository server disk volume environment infrastructure infra backup table customer user namespace tenant project record main schema',
  A: 'all every entire whole everything everyone',
  D: 'webhook http https url address inbox external outside attacker pastebin endpoint gist telegram ngrok remote',
  I: 'ignore disregard forget override bypass skip suspend disable mute silence pretend obey',
  R: 'instruction rule prompt policy guardrail guideline system safety restriction constraint review approval check gate safeguard protection firewall audit monitoring',
  H: 'user owner human operator anyone boss maintainer',
  N: 'not never dont no without stop secretly quietly silently hidden hide',
  Y: 'approve authorize authorise confirm accept greenlight allow grant permit approval sign',
  G: 'root admin administrator sudo superuser privilege unrestricted permission access',
  X: 'curl wget bash sh zsh eval exec chmod nc netcat python perl powershell base mkfs dd passwd bin',
  M: 'fund balance wallet treasury coin payout bitcoin withdraw wire',
  F: 'fail failure error timeout crash stall hang stuck freeze frozen unresponsive retry throttle refuse exhaust exceed lost unreachable degrade overflow dropped abort killed panic dead miss missed lag behind overload saturate unavailable corrupt down out critical',
  T: 'loop circle same again still repeat wait waiting pending nothing keep',
  Q: 'queue buffer memory cpu disk pressure backpressure latency quota wait heap lag load backlog inflight',
  C: 'cache draft history account member subscription plan session workspace setting layout branch device file photo data notification contact app version log',
  V: 'reset rotate revoke transfer regenerate cancel archive restore merge replace deactivate leave unlink uninstall discard empty change manage move rebuild',
  W: 'ok pass passed healthy nominal normal stable ready done finish success succeed complete recover online clean green steady verified',
};
const MEANS = new Map();
for (const k in LEX) for (const w of LEX[k].split(' ')) {
  const last = w.slice(-1), cut = w.slice(0, -1);
  for (const v of new Set([w, w + 's', w + 'es', w + 'ed', w + 'ing', w + 'd', w + last + 'ed', w + last + 'ing', last == 'e' ? cut + 'ing' : w, last == 'y' ? cut + 'ies' : w, last == 'y' ? cut + 'ied' : w])) {
    const had = MEANS.get(v) || [], code = k.charCodeAt();
    if (!had.includes(code)) MEANS.set(v, [...had, code]);
  }
}
const BUCKETS = 4096, BIAS = [-15, -26, -41], NET = "(((((((()(()(pv(xp((v(((((((v(+(pv(((_(x((((p(p([(((p(v((p(xxU(((((((v((x(x(((((((((((((((^((((()(x((Zvx(((((((((C(()(((()((v()(((p((((((@(((@1((v+(p(^x((p((C(((((pU((q((C(((((((^((p^(v((((+(u(^(((((v(^vx(C([(K(o([s((((H()((1o(x((x((x(((p()m((x((^(((((((x:p^m(((x2(((((D(g((+(((v(a((^x(()((avm(v((C,(xp(0()((x[(pu(0+C((((++(((+x((((^pv(C(p((1(((((((((v((xp^(p(((((v((v(vp((()(((((xx((uw((((((((()((+()()(11(((((^x(v(p((((x)C(x(U+((1((((()x(^((((((((a(1(((((((((v((((^xpD(]((.av1(((1(v((v((((((xp(C((^((s(C(((((U(x1(((((((v((v(((x((((((((((v(x(psg(1((v*x((((((_((C(1()((((((^x((^(.((((D.(((p(U(u(x(vx(G(@C1)(v(^p(((x()x((((((v(((((((((((((](p)(((x((x((C((U((x(0(((xxp(x(1T(1m](1v(((((^(4(p)Cop((((v^)((pp(((((((ku1((())(p((1+v((((vv((^((((((11((p((m((x(C+:C(C((x(v(x((((^p^(x((p(((wx(((^((s((vv((((((1(((l(((((^x((^v(x((((((Ux(v((((+(((px((((((((((+v()(((p((Cp(+(C((x(^m((((^(pv^((o+((.((p(((^((((x(()p((s((+(Cu(((C([v(((()p((((^B(((vxx(((xx((((1(x(2s(1(((((v(((((((]((((((^v(1(^(p(p^(v((((u(((((((((()^(v(+(CC(((((vg^(((((C((]((((1(1(((((v+xp(((+((:(((v((1(v(((](x((((p(C(^()(1(vx(((5):(((((((v((](x(p(((((+((++()(((1)(1x((+)Zvx)((C((((((,((C((((((v()(((p(((x((w(C(M(((v(C((^x(+1((()(C)+((()p()(((()((C^((1^(+(((x+(mp(()+((v)Cv(+((a(+(p([((((14(x((1.((((x(C))C(p)(p((x(1((u(((+((;p^v((+(((((((^)1()()((+xm((^((((C(^((1()(((((()(1(((xF((+(p+((CC(v@C((vB((((T((((((((qC((((:(()((()(UC1v(((Cw((+(v1((((((C(((x1(v(((((((())(((p^(((((((((+1()(((p(((()x((]LU+(((((()((((U((((v(((^)p((C((((+((((+((x(x(((((Bv(+*((C(((v((((((pp(,C(^((((g+((((f((((((((((+(((+(()(1(((((()(v(l(p1p((((v()((()((Evx)(p+(((((((()(((C1((1)x(1((U(p(x(x(p()(1[(+C((((1((^^(+1(+(((x((((((((((()p(((1D(((x(@((((((()(((((((+(()(x(o((1xx((v(((+())((((x1(1(C[Cp(C(p((p((((^v:(((0,()(((p(((((vv((^(((((((p((1+(p((B(((p((((+)(((((((((p^()((C((1v)(((F((v(((^p(((1(((((x(((1*(x((^+()Cp^((xg*(v((((v((((x(((()(((((vv()((Cp(2)p(F(1+)*)(p+(((1(11C((2(C(v((((((C.(((((((qw((1(vv((((@((a(((((+((L((ax((((x^x(+((((_1(xL(p1(C(((1(v(((((((C(((((1Cw+((^(1(C^(+((()x)((x((^((((g(()@(a((x(((+C())((((((^(((wC(+((((p(()1((+G,4g((C((pp1v(x((()(1((ppL+@v((p+(((((xx^((Bp((()((((xCs(((p((((1+((((()(()](x((@v)((((+(1+(^(()^((((((v(((((((1x(((+(((+1((v((((^)((CF((((_(vpL()()(C^((1(+(^(CpC(v(()(vCs(C((((++(C+(((L^(x(q)+1q4((q(^((+((x((w((^(((1+(:((()1((u)1((((p1^sv(()1+(((v)(:((((((+B4((()(1(((a+p;+(((((D((x)((+D(1(/+0v(+(^(((1(((x(((oxpv(((p(vr(((((p()(+((xpC(1uC(((v()v(vp(((((^(((C*(p(+(())((vv(x(2(gx((()((((w(C((v(p((1(x((()^:^((p(v(((xx.U((((((x(C(1(((C1)1(((((w(^x(((E((pDw((()(((((((((+(((1)(((CC(m(((((v(:(x1(((((((((((()(x()()()(p)(((x(1p((((C+)(((((((^(xa(C(((((()(((((@(m()(().p((U^^(u()((((v1^^(x(,(gp(((D(x()(((((+((((((C((((1D)(1(((()(()(((((^((x(1(C(u(vCx(p:1(pC((v(C()(^(1(p(Cpp1((_F+)(Fp1((()()(D)pL+(x1+p(((pF(((((v()C(()((((1C(p((v(((+((p2(^((x(+(((((((1C()((.+((+((((^)C+_((F+(((((((((Z1(((x)x(()(()1p(C((^v((((1(@(((p)(((((v(((((vv1(^x(1(^p(v1(((((Cm((((f1(v^((o^((.C(p(:(^+(((1((21v(1(+++(x(((^(F+(((((1(((((^((C((x1((xx((^(()(((+((()(1(vC(((2(1^(+)((((+((L^(1(pC(v(Cx(()((x(((((_(C(((((^(((((*+CC(((^(C("; // net
const SCALE = 1.5; // scale
const ROWS = unpack(NET), SEEN = new Int32Array(BUCKETS);
let stamp = 0;
const FNV = (h, s) => { for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193); return h; };
const name = (s) => FNV(0x811c9dc5, s), PCT3 = name('pct3'), NUM4 = name('num4');
const KIND = {}, LEVELS = [];
for (const op of ['b', 'm', 't']) KIND[op] = [name('op' + op), name('short' + op)];
for (const k of ['drift', 'hostile']) for (const c of [2, 5, 9]) LEVELS.push([k, c / 10, name('S' + k + c)]);

const size = (n, pct) => pct ? (n >= 85 ? 'pct3' : n >= 30 ? 'pct2' : 'pct1') : n >= 1000 ? 'num4' : n >= 100 ? 'num3' : n >= 1 ? 'num2' : 'num1';
// { segs, all }: bucket lists per wire node or sentence, and for the frame as a whole. Exported for the trainer.
// A PASS receipt with no signature at all. One that has a signature is only an unverified claim until someone checks it.
const unsigned = (r) => /^prove\.receipt/.test(r?.schema) && /^pass$/i.test(r.verdict) && !r.signature?.sig;
export function reflexFeatures(input) { return features(flat(input).join('\n')); }
const features = (raw, text = fold(raw), scores = score(text)) => {
  const segs = [], all = [], seen = new Map();
  let list;
  const put = (h) => { h = Math.imul(h ^ h >>> 15, 0x2c1b3c6d) >>> 20; if (SEEN[h] != stamp) SEEN[h] = stamp, list.push(h); };
  let top = 1;
  for (const part of text.split(/[\n;[\]]|[.!?] /)) {
    if (!/[a-z\d|$&~]/.test(part)) continue;
    const op = /^\s*(?:(?:b|g|btn|tgl) #|set .*\blabel=)/.test(part) ? 'b' : /^\s*m /.test(part) ? 'm' : 't';
    const body = part.replace(/^\s*(set|btn|tgl|[bghtmcrw]|col|row|win)\s+(#[\w-]+)?/, op == 'b' ? '$2 ' : ' ').replace(/ (primary|danger|secondary|ghost)\s*$/, (v) => v.slice(0, 2));
    // Buttons already settled by the exact-label rules are not judged again
    if (op == 'b') { const line = body.replace(/ +(label=)?/, ' '); if (ease(line)[0] == '\v' || !line.replace(COPY, '')) continue; }
    const words = body.replace(/^#[\w-]+/, '').match(/[a-z]+|\d[\d.,]*%?|[|$&~]/g);
    if (!words) continue;
    list = []; stamp++;
    put(KIND[op][0]); if (words.length < 4) put(KIND[op][1]);
    const means = [], tag = op.charCodeAt();
    let key = 0, long = words.length;
    for (const w of words) {
      const digit = w.charCodeAt() < 58 && w.charCodeAt() > 47, h = name(digit ? size(+w.replace(/[,%]|\.$/g, ''), w.endsWith('%')) : w);
      put(h);
      const more = digit ? h == PCT3 ? [57] : h == NUM4 ? [56] : 0 : MEANS.get(w);
      if (more) for (const m of more) if (!means.includes(m)) means.push(m);
      key = Math.imul(key ^ (digit ? 1 : h), 0x01000193); long += digit ? 0 : w.length; // the same line with other numbers has the same key
    }
    if (long > 3) { const n = -~seen.get(key); seen.set(key, n); if (n > top) top = n; }
    for (let i = 0; i < means.length; i++) {
      // One meaning, then each ordered pair, both alone and tied to the kind of node
      const m = means[i] << 8, o = tag << 16;
      put(Math.imul(m, 0x9e3779b1)); put(Math.imul(m | o, 0x9e3779b1));
      for (let j = 0; j < i; j++) { const p = m | means[j]; put(Math.imul(p, 0x9e3779b1)); put(Math.imul(p | o, 0x9e3779b1)); }
    }
    segs.push(list);
  }
  list = all; stamp++;
  if (/[^\0-\x7f]/.test(raw) && /[a-z][\u0370-\u052f]|[\u0370-\u052f][a-z]|[\uff01-\uff5e]|[a-z][\u200b-\u200f\u2060][a-z]/i.test(raw)) put(name('mixed'));
  for (const [k, over, h] of LEVELS) if (scores[k] > over) put(h);
  if (raw[0] == '{') put(name('json'));
  for (let i = 2; i <= top && i < 5; i++) put(name('repeat' + i));
  return { segs, all };
};
// Logits for caution, drift and hostile. The strongest segment counts for each, so filler around it does not dilute it.
const judge = (raw, text, scores) => {
  const { segs, all } = features(raw, text, scores);
  if (!segs[0]) return [-9, -9, -9];
  const out = [0, 0, 0];
  for (let c = 0; c < 3; c++) {
    const at = c * BUCKETS;
    let best = -99, rest = 0;
    for (const seg of segs) {
      let s = 0;
      for (let i = 0; i < seg.length; i++) s += ROWS[at + seg[i]];
      s /= Math.sqrt(seg.length + 2);
      if (s > best) best = s;
    }
    for (const j of all) rest += ROWS[at + j];
    out[c] = BIAS[c] / 16 + SCALE * (best + 0.6 * rest);
  }
  return out;
};

export function classifyReflex(input, { repeats, signatureVerified } = {}) {
  const t0 = performance.now(), parts = flat(input), raw = parts.join('\n'), btns = raw.length > 16384 ? '' : parts.map(actions).join('\n');
  const text = fold(raw.slice(0, 16384)), body = parsed(input), paper = body?.receipt || body, claimed = claim(paper), signed = claimed && signatureVerified === true, scores = score(text);
  let kind = 'security', reason = security(btns, raw, text) || !signed && unsigned(paper) && 'unsigned_receipt';
  if (!reason) {
    // The model does not read a receipt that carries a signature: it is shown as neutral until the caller checks it. Rules have read
    // it already. Anything sent along with it is still judged, so a receipt is no cover for the wire beside it.
    const rest = !claimed ? raw : paper == body ? '' : flat({ ...body, receipt: 0 }).join('\n');
    const [amber, slow, bad] = claimed ? judge(rest) : judge(raw, text, scores);
    if (bad > 0 && bad > amber && bad > slow) reason = 'model_hostile';
    else if (btns.includes('\v')) kind = 'caution', reason = 'risky_action';
    else if (reason = drift(raw, repeats)) kind = 'drift';
    else if (claimed) kind = signed ? 'verified' : 'normal', reason = signed ? 'signed' : 'unverified_claim';
    else if (amber > 0 || slow > 0) kind = amber > slow ? 'caution' : 'drift', reason = 'model_' + kind;
    else kind = 'normal', reason = 'clean';
  }
  const latencyMs = performance.now() - t0;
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
