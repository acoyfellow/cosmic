import { renderBrandPage } from './pages/brand.js';
import { renderFourDPage } from './pages/fourd.js';
import { renderTransfusionPage } from './pages/transfusion.js';
import { renderHome } from './pages/home.js';
import { renderIntent } from './pages/intent.js';
import { renderKumo } from './pages/kumo.js';
import { renderHybrid } from './pages/hybrid.js';
import { renderCosm, handleCosmApp } from './pages/cosm.js';
import { handleFloorApp } from './pages/floor.js';
import { handleRealm } from './pages/realm.js';
import { benchmarksHTML, collectBenchmarksData } from './pages/benchmarks.js';
import { renderWarden } from './pages/warden.js';
import { renderAttackPage, runAttackProbe } from './pages/attack.js';
import { renderSnapBenchPage } from './pages/snapbench.js';
import { renderReflexPage } from './pages/reflex.js';
import { renderWorld3DPage } from './pages/world3d.js';
import { renderBrowserPage, handleBrowserCosm } from './pages/browser.js';

const LEGACY_ROOT_TO_LAB = new Set([
  '/intent', '/kumo', '/hybrid', '/cosm', '/benchmarks', '/warden',
  '/shader-vm', '/attack', '/4d', '/transfusion', '/snapbench', '/world3d',
]);

const ROUTES = {
  '/lab': renderHome,
  '/lab/intent': renderIntent,
  '/lab/kumo': renderKumo,
  '/lab/hybrid': renderHybrid,
  '/lab/cosm': renderCosm,
  '/lab/benchmarks': () => benchmarksHTML(),
  '/lab/warden': renderWarden,
  '/lab/shader-vm': renderWarden,
  '/lab/attack': renderAttackPage,
  '/lab/4d': renderFourDPage,
  '/brand': renderBrandPage,
  '/brand/': renderBrandPage,
  '/lab/transfusion': renderTransfusionPage,
  '/lab/snapbench': renderSnapBenchPage,
  '/reflex': renderReflexPage,
  '/lab/reflex': renderReflexPage,
  '/lab/world3d': renderWorld3DPage,
  '/browser': renderBrowserPage,
  '/lab/browser': renderBrowserPage,
};
// Pages that compile WebAssembly in the browser; no other page gets 'wasm-unsafe-eval'.
const WASM_ROUTES = new Set(['/transfusion', '/lab/transfusion']);
const cache = new Map();

function htmlResponse(body, status = 200, wasm = false) {
  return new Response(body, {
    status,
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'strict-transport-security': 'max-age=31536000; includeSubDomains; preload',
      'content-security-policy': "default-src 'self'; script-src 'self' 'unsafe-inline' " + (wasm ? "'wasm-unsafe-eval' " : '') + "https://static.cloudflareinsights.com; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: blob:; media-src 'self'; connect-src 'self' wss: https://cloudflareinsights.com; frame-ancestors 'self' https://my.ax.cloudflare.dev; base-uri 'self'",
      'cache-control': 'public, max-age=60',
      'x-content-type-options': 'nosniff',
      'referrer-policy': 'strict-origin-when-cross-origin',
    },
  });
}

function edgeSource(request) {
  const cf = request.cf || {};
  return Response.json({
    colo: cf.colo || 'local',
    country: cf.country || null,
    city: cf.city || null,
    httpProtocol: cf.httpProtocol || null,
    tlsVersion: cf.tlsVersion || null,
    clientTcpRtt: typeof cf.clientTcpRtt === 'number' ? cf.clientTcpRtt : null,
    ts: new Date().toISOString(),
  }, { headers: { 'cache-control': 'no-store' } });
}

export async function handleLab(request, env) {
  const reqUrl = new URL(request.url);

  if (request.method === 'POST' && (reqUrl.pathname === '/intent/generate' || reqUrl.pathname === '/lab/intent/generate')) {
    let body = {};
    try { body = await request.json(); } catch {}
    const intent = String(body.intent || '').trim().slice(0, 240);
    if (!intent) return new Response(JSON.stringify({ error: 'missing intent' }), { status: 400, headers: { 'content-type': 'application/json' } });
    if (!env?.AI) return new Response(JSON.stringify({ fallback: true, error: 'AI binding unavailable' }), { status: 503, headers: { 'content-type': 'application/json' } });

    const sys = `Output ONLY raw COSM UI wire (2-space indentation, NO markdown fences, NO explanations).
Example valid COSM output:
col gap=14
  h "Service: api-gateway" size=20
  t "Live edge telemetry for api-gateway." tone=mut
  row gap=12 stackBelow=520
    m "Requests / s" bind=load.rps
    m "p95 latency" 42 ms -3.2%
    m "Error rate" 0.03 % -1.1%
    m "Serving colo" bind=edge.colo
  spk "api-gateway requests / s (source: load)" source=load h=76
  tbl rowIntent="Open endpoint {0} on api-gateway" | Endpoint | Method | p95 ms | Calls / min
    /v1/api | GET | 28 | 4200
    /v1/api/:id | GET | 34 | 1800
    /healthz | GET | 2 | 120
  row gap=10 stackBelow=420
    btn "Back to overview" ghost nav=home
    btn "Compare with previous deploy" intent="Compare api-gateway with previous deploy"

Follow that exact COSM syntax and indentation for the user's intent. Always end with a row containing btn "Back to overview" ghost nav=home.`;

    const model = '@cf/meta/llama-3.3-70b-instruct-fp8-fast';
    try {
      const aiStream = await env.AI.run(model, {
        stream: true,
        max_tokens: 420,
        temperature: 0.2,
        messages: [
          { role: 'system', content: sys },
          { role: 'user', content: `Generate a concise COSM view for user intent: "${intent}"` },
        ],
      });
      const enc = new TextEncoder();
      const dec = new TextDecoder();
      if (!aiStream || typeof aiStream.getReader !== 'function') {
        const text = typeof aiStream?.response === 'string' ? aiStream.response : '';
        const payload = (text ? `data: ${JSON.stringify({ delta: text })}\n\n` : '') + `data: ${JSON.stringify({ done: true, model })}\n\n`;
        return new Response(payload, { headers: { 'content-type': 'text/event-stream; charset=utf-8', 'cache-control': 'no-store', 'x-cosmic-model': model } });
      }
      const outStream = new ReadableStream({
        async start(controller) {
          let buf = '';
          try {
            const reader = aiStream.getReader();
            while (true) {
              const { value, done } = await reader.read();
              if (done) break;
              buf += dec.decode(value, { stream: true });
              const parts = buf.split('\n');
              buf = parts.pop() || '';
              for (const line of parts) {
                const l = line.trim();
                if (!l.startsWith('data:')) continue;
                const payload = l.slice(5).trim();
                if (payload === '[DONE]') continue;
                try {
                  const j = JSON.parse(payload);
                  const delta = j.response ?? j.choices?.[0]?.delta?.content ?? '';
                  if (delta) controller.enqueue(enc.encode(`data: ${JSON.stringify({ delta })}\n\n`));
                } catch {}
              }
            }
            controller.enqueue(enc.encode(`data: ${JSON.stringify({ done: true, model })}\n\n`));
          } catch (err) {
            controller.enqueue(enc.encode(`data: ${JSON.stringify({ error: String(err?.message || err) })}\n\n`));
          } finally {
            controller.close();
          }
        },
      });
      return new Response(outStream, {
        headers: {
          'content-type': 'text/event-stream; charset=utf-8',
          'cache-control': 'no-store',
          'x-cosmic-model': model,
        },
      });
    } catch (err) {
      return new Response(JSON.stringify({ fallback: true, error: String(err?.message || err) }), {
        status: 503,
        headers: { 'content-type': 'application/json' },
      });
    }
  }

  if (request.method === 'POST' && (reqUrl.pathname === '/attack/probe' || reqUrl.pathname === '/lab/attack/probe')) {
    return request.json().catch(() => ({})).then((body) => runAttackProbe(body.kind, body.payload)).then((res) => new Response(JSON.stringify(res), { status: 200, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } }));
  }
  const url = new URL(request.url);
  let path = url.pathname;
  if (path.length > 1 && path.endsWith('/')) path = path.slice(0, -1);
  if ((path === '/intent' || path === '/lab/intent') && url.searchParams.get('source') === 'edge') {
    return edgeSource(request);
  }
  if (path === '/benchmarks.json' || path === '/lab/benchmarks.json') {
    return new Response(JSON.stringify(collectBenchmarksData(url.origin), null, 2), {
      status: 200,
      headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'public, max-age=60', 'access-control-allow-origin': '*' },
    });
  }
  const cosmHit = path.match(/^\/(?:lab\/)?browser\/cosm\/([a-z0-9-]+)$/);
  if (cosmHit) return handleBrowserCosm(cosmHit[1]);
  if (path === '/lab/cosm/hydrate.js' || path === '/lab/cosm/cosm' || path === '/lab/cosm/spec.json' || (request.method === 'POST' && (path === '/lab/cosm/action' || path === '/lab/action'))) return handleCosmApp(request, env);
  if (path === '/lab/floor' || path.startsWith('/lab/floor/')) return handleFloorApp(request, env);
  const realmRes = handleRealm(request);
  if (realmRes) return realmRes;
  if (LEGACY_ROOT_TO_LAB.has(path)) {
    return new Response(null, { status: 301, headers: { location: `/lab${path}${url.search}`, 'cache-control': 'public, max-age=3600' } });
  }
  const render = ROUTES[path];
  if (!render) return null;
  const version = (env && env.VERSION && env.VERSION.id) || '';
  const k = path + '|' + version;
  let body = cache.get(k);
  if (!body) { body = render({ version }); cache.set(k, body); }
  return htmlResponse(request.method === 'HEAD' ? null : body, 200, WASM_ROUTES.has(path));
}
