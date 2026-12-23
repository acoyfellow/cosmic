// TransfusionRoom Durable Object — WebSocket Hibernation broadcast for live multi-device COSM sync
// Syncs browser tabs (iPhone + desktop) and native macOS Metal cosm-native-ui in real time.

export class TransfusionRoom {
  constructor(ctx, env) {
    this.ctx = ctx;
    this.env = env;
    this.latest = null;
  }

  async loadLatest() {
    if (!this.latest) {
      this.latest = (await this.ctx.storage.get('latest')) || {
        rev: 0,
        cosm: 'scene4d #hyper mode=julia4d xw=0.55 yw=0.30 zw=0.20 slice=0.00 breath=0.00 color=#f38020',
        parity: 'initial',
        gzipBytes: 315,
        ts: Date.now(),
      };
    }
    return this.latest;
  }

  async fetch(request) {
    const url = new URL(request.url);
    const cors = {
      'access-control-allow-origin': '*',
      'access-control-allow-methods': 'GET, POST, OPTIONS',
      'access-control-allow-headers': 'content-type',
    };
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });

    if (request.headers.get('Upgrade') === 'websocket') {
      const pair = new WebSocketPair();
      const [client, server] = Object.values(pair);
      this.ctx.acceptWebSocket(server);
      const latest = await this.loadLatest();
      try { server.send(JSON.stringify({ type: 'sync', ...latest })); } catch {}
      return new Response(null, { status: 101, webSocket: client });
    }

    if (request.method === 'GET' && url.pathname.endsWith('/state')) {
      const latest = await this.loadLatest();
      return Response.json({ ...latest, clients: this.ctx.getWebSockets().length }, { headers: { ...cors, 'cache-control': 'no-store' } });
    }

    if (request.method === 'POST' && url.pathname.endsWith('/push')) {
      const body = await request.json().catch(() => null);
      if (!body || typeof body.cosm !== 'string' || body.cosm.length > 1024) {
        return Response.json({ ok: false, error: 'invalid cosm payload' }, { status: 400, headers: cors });
      }
      const prev = await this.loadLatest();
      this.latest = {
        rev: prev.rev + 1,
        cosm: body.cosm.trim(),
        parity: typeof body.parity === 'string' ? body.parity.slice(0, 32) : 'live',
        gzipBytes: Number.isFinite(body.gzipBytes) ? body.gzipBytes : 315,
        sender: typeof body.sender === 'string' ? body.sender.slice(0, 32) : 'web',
        ts: Date.now(),
      };
      await this.ctx.storage.put('latest', this.latest);
      const msg = JSON.stringify({ type: 'sync', ...this.latest });
      for (const ws of this.ctx.getWebSockets()) {
        try { ws.send(msg); } catch {}
      }
      return Response.json({ ok: true, ...this.latest, clients: this.ctx.getWebSockets().length }, { headers: cors });
    }

    return new Response('not found', { status: 404, headers: cors });
  }

  async webSocketMessage(ws, raw) {
    try {
      const data = JSON.parse(typeof raw === 'string' ? raw : new TextDecoder().decode(raw));
      if (data && data.type === 'push' && typeof data.cosm === 'string' && data.cosm.length <= 1024) {
        const prev = await this.loadLatest();
        this.latest = {
          rev: prev.rev + 1,
          cosm: data.cosm.trim(),
          parity: typeof data.parity === 'string' ? data.parity.slice(0, 32) : 'live',
          gzipBytes: Number.isFinite(data.gzipBytes) ? data.gzipBytes : 315,
          sender: typeof data.sender === 'string' ? data.sender.slice(0, 32) : 'ws',
          ts: Date.now(),
        };
        await this.ctx.storage.put('latest', this.latest);
        const msg = JSON.stringify({ type: 'sync', ...this.latest });
        for (const peer of this.ctx.getWebSockets()) {
          if (peer !== ws) { try { peer.send(msg); } catch {} }
        }
      }
    } catch {}
  }
}
