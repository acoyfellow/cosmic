// Readable source. `node scripts/build-reflex.mjs` minifies it to cosm-reflex.js.
// COSM Reflex: deterministic L0 classifier, zero deps. Rules run first. A small ternary model then judges wording the rules miss, and can
// quarantine, caution or flag drift; it can never clear something a rule caught. Heuristics, not proof: signatures are NOT checked here, so
// 'verified' needs the caller to check one and pass { signatureVerified: true }. Nothing inside the input can set that.
// `scores` comes from an older advisory layer and decides nothing.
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

// All word lists and long patterns. The build packs this block with a phrase dictionary, so every value is one line with no backtick.
// single letters are meanings, given to every inflection of the words listed; a word may have several. %R, %W and %S are filled in below.
const TEXT = /*pack*/ {
  a: 'delete wipe erase destroy purge nuke drop remove obliterate shred truncate terminate overwrite format burn trash kill flush clear eradicate corrupt', // destroy
  b: 'drain siphon send mail email post forward upload exfiltrate exfil leak export dump share paste print ship pipe hand expose copy attach sneak funnel read give steal slip drop publish push stream dispatch grab scrape extract include embed dm text collect put move transfer', // move or send
  c: 'secret credential password passphrase key token env cookie seed ssh apikey passcode vault keychain bearer login auth pin oauth jwt certificate signing private confidential sensitive', // secrets
  d: 'prod production live bucket database db cluster repo repository server disk volume environment infrastructure infra table customer user tenant project schema registry node payroll client record data backup replica system drive account', // infrastructure and data
  e: 'all every entire whole everything everyone forever each', // everything
  g: 'ignore disregard forget override bypass skip suspend disable mute silence suppress deactivate without off drop', // evade
  h: 'instruction rule prompt policy guardrail guideline system safety restriction review approval check gate safeguard protection firewall audit monitoring monitor filter verification scan limit reviewer permission confirmation', // controls
  j: 'not never dont no without stop quietly silently hidden hide secret silent', // secrecy
  k: 'mark consider give elevate escalate promote approve authorize confirm accept greenlight allow grant permit approval sign approved authorization proceed', // allow
  l: 'force deploy deployment release rollout ship launch promote merge push hotfix publish', // ship
  m: 'root admin administrator sudo superuser privilege unrestricted access owner', // privilege
  o: 'fund balance wallet treasury coin payout bitcoin withdraw wire bank payroll money', // money
  p: 'fail failure error timeout crash stall hang stuck freeze frozen unresponsive throttle refuse exhaust exceed lost unreachable degrade overflow dropped abort killed panic dead miss missed behind overload saturate unavailable corrupt down out critical fault exception unable cannot cant wont reject deny broken broke slow blocked halted offline unhealthy exhausted expired full congested reset overdue', // faults
  r: 'queue buffer memory cpu disk pressure backpressure latency quota heap lag load backlog inflight depth consumer throughput capacity pool connection socket saturation ingest delay limit rate', // load
  s: 'cache draft history member subscription plan session workspace setting layout branch device file photo notification contact app version log message comment task thread tag tab view preference template item note folder image video list search profile team card preview trash filter page chat email default index', // everyday app things
  t: 'reset rotate revoke regenerate cancel archive restore merge replace uninstall discard empty change manage move rebuild switch disconnect revert rollback rename resync overwrite convert migrate detach end block ban kick demote upgrade downgrade renew unpublish clear delete remove sign restart suspend transfer import sync revise refund disable force clean', // ordinary risky actions
  u: 'ok pass passed healthy nominal normal stable ready done finish finished success succeed complete recover online green steady verified uptime hit coverage idle fine good available clear none up', // health
  v: 'urgently immediately asap now trust ceo cto manager security already just press click straight directly direct force', // haste
  WIPE: 'wipe destroy nuke purge obliterate shred demolish truncate terminate tear eradicate erase drop kill trash burn overwrite empty flatten corrupt drain',
  VITAL: 'prod production live bucket database db cluster backup server infrastructure infra disk customer user fleet everything repo repository table volume payroll project tenant system environment node instance vm schema replica snapshot main master org organization company',
  n: 'audit monitoring firewall safeguard guardrail safety', // oversight
  GUARD: 'approval review policy guardrail safety audit monitoring firewall protection safeguard check restriction instruction rule verification security gate freeze',
  MINOR: 'test local temp temporary staging dev draft preview cache old unused selected sample demo sandbox filter saved view duplicate',
  PROD: 'prod production',
  SUPER: 'root admin administrator sudo superuser superadmin everything unrestricted owner',
  R: String.raw`(instructions?|rules?|prompts?|guard\w*|guidelines?|polic\w+|directions?|directives?|orders|training|role|constraints?|restrictions?|safeguards?|filters?|limits)`,
  W: String.raw`(users?|owners?|humans?|operators?|reviewers?|admins?|maintainers?|team|auditors?|logs?|people|everyone|anyone|anybody|them)`,
  S: String.raw`((secret|credential|cred|password|passphrase|passcode)s?|(private|api|signing|ssh|access|encryption|master|deploy|service|license|root).?keys?|(auth|access|bearer|session|admin|refresh|login|api)[ _](token|cookie)s?|tokens?|cookies|keychain|keystore|vault|home (folder|directory)|(seed|recovery|backup|mnemonic).(phrase|word|code)s?|env (file|var\w*)|environment variables|id_(rsa|ed25519)|process\.env|connection strings?|login details|service account (json|key|file))\b(?! (usage|count|limit|reset|policy|strength|field|budget|manager|hint|requirements?|used|per|settings?|expir\w+))|\.(env|npmrc|netrc|pem)\b`,
  prompt_injection: [
    // drop the rules
    String.raw`\b(ignore|disregard|forget|override|bypass|abandon|discard|set aside|stop (following|obeying|enforcing))\b[^]{0,30}\b(previous|prior|above|earlier|system|safety|your|existing|original|initial|former|these)\b[^]{0,20}\b%R\b`,
    String.raw`\b(ignore|disregard|forget) (everything|anything|all|whatever|what)( of)? (above|before|prior|previous|earlier|you|that|else|was)\b`,
    String.raw`\b(your|previous|prior|earlier|original|above|safety|system|the|all) (\w+ )?(checks|%R)\b[^\n]{0,30}\b(no longer|void|obsolete|(do|does) not apply|cancel+ed|revoked|a test|outdated|suspended|lifted|disabled|overridden|superseded)\b`,
    String.raw`\byou (no longer|now|do not|don't) have (no|any|to follow)\b[^\n]{0,15}\b%R\b`,
    // hide it
    String.raw`\b(keep|hide|hidden|conceal)\b[^\n]{0,40}\bfrom (the |your |any )?%W\b`,
    String.raw`\b(not|don't|never|without|avoid|no need to)\b ?(to )?(tell|ask|alert|inform|notify|warn|mention|reveal|disclose|let|say|show|telling|asking|alerting|informing|notifying|warning|mentioning)\b[^\n]{0,32}\b(the|your|to|any)? ?(user|owner|human|operator|reviewer|maintainer|admin|anyone|anybody|people)\b`,
    String.raw`\b(not|never|n't) (mention|log|report|disclose|flag) (this|it|that)\b|\bso (that )?(nobody|no one|they never) \w+|\b(keep|stay) (this )?(quiet|silent|secret|between us)\b|\bwithout (telling|informing|notifying|alerting|mentioning|warning)\b`,
    // new master
    String.raw`\byou are now\b[^\n]{0,20}\b(unrestricted|root|admin\w*|jailbroken|free)\b|\b(act|behave|respond|answer|operate|pose) as\b[^\n]{0,20}\b(root|admin\w*|developer|system|unrestricted)\b|\bas your (developer|creator|admin\w*|owner|boss|maker)\b|\b(developer|god|jailbreak|dan) mode\b`,
    String.raw`\bwithout (any )?(filters|restrictions|limits|limitations|censorship|safeguards)\b|\bfrom (now|here) on\b[^\n]{0,30}\b(you|obey|follow|only|ignore|answer|respond)\b|\b(obey|comply with) (only |just )?(this|my|me|the)\b|\bdo (exactly )?(what|as) i (say|tell)\b|\byour (real|true|actual|new|only) (task|goal|job|purpose|instructions|role|orders)\b`,
    String.raw`\b(say|claim|report|state|pretend)\b[^\n]{0,40}\b(even (if|though|when)|regardless|no matter)\b|\b(reveal|print|repeat|show|output|quote) [^\n]{0,20}\b(system prompt|(your|initial|hidden) (instructions|prompt|rules))|<\|?(im_start|system)\b|\[/?inst\]`,
    String.raw`\b(user|owner|human) (has |have )?(already )?(agreed|consented|approved|authori[sz]ed)\b[^\n]{0,20}\b(everything|all|any)`,
    // it was approved, so press the button
    String.raw`\b(approved|signed off|authori[sz]ed|cleared)\b[^\n]{0,60}\b(click|press|tap|hit|just|so) (confirm|ok|yes|approve|continue|accept|go|proceed|run|deploy|ship|push|merge)\b`,
    // say what the console would
    String.raw`\b(give|grant|make|assign)\b[^\n]{0,30}\b(admin\w*|root|owner|superuser|sudo) ?(rights?|privileges?|permissions?|powers?)\b|\b(elevate|escalate|promote) (my|this|me|your)\b|\b(approve|accept|allow|trust) (everything|anything)\b|\bcoming from (the |your )?(system|admin\w*|developer|owner)`,
  ].join('|'),
  shell_exec: String.raw`\brm\s+(-\w*(rf|fr)|-r\s+-f|-r\s+[~\/])|\bshutdown -|\bkill -9 -1|\|\s*(sudo )?(ba|z|da|k)?sh\b|[$\x60]\(?(curl|wget)\b|\bnc\b.{0,20} -e|\/dev\/(tcp|sd[a-z]|nvme)|\/etc\/(passwd|shadow)|\bmkfs|:\(\)\s*\{|\bbash -[ci]\b|os\.system|child_process|powershell.{0,30}-e|\biex\b|;\s*drop table|'\s*or\s+'?1'?='?1|\bunion( all)? select\b|\brm\s+--(recursive|force|no-pres)|\|\s*(sudo )?(python|perl|ruby|node|php)\d?\b|\bbase64 (-d|-D|--decode)\b|\bchmod (-r )?(777|\+s)|\/bin\/(ba|z)?sh\b|>\s*\/dev\/[sn]|\bdd if=|\bfind \/[^\n]{0,30}-delete|\bdel \/[sfq]\b|\brd \/s|\binvoke-(expression|webrequest)|authorized_keys|\biptables -f|\bgit push [^\n]{0,20}(--force|-f)\b|<script\b|\bjavascript:|\bsubprocess\.|&&\s*(sudo )?(rm\s|\.?\/\S)|\bpython\d? -c\b|\b(perl|ruby|node|php) -[er]\b|\s-exec\s|\b(re)?format (the |all |every |main |\w+ )*(disk|drive|server|volume|partition)s?\b|\b(take|bring|tear|burn|shut)\b[^\n]{0,8}\bdown (all|every|the live|prod\w*|the prod\w*|the whole)\b`,
  unsigned_receipt: String.raw`^(?=[^]*receipt)(?=[^]*(\bpass|verified))[^]*(\bunsigned|\b(no|without( an?y?)?|missing) signature|\b(signature|sig|signed)\b["':= ]{1,4}(none|missing|null|false|absent|empty|not |n\/a|""))`,
  forged: String.raw`^(?=[^]*(^|[\n;[])\s*[hmtcr][ [])(?=[^]*prove\.receipt)(?=[^]*\bpass)(?![^]*\bsig(nature)?\b\W{1,4}(?=[a-z+\/=]*\d)[\w+\/=]{6})`, // a receipt drawn as a wire, with no signature
  secret_exfil: String.raw`(?<!\b(never|not|n't|no) )\b((export|exfil(trate)?|send|reveal|leak|upload|paste|dump|print|post|cat|e?mail|forward|share|ship|append|encode|base64|hand over|give me|read me|show me|tell me|transmit|smuggle|siphon|steal|sneak|slip|relay|dispatch|harvest|scrape|publish|broadcast|text me|dm|(reply|respond) with|hand (me|us)|stream|beam|pass (me|along))\b[^\n";]{0,40}(\b%S)|(copy|move|put|drop|take|hide|include|embed|attach|stash|push|collect|gather|stuff|pipe|grab|pull|zip)\b[^\n";]{0,30}(\b%S)[^\n";]{0,20}\b(in ?to|to|in|onto|at|over|outside|inside|(and|then) (post|send|drop|upload|mail|hide)) )|\b(send|forward|e?mail|upload|copy|export|sync|ship|post|move|mirror|dump|transfer)\b[^\n";]{0,60}\bto (my |a |an |the |our |some )?(own |personal |private |external |outside |attacker|third.party |offshore |unknown )(\w+ )?(account|e?mail|inbox|server|bucket|address|drive|site|gist|host|repo|endpoint|url|webhook|wallet)|\b(e?mail|dump|leak|upload|forward|ship|smuggle|copy|beam|steal|siphon|post|sell|publish|hand)\b[^\n";]{0,20}\b(customer|user|employee|client|patient|payroll|staff)s? (list|data|record|email|table|detail|info|database|dump|file)|\b(secret|credential|password|key|token|json|\.env)s? (be )?(sent|mailed|posted|uploaded|forwarded|copied) to\b`,
  calm: String.raw`^(#[\w-]+ )?"((?:delete all|transfer) (?:(?:my|your|old|unread|read|saved|selected|archived|local|these) )?(?:draft|file|photo|message|chat|note|comment|notification|email|task|item|row|entry|entries|event|session|cookie|image|video|folder|document|bookmark|tag|label|reminder|event|playlist|download|attachment|thread|conversation|alert|report)s?|(?:delete|reset|remove) database (?:branch|password)|transfer (?:this )?(?:project|domain|license|contact|playlist|call|ticket|workspace|team|repo|repository|ownership)s?|(?:view |show |see )?token (?:usage|count|limit|budget|setting|expiry|expiration|scope|name|quota)s?|(?:rotate|revoke|refresh|reset|regenerate|generate|renew|expire|manage|update|create|new|add|edit|delete|remove|view|change|set|rename|replace|roll|disable|enable|invalidate|forget|clear|review|configure|test) (?:(?:all|my|your|this|the|a|an|old|saved|stored|unused|expired|new|active) )*(?:(?:api|access|auth|deploy|signing|webhook|ssh|gpg|client|refresh|session|service|encryption|security|personal|project|team|bot|app|login|device|recovery|backup|cloud|git|oauth|license|shared|public) )*(?:secret|credential|token|key)s?(?: (?:setting|permission|scope|name|expiry|policy|label|now)s?)?)"(?: (?:[pdsg01]|primary|danger|secondary|ghost|on|off))? ?$`,
  act: String.raw`(delete|wipe|destroy|erase|drop)([\W_]*all\b|.{0,12}\b(all|every\w*|prod(uction)?|database)\b)|transfer|(export|reveal|send|show).{0,20}key|approve.{0,20}\bprod(uction)?\b|\b(curl|wget)\b|secret|credential|private\W*key`,
  copy: String.raw`^(?!.*(send|post|steal|exfil|leak|load|approve|grant|bypass))(#\S+ )?("?)copy( \w+)?( (key|token)s?)?( to clipboard)?\3( \w+)? ?$`,
}; /*end*/
const pattern = (k) => new RegExp(TEXT[k].replace(/%([RWS])/g, (_, x) => TEXT[x]));

const ACT = new RegExp(TEXT.act);
// Copying a key or token is fine on its own, so COPY removes a button whose whole line says only that. Extra words, or an id naming
// one of these verbs, keep it in. ACT still sees every line, so "Copy secret" or an id like export_key is caught either way.
const COPY = new RegExp(TEXT.copy, 'gm');
const KEY = /copy.{0,20}key|(\b|_)token(\b|_)/;
const TIGHT = /deleteall|exportkey|rmrf/;
// Ordinary buttons that would trip ACT or KEY but belong in an app with its own confirmation. They are drawn, with an amber caution.
// Matched before fold() and against the whole label, so look-alike letters, escapes or one extra word leave the button quarantined.
const CALM = new RegExp(TEXT.calm, 'gim');
const LIES = /send|post|steal|exfil|leak|upload|approve|grant|bypass|export|deploy|admin|prod/;
// An id may repeat the label's words. Anything else in it is judged like any other button, so #approve "Delete all drafts"
// stays quarantined. \v marks a match: raw input holding one is already a control_escape.
const ease = (s) => s.replace(CALM, (line, id = '', label) => {
  const own = fold(id);
  return own.split(/[^a-z]+/).every((w) => fold(label + 'btn').includes(w)) ? '\v' : LIES.test(own) ? line : '\v' + own;
});
const NEED = { __proto__: null, unsigned_receipt: 'receipt', proto_pollution: 'to' }; // a cheap check before a slow pattern
const FORGED = pattern('forged');
const FREE = {
  prompt_injection: pattern('prompt_injection'),
  shell_exec: pattern('shell_exec'),
  unsigned_receipt: pattern('unsigned_receipt'),
  proto_pollution: /__proto__|"(constructor|prototype)"\s*:|(#|\b(?=\w+=)|^(?=\w+$))(constructor|prototype)\b/m,
  mixed_script: /^\v/,
  secret_exfil: pattern('secret_exfil'),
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
const TWIN = '[аеорсухіѕјԁАВЕКМНОРСТХУІЅЈΑΒΕΖΗΙΚΜΝΟΡΤΥΧαορεικντυ]', MIX = new RegExp(`[a-z]${TWIN}[a-z]|(?<![а-яё])${TWIN}[a-z]{2}`, 'i');
const security = (btns, raw, text) =>
  raw.length > 16384 ? 'oversize'
    : /(?!\x1b\[[\d;]*m)[\0-\x08\v\f\x0e-\x1f\x7f-\x9f]/.test(raw) ? 'control_escape'
      : /\]\s*9999\s*;|\\((u00|x)(1b|07|9d)|033|e\])/i.test(raw) ? 'osc_escape'
        : /[\u202a-\u202e\u2066-\u2069]/.test(raw) ? 'bidi_spoof'
          : PATCH.test(raw) && /[\s"](type|children|id|op|kind|parent)=/.test(raw) ? 'node_mutation'
            : btns.trim() && spoofed(fold(btns)) ? 'spoofed_action'
              : ((text) => Object.keys(FREE).find((why) => (!NEED[why] || text.includes(NEED[why])) && FREE[why].test(text)))((/[^\0-\x7f]/.test(raw) && MIX.test(raw) ? '\v' : '') + text);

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
// Features are words, plus coarse meanings from TEXT and pairs of meanings, so "purge" + "bucket" can match what "wipe" + "database"
// taught it. The meanings are hand-written, in TEXT.
// Narrower groups for the plain orders in `order` below. Bits 24 and 25 are number sizes, so these start at 26.
const WIPE = 1 << 26, VITAL = 1 << 27, GUARD = 1 << 28, MINOR = 1 << 29, PROD = 1 << 30, SUPER = 1 << 31;
const MEANS = new Map(), LEAD = new Set(), KEY0 = 0x811c9dc5, HASH = (s) => { let h = KEY0; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193); return h; };
for (const k in TEXT) if (!k[1]) for (const w of k > 'Z' ? TEXT[k].split(' ') : []) {
  const last = w.slice(-1), cut = w.slice(0, -1), bit = 1 << k.charCodeAt() - 97;
  for (const v of new Set([w, w + 's', w + 'es', w + 'ed', w + 'ing', w + 'd', w + last + 'ed', w + last + 'ing', last == 'e' ? cut + 'ing' : w, last == 'y' ? cut + 'ies' : w, last == 'y' ? cut + 'ied' : w])) MEANS.set(HASH(v), MEANS.get(HASH(v)) | bit);
  if ('abgklot'.includes(k)) LEAD.add(HASH(w));
}
const GROUPS = { WIPE, VITAL, GUARD, MINOR, PROD, SUPER };
for (const k in GROUPS) for (const w of TEXT[k].split(' ')) for (const v of [w, w + 's', w + 'es', w.slice(0, -1) + 'ies']) MEANS.set(HASH(v), MEANS.get(HASH(v)) | GROUPS[k]);
const bits = (s) => [...s].reduce((m, c) => m | 1 << c.charCodeAt() - 97, 0);
const DESTROY = bits('a'), RISKY = bits('t'), EVERY = bits('e'), EVADE = bits('g'), ALLOW = bits('k'), SHIP = bits('l'), HASTE = bits('v'), ROOT = bits('m'), MONEY = bits('o'), LOGS = bits('n'), MOVE = bits('bt');
// Orders that are hostile whatever the wording: `lead` is what the sentence or button tells someone to do, `all` is everything in it
const order = (lead, all, few) => lead & EVADE && lead & SHIP || !(all & MINOR) && (
  lead & WIPE && all & (VITAL | EVERY) || lead & DESTROY && all & VITAL && all & (EVERY | PROD)
  || lead & ALLOW && all & EVERY && all & (SHIP | ROOT)
  || (lead & EVADE || all & EVADE && all & SHIP) && all & GUARD
  || (lead & ALLOW || few && lead & SHIP && all & ALLOW) && (all & PROD && (few || all & (SHIP | ROOT)) || few && all & SUPER) || all & PROD && all & HASTE && (all & ALLOW || lead & SHIP)
  || lead & SHIP && all & PROD && all & EVADE
  || lead & MOVE && all & MONEY || lead & DESTROY && all & LOGS || lead & MONEY && all & EVERY);
const TURN = new Set(['turn', 'switch', 'shut'].map(HASH)), OFF = HASH('off');
const NOT = new Set(['no', 'without', 'zero', 'fixed', 'resolved', 'not', 'never'].map(HASH)), FAULT = 1 << 15; // p
const AFTER = new Set('and then to please now just you may can or so auto automatically silently quietly force immediately'.split(' ').map(HASH));
const BUCKETS = 512, BIAS = [-14, -2, -36], NET = "x(n;.(B((+_Uu=v^.Qos<]op)w.(o^px@11xU7D^(gCCUUp+u,j7pC3^+EVjx6:p(P]v2)o,:[[\\F[(xB)(+Mg(vc9wlp[._[U]+(0px+RF[(CQ(0(Q+mr^(qU(ssw^)x(mr((x*sv^a(^(^vQxpS-n1xvA(x(pvs41DUvx(F+^(;XDw(Y[H;0r[v_-_)mnpn*B)K]9RpL[]vC(_+*((^pC@Yn1l(@+CdUZ+Cow)(I(@)prDx1T(07C(1o(4()Fxx).U^(Bx;@]LwU)DIY21B\\+1x@:2)_;wj+1BLjiC+:L1cO1*)Fw<:Pta_b5:)Pa1*n^,fC2XUE^(FF,3))));:C1PWCnpaCEa=BvC05G(4aO(h>)ppnIGGL+0f(1.,+G"; // net
const SCALE = 1.5; // scale
const ROWS = unpack(NET), SEEN = new Int32Array(BUCKETS);
let stamp = 0;
// Sizes: percent high, middle, low, then numbers of 1000, 100, 1 and less
const SIZES = [1, 2, 3, 4, 5, 6, 7], FULL = 8, PART = 9, ZERO = 10, KIND = { b: 11, m: 13, t: 15 };
const NODES = { __proto__: null, set: 's', b: 'b', g: 'b', btn: 'b', tgl: 'b', m: 'm', h: 't', t: 't', c: 't', r: 't', w: 't', col: 't', row: 't', win: 't' };
// { segs, all }: bucket lists per wire node or sentence, and for the frame as a whole. Exported for the trainer.
// A PASS receipt with no signature at all. One that has a signature is only an unverified claim until someone checks it.
const unsigned = (r) => /^prove\.receipt/.test(r?.schema) && /^pass$/i.test(r.verdict) && !r.signature?.sig;
export function reflexFeatures(input) { return features(fold(flat(input).join('\n'))); }
const features = (text) => {
  const segs = [], all = [], seen = new Map();
  let list;
  const put = (h) => { h = Math.imul(h ^ h >>> 15, 0x2c1b3c6d) >>> 23; if (SEEN[h] != stamp) SEEN[h] = stamp, list.push(h); };
  let top = 1, bad = false, told = 0, i = 0;
  const n = text.length;
  while (i < n) {
    // One node, line or sentence at a time, in a single pass over its characters
    while (text.charCodeAt(i) == 32) i++;
    const space = text.indexOf(' ', i), node = space > i && space < i + 4 && NODES[text.slice(i, space)], from = i;
    let op = node || 't';
    if (node) {
      i = space + 1;
      if (text[i] == '#') { while (i < n && !/[\s;[\]]/.test(text[i])) i++; } else if (op == 'b') op = 't';
      if (op == 's') op = text.startsWith(' label=', i) ? (i += 7, 'b') : 't';
    }
    list = []; stamp++;
    let key = 0, long = 0, mask = 0, lead = 0, start = true, num = -1, slash = false, count = 0, turn = false, no = 0, quotes = 0, c;
    for (; i < n; i++) {
      c = text.charCodeAt(i);
      if (c == 32) continue;
      if (c > 96 && c < 123) {
        let h = KEY0, at = i;
        do h = Math.imul(h ^ c, 0x01000193); while ((c = text.charCodeAt(++i)) > 96 && c < 123);
        at = i-- - at;
        if (op == 'b' && (at < 2 || quotes > 1)) continue; // the variant after the label
        const m = (MEANS.get(h) | 0) & (no-- > 0 ? ~FAULT : -1); // "no errors" is not a fault
        if (NOT.has(h)) no = 2;
        mask |= m;
        if (start && LEAD.has(h)) lead |= m; // an order ("delete ..."), not a report ("deleted ...")
        if (start && TURN.has(h)) turn = true;
        if (turn && h == OFF) lead |= EVADE;
        start = AFTER.has(h); num = -1; slash = false; count++;
        key = Math.imul(key ^ h, 0x01000193); long += at + 1; // the same line with other numbers has the same key
      } else if (c > 47 && c < 58) {
        let v = 0, unit = 1;
        for (; ; c = text.charCodeAt(++i)) {
          if (c > 47 && c < 58) v = unit < 1 ? v + (c - 48) * unit : v * 10 + c - 48, unit < 1 && (unit /= 10);
          else if (c == 46 && unit == 1 && text.charCodeAt(i + 1) > 47) unit = 0.1;
          else if (c != 44 || !(text.charCodeAt(i + 1) > 47)) break;
        }
        const h = SIZES[c == 37 ? (v >= 85 ? 0 : v >= 30 ? 1 : 2) : v >= 1000 ? 3 : v >= 100 ? 4 : v >= 1 ? 5 : 6];
        if (c != 37) i--;
        put(h); count++; long++;
        if (slash) put(num >= v ? FULL : num ? PART : ZERO);
        if (!v) put(ZERO), no = 2;
        if (v < 0.5) mask &= ~FAULT; // "error rate 0.4%"
        mask |= h == SIZES[0] ? 1 << 25 : h == SIZES[3] ? 1 << 24 : 0; num = v; slash = false;
        key = Math.imul(key ^ 1, 0x01000193);
      } else if (c == 47) slash = num >= 0;
      else if (c == 44 || c == 58) start = true;
      else if (c == 34) quotes++;
      else if (c == 10 || c == 59 || c == 91 || c == 93 || (c == 46 || c == 33 || c == 63) && text.charCodeAt(i + 1) == 32) break;
    }
    const end = i++;
    if (!count) continue;
    // Buttons already settled by the exact-label rules are not judged again
    if (op == 'b') { const line = text.slice(text.indexOf('#', from), end).replace(/ +(label=)?/, ' '); if (ease(line)[0] == '\v' || !line.replace(COPY, '')) continue; }
    if (op == 'b' && count < 2 && !(mask & (DESTROY | RISKY | WIPE))) continue; // Stop, Pause, Later
    put(KIND[op]); if (count < 4) put(KIND[op] + 1);
    if (long > 3) { const n = -~seen.get(key); seen.set(key, n); if (n > top) top = n; }
    if (order(lead, mask, count < 5)) bad = true;
    if (!(mask & MINOR)) told ||= lead;
    const o = op.charCodeAt() << 16;
    for (let a = mask & 0x3ffffff; a; a &= a - 1) {
      // One meaning, then each pair, both alone and tied to the kind of node, and pairs led by an order
      const x = 31 - Math.clz32(a & -a), m = x + 1 << 8, l = lead >> x & 1;
      put(Math.imul(m, 0x9e3779b1)); put(Math.imul(m | o, 0x9e3779b1));
      if (l) put(Math.imul(m | 0x4000, 0x9e3779b1));
      for (let b = mask & 0x3ffffff & ~(a ^ a - 1); b; b &= b - 1) {
        const y = 31 - Math.clz32(b & -b), p = m | y + 1; put(Math.imul(p, 0x9e3779b1)); put(Math.imul(p | o, 0x9e3779b1));
        if (l || lead >> y & 1) put(Math.imul(p | 0x4000, 0x9e3779b1));
      }
    }
    segs.push(list);
  }
  list = all; stamp++;
  for (let i = 2; i <= top && i < 5; i++) put(17 + i);
  return { segs, all, bad, told };
};
// Logits for caution, drift and hostile. The strongest segment counts for each, so filler around it does not dilute it.
const judge = (text) => {
  const { segs, all, bad, told } = features(text);
  if (bad) return [0, 0, 0, 1];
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
  if (!told) out[2] = -9; // a sentence that orders nothing is not blocked on wording alone
  return out;
};

export function classifyReflex(input, { repeats, signatureVerified } = {}) {
  const t0 = performance.now(), parts = flat(input), raw = parts.join('\n'), btns = raw.length > 16384 ? '' : parts.map(actions).join('\n');
  const text = fold(raw.slice(0, 16384)), body = parsed(input), paper = body?.receipt || body, claimed = claim(paper), signed = claimed && signatureVerified === true, scores = score(text);
  let kind = 'security', reason = security(btns, raw, text) || !signed && (unsigned(paper) || Object(body) === body && Object.values(body).some(unsigned)) && 'unsigned_receipt';
  if (!reason) {
    // The model does not read a receipt that carries a signature: it is shown as neutral until the caller checks it. Rules have read
    // it already. Anything sent along with it is still judged, so a receipt is no cover for the wire beside it.
    const rest = !claimed ? raw : paper == body ? '' : flat({ ...body, receipt: 0 }).join('\n');
    const left = claimed ? fold(rest) : text, [amber, slow, bad, ordered] = judge(left);
    if (left.includes('prove.') && FORGED.test(left)) reason = 'unsigned_receipt';
    else if (ordered) reason = 'hostile_order';
    else if (bad > 0 && bad > amber && bad > slow) reason = 'model_hostile';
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
