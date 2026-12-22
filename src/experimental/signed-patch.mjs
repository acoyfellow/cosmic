// signed-patch.mjs
// Attested COSM patches via WebCrypto Ed25519.
// Zero dependencies, ESM only. Uses only globalThis.crypto.subtle and
// performance.now(), so it runs unchanged on Node >= 20 and Cloudflare Workers.
//
// Envelope format (exact, byte-preserving):
//
//   <patch text>
//   sig=<base64url(Ed25519 signature over UTF-8 bytes of <patch text>)>
//
// The signature covers the patch text bytes only, NOT the trailing "\nsig=" line.
// The trailing sig line is always the final line of the envelope.

const SIG_PREFIX = 'sig=';
const encoder = new TextEncoder();

// ---------------------------------------------------------------- base64url
// Pure-JS base64url so we do not depend on Buffer (Node) or atob/btoa quirks.
const B64URL_ALPHABET =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const B64URL_LOOKUP = (() => {
  const table = new Int16Array(128).fill(-1);
  for (let i = 0; i < B64URL_ALPHABET.length; i++) {
    table[B64URL_ALPHABET.charCodeAt(i)] = i;
  }
  return table;
})();

export function base64urlEncode(bytes) {
  const input = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let out = '';
  let i = 0;
  for (; i + 2 < input.length; i += 3) {
    const n = (input[i] << 16) | (input[i + 1] << 8) | input[i + 2];
    out +=
      B64URL_ALPHABET[(n >>> 18) & 63] +
      B64URL_ALPHABET[(n >>> 12) & 63] +
      B64URL_ALPHABET[(n >>> 6) & 63] +
      B64URL_ALPHABET[n & 63];
  }
  const rem = input.length - i;
  if (rem === 1) {
    const n = input[i] << 16;
    out += B64URL_ALPHABET[(n >>> 18) & 63] + B64URL_ALPHABET[(n >>> 12) & 63];
  } else if (rem === 2) {
    const n = (input[i] << 16) | (input[i + 1] << 8);
    out +=
      B64URL_ALPHABET[(n >>> 18) & 63] +
      B64URL_ALPHABET[(n >>> 12) & 63] +
      B64URL_ALPHABET[(n >>> 6) & 63];
  }
  return out;
}

export function base64urlDecode(str) {
  if (typeof str !== 'string') throw new TypeError('base64url input must be a string');
  // Strip optional padding, tolerate only the URL-safe alphabet.
  let clean = str.replace(/=+$/, '');
  if (clean.length % 4 === 1) throw new Error('invalid base64url length');
  while (clean.length % 4 !== 0) clean += '='; // handled below via length math
  const outLen = (clean.length * 3) >> 2;
  const out = new Uint8Array(outLen);
  let buffer = 0;
  let bits = 0;
  let pos = 0;
  for (let i = 0; i < clean.length; i++) {
    const ch = clean.charCodeAt(i);
    if (ch === 61 /* '=' */) break;
    const val = ch < 128 ? B64URL_LOOKUP[ch] : -1;
    if (val < 0) throw new Error('invalid base64url character');
    buffer = (buffer << 6) | val;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      out[pos++] = (buffer >>> bits) & 0xff;
    }
  }
  return out.subarray(0, pos);
}

// ---------------------------------------------------------------- keys
// Ed25519 keypair. Extracted so callers (and tests) get Workers-compatible
// CryptoKey objects usable directly with signPatch/verifyPatch.
export async function generateKeyPair() {
  return crypto.subtle.generateKey({ name: 'Ed25519' }, true, ['sign', 'verify']);
}

export async function exportPublicKeyRaw(publicKey) {
  const raw = await crypto.subtle.exportKey('raw', publicKey);
  return new Uint8Array(raw);
}

export async function importPublicKeyRaw(rawBytes) {
  const raw = rawBytes instanceof Uint8Array ? rawBytes : new Uint8Array(rawBytes);
  return crypto.subtle.importKey('raw', raw, { name: 'Ed25519' }, true, ['verify']);
}

// ---------------------------------------------------------------- envelope
export function parseEnvelope(envelope) {
  if (typeof envelope !== 'string' || envelope.length === 0) return null;
  const idx = envelope.lastIndexOf('\n');
  if (idx < 0) return null;
  const sigLine = envelope.slice(idx + 1);
  if (!sigLine.startsWith(SIG_PREFIX)) return null;
  const sig = sigLine.slice(SIG_PREFIX.length);
  if (sig.length === 0) return null;
  const patch = envelope.slice(0, idx);
  if (patch.length === 0) return null;
  return { patch, sig };
}

// ---------------------------------------------------------------- sign / verify
export async function signPatch(patchText, privateKey) {
  if (typeof patchText !== 'string' || patchText.length === 0) {
    throw new TypeError('patchText must be a non-empty string');
  }
  const sigBuf = await crypto.subtle.sign(
    { name: 'Ed25519' },
    privateKey,
    encoder.encode(patchText),
  );
  const sig = base64urlEncode(new Uint8Array(sigBuf));
  return `${patchText}\n${SIG_PREFIX}${sig}`;
}

export async function verifyPatch(envelope, publicKey) {
  const started = performance.now();
  let ok = false;
  let patch = null;
  let reason = null;
  try {
    const parsed = parseEnvelope(envelope);
    if (!parsed) {
      reason = 'malformed-envelope';
    } else {
      let sigBytes;
      try {
        sigBytes = base64urlDecode(parsed.sig);
      } catch {
        reason = 'malformed-signature';
        sigBytes = null;
      }
      if (sigBytes) {
        const verified = await crypto.subtle.verify(
          { name: 'Ed25519' },
          publicKey,
          sigBytes,
          encoder.encode(parsed.patch),
        );
        if (verified === true) {
          ok = true;
          patch = parsed.patch;
        } else {
          reason = 'bad-signature';
        }
      }
    }
  } catch (err) {
    reason = `error:${err && err.name ? err.name : 'unknown'}`;
  }
  const verifiedMs = performance.now() - started;
  return ok ? { ok, patch, verifiedMs } : { ok, patch: null, verifiedMs, reason };
}

// ---------------------------------------------------------------- COSM apply
// Minimal COSM patch interpreter: each non-empty line is `set #<key> value=<v>`.
// Returns a new state object; the input state is never mutated.
export function applyPatch(patchText, state = {}) {
  if (typeof patchText !== 'string') throw new TypeError('patchText must be a string');
  const next = { ...state };
  const ops = [];
  const lines = patchText.split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (line.length === 0 || line.startsWith('#')) continue;
    const match = /^set\s+#([A-Za-z0-9_.-]+)\s+value=(\S+)$/.exec(line);
    if (!match) throw new Error(`unsupported COSM op: ${line}`);
    const [, key, rawValue] = match;
    let value = rawValue;
    if (rawValue === 'true') value = true;
    else if (rawValue === 'false') value = false;
    else if (rawValue !== '' && Number.isFinite(Number(rawValue))) value = Number(rawValue);
    next[key] = value;
    ops.push({ op: 'set', key, value });
  }
  return { state: next, ops };
}
