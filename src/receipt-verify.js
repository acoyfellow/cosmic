// Checks the Ed25519 signature on a prove.receipt.v1 receipt against pinned public keys (github.com/acoyfellow/prove, SPEC.md sections 2 and 3).
// Resolves to the key id when the signature is good, otherwise null. cosm-reflex.js does not do this itself: the caller does, then passes the result.
export const RECEIPT_KEYS = {
  'prove-prod-2026-12': '7GEygBbg_Lv9aqF-04eRn-zl8hrz7V6xnk7Lljeta30', // prove.customer0.dev/api/pubkey
  'cosmic-reflex-demo': 'CTmeYq0JLxJDUaeKpzJN6azAmDZkrl-STWCln4idL5w', // signed the /reflex demo receipt once; the private key was not kept
};

// Self-contained, because the /reflex page embeds it with toString().
export async function verifyReceiptSignature(input, keys) {
  try {
    let r = typeof input === 'string' ? JSON.parse(input) : input;
    r = r.receipt || r;
    const { signature, challenges, ...payload } = r, kid = signature.kid || signature.keyId;
    if (r.schema !== 'prove.receipt.v1' || signature.alg !== 'Ed25519' || !Object.hasOwn(keys, kid)) return null;
    const canon = (v) => Array.isArray(v) ? '[' + v.map(canon).join(',') + ']'
      : v && typeof v === 'object' ? '{' + Object.keys(v).sort().map((k) => JSON.stringify(k) + ':' + canon(v[k])).join(',') + '}' : JSON.stringify(v);
    const bytes = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
    const key = await crypto.subtle.importKey('raw', bytes(keys[kid]), { name: 'Ed25519' }, false, ['verify']);
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(canon(payload)));
    return await crypto.subtle.verify({ name: 'Ed25519' }, key, bytes(signature.sig), digest) ? kid : null;
  } catch { return null; }
}
