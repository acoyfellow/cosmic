import { renderHome } from './pages/home.js';
import { renderIntent } from './pages/intent.js';
import { renderKumo } from './pages/kumo.js';
import { renderHybrid } from './pages/hybrid.js';
import { renderTerrain } from './pages/terrain.js';

const ROUTES = {
  '/lab': renderHome,
  '/intent': renderIntent,
  '/lab/intent': renderIntent,
  '/kumo': renderKumo,
  '/lab/kumo': renderKumo,
  '/hybrid': renderHybrid,
  '/lab/hybrid': renderHybrid,
  '/terrain': renderTerrain,
  '/lab/terrain': renderTerrain,
};
const cache = new Map();

function htmlResponse(body, status = 200) {
  return new Response(body, {
    status,
    headers: {
      'content-type': 'text/html; charset=utf-8',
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
  const url = new URL(request.url);
  let path = url.pathname;
  if (path.length > 1 && path.endsWith('/')) path = path.slice(0, -1);
  if ((path === '/intent' || path === '/lab/intent') && url.searchParams.get('source') === 'edge') {
    return edgeSource(request);
  }
  const render = ROUTES[path];
  if (!render) return null;
  const version = (env && env.VERSION && env.VERSION.id) || '';
  const k = path + '|' + version;
  let body = cache.get(k);
  if (!body) { body = render({ version }); cache.set(k, body); }
  return htmlResponse(request.method === 'HEAD' ? null : body);
}
