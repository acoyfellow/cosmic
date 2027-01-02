#!/usr/bin/env node
// COSM/2 Inverted Model Floor Benchmark Runner
// Benches models from SOTA down to tiny edge models on all 8 COSM/2 tasks.
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { COSM_SYSTEM_PROMPT, TASKS } from './tasks.mjs';
import { gradeOutput } from './grade.mjs';

const PI = process.env.PI_BIN || '/Users/jcoeyman/.nvm/versions/node/v22.23.4/bin/pi';

// SOTA -> Mid -> Fast -> Tiny Edge ladder
const DEFAULT_LADDER = [
  { tier: 'SOTA',  provider: 'opencode.cloudflare.dev', model: 'claude-sonnet-5-6',                       costPer1MOut: 15.00 },
  { tier: 'Mid',   provider: 'opencode.cloudflare.dev', model: 'gemini-4-neon',                           costPer1MOut: 2.50  },
  { tier: 'Fast',  provider: 'opencode.cloudflare.dev', model: 'gpt-5.4-nano',                            costPer1MOut: 0.40  },
  { tier: 'Fast',  provider: 'opencode.cloudflare.dev', model: '@cf/deepseek-ai/deepseek-v4.1-flash-1214',costPer1MOut: 0.25  },
  { tier: 'Small', provider: 'opencode.cloudflare.dev', model: 'gemini-3.1-flash-lite',                   costPer1MOut: 0.30  },
  { tier: 'Edge',  provider: 'opencode.cloudflare.dev', model: '@cf/google/gemma-4-26b-a4b-it',           costPer1MOut: 0.20  },
  { tier: 'Edge',  provider: 'cloudflare-lee',          model: 'cloudflare/lee-talker@llama-3.3-70b',     costPer1MOut: 0.20  },
  { tier: 'Small', provider: 'cloudflare-lee',          model: 'cloudflare/lee-talker@gpt-oss-20b',       costPer1MOut: 0.10  },
  { tier: 'Tiny',  provider: 'cloudflare-lee',          model: 'cloudflare/lee-talker@llama-3.1-8b',      costPer1MOut: 0.05  },
  { tier: 'Micro', provider: 'cloudflare-lee',          model: 'cloudflare/lee-talker@granite-4-micro',   costPer1MOut: 0.02  },
  { tier: 'Micro', provider: 'cloudflare-lee',          model: 'cloudflare/lee-talker@phonellm-mini',     costPer1MOut: 0.01  },
];

function runPi(provider, model, userPrompt, timeoutMs = 45000) {
  const fullPrompt = COSM_SYSTEM_PROMPT + '\n\nTask:\n' + userPrompt;
  const t0 = performance.now();
  return new Promise((resolve) => {
    const ch = spawn(PI, [
      '--provider', provider, '--model', model, '--thinking', 'off',
      '--no-session', '--no-tools', '--mode', 'json', '-p', fullPrompt,
    ], { stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '', err = '';
    const timer = setTimeout(() => { try { ch.kill('SIGKILL'); } catch {} }, timeoutMs);
    ch.stdout.on('data', (d) => { out += d; });
    ch.stderr.on('data', (d) => { err += d; });
    ch.on('close', (code) => {
      clearTimeout(timer);
      const ms = Math.round(performance.now() - t0);
      let text = '', outTok = 0;
      for (const line of out.split('\n')) {
        if (!line.startsWith('{')) continue;
        try {
          const ev = JSON.parse(line);
          if (ev.type === 'message_end' && ev.message?.role === 'assistant') {
            text = (ev.message.content || []).filter((c) => c.type === 'text').map((c) => c.text).join('');
            outTok = ev.message.usage?.output || Math.ceil(text.length / 4);
          }
        } catch {}
      }
      resolve({ ok: code === 0 && Boolean(text), text, outTok, ms, err: err.trim().slice(0, 140) });
    });
  });
}

function median(arr) {
  if (!arr.length) return 0;
  const s = [...arr].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
}

async function benchModel(entry) {
  const runs = [];
  // Run 4 tasks at a time per model for speed
  for (let i = 0; i < TASKS.length; i += 4) {
    const batch = TASKS.slice(i, i + 4);
    const res = await Promise.all(batch.map(async (task) => {
      const r = await runPi(entry.provider, entry.model, task.prompt);
      if (!r.ok) return { taskId: task.id, pass: false, clean: false, bytes: 0, outTok: 0, ms: r.ms, reason: 'rpc_err: ' + (r.err || 'empty') };
      const g = gradeOutput(task, r.text);
      return { taskId: task.id, ...g, outTok: r.outTok, ms: r.ms };
    }));
    runs.push(...res);
  }
  const passed = runs.filter((r) => r.pass).length;
  const cleanCount = runs.filter((r) => r.clean).length;
  const medMs = median(runs.map((r) => r.ms));
  const medBytes = median(runs.filter((r) => r.bytes > 0).map((r) => r.bytes));
  const avgOutTok = runs.reduce((s, r) => s + (r.outTok || 0), 0) / Math.max(1, runs.length);
  const costPer1kUis = Number(((avgOutTok * 1000 / 1e6) * entry.costPer1MOut).toFixed(4));
  const row = {
    tier: entry.tier,
    model: entry.model.replace(/^cloudflare\/lee-talker@/, 'lee:'),
    passed,
    total: TASKS.length,
    cleanCount,
    medMs,
    medBytes,
    avgOutTok: Math.round(avgOutTok),
    costPer1kUis,
    failures: runs.filter((r) => !r.pass).map((r) => `${r.taskId}(${r.reason})`),
    runs,
  };
  console.log(
    `${row.tier.padEnd(6)} | ${row.model.padEnd(42)} | ${row.passed}/${row.total} | clean ${row.cleanCount}/8 | ${String(row.medMs).padStart(5)} ms | ${String(row.medBytes).padStart(3)} B | $${row.costPer1kUis.toFixed(4)}/1k UIs` +
    (row.failures.length ? ` | fail: ${row.failures.slice(0, 2).join(', ')}` : '')
  );
  return row;
}

const outPath = process.argv.includes('--out') ? process.argv[process.argv.indexOf('--out') + 1] : null;
const results = [];
console.log('TIER   | MODEL                                      | PASS| CLEAN   | MED MS   | BYTES | EST $/1k UIs');
console.log('-------+--------------------------------------------+-----+---------+----------+-------+-------------');
for (const entry of DEFAULT_LADDER) {
  results.push(await benchModel(entry));
}
if (outPath) writeFileSync(outPath, JSON.stringify({ generatedAt: new Date().toISOString(), tasks: TASKS.map((t) => t.id), results }, null, 2));
