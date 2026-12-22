import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
const require = createRequire('/Users/jcoeyman/cloudflare/scout/package.json');
const { chromium } = require('playwright');

const W = 1280, H = 720, FPS = 30, DUR = 16, TOTAL = FPS * DUR;
const OUT = '/Users/jcoeyman/cloudflare/cosmic/bench/cosm-bench-cinematic.mp4';

const HTML = `<!doctype html><html><body style="margin:0;background:#141312;overflow:hidden">
<canvas id="c" width="${W}" height="${H}"></canvas>
<script>
const cv = document.getElementById('c');
const ctx = cv.getContext('2d');
const W = ${W}, H = ${H};

const ease = t => 1 - Math.pow(1 - Math.max(0, Math.min(1, t)), 3);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rr = (x, y, w, h, r) => {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
};

const SONNET = [
  { name: 'COSM',            color: '#f38020', tok: 272,  bytes: '448 B',   sec: 2.69, cost: '$0.0041', paintAt: 0.11, tag: 'PAINTS LIVE @ 0.30s · 1.62x vs JSON' },
  { name: 'Cosmic JSON',     color: '#e8b959', tok: 440,  bytes: '885 B',   sec: 4.06, cost: '$0.0066', paintAt: 1.00, tag: 'waits for closing }}}' },
  { name: 'TOON',            color: '#a78bfa', tok: 563,  bytes: '789 B',   sec: 5.08, cost: '$0.0084', paintAt: 1.00, tag: 'worse than JSON on Sonnet 5.6' },
  { name: 'Raw HTML+CSS+JS', color: '#ff5c66', tok: 1506, bytes: '3,173 B', sec: 9.17, cost: '$0.0226', paintAt: 1.00, tag: '5.5x more tokens' },
];

const OPUS = [
  { name: 'COSM',            color: '#f38020', tok: 269,  meta: '474 B · 4.12s · $0.0067 · 8.2x fewer than HTML' },
  { name: 'TOON',            color: '#a78bfa', tok: 407,  meta: '884 B · 4.89s · $0.0102 · slower than JSON' },
  { name: 'Cosmic JSON',     color: '#e8b959', tok: 446,  meta: '900 B · 4.47s · $0.0111' },
  { name: 'Raw HTML+CSS+JS', color: '#ff5c66', tok: 2204, meta: '4,976 B · 15.59s · $0.0551' },
];

window.renderFrame = function(f) {
  const t = f / ${FPS};
  // Obsidian background + subtle ambient orange radial glow
  ctx.fillStyle = '#141312';
  ctx.fillRect(0, 0, W, H);
  const grd = ctx.createRadialGradient(W * 0.5, H * 0.2, 40, W * 0.5, H * 0.45, 760);
  grd.addColorStop(0, 'rgba(243,128,32,0.12)');
  grd.addColorStop(1, 'rgba(20,19,18,0)');
  ctx.fillStyle = grd;
  ctx.fillRect(0, 0, W, H);

  // Subtle top brand bar
  ctx.fillStyle = '#7c7771';
  ctx.font = '600 14px -apple-system,BlinkMacSystemFont,Inter,sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('COSMIC  /  AGENT-NATIVE WIRE BENCHMARK', 64, 48);
  ctx.textAlign = 'right';
  ctx.fillText('24 REAL 0-SHOT RUNS · THINKING=OFF', W - 64, 48);

  // SCENE 1 (0.0s -> 3.0s): Hook
  if (t < 3.0) {
    const aIn = ease(t / 0.6);
    const aOut = t > 2.4 ? 1 - ease((t - 2.4) / 0.55) : 1;
    const a = aIn * aOut;
    ctx.save();
    ctx.globalAlpha = a;
    const yOff = (1 - aIn) * 28;
    ctx.fillStyle = '#f38020';
    ctx.font = '700 18px -apple-system,BlinkMacSystemFont,Inter,sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('MEASURED TODAY ON SONNET 5.6 & OPUS 5.6', W / 2, 265 + yOff);

    ctx.fillStyle = '#faf9f7';
    ctx.font = '700 64px -apple-system,BlinkMacSystemFont,Inter,sans-serif';
    ctx.fillText('JSON costs agents', W / 2, 345 + yOff);
    ctx.fillText('too many tokens.', W / 2, 420 + yOff);

    ctx.fillStyle = '#a29d97';
    ctx.font = '400 22px -apple-system,BlinkMacSystemFont,Inter,sans-serif';
    ctx.fillText('COSM vs Cosmic JSON vs TOON vs Raw HTML+CSS+JS', W / 2, 482 + yOff);
    ctx.restore();
    return;
  }

  // SCENE 2 (3.0s -> 9.8s): Live 4-Lane Streaming Race (Sonnet 5.6, 2x playback)
  if (t < 9.8) {
    const lt = t - 3.0;
    const aIn = ease(lt / 0.45);
    const aOut = t > 9.25 ? 1 - ease((t - 9.25) / 0.5) : 1;
    ctx.save();
    ctx.globalAlpha = aIn * aOut;

    ctx.textAlign = 'left';
    ctx.fillStyle = '#f38020';
    ctx.font = '700 14px -apple-system,BlinkMacSystemFont,Inter,sans-serif';
    ctx.fillText('LIVE 4-LANE TOKEN STREAMING RACE · CLAUDE-SONNET-5-6 (2× SPEED)', 64, 108);

    ctx.fillStyle = '#faf9f7';
    ctx.font = '700 34px -apple-system,BlinkMacSystemFont,Inter,sans-serif';
    ctx.fillText('COSM paints at 0.30s while JSON & HTML wait', 64, 152);

    const simSec = Math.max(0, (lt - 0.35) * 2.0);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#faf9f7';
    ctx.font = '700 28px ui-monospace,Menlo,monospace';
    ctx.fillText(Math.min(9.17, simSec).toFixed(2) + 's', W - 64, 152);

    const startY = 195, gap = 112;
    SONNET.forEach((l, i) => {
      const y = startY + i * gap;
      const p = clamp(simSec / l.sec, 0, 1);
      // Card
      rr(64, y, W - 128, 94, 14);
      ctx.fillStyle = i === 0 ? '#1e1b18' : '#181715';
      ctx.fill();
      ctx.strokeStyle = i === 0 && p >= 1 ? 'rgba(243,128,32,0.55)' : '#2c2a27';
      ctx.lineWidth = i === 0 ? 1.5 : 1;
      ctx.stroke();

      // Name + badge
      ctx.textAlign = 'left';
      ctx.fillStyle = l.color;
      ctx.beginPath(); ctx.arc(92, y + 32, 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#faf9f7';
      ctx.font = '700 20px -apple-system,BlinkMacSystemFont,Inter,sans-serif';
      ctx.fillText(l.name, 108, y + 38);

      // Status pill
      let st = 'waiting for closing tags…', stCol = '#7c7771';
      if (p >= 1) { st = 'DONE · ' + l.tag; stCol = i === 0 ? '#f38020' : (i >= 2 ? '#ff5c66' : '#e8b959'); }
      else if (l.paintAt < 1 && p >= l.paintAt) { st = 'PAINTING LIVE @ 11% (0.30s)'; stCol = '#34d399'; }
      ctx.fillStyle = stCol;
      ctx.font = '600 13px -apple-system,BlinkMacSystemFont,Inter,sans-serif';
      ctx.fillText(st, 310, y + 37);

      // Right metrics
      ctx.textAlign = 'right';
      ctx.fillStyle = '#faf9f7';
      ctx.font = '700 18px ui-monospace,Menlo,monospace';
      ctx.fillText(Math.round(l.tok * p).toLocaleString() + ' tok', W - 210, y + 37);
      ctx.fillStyle = '#a29d97';
      ctx.font = '600 15px ui-monospace,Menlo,monospace';
      ctx.fillText(Math.min(l.sec, simSec).toFixed(2) + 's  ·  ' + l.cost, W - 86, y + 37);

      // Track
      const tx = 86, ty = y + 58, tw = W - 172, th = 16;
      rr(tx, ty, tw, th, 8);
      ctx.fillStyle = '#0e0d0c'; ctx.fill();
      if (p > 0.005) {
        rr(tx, ty, Math.max(12, tw * p), th, 8);
        ctx.fillStyle = l.color; ctx.fill();
      }
      if (l.paintAt < 1) {
        ctx.fillStyle = '#34d399';
        ctx.fillRect(tx + tw * l.paintAt, ty - 4, 3, th + 8);
      }
    });
    ctx.restore();
    return;
  }

  // SCENE 3 (9.8s -> 13.6s): Opus 5.6 Bar Chart (8.2x fewer tokens!)
  if (t < 13.6) {
    const lt = t - 9.8;
    const aIn = ease(lt / 0.45);
    const aOut = t > 13.05 ? 1 - ease((t - 13.05) / 0.5) : 1;
    ctx.save();
    ctx.globalAlpha = aIn * aOut;

    ctx.textAlign = 'left';
    ctx.fillStyle = '#f38020';
    ctx.font = '700 14px -apple-system,BlinkMacSystemFont,Inter,sans-serif';
    ctx.fillText('CLAUDE-OPUS-5-6 · 0-SHOT OUTPUT TOKENS (LOWER IS BETTER)', 64, 114);

    ctx.fillStyle = '#faf9f7';
    ctx.font = '700 38px -apple-system,BlinkMacSystemFont,Inter,sans-serif';
    ctx.fillText('8.2× fewer tokens than HTML · 1.66× fewer than JSON', 64, 162);

    const maxTok = 2204;
    const startY = 220, gap = 104, barX = 270, barMaxW = W - 360;
    OPUS.forEach((b, i) => {
      const y = startY + i * gap;
      const p = ease((lt - 0.15 - i * 0.12) / 0.75);
      ctx.textAlign = 'left';
      ctx.fillStyle = i === 0 ? '#faf9f7' : '#b5b0a9';
      ctx.font = (i === 0 ? '700' : '600') + ' 20px -apple-system,BlinkMacSystemFont,Inter,sans-serif';
      ctx.fillText(b.name, 64, y + 28);

      rr(barX, y + 6, barMaxW, 30, 8);
      ctx.fillStyle = '#1b1a18'; ctx.fill();
      const bw = Math.max(18, barMaxW * (b.tok / maxTok) * p);
      rr(barX, y + 6, bw, 30, 8);
      ctx.fillStyle = b.color; ctx.fill();

      ctx.fillStyle = '#faf9f7';
      ctx.font = '700 18px ui-monospace,Menlo,monospace';
      ctx.fillText(Math.round(b.tok * p).toLocaleString() + ' tok', barX + bw + 14, y + 27);

      ctx.fillStyle = i === 0 ? '#34d399' : '#7c7771';
      ctx.font = '500 14px -apple-system,BlinkMacSystemFont,Inter,sans-serif';
      ctx.fillText(b.meta, barX, y + 58);
    });
    ctx.restore();
    return;
  }

  // SCENE 4 (13.6s -> 16.0s): Outro Card
  const lt = t - 13.6;
  const a = ease(lt / 0.55);
  ctx.save();
  ctx.globalAlpha = a;
  const yOff = (1 - a) * 20;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f38020';
  ctx.font = '700 22px ui-monospace,Menlo,monospace';
  ctx.fillText('COSM  →  COSMIC JSON  (0.45 ms · LOSSLESS)', W / 2, 270 + yOff);

  ctx.fillStyle = '#faf9f7';
  ctx.font = '700 58px -apple-system,BlinkMacSystemFont,Inter,sans-serif';
  ctx.fillText('8.2× fewer tokens. 11% first paint.', W / 2, 352 + yOff);

  ctx.fillStyle = '#a29d97';
  ctx.font = '500 24px -apple-system,BlinkMacSystemFont,Inter,sans-serif';
  ctx.fillText('Live now on cosmic.customer0.dev/cosm  ·  POST /mcp', W / 2, 422 + yOff);
  ctx.restore();
};
</script></body></html>`;

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
await page.setContent(HTML);

const ff = spawn('ffmpeg', [
  '-y', '-f', 'image2pipe', '-vcodec', 'mjpeg', '-r', String(FPS), '-i', '-',
  '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '18', '-preset', 'fast', '-movflags', '+faststart',
  OUT,
], { stdio: ['pipe', 'ignore', 'pipe'] });

let ffErr = '';
ff.stderr.on('data', d => ffErr += d.toString());

for (let f = 0; f < TOTAL; f++) {
  await page.evaluate(n => window.renderFrame(n), f);
  const buf = await page.screenshot({ type: 'jpeg', quality: 94 });
  if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
}
ff.stdin.end();
await new Promise((res, rej) => ff.on('close', c => c === 0 ? res() : rej(new Error(ffErr))));
await browser.close();
console.log('Rendered:', OUT);
