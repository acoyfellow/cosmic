import { renderHome } from './pages/home.js';
import { renderIntent } from './pages/intent.js';
import { renderKumo } from './pages/kumo.js';
import { renderHybrid } from './pages/hybrid.js';
import { renderDragFilter } from './pages/drag-filter.js';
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
  '/drag-filter': renderDragFilter,
  '/cosm': renderCosm,
  '/lab/cosm': renderCosm,
  '/lab/drag-filter': renderDragFilter,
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

export function handleLab(request, env) {
  const reqUrl = new URL(request.url);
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
