#!/usr/bin/env node
// cosmic-bpe-probe — Grammar Pareto Scanner for COSM evolutions.
// Runs candidate syntaxes in parallel on real frontier models (0-shot, thinking=off)
// and compares Bytes vs Real Output Tokens vs Wall Time vs 0-shot Parse Validity.

import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';

const PI = process.env.PI_BIN || '/Users/jcoeyman/.nvm/versions/node/v22.23.4/bin/pi';
const PROVIDER = process.env.PI_PROVIDER || 'opencode.cloudflare.dev';
const MODEL = process.argv.includes('--model') ? process.argv[process.argv.indexOf('--model') + 1] : 'claude-opus-5-6';

const BASE_COSM = `col gap=12
  h "Workers Edge Telemetry"
  row
    m #rps "RPS" 1420 req/s +8.4%
    m #p99 "p99" 11.2 ms -4.1%
    b #status "HEALTHY" good
  btn #apply "Apply Limit" primary`;

const EDIT_TASK = `Apply these 3 edits to the UI above:
1. Update #rps value to 1890 and delta to +12.4%
2. Update #p99 value to 8.4 and delta to -18%
3. Append a text alert "High queue depth in EWR" with tone=bad

Output ONLY the edit payload in the exact format requested. No fences, no prose.`;

const CANDIDATES = [
  {
    id: 'at-patch',
    label: '@patch (sigil)',
    prompt: `Existing UI:\n${BASE_COSM}\n\nFormat rules:\n- Update node: @ #<id> value=<v> delta=<d>\n- Append node: + <cosm-line> (e.g. + t "msg" tone=bad)\n- Remove node: - #<id>\n\n${EDIT_TASK}`,
    validate: (out) => /@\s+#rps\b/.test(out) && /1890/.test(out) && /@\s+#p99\b/.test(out) && /8\.4/.test(out) && /^\+\s+/m.test(out),
  },
  {
    id: 'cli-verbs',
    label: 'set / add / del (verbs)',
    prompt: `Existing UI:\n${BASE_COSM}\n\nFormat rules:\n- Update node: set #<id> value=<v> delta=<d>\n- Append node: add <cosm-line> (e.g. add t "msg" tone=bad)\n- Remove node: del #<id>\n\n${EDIT_TASK}`,
    validate: (out) => /set\s+#rps\b/.test(out) && /1890/.test(out) && /set\s+#p99\b/.test(out) && /8\.4/.test(out) && /^add\s+/m.test(out),
  },
  {
    id: 'json-patch',
    label: 'RFC 6902 JSON Patch',
    prompt: `Existing UI:\n${BASE_COSM}\n\nFormat rules: Output a valid JSON array of RFC 6902 patch ops (replace/add) targeting the Cosmic JSON tree.\n\n${EDIT_TASK}`,
    validate: (out) => {
      try {
        const clean = out.replace(/^```(?:json)?\s*|\s*```$/g, '').trim();
        const j = JSON.parse(clean);
        return Array.isArray(j) && j.length >= 3;
      } catch { return false; }
    },
  },
];

async function runPi(prompt) {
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
    ch.on('close', (code) => code === 0 ? resolve(out) : reject(new Error(err || 'exit ' + code)));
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

console.log(`\n🔬 cosmic-bpe-probe · model=${MODEL} · running ${CANDIDATES.length} edit grammars in parallel...\n`);
const results = await Promise.all(CANDIDATES.map(async (c) => {
  const r = await runPi(c.prompt);
  const valid = c.validate(r.text);
  return { id: c.id, label: c.label, ...r, valid };
}));

results.sort((a, b) => (a.valid === b.valid ? a.outTok - b.outTok : a.valid ? -1 : 1));
console.log('| Grammar | Bytes | Output Tok | Wall Time | Output Cost | Valid |');
console.log('|---|---:|---:|---:|---:|:---:|');
for (const r of results) {
  console.log(`| ${r.label} | ${r.bytes} B | ${r.outTok} | ${(r.ms / 1000).toFixed(2)}s | $${r.cost.toFixed(5)} | ${r.valid ? '✓' : '✗'} |`);
}
console.log(`\n🏆 Pareto Winner: ${results[0].label} (${results[0].outTok} tok, ${results[0].bytes} B, ${(results[0].ms / 1000).toFixed(2)}s)\n`);
for (const r of results) {
  console.log(`--- ${r.id} ---\n${r.text}\n`);
}
writeFileSync('bench/bpe-probe-results.json', JSON.stringify({ model: MODEL, ts: new Date().toISOString(), results }, null, 2));
