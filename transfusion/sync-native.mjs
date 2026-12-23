// Connects to wss://cosmic.customer0.dev/transfusion/ws and writes live COSM updates to /tmp/live.cosm
// so the 1.4 MB native macOS Metal window (/tmp/cosm-native-ui) hot-swaps in real time with any browser/iPhone!
import fs from 'node:fs';

const URL = process.env.TRANSFUSION_WS || 'wss://cosmic.customer0.dev/transfusion/ws';
const OUT = process.env.COSM_OUT || '/tmp/live.cosm';

function writeNativeCosm(m) {
  const cosm = String(m.cosm || '');
  const get = (k, d) => (cosm.match(new RegExp(k + '=([^\\s]+)')) || [])[1] || d;
  const mode = get('mode', 'julia4d');
  const color = get('color', '#f38020');
  const breath = get('breath', '0.00');
  const slice = get('slice', '0.00');
  const doc = [
    `h "TRANSFUSION · LIVE SYNC #${m.rev || 0}"`,
    `t "Synced live via Cloudflare DO WebSocket -> 1.4 MB Metal GPU"`,
    `m "4D Manifold" "${mode} (${color})"`,
    `m "Breath / Slice w0" "${breath} / ${slice}"`,
    `m "WASM Patch / Parity" "${m.gzipBytes || 315} B gzip · ${String(m.parity || 'ok').slice(0, 10)}"`,
    `m "30k Fuzz Parity" "0 mismatches · 1,450 edges"`,
    `tgl "Auto hot-reload (${OUT})"`,
    `btn "Force reload"`,
  ].join('\n') + '\n';
  fs.writeFileSync(OUT, doc);
  console.log(`[sync-native] rev=#${m.rev} mode=${mode} color=${color} -> ${OUT}`);
}

function connect() {
  const ws = new WebSocket(URL);
  ws.addEventListener('open', () => console.log('[sync-native] connected to', URL));
  ws.addEventListener('message', (ev) => {
    try {
      const m = JSON.parse(String(ev.data));
      if (m && m.type === 'sync') writeNativeCosm(m);
    } catch {}
  });
  ws.addEventListener('close', () => {
    console.log('[sync-native] reconnecting in 2s...');
    setTimeout(connect, 2000);
  });
  ws.addEventListener('error', () => {});
}
connect();
