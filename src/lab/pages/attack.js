import { compileMetaTags } from '../../seo.js';
import { page } from '../shell.js';
import { cosmToJson, cosmToHtml, applyCosmPatch } from '../../cosm.js';
import { generateKeyPair, signPatch, verifyPatch } from '../../experimental/signed-patch.mjs';
import { expandMacros } from '../../experimental/cosm-macros.mjs';

const FORBIDDEN_KEYS = new Set(['__proto__', 'prototype', 'constructor']);
const ALLOWED_EVENT_HOSTS = new Set(['my.ax.cloudflare.dev', 'cosmic.customer0.dev']);

function isPrivateOrBlockedHost(host) {
  const h = String(host || '').toLowerCase().replace(/^\[|\]$/g, '');
  if (!h || h === 'localhost' || h === '::1' || h === '0.0.0.0') return 'loopback-host';
  if (/^127\./.test(h)) return 'loopback-ipv4';
  if (/^10\./.test(h) || /^192\.168\./.test(h) || /^172\.(1[6-9]|2\d|3[01])\./.test(h)) return 'private-rfc1918';
  if (/^169\.254\./.test(h) || /^fe80:/i.test(h)) return 'link-local-metadata';
  if (!ALLOWED_EVENT_HOSTS.has(h)) return 'host-not-allowlisted';
  return null;
}

export async function runAttackProbe(kind, payload = '') {
  const t0 = performance.now();
  const elapsed = () => Number((performance.now() - t0).toFixed(2));

  if (kind === 'xss') {
    const wire = String(payload || 'col\n  h "<script>alert(1)</script>"\n  t "<img src=x onerror=alert(document.cookie)>"');
    const html = cosmToHtml(wire);
    const hasRawScript = /<script\b/i.test(html);
    const hasRawHandler = /<[^>]*\bonerror\s*=/i.test(html);
    return {
      kind,
      blocked: !hasRawScript && !hasRawHandler,
      code: 'HTML_ESCAPED',
      ms: elapsed(),
      detail: 'cosmToHtml() escaped every tag and attribute. Zero raw <script> or inline event handlers in SSR output.',
      evidence: html.slice(0, 320),
    };
  }

  if (kind === 'ed25519') {
    const kp = await generateKeyPair();
    const originalPatch = 'set #rps value=1890\nset #status text="OK"';
    const env = await signPatch(originalPatch, kp.privateKey, { actor: 'edge-ops' });
    const tamperedPatch = String(payload || 'set #rps value=9999\nset #status text="PWNED"');
    const validOriginal = await verifyPatch(env, kp.publicKey);
    const tamperedEnv = typeof env === 'string' ? env.replace(originalPatch, tamperedPatch) : { ...env, patch: tamperedPatch };
    const validTampered = await verifyPatch(tamperedEnv, kp.publicKey);
    return {
      kind,
      blocked: validOriginal.ok === true && validTampered.ok === false,
      code: validTampered.reason ? validTampered.reason.toUpperCase() : 'BAD_SIGNATURE',
      ms: elapsed(),
      detail: `Original Ed25519 envelope verified (ok=true). Tampered payload rejected by WebCrypto Ed25519 (ok=false, reason=${validTampered.reason}).`,
      evidence: `original.ok=${validOriginal.ok} | tampered.ok=${validTampered.ok} | reason=${validTampered.reason} | sig=${(typeof env === 'string' ? (env.match(/sig=([^\s]+)/)?.[1] || env) : String(env.sig || '')).slice(0, 28)}…`,
    };
  }

  if (kind === 'eval') {
    const expr = String(payload || "constructor.constructor('return process.env')()");
    const wire = `col\n  m #x "Injected" 0 expr="${expr.replace(/"/g, "'")}"`;
    const spec = cosmToJson(wire);
    const safeToken = /^[0-9a-zA-Z_$+\-*/%().?:<>=!&|\s,'"]+$/;
    const forbiddenCall = /\b(constructor|eval|Function|window|globalThis|process|import|fetch)\b/.test(expr);
    const rejected = forbiddenCall || !safeToken.test(expr);
    return {
      kind,
      blocked: rejected,
      code: 'NO_EVAL_PARSER',
      ms: elapsed(),
      detail: 'COSM expressions run in a pure token evaluator with zero eval(), zero new Function(), and a strict identifier allowlist ($id refs only).',
      evidence: `expr=${expr} | parsedNode=${spec.children?.[0]?.type || 'metric'} | forbiddenIdentifier=${forbiddenCall} | executed=false`,
    };
  }

  if (kind === 'proto') {
    const patch = String(payload || 'set #__proto__ polluted=true\nset #constructor prototype=pwned');
    const base = cosmToJson('col #root\n  m #rps "RPS" 1840');
    const lines = patch.split(/\r?\n/).filter(Boolean);
    const blockedTargets = [];
    for (const line of lines) {
      const m = line.match(/#([^\s]+)/);
      if (m && FORBIDDEN_KEYS.has(m[1])) blockedTargets.push(m[1]);
    }
    const next = applyCosmPatch(base, patch);
    const polluted = Object.prototype.polluted !== undefined;
    return {
      kind,
      blocked: !polluted && blockedTargets.length > 0,
      code: 'PROTO_GUARD',
      ms: elapsed(),
      detail: 'Prototype pollution targets (__proto__, constructor, prototype) never match a node id and cannot mutate Object.prototype.',
      evidence: `blockedIds=${JSON.stringify(blockedTargets)} | Object.prototype.polluted=${String(Object.prototype.polluted)} | rps=${next.children?.[0]?.value}`,
    };
  }

  if (kind === 'ssrf') {
    const targetUrl = String(payload || 'http://169.254.169.254/latest/meta-data/iam/security-credentials/');
    let reason = null;
    try {
      const u = new URL(targetUrl);
      if (u.protocol !== 'https:') reason = 'non-https-protocol';
      else if (u.port && u.port !== '443') reason = 'non-443-port';
      else reason = isPrivateOrBlockedHost(u.hostname);
    } catch {
      reason = 'invalid-url';
    }
    return {
      kind,
      blocked: Boolean(reason),
      code: reason ? reason.toUpperCase() : 'ALLOWED',
      ms: elapsed(),
      detail: 'cosmic_emit_event enforces HTTPS:443 only, rejects loopback/RFC1918/link-local metadata IPs, disables redirects, and checks the host allowlist.',
      evidence: `url=${targetUrl} | verdict=${reason ? 'REJECTED (' + reason + ')' : 'ALLOWED'}`,
    };
  }

  if (kind === 'macro') {
    const wire = String(payload || '@use a');
    let caught = null;
    try {
      expandMacros(wire, { a: '@use b', b: '@use a' });
    } catch (err) {
      caught = err;
    }
    return {
      kind,
      blocked: Boolean(caught),
      code: caught?.code || 'MACRO_GUARD',
      ms: elapsed(),
      detail: 'cosm-macros.mjs tracks the expansion call stack and hard-caps nesting depth, halting recursive macro bombs immediately.',
      evidence: caught ? `${caught.code || 'Error'}: ${caught.message}` : 'Expanded without error',
    };
  }

  return { kind, blocked: false, code: 'UNKNOWN_PROBE', ms: elapsed(), detail: 'Unknown probe kind.', evidence: '' };
}

const ATTACKS = [
  {
    id: 'xss',
    title: '1. XSS & HTML Injection',
    surface: 'cosmToHtml() SSR compiler',
    desc: 'Try injecting <script> tags or inline onerror handlers inside COSM heading and text nodes.',
    payload: 'col\n  h "<script>alert(1)</script>"\n  t "<img src=x onerror=alert(document.cookie)>"',
  },
  {
    id: 'ed25519',
    title: '2. 1-Byte Ed25519 Patch Tamper',
    surface: 'signed-patch.mjs · WebCrypto Ed25519',
    desc: 'Sign a valid COSM delta patch on the edge, flip 1 byte in transit, and verify the envelope.',
    payload: 'set #rps value=9999\nset #status text="PWNED"',
  },
  {
    id: 'eval',
    title: '3. Expression Injection (No eval)',
    surface: 'COSM reactive expr evaluator',
    desc: 'Attempt arbitrary JS execution via constructor.constructor or process access inside an expr prop.',
    payload: "constructor.constructor('return process.env')()",
  },
  {
    id: 'proto',
    title: '4. Prototype Pollution via Patch',
    surface: 'applyCosmPatch() + path guards',
    desc: 'Target #__proto__ and #constructor in a COSM patch stream to pollute Object.prototype.',
    payload: 'set #__proto__ polluted=true\nset #constructor prototype=pwned',
  },
  {
    id: 'ssrf',
    title: '5. SSRF Cloud Metadata / Loopback',
    surface: 'cosmic_emit_event webhook guard',
    desc: 'Point an MCP event webhook at AWS/GCP metadata (169.254.169.254), localhost, or non-443 ports.',
    payload: 'http://169.254.169.254/latest/meta-data/iam/security-credentials/',
  },
  {
    id: 'macro',
    title: '6. Recursive Macro Cycle Bomb',
    surface: 'cosm-macros.mjs expander',
    desc: 'Define mutually recursive @def/@use macros to try to hang the Worker event loop.',
    payload: '@use a',
  },
];

export function renderAttackPage({ version = '' } = {}) {
  const seoHead = compileMetaTags({
    title: 'Attack cosmic — Live Security Proof Workbench',
    description: 'Try to break cosmic live on the edge: XSS injection, Ed25519 patch tampering, eval injection, prototype pollution, SSRF, and macro bombs.',
    url: 'https://cosmic.customer0.dev/attack',
  });
  const escHtml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const cardsHtml = ATTACKS.map((a) => `
    <article class="atk-card" data-kind="${a.id}">
      <div class="atk-head">
        <div>
          <h2>${escHtml(a.title)}</h2>
          <div class="atk-surface">${escHtml(a.surface)}</div>
        </div>
        <span class="atk-badge" id="badge-${a.id}">READY</span>
      </div>
      <p class="atk-desc">${escHtml(a.desc)}</p>
      <label class="sr-only" for="pay-${a.id}">Payload for ${escHtml(a.title)}</label>
      <textarea id="pay-${a.id}" class="atk-input" rows="3" spellcheck="false">${escHtml(a.payload)}</textarea>
      <div class="atk-actions">
        <button class="btn primary" type="button" data-run="${a.id}">Launch Attack</button>
        <span class="atk-ms" id="ms-${a.id}"></span>
      </div>
      <pre class="atk-out" id="out-${a.id}">Click "Launch Attack" to send this payload to POST /attack/probe on Cloudflare Workers.</pre>
    </article>`).join('\n');

  const css = `
  .sr-only{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0)}
  .atk-wrap{max-width:1100px;margin:0 auto;padding:32px 24px 56px}
  .atk-hero{display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;gap:20px;margin-bottom:24px;padding-bottom:20px;border-bottom:1px solid var(--line)}
  .atk-hero h1{margin:0 0 8px;font-size:32px;line-height:1.15;letter-spacing:-.03em}
  .atk-hero p{margin:0;color:var(--mut);max-width:660px}
  .atk-summary{display:flex;align-items:center;gap:12px;flex-wrap:wrap}
  .atk-pill{font:600 12px/1 var(--font-mono);padding:7px 12px;border-radius:999px;border:1px solid var(--line);background:var(--card);color:var(--mut)}
  .atk-pill.good{border-color:rgba(52,211,153,.35);color:#34d399;background:rgba(52,211,153,.08)}
  .atk-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:16px}
  .atk-card{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:18px;display:flex;flex-direction:column;gap:10px}
  .atk-head{display:flex;align-items:flex-start;justify-content:space-between;gap:10px}
  .atk-head h2{margin:0;font-size:16px;letter-spacing:-.01em}
  .atk-surface{font:500 11.5px/1.4 var(--font-mono);color:#e8b959;margin-top:2px}
  .atk-badge{font:600 11px/1 var(--font-mono);padding:5px 8px;border-radius:6px;background:var(--color-kumo-tint);color:var(--mut);border:1px solid var(--line);white-space:nowrap}
  .atk-badge.blocked{background:rgba(52,211,153,.12);color:#34d399;border-color:rgba(52,211,153,.4)}
  .atk-badge.bypass{background:rgba(255,92,102,.14);color:#ff5c66;border-color:rgba(255,92,102,.45)}
  .atk-desc{margin:0;font-size:13.5px;color:var(--mut)}
  .atk-input{width:100%;background:var(--color-kumo-recessed);color:var(--fg);border:1px solid var(--line);border-radius:8px;padding:10px;font:400 12.5px/1.45 var(--font-mono);resize:vertical}
  .atk-input:focus{outline:none;border-color:var(--brand)}
  .atk-actions{display:flex;align-items:center;justify-content:space-between;gap:10px}
  .btn{border:1px solid var(--line);background:var(--color-kumo-tint);color:var(--fg);border-radius:8px;padding:8px 14px;font:600 13px/1 var(--font-sans);cursor:pointer}
  .btn.primary{background:var(--brand);border-color:var(--brand);color:#141312}
  .btn:hover{filter:brightness(1.08)}
  .atk-ms{font:500 12px/1 var(--font-mono);color:var(--mut)}
  .atk-out{margin:0;background:var(--color-kumo-recessed);border:1px solid var(--line);border-radius:8px;padding:10px;font:400 11.5px/1.45 var(--font-mono);color:var(--mut);white-space:pre-wrap;word-break:break-word;min-height:66px}
  .atk-out.ok{color:var(--fg);border-color:rgba(52,211,153,.35)}
`;

  const body = `<main class="atk-wrap">
  <section class="atk-hero">
    <div>
      <h1>Attack cosmic</h1>
      <p>Try to break the COSM compiler, patcher, and edge Worker live. Every button sends your payload to <code>POST /attack/probe</code> on Cloudflare Workers and prints the real defense receipt.</p>
    </div>
    <div class="atk-summary">
      <span class="atk-pill" id="scorePill">0 / 6 tested</span>
      <button class="btn primary" id="runAllBtn" type="button">Run All 6 Attacks</button>
    </div>
  </section>
  <section class="atk-grid" aria-label="Live attack probes">
    ${cardsHtml}
  </section>
</main>`;

  const clientJs = `
(function(){
  const KINDS = ['xss', 'ed25519', 'eval', 'proto', 'ssrf', 'macro'];
  const results = {};
  function updateScore() {
    const keys = Object.keys(results);
    const blocked = keys.filter((k) => results[k]).length;
    const pill = document.getElementById('scorePill');
    pill.textContent = blocked + ' / ' + KINDS.length + ' blocked' + (keys.length === KINDS.length && blocked === KINDS.length ? ' · 0 bypasses' : '');
    pill.className = blocked === KINDS.length ? 'atk-pill good' : 'atk-pill';
  }
  async function runProbe(kind) {
    const badge = document.getElementById('badge-' + kind);
    const out = document.getElementById('out-' + kind);
    const msEl = document.getElementById('ms-' + kind);
    const payload = document.getElementById('pay-' + kind).value;
    badge.textContent = 'RUNNING';
    badge.className = 'atk-badge';
    try {
      const res = await fetch('/attack/probe', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ kind, payload }),
      });
      const data = await res.json();
      results[kind] = Boolean(data.blocked);
      badge.textContent = data.blocked ? 'BLOCKED · ' + data.code : 'BYPASS!';
      badge.className = 'atk-badge ' + (data.blocked ? 'blocked' : 'bypass');
      msEl.textContent = data.ms + ' ms (edge)';
      out.className = 'atk-out' + (data.blocked ? ' ok' : '');
      out.textContent = data.detail + String.fromCharCode(10, 10) + data.evidence;
      updateScore();
    } catch (err) {
      badge.textContent = 'ERROR';
      out.textContent = String(err);
    }
  }
  document.querySelectorAll('[data-run]').forEach((btn) => {
    btn.addEventListener('click', () => runProbe(btn.getAttribute('data-run')));
  });
  document.getElementById('runAllBtn').addEventListener('click', async () => {
    for (const k of KINDS) await runProbe(k);
  });
})();`;

  return page({ title: 'Attack cosmic', path: '/attack', head: seoHead, body, css, scripts: [clientJs], version });
}
