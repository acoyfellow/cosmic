#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { cosmToJson } from '../src/cosm.js';
import { COSM_COMPONENTS } from '../src/components.cosm.js';

const PI = '/Users/jcoeyman/.nvm/versions/node/v22.23.4/bin/pi';
const PROVIDER = 'opencode.cloudflare.dev';
const MODELS = ['claude-opus-5-6', 'claude-sonnet-5-6'];

const SPEC_DESC = `Build an "Edge Operations" dashboard with:
1. Heading "Edge Operations"
2. A row of 4 KPI metrics:
   - #rps: "Requests/s", 14200, unit "req/s", delta +8.4%
   - #p99: "p99 Latency", 11.2, unit "ms", delta -4.1%
   - #err: "Error Rate", 0.03, unit "%", delta -12%
   - #colo: "Active Colos", 330, unit "POPs", delta +2%
3. A card titled "Services" (subtitle "Live edge fleet") containing a table with columns Service | Region | p95 ms | Status and 3 rows:
   - api-gateway | wnam | 42 | healthy
   - auth | enam | 18 | healthy
   - image-resize | weur | 120 | degraded
4. A card titled "Recent Incidents" (subtitle "Last 24 hours") containing a table with columns ID | Service | Severity | Duration and 2 rows:
   - INC-1042 | image-resize | major | 18m
   - INC-1039 | search | minor | 6m
Output ONLY the raw payload. No markdown fences, no commentary.`;

const CANDIDATES = [
  {
    id: 'use-registry',
    label: 'COSM + @use (registry)',
    prompt: `Available shared COSM components:
- @use kpi-card id=<id> label="<label>" value=<val> unit=<unit> delta=<delta>
- @use section-card title="<title>" subtitle="<subtitle>" (indented children slot underneath)

COSM syntax: col gap=14, row, h "title", tbl | Col1 | Col2 (rows indented 2 spaces with |).
Use @use kpi-card for all 4 metrics and @use section-card for both cards.

${SPEC_DESC}`,
    validate: (out) => {
      const clean = out.replace(/^```[\w-]*\n?|\n?```$/g, '').trim();
      const spec = cosmToJson(clean, { components: COSM_COMPONENTS });
      return clean.includes('@use kpi-card') && clean.includes('@use section-card') && spec && Array.isArray(spec.children) && spec.children.length >= 4;
    },
  },
  {
    id: 'flat-cosm',
    label: 'Flat COSM (no @use)',
    prompt: `COSM syntax:
- col gap=14 / col card=true / row
- h "heading"
- t "subtitle" tone=mut
- m #id "Label" value unit +delta%
- tbl | Col1 | Col2 (rows indented 2 spaces separated by |)

${SPEC_DESC}`,
    validate: (out) => {
      const clean = out.replace(/^```[\w-]*\n?|\n?```$/g, '').trim();
      const spec = cosmToJson(clean);
      return !clean.includes('@use') && spec && Array.isArray(spec.children) && spec.children.length >= 4;
    },
  },
  {
    id: 'cosmic-json',
    label: 'Cosmic JSON',
    prompt: `Cosmic JSON schema:
{ "type": "col", "gap": 14, "children": [ ... ] }
Node types: heading ({type:"heading",text}), text ({type:"text",text,tone:"mut"}), row ({type:"row",children}), col ({type:"col",card:true,children}), metric ({type:"metric",id,label,value,unit,delta}), table ({type:"table",columns:[...],rows:[[...]]}).

${SPEC_DESC}`,
    validate: (out) => {
      const clean = out.replace(/^```[\w-]*\n?|\n?```$/g, '').trim();
      const j = JSON.parse(clean);
      return j && j.type === 'col' && Array.isArray(j.children) && j.children.length >= 4;
    },
  },
];

function runPi(model, prompt) {
  const t0 = Date.now();
  const r = spawnSync(process.execPath, [PI,
    '--provider', PROVIDER, '--model', model, '--thinking', 'off',
    '--no-tools', '--no-session', '--mode', 'json', '-p',
  ], { input: prompt, encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'], maxBuffer: 10 * 1024 * 1024 });
  const ms = Date.now() - t0;   let text = '', outTok = 0, cost = 0;
  for (const line of (r.stdout || '').split('\n')) {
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
  return { text, bytes: Buffer.byteLength(text, 'utf8'), outTok, cost, ms, status: r.status, signal: r.signal };
}

const results = {};
for (const model of MODELS) {
  console.log(`\n=== ${model} (0-shot, thinking=off) ===`);
  const rows = [];
  for (const c of CANDIDATES) {
    const r = runPi(model, c.prompt);
    let valid = false;
    try { valid = Boolean(c.validate(r.text)); } catch {}
    rows.push({ id: c.id, label: c.label, bytes: r.bytes, outTok: r.outTok, ms: r.ms, cost: r.cost, valid });
    console.log(`  ${c.label.padEnd(26)} | ${String(r.bytes).padStart(5)} B | ${String(r.outTok).padStart(4)} tok | ${(r.ms / 1000).toFixed(2).padStart(5)} s | $${r.cost.toFixed(5)} | valid=${valid}`);
  }
  results[model] = rows;
}
writeFileSync(new URL('./components-bench-results.json', import.meta.url), JSON.stringify(results, null, 2));
console.log('\nSaved bench/components-bench-results.json');
