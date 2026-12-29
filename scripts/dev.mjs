#!/usr/bin/env bun
// Local hot-reloading dev server for any Cosmic app (createCosmicApp).
// Usage: bun scripts/dev.mjs <entry.js> [port]
import fs from 'node:fs';
import path from 'node:path';

const entry = path.resolve(process.argv[2] || 'examples/lobe-starter.js');
const port = Number(process.argv[3] || 8787);
const dir = path.dirname(entry);

let mod = await import(entry + '?t=' + Date.now());
let app = mod.default;

const server = Bun.serve({
  port,
  fetch(req) {
    return app.fetch(req, {}, { waitUntil() {} });
  },
});

console.log(`cosmic dev listening on http://127.0.0.1:${port} (watching ${dir})`);

let timer = null;
fs.watch(dir, { recursive: true }, (_, filename) => {
  if (!filename || !/\.(m?js|cosm)$/.test(filename)) return;
  clearTimeout(timer);
  timer = setTimeout(async () => {
    try {
      const next = (await import(entry + '?t=' + Date.now())).default;
      app = next;
      if (typeof app.pushReload === 'function') {
        const res = await app.fetch(new Request(`http://127.0.0.1:${port}/cosm`));
        if (res.ok) app.pushReload('/', await res.text());
      }
      console.log(`[cosmic dev] hot-reloaded (${filename})`);
    } catch (e) {
      console.error('[cosmic dev] reload error:', e.message);
    }
  }, 60);
});
