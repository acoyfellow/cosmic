import { renderHome } from './pages/home.js';
import { renderIntent } from './pages/intent.js';
import { renderKumo } from './pages/kumo.js';
import { renderHybrid } from './pages/hybrid.js';
import { renderCosm } from './pages/cosm.js';
import { handleRealm } from './pages/realm.js';
import { benchmarksHTML, collectBenchmarksData } from './pages/benchmarks.js';
import { renderWarden } from './pages/warden.js';
import { renderAttackPage, runAttackProbe } from './pages/attack.js';

const ROUTES = {
  '/lab': renderHome,
  '/intent': renderIntent,
  '/lab/intent': renderIntent,
  '/kumo': renderKumo,
  '/lab/kumo': renderKumo,
  '/hybrid': renderHybrid,
  '/lab/hybrid': renderHybrid,
  '/cosm': renderCosm,
  '/lab/cosm': renderCosm,
  '/benchmarks': () => benchmarksHTML(),
  '/lab/benchmarks': () => benchmarksHTML(),
  '/warden': renderWarden,
  '/lab/warden': renderWarden,
  '/shader-vm': renderWarden,
  '/lab/shader-vm': renderWarden,
  '/attack': renderAttackPage,
  '/lab/attack': renderAttackPage,
};
const cache = new Map();

function htmlResponse(body, status = 200) {
  return new Response(body, {
    status,
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'strict-transport-security': 'max-age=31536000; includeSubDomains; preload',
      'content-security-policy': "default-src 'self'; script-src 'self' 'unsafe-inline' https://static.cloudflareinsights.com; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: blob:; media-src 'self'; connect-src 'self' https://cloudflareinsights.com; frame-ancestors 'self'; base-uri 'self'",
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

    const sys = `You output ONLY raw COSM UI wire (2-space indented, NO markdown fences, NO prose).
Allowed lines:
- col gap=14 / row gap=12 stackBelow=480 / col card=true pad=12 gap=8
- h "Title" size=20
- t "Short description" tone=mut
- m "Label" 42 ms +4.2%  (or live bound: m "Serving colo" bind=edge.colo | m "Requests / s" bind=load.rps)
- spk "requests / s (source: load)" source=load h=76
- tbl rowIntent="Open item {0}" | Col1 | Col2 | Col3  (rows indented 2 spaces with |)
- btn "Back to overview" ghost nav=home  (or btn "Label" intent="Next action" primary)
Always include a heading, 3-4 metrics (at least 1 live bind=edge.colo or bind=load.rps), 1 sparkline or table, and a row with btn "Back to overview" ghost nav=home.`;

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
  const realmRes = handleRealm(request);
  if (realmRes) return realmRes;
  const render = ROUTES[path];
  if (!render) return null;
  const version = (env && env.VERSION && env.VERSION.id) || '';
  const k = path + '|' + version;
  let body = cache.get(k);
  if (!body) { body = render({ version }); cache.set(k, body); }
  return htmlResponse(request.method === 'HEAD' ? null : body);
}
