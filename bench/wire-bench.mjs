import { spawn } from 'node:child_process';
import { cosmToJson } from '../src/cosmic.js';

function runPi(args) {
  return new Promise((resolve, reject) => {
    const p = spawn(PI, args, { stdio: ["ignore", "pipe", "pipe"] });
    let stdout = "", stderr = "";
    p.stdout.on("data", d => stdout += d);
    p.stderr.on("data", d => stderr += d);
    p.on("error", reject);
    p.on("close", code => code === 0 ? resolve({ stdout, stderr }) : reject(new Error(stderr || "exit " + code)));
  });
}
const PI = '/Users/jcoeyman/.nvm/versions/node/v22.23.4/bin/pi';
const MODELS = process.argv[2] ? [process.argv[2]] : ['claude-sonnet-5-6', 'claude-opus-5-6'];

const TASKS = [
  {
    id: 'rate-limiter',
    desc: 'Edge Rate Limiter dashboard: heading "Edge Rate Limiter", subtitle "Live across 5 colos", 3 metrics (RPS 1420 req/s +8.4%, p99 11.2 ms -4.1%, Blocked 37 req), slider #limit "Max RPS" range 100..5000 value 1500, table #colos with columns Colo|p50|p99|Status and 5 rows (EWR 4.1 9.8 ok, FRA 6.2 12.4 ok, NRT 8.9 16.1 warn, LAX 5.0 10.2 ok, SIN 9.4 18.0 warn), and 2 buttons (#apply "Apply Limit" primary, #reset "Reset" ghost).',
  },
  {
    id: 'incident-triage',
    desc: 'Incident Triage board: heading "Active Incidents", subtitle "Production Worker fleet", 4 metrics (Open 6, Critical 2, MTTR 14 min -12%, Affected 0.4 %), table #alerts with columns ID|Service|Severity|Latency|Status and 6 rows (INC-401 auth-edge crit 420 open, INC-402 kv-sync high 185 open, INC-403 billing-do med 92 ack, INC-404 image-proxy low 48 open, INC-405 mcp-gw crit 510 open, INC-406 r2-cache med 76 ack), kv block (Region: Global, Oncall: Jordan), and 2 buttons (#ack "Acknowledge" primary, #esc "Escalate" ghost).',
  },
  {
    id: 'quota-config',
    desc: 'Quota Configurator: heading "Account Quotas", 3 metrics (Est Cost 42 usd, Workers 12, Regions 310), 2 sliders (#rps "Workers/s" 100..10000 2500, #kv "KV Reads/s" 1000..50000 10000), 2 toggles (#auto "Auto-scale" on, #strict "Strict Egress" off), table #plans with columns Plan|RPS|Price|SLA and 4 rows (Free 100 0 99.0, Pro 2500 20 99.9, Biz 10000 200 99.95, Ent 100000 2000 99.99), and 1 button (#save "Save Plan" primary).',
  },
];

const FORMATS = [
  {
    id: 'html',
    sys: 'Output ONLY a minimal self-contained HTML+CSS+JS snippet for the requested UI. No markdown fences, no explanation.',
  },
  {
    id: 'cosmic-json',
    sys: `Output ONLY a single valid Cosmic JSON object (no markdown fences, no prose).
Schema: node = {type:"col"|"row", gap?, children:[]} | {type:"heading"|"text", text} | {type:"metric", label, value, unit?, delta?} | {type:"slider", id, label, min, max, value} | {type:"toggle", id, label, value:bool} | {type:"table", id, columns:[], rows:[[]]} | {type:"kv", items:[{k,v}]} | {type:"button", id, label, variant:"primary"|"ghost"}.`,
  },
  {
    id: 'toon',
    sys: `Output ONLY valid TOON (Token-Oriented Object Notation) representing the Cosmic UI tree (no markdown fences, no prose).
Use YAML-style key: value indentation and TOON tabular arrays: items[N]{col1,col2,...}: followed by indented CSV rows.`,
  },
  {
    id: 'cosm',
    sys: `Output ONLY valid COSM wire format (no markdown fences, no prose).
Syntax (2-space indent, one node per line):
col / row
h "Heading"
t "Body text"
m "Label" 123 unit +4.2%
sld #id "Label" min..max val
tgl #id "Label" on|off
tbl #id | Col1 | Col2 | Col3
  val1 | val2 | val3
kv
  Key: Value
btn #id "Label" primary|ghost`,
  },
];

function stripFences(s) {
  return s.trim().replace(/^```[a-zA-Z0-9_-]*\n?/, '').replace(/\n?```$/, '').trim();
}

function validate(fmt, raw) {
  const txt = stripFences(raw);
  if (!txt) return { ok: false, firstPaintPct: 100, detail: 'empty' };
  if (fmt === 'html') {
    const ok = /<(div|main|section|html|style|table)/i.test(txt);
    return { ok, firstPaintPct: 100, detail: ok ? 'html-dom' : 'no-tags' };
  }
  if (fmt === 'cosmic-json') {
    try {
      const obj = JSON.parse(txt);
      const ok = !!(obj && obj.type && (Array.isArray(obj.children) || obj.text));
      return { ok, firstPaintPct: 100, detail: ok ? `root=${obj.type}` : 'bad-shape' };
    } catch (e) {
      return { ok: false, firstPaintPct: 100, detail: e.message.slice(0, 40) };
    }
  }
  if (fmt === 'toon') {
    const hasBraces = txt.startsWith('{') && txt.endsWith('}');
    const hasToonTable = /\[\d+\]\{[^}]+\}:/.test(txt);
    const hasKeys = /^[ \t]*[a-zA-Z_][a-zA-Z0-9_]*:/m.test(txt);
    const ok = !hasBraces && hasKeys && hasToonTable;
    return { ok, firstPaintPct: 100, detail: ok ? 'toon-tabular' : (hasBraces ? 'json-fallback' : 'no-toon-table') };
  }
  if (fmt === 'cosm') {
    try {
      const obj = cosmToJson(txt);
      const lines = txt.split('\n').filter(l => l.trim());
      let firstPaintLine = lines.length;
      for (let i = 1; i <= lines.length; i++) {
        const p = cosmToJson(lines.slice(0, i).join('\n'));
        if (p && (p.text || (p.children && p.children.length > 0))) { firstPaintLine = i; break; }
      }
      const hasChildren = !!(obj && obj.type && (Array.isArray(obj.children) && obj.children.length >= 3));
      const firstPaintPct = Math.round((firstPaintLine / Math.max(1, lines.length)) * 100);
      return { ok: hasChildren, firstPaintPct, detail: `nodes=${obj?.children?.length ?? 0}` };
    } catch (e) {
      return { ok: false, firstPaintPct: 100, detail: e.message.slice(0, 40) };
    }
  }
}

async function runOne(model, task, fmt) {
  const prompt = `${fmt.sys}\n\nBuild this UI:\n${task.desc}`;
  const { stdout } = await runPi([
    '--provider', 'opencode.cloudflare.dev',
    '--model', model,
    '--thinking', 'off',
    '--no-tools',
    '--no-session',
    '--mode', 'json',
    '-p', prompt,
  ]);
  const events = stdout.trim().split('\n').map(l => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
  const end = events.find(e => e.type === 'turn_end')?.message;
  const text = (end?.content || []).filter(c => c.type === 'text').map(c => c.text).join('');
  const outTok = end?.usage?.output ?? 0;
  const outCost = end?.usage?.cost?.output ?? 0;
  const durationMs = end?.durationMs ?? 0;
  const v = validate(fmt.id, text);
  return { model, task: task.id, fmt: fmt.id, outTok, outCost, bytes: Buffer.byteLength(stripFences(text)), durationMs, ok: v.ok, firstPaintPct: v.firstPaintPct };
}

for (const model of MODELS) {
  const taskFilter = process.argv[3] ? TASKS.filter(t => t.id === process.argv[3]) : TASKS;
  const rows = await Promise.all(taskFilter.flatMap(task => FORMATS.map(fmt => runOne(model, task, fmt))));
  console.log(`\n=== ${model} (thinking=off, 0-shot, avg across 3 UI tasks) ===`);
  const jsonAvgTok = rows.filter(r => r.fmt === 'cosmic-json').reduce((a, x) => a + x.outTok, 0) / taskFilter.length;
  for (const fmt of FORMATS) {
    const f = rows.filter(r => r.fmt === fmt.id);
    const avgTok = Math.round(f.reduce((a, x) => a + x.outTok, 0) / f.length);
    const avgBytes = Math.round(f.reduce((a, x) => a + x.bytes, 0) / f.length);
    const avgMs = Math.round(f.reduce((a, x) => a + x.durationMs, 0) / f.length);
    const avgCost = (f.reduce((a, x) => a + x.outCost, 0) / f.length);
    const pass = f.filter(x => x.ok).length;
    const avgPaint = Math.round(f.reduce((a, x) => a + x.firstPaintPct, 0) / f.length);
    const ratio = (jsonAvgTok / Math.max(1, avgTok)).toFixed(2) + 'x vs JSON';
    console.log(`${fmt.id.padEnd(12)} | ${String(avgTok).padStart(4)} tok (${ratio.padEnd(13)}) | ${String(avgBytes).padStart(4)} B | ${String(avgMs).padStart(5)} ms | $${avgCost.toFixed(4)} | pass ${pass}/${f.length} | firstPaint@${avgPaint}%`);
  }
}
