#!/usr/bin/env node
// cosmic-meter — Real 5-Turn Agent UI Session Benchmark (Full COSM Re-emit vs COSM + @patch).

import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';

const PI = process.env.PI_BIN || '/Users/jcoeyman/.nvm/versions/node/v22.23.4/bin/pi';
const PROVIDER = process.env.PI_PROVIDER || 'opencode.cloudflare.dev';
const MODEL = process.argv.includes('--model') ? process.argv[process.argv.indexOf('--model') + 1] : 'claude-opus-5-6';

const COSM_GRAMMAR = `COSM wire (2-space indent, no braces):
col / row, h "Heading", t "text" [tone=bad|good|mut], m #id "Label" val unit [delta], b #id "Label" good|warn|bad, sld #id "Label" min..max val, btn #id "Label" primary|ghost, spk "Label" 1,2,3 live=true`;

const PATCH_GRAMMAR = `COSM patch ops (1 per line, no fences, no prose):
set #<id> key=val ... (update node props, e.g. set #rps value=1890 delta=+12.4%)
add <cosm-line>       (append node, e.g. add t #alert "High queue" tone=bad)
del #<id>             (remove node by id)`;

const TURNS = [
  'Turn 1: Create a Cloudflare Workers Edge Dashboard with heading, row of 3 metrics (#rps 1420 req/s +8.4%, #p99 11.2 ms -4.1%, #err 0.08 % -12%), badge #status "HEALTHY" good, sparkline, and button #apply "Apply" primary.',
  'Turn 2: Update #rps to 1890 (+12.4%) and #p99 to 8.4 ms (-18%).',
  'Turn 3: Add a slider #limit "Rate Limit" 100..10000 2500 and a reactive metric #est "Est Cost" 12 expr="fixed($limit * 0.005, 2)" USD.',
  'Turn 4: Mark #status as "DEGRADED" tone=bad and add a text warning #warn "Queue spike in EWR" tone=bad.',
  'Turn 5: Remove #warn and restore #status to "HEALTHY" tone=good.',
];

async function runPi(prompt, attempt = 0) {
  try {
    return await _runPi(prompt);
  } catch (e) {
    if (attempt < 2) { await new Promise((r) => setTimeout(r, 800)); return runPi(prompt, attempt + 1); }
    throw e;
  }
}
async function _runPi(prompt) {
  const t0 = performance.now();
  const stdout = await new Promise((resolve, reject) => {
    const ch = spawn(PI, [
      '--provider', PROVIDER, '--model', MODEL, '--thinking', 'off',
      '--no-session', '--no-tools', '--mode', 'json', '-p', prompt,
    ], { stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '', err = '';
    ch.stdout.on('data', (d) => { out += d; });
    ch.stderr.on('data', (d) => { err += d; });
    ch.on('error', reject);
    ch.on('close', (code, sig) => { if (code !== 0) console.error('PI ERR:', { code, sig, outLen: out.length, err: err.slice(0,200) }); (code === 0 || out.includes('"message_end"')) ? resolve(out) : reject(new Error(err || 'exit ' + code + ' sig ' + sig)); });
  });
  const ms = Math.round(performance.now() - t0);
  let text = '', outTok = 0, cost = 0;
  for (const line of stdout.split('\n')) {
    if (!line.trim()) continue;
    try {
      const ev = JSON.parse(line);
      if (ev.type === 'message_end' && ev.message?.role === 'assistant') {
        text = (ev.message.content || []).filter((c) => c.type === 'text').map((c) => c.text).join('').trim();
        outTok = ev.message.usage?.output || 0;
        cost = ev.message.usage?.cost?.output || 0;
      }
    } catch {}
  }
  return { text, bytes: Buffer.byteLength(text, 'utf8'), outTok, cost, ms };
}

async function runSession(mode) {
  let state = '';
  const log = [];
  for (let i = 0; i < TURNS.length; i++) {
    const isPatch = mode === 'patch' && i > 0;
    const prompt = i === 0
      ? `${COSM_GRAMMAR}\n\n${TURNS[i]}\nOutput ONLY raw COSM wire. No fences, no prose.`
      : isPatch
        ? `Current COSM UI:\n${state}\n\n${COSM_GRAMMAR}\n\n${PATCH_GRAMMAR}\n\n${TURNS[i]}`
        : `Current COSM UI:\n${state}\n\n${COSM_GRAMMAR}\n\n${TURNS[i]}\nOutput the FULL updated COSM wire. No fences, no prose.`;
    const r = await runPi(prompt);
    state = isPatch ? state + '\n' + r.text : r.text;
    log.push({ turn: i + 1, ...r });
  }
  const sum = (k) => log.reduce((a, b) => a + b[k], 0);
  return { mode, turns: log, totalTok: sum('outTok'), totalBytes: sum('bytes'), totalMs: sum('ms'), totalCost: sum('cost') };
}

console.log(`\n⚡ cosmic-meter · 5-turn session · model=${MODEL} · running Full COSM vs COSM+@patch in parallel...\n`);
const fullRes = await runSession('full');
const patchRes = await runSession('patch');

console.log('| Turn | Full COSM (tok) | COSM + @patch (tok) | Savings |');
console.log('|---|---:|---:|---:|');
for (let i = 0; i < TURNS.length; i++) {
  const f = fullRes.turns[i].outTok, p = patchRes.turns[i].outTok;
  console.log(`| Turn ${i + 1} | ${f} | ${p} | ${(f / Math.max(1, p)).toFixed(2)}× |`);
}
const t25Full = fullRes.turns.slice(1).reduce((a, b) => a + b.outTok, 0);
const t25Patch = patchRes.turns.slice(1).reduce((a, b) => a + b.outTok, 0);
console.log(`\n📊 5-Turn Totals (${MODEL}):`);
console.log(`  Full COSM re-emit : ${fullRes.totalTok} tok · ${(fullRes.totalMs / 1000).toFixed(2)}s · $${fullRes.totalCost.toFixed(4)}`);
console.log(`  COSM + @patch     : ${patchRes.totalTok} tok · ${(patchRes.totalMs / 1000).toFixed(2)}s · $${patchRes.totalCost.toFixed(4)}`);
console.log(`  Session reduction : ${(fullRes.totalTok / patchRes.totalTok).toFixed(2)}× overall | ${(t25Full / t25Patch).toFixed(2)}× on edit turns (Turns 2–5)\n`);

writeFileSync('bench/meter-results.json', JSON.stringify({ model: MODEL, ts: new Date().toISOString(), fullRes, patchRes }, null, 2));
