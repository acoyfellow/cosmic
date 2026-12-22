import { performance } from 'node:perf_hooks';

export const SECURITY_HEADERS = Object.freeze({
  'content-security-policy':
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'",
  'strict-transport-security': 'max-age=63072000; includeSubDomains; preload',
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer',
});

const FORBIDDEN_SEGMENTS = new Set(['__proto__', 'prototype', 'constructor']);

function parsePath(path) {
  if (typeof path !== 'string' || path.length === 0) throw new Error('path must be a non-empty string');
  const segments = path.replace(/^\/+/, '').split(/[./]/).filter(Boolean);
  if (segments.length === 0) throw new Error('path must contain at least one segment');
  for (const seg of segments) if (FORBIDDEN_SEGMENTS.has(seg)) throw new Error(`forbidden path segment: ${seg}`);
  return segments;
}

function applyOp(draft, { op, path, value }) {
  const segments = parsePath(path);
  let target = draft;
  for (let i = 0; i < segments.length - 1; i++) {
    const key = segments[i];
    if (target[key] === null || typeof target[key] !== 'object') {
      if (op === 'del') return;
      target[key] = {};
    }
    target = target[key];
  }
  const leaf = segments[segments.length - 1];
  if (op === 'set') { target[leaf] = structuredClone(value); return; }
  if (op === 'add') {
    const cur = target[leaf];
    if (cur === undefined) target[leaf] = structuredClone(value);
    else if (typeof cur === 'number' && typeof value === 'number') target[leaf] = cur + value;
    else if (Array.isArray(cur)) cur.push(structuredClone(value));
    else throw new Error(`cannot apply 'add' to ${typeof cur} at '${path}'`);
    return;
  }
  if (op === 'del') {
    if (Array.isArray(target)) {
      const idx = Number(leaf);
      if (!Number.isInteger(idx) || idx < 0 || idx >= target.length) throw new Error(`invalid array index '${leaf}'`);
      target.splice(idx, 1);
    } else delete target[leaf];
    return;
  }
  throw new Error(`unsupported patch op: ${String(op)}`);
}

const escapeHtml = (str) => str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const makeResponse = (body, status, contentType) => new Response(body, { status, headers: { 'content-type': contentType, ...SECURITY_HEADERS } });

export function cosmicApp(options = {}) {
  const name = options.name ?? 'cosmic-spore';
  const initial = structuredClone(options.initialState ?? { counter: 0, items: {}, log: [] });
  let state = structuredClone(initial);
  let version = 0;
  const spec = Object.freeze({ name, schema: 'cosmic.v1', routes: ['GET /', 'GET /cosm', 'GET /spec.json', 'POST /patch'], patchOps: ['set', 'add', 'del'], securityHeaders: Object.keys(SECURITY_HEADERS) });

  async function fetch(request) {
    const req = request instanceof Request ? request : new Request(request);
    const { pathname } = new URL(req.url);
    const method = req.method.toUpperCase();
    if (method === 'GET' && pathname === '/') {
      const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${escapeHtml(name)}</title></head><body data-version="${version}"><main><h1>${escapeHtml(name)}</h1><pre id="cosm-state">${escapeHtml(JSON.stringify(state))}</pre></main></body></html>`;
      return makeResponse(html, 200, 'text/html; charset=utf-8');
    }
    if (method === 'GET' && pathname === '/cosm') return makeResponse(JSON.stringify({ version, state }), 200, 'application/json; charset=utf-8');
    if (method === 'GET' && pathname === '/spec.json') return makeResponse(JSON.stringify(spec), 200, 'application/json; charset=utf-8');
    if (method === 'POST' && pathname === '/patch') {
      let payload;
      try { payload = await req.json(); } catch { return makeResponse(JSON.stringify({ ok: false, error: 'invalid_json' }), 400, 'application/json; charset=utf-8'); }
      const ops = Array.isArray(payload) ? payload : Array.isArray(payload?.ops) ? payload.ops : [payload];
      if (!ops.length) return makeResponse(JSON.stringify({ ok: false, error: 'empty_patch' }), 400, 'application/json; charset=utf-8');
      const draft = structuredClone(state);
      try { for (const op of ops) { if (!op || typeof op !== 'object') throw new Error('patch entry must be an object'); applyOp(draft, op); } }
      catch (err) { return makeResponse(JSON.stringify({ ok: false, error: err.message }), 400, 'application/json; charset=utf-8'); }
      state = draft; version += 1;
      return makeResponse(JSON.stringify({ ok: true, version, state }), 200, 'application/json; charset=utf-8');
    }
    return makeResponse(JSON.stringify({ ok: false, error: 'not_found' }), 404, 'application/json; charset=utf-8');
  }
  return { fetch, spec, getState: () => ({ version, state: structuredClone(state) }), reset: () => { state = structuredClone(initial); version = 0; } };
}

export function percentile(values, p) {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1))];
}

export function summarizeLatencies(samples) {
  const sum = samples.reduce((acc, v) => acc + v, 0);
  return { count: samples.length, p50: Number(percentile(samples, 50).toFixed(4)), p95: Number(percentile(samples, 95).toFixed(4)), p99: Number(percentile(samples, 99).toFixed(4)), mean: Number((sum / Math.max(1, samples.length)).toFixed(4)), max: Number(Math.max(0, ...samples).toFixed(4)) };
}

export function verifySecurityHeaders(headers) {
  const csp = headers.get('content-security-policy') ?? '';
  const hsts = headers.get('strict-transport-security') ?? '';
  const cspOk = csp.includes("default-src 'self'") && csp.includes("object-src 'none'") && csp.includes("frame-ancestors 'none'");
  const hstsOk = hsts.includes('max-age=63072000') && hsts.includes('includeSubDomains');
  return { ok: cspOk && hstsOk, cspOk, hstsOk, csp, hsts };
}

export async function runStressBenchmark({ iterations = 1000, baseUrl = 'https://spore.local' } = {}) {
  const app = cosmicApp({ name: 'cosmic-spore-bench', initialState: { counter: 0, items: {}, tags: [] } });
  const expected = { counter: 0, items: {}, tags: [] };
  const postLatencies = []; const getLatencies = []; const pairLatencies = [];
  let headerFailures = 0; let corruptionCount = 0;
  const specRes = await app.fetch(new Request(`${baseUrl}/spec.json`));
  if (!verifySecurityHeaders(specRes.headers).ok) headerFailures++;
  for (let i = 0; i < iterations; i++) {
    const mode = i % 3; let patch;
    if (mode === 0) { const key = `k${i}`; patch = { op: 'set', path: `items.${key}`, value: i }; expected.items[key] = i; }
    else if (mode === 1) { const delta = (i % 7) + 1; patch = { op: 'add', path: 'counter', value: delta }; expected.counter += delta; }
    else {
      const delKey = `k${i - 2}`;
      if (delKey in expected.items && i % 6 === 2) { patch = { op: 'del', path: `items.${delKey}` }; delete expected.items[delKey]; }
      else { const tag = `t${i}`; patch = { op: 'add', path: 'tags', value: tag }; expected.tags.push(tag); }
    }
    const pairStart = performance.now();
    const postStart = performance.now();
    const postRes = await app.fetch(new Request(`${baseUrl}/patch`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(patch) }));
    const postBody = await postRes.json();
    postLatencies.push(performance.now() - postStart);
    if (postRes.status !== 200 || !postBody.ok || postBody.version !== i + 1) corruptionCount++;
    if (!verifySecurityHeaders(postRes.headers).ok) headerFailures++;
    const getStart = performance.now();
    const getRes = await app.fetch(new Request(`${baseUrl}/`));
    const html = await getRes.text();
    getLatencies.push(performance.now() - getStart);
    pairLatencies.push(performance.now() - pairStart);
    if (getRes.status !== 200 || !html.includes(`data-version="${i + 1}"`)) corruptionCount++;
    if (!verifySecurityHeaders(getRes.headers).ok) headerFailures++;
  }
  const cosmRes = await app.fetch(new Request(`${baseUrl}/cosm`));
  if (!verifySecurityHeaders(cosmRes.headers).ok) headerFailures++;
  const cosm = await cosmRes.json();
  const stateMatches = cosm.version === iterations && JSON.stringify(cosm.state) === JSON.stringify(expected);
  if (!stateMatches) corruptionCount++;
  const allRequests = [...postLatencies, ...getLatencies];
  return { iterations, totalRequests: allRequests.length, stateMatches, corruptionCount, headerFailures, headersVerified: headerFailures === 0, latencyMs: { perRequest: summarizeLatencies(allRequests), postPatch: summarizeLatencies(postLatencies), getRoot: summarizeLatencies(getLatencies), pair: summarizeLatencies(pairLatencies) }, finalVersion: cosm.version };
}
