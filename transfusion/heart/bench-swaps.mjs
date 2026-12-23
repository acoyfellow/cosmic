// Transfusion Heart bench: 1,000 accepted live WASM hot-swaps, first in Node, then on the real page in Chrome.
//   node transfusion/heart/bench-swaps.mjs [--label name] [--url https://cosmic.customer0.dev] [--dry]
// Edits come from the frozen 200-edit corpus, cycled until 1,000 have been accepted; its broken edits are sent too
// and must be rejected. Every run is appended to receipts.json, including the ones with dropped frames.
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import zlib from 'node:zlib';
import { createRequire } from 'node:module';
import { createTransfusion } from '../../src/lab/transfusion-runtime.js';
import { handleLab } from '../../src/lab/index.js';

const arg = (name, dflt) => { const n = process.argv.indexOf('--' + name); return n < 0 ? dflt : process.argv[n + 1]; };
const SWAPS = 1000;
const here = (p) => new URL(p, import.meta.url);
const raw = fs.readFileSync(here('../corpus/edits.json'));
const corpusSha = crypto.createHash('sha256').update(raw).digest('hex');
assert.equal(corpusSha, fs.readFileSync(here('../corpus/SHA256'), 'utf8').trim(), 'corpus is not the frozen one');
const { edits } = JSON.parse(raw);

const pct = (a, q) => { const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.ceil(q * s.length) - 1)]; };
const dist = (a) => ({ p50: +pct(a, 0.5).toFixed(3), p95: +pct(a, 0.95).toFixed(3), p99: +pct(a, 0.99).toFixed(3), max: +Math.max(...a).toFixed(3) });

async function nodeRun() {
  const rt = createTransfusion();
  rt.commit(await rt.stage(rt.BOOT)); rt.draw();
  // a second, independent copy of the state in plain JS: linear memory must match it at every swap
  let counter = 0, spin = [rt.BOOT.xw, rt.BOOT.yw, rt.BOOT.zw].map(Math.fround);
  const angle = [0, 0, 0], total = [], flip = [], rawB = [], gz = [], parity = {};
  let accepted = 0, rejected = 0, wrong = 0, lost = 0;
  for (let n = 0; accepted < SWAPS; n++) {
    const e = edits[n % edits.length];
    rt.tick(); counter++;
    for (let k = 0; k < 3; k++) angle[k] = Math.fround(angle[k] + spin[k] / rt.TICK_HZ);
    const spec = rt.parseCosm(e.cosm);
    try {
      const s = await rt.stage(spec), r = rt.commit(s);
      if (e.broken) wrong++;
      accepted++; total.push(r.latencyMs); flip.push(r.flipMs); parity[e.id] = s.parity;
      if (n < edits.length) { rawB.push(s.bytes.length); gz.push(zlib.gzipSync(s.bytes, { level: 9 }).length); }
      spin = [spec.xw, spec.yw, spec.zw].map(Math.fround);
      if (!r.stateKept) lost++;
    } catch (err) { if (!(err instanceof rt.Rejected) || !e.broken) throw err; rejected++; }
    if (rt.counter !== counter || rt.angles.some((v, k) => v !== angle[k])) lost++;
    rt.draw();
  }
  return { parity, result: { swaps: accepted, swapMs: dist(total), tableWriteMs: dist(flip), brokenSent: rejected + wrong, brokenRejected: rejected, stateMismatches: lost, patchBytes: { raw: dist(rawB), gzip: dist(gz) } } };
}

async function browserRun(base, parity) {
  const { chromium } = createRequire(import.meta.url)('playwright');
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
    // An empty page first. If it cannot hold 60 Hz, neither can anything else and the run says nothing about swaps.
    // On macOS that happens when the bench inherits a background-tier priority from a daemon.
    const blank = await page.evaluate(() => new Promise((done) => {
      const gaps = []; let last = 0;
      const f = (t) => { if (last) gaps.push(t - last); last = t; if (gaps.length < 300) requestAnimationFrame(f); else done(gaps.slice(30)); };
      requestAnimationFrame(f);
    }));
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto(base + '/transfusion');
    await page.waitForSelector('body[data-ready]', { timeout: 60000 });
    await page.waitForTimeout(4000); // let the resolution governor settle
    const measure = (work, mode) => page.evaluate(async ({ edits, SWAPS, work, mode }) => {
      const T = window.__transfusion, { rt, frames } = T;
      const d0 = { dropped: frames.dropped, over167: frames.over167, longWork: frames.longWork, total: frames.total };
      frames.log = []; frames.maxWork = 0;
      const c0 = rt.counter, t0 = performance.now();
      const out = { latency: [], compileVerify: [], flip: [], work: [], parity: {}, sent: 0, rejected: 0, wrong: 0, lost: 0, backwards: 0 };
      let prev = c0;
      if (!work) await new Promise((r) => setTimeout(r, 17000));
      for (let n = 0; work && out.latency.length < SWAPS; n++) {
        const e = edits[n % edits.length];
        const slot = rt.tbl.get(0);
        const r = await T.rewrite({ ...rt.parseCosm(e.cosm), ...(mode && { mode }) }, { append: false, quiet: true });
        if (e.broken) { out.sent++; if (r.ok) out.wrong++; else { out.rejected++; if (rt.tbl.get(0) !== slot) out.lost++; } continue; }
        if (!r.ok) throw new Error(e.id + ' refused: ' + r.reason);
        out.latency.push(r.latencyMs); out.compileVerify.push(r.compileMs + r.verifyMs); out.flip.push(r.flipMs); out.work.push(r.workMs);
        if (!mode) out.parity[e.id] = r.parity;
        if (!r.stateKept) out.lost++;
        if (r.counter < prev) out.backwards++;
        prev = r.counter;
      }
      const seconds = (performance.now() - t0) / 1000;
      const gaps = frames.log; frames.log = null;
      return { ...out, gaps, seconds, ticks: rt.counter - c0, frames: frames.total - d0.total, dropped: frames.dropped - d0.dropped, over167: frames.over167 - d0.over167, longWork: frames.longWork - d0.longWork, maxWork: frames.maxWork, refresh: frames.refresh, scale: T.scale, rollbacks: rt.rollbacks };
    }, { edits, SWAPS, work, mode });
    const idle = await measure(false);
    const r = await measure(true);
    const j = await measure(true, 'julia4d');
    const gpu = await page.evaluate(() => { const g = document.createElement('canvas').getContext('webgl2'); const x = g.getExtension('WEBGL_debug_renderer_info'); return x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : 'unknown'; });
    const canvas = await page.evaluate(() => [document.getElementById('gl').width, document.getElementById('gl').height]);
    const frameStats = (m) => ({ frames: m.frames, dropped: m.dropped, intervalsOver16_7: m.over167, intervalMs: dist(m.gaps), mainThreadFramesOver16_7: m.longWork, maxMainThreadMs: +m.maxWork.toFixed(3) });
    return {
      browser: 'Chrome ' + browser.version() + ' headless', gpu, canvas, resolutionScale: +j.scale.toFixed(2), refreshMs: +r.refresh.toFixed(2),
      swaps: r.latency.length, seconds: +r.seconds.toFixed(2),
      editToLiveMs: dist(r.latency), compileAndVerifyMs: dist(r.compileVerify), tableWriteMs: dist(r.flip), swapFrameWorkMs: dist(r.work),
      blankControl: { intervalMs: dist(blank), dropped: blank.filter((g) => g > 17.7).length },
      swapping: frameStats(r), swappingAllJulia: { swaps: j.latency.length, stateMismatches: j.lost + j.backwards, brokenSent: j.sent, brokenRejected: j.rejected, editToLiveMs: dist(j.latency), ...frameStats(j) }, idleControl: frameStats(idle),
      brokenSent: r.sent, brokenRejected: r.rejected,
      stateMismatches: r.lost + r.backwards, ticksPerSecond: +(r.ticks / r.seconds).toFixed(2), rollbacks: r.rollbacks,
      parityMismatchesVsNode: Object.entries(r.parity).filter(([id, h]) => parity[id] !== h).length, parityCompared: Object.keys(r.parity).length,
      pageErrors: errors,
      rawIntervalsMs: r.gaps.map((g) => +g.toFixed(2)),
    };
  } finally { await browser.close(); }
}

const url = arg('url');
let server, base = url;
if (!url) {
  server = http.createServer(async (q, s) => {
    const res = await handleLab(new Request('http://localhost' + q.url), {});
    if (!res) { s.writeHead(404).end(); return; }
    s.writeHead(res.status, Object.fromEntries(res.headers)).end(Buffer.from(await res.arrayBuffer()));
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  base = 'http://localhost:' + server.address().port;
}
const { parity, result: node } = await nodeRun();
const browser = await browserRun(base, parity);
server?.close();

const git = (c) => execSync('git ' + c, { cwd: here('.') }).toString().trim();
const run = { label: arg('label', 'run'), at: new Date().toISOString(), target: url || 'local', commit: git('rev-parse HEAD'), sourcesModified: git('status --porcelain -- ../../src/lab') !== '', corpusSha256: corpusSha, machine: os.cpus()[0].model, loadAverage: os.loadavg().map((n) => +n.toFixed(1)), node, browser };
const pass = node.stateMismatches === 0 && browser.stateMismatches === 0 && node.brokenRejected === node.brokenSent && browser.brokenRejected === browser.brokenSent && browser.brokenSent > 0
  && browser.parityMismatchesVsNode === 0 && browser.pageErrors.length === 0 && browser.rollbacks === 0 && browser.swapping.dropped === 0
  && browser.swappingAllJulia.dropped === 0 && browser.swappingAllJulia.stateMismatches === 0 && browser.swappingAllJulia.brokenRejected === browser.swappingAllJulia.brokenSent;
run.pass = pass;
if (!process.argv.includes('--dry')) {
  const file = here('./receipts.json');
  const all = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file)) : {
    definitions: {
      editToLiveMs: 'patch submitted until its function is in the live table; includes compile, verify and the wait for the next frame',
      dropped: 'requestAnimationFrame interval longer than max(16.7 ms, display refresh) + 1 ms of timestamp jitter',
      intervalsOver16_7: 'the same intervals counted with no jitter allowance; at 60 Hz a normal frame is 16.67 ms, so on-time frames can land here',
      blankControl: 'an empty page in the same browser, measured first; if it drops frames the machine, not the page, is the limit',
      swappingAllJulia: 'another 1,000 swaps with every edit forced onto the Julia scene, the most expensive one and the page default',
      idleControl: '17 seconds of the same page with no swaps, measured just before',
    }, runs: [] };
  all.runs.push(run);
  fs.writeFileSync(file, JSON.stringify(all, null, 1).replace(/\[\s+([\d.,\s-]+?)\s+\]/g, (_, x) => '[' + x.replace(/\s+/g, '') + ']') + '\n');
}
const { rawIntervalsMs, ...shown } = browser;
console.log(JSON.stringify({ ...run, browser: shown }, null, 2));
process.exitCode = pass ? 0 : 1;
