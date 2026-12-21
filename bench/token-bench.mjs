#!/usr/bin/env bun
// Reproducible multi-task benchmark:
// cosmic JSON vs Vanilla HTML/CSS/JS vs React/Kumo JSX vs ArrowJS vs Vercel json-render vs Google A2UI
// Run: bun run bench
import { solveLayout, row, col } from '../src/cosmic.js';
import { normalizeRenderArgs } from '../src/mcp.js';

const estTokens = (s) => Math.ceil(s.length / 4);

const TASKS = [
  {
    id: 'estimator',
    name: '1. Reactive Cost Estimator (slider + formula + badge + sort/filter table)',
    cosmic: JSON.stringify({
      renderer: 'kumo',
      spec: {
        type: 'col', gap: 14, children: [
          { type: 'row', gap: 12, children: [
            { type: 'metric', label: 'Est. monthly cost', value: '15.00', unit: 'USD', expr: 'fixed($req * 0.30, 2)', grow: 1 },
            { type: 'badge', text: 'WORKERS PAID', tone: 'brand', expr: "$req <= 10 ? 'FREE TIER' : 'WORKERS PAID'" },
          ]},
          { type: 'slider', id: 'req', label: 'Requests (M/mo)', min: 1, max: 200, step: 1, value: 50, unit: 'M' },
          { type: 'select', id: 'sort', label: 'Sort by', options: ['Price', 'Cold start', 'Score'], sortTable: 't1' },
          { type: 'field', id: 'q', label: 'Filter', placeholder: 'Search…', filterTable: 't1' },
          { type: 'table', id: 't1', columns: ['Runtime', 'Price', 'Cold start', 'Score'], rows: [['Cloudflare Workers', 15, 0, 99], ['Fly Machines', 28, 180, 88], ['Vercel Edge', 42, 12, 91], ['AWS Lambda', 58, 240, 84]] },
        ],
      },
    }),
    jsonRender: JSON.stringify({
      root: 'col1',
      elements: {
        col1: { type: 'Stack', props: { direction: 'vertical', gap: 14 }, children: ['row1', 'req', 'sort', 'q', 't1'] },
        row1: { type: 'Stack', props: { direction: 'horizontal', gap: 12 }, children: ['m1', 'b1'] },
        m1: { type: 'Metric', props: { label: 'Est. monthly cost', valuePath: '/cost', unit: 'USD' } },
        b1: { type: 'Badge', props: { textPath: '/tier', variant: 'brand' } },
        req: { type: 'Slider', props: { label: 'Requests (M/mo)', min: 1, max: 200, step: 1, bindPath: '/req' } },
        sort: { type: 'Select', props: { label: 'Sort by', options: ['Price', 'Cold start', 'Score'], bindPath: '/sort' } },
        q: { type: 'Input', props: { label: 'Filter', placeholder: 'Search…', bindPath: '/q' } },
        t1: { type: 'Table', props: { columns: ['Runtime', 'Price', 'Cold start', 'Score'], dataPath: '/rows', sortByPath: '/sort', filterPath: '/q' } },
      },
      data: { req: 50, cost: '15.00', tier: 'WORKERS PAID', sort: 'Price', q: '', rows: [['Cloudflare Workers', 15, 0, 99], ['Fly Machines', 28, 180, 88], ['Vercel Edge', 42, 12, 91], ['AWS Lambda', 58, 240, 84]] },
    }),
    a2ui: JSON.stringify({
      surfaceUpdate: {
        surfaceId: 'est',
        components: [
          { id: 'root', component: { Column: { children: { explicitList: ['top', 'req', 'sort', 'q', 't1'] } } } },
          { id: 'top', component: { Row: { children: { explicitList: ['m1', 'b1'] } } } },
          { id: 'm1', component: { Card: { child: 'm1t' } } },
          { id: 'm1t', component: { Text: { text: { path: '/costLabel' }, usageHint: 'h2' } } },
          { id: 'b1', component: { Text: { text: { path: '/tier' }, usageHint: 'caption' } } },
          { id: 'req', component: { Slider: { min: 1, max: 200, value: { path: '/req' }, label: { literalString: 'Requests (M/mo)' } } } },
          { id: 'sort', component: { MultipleChoice: { selections: { path: '/sort' }, options: [{ label: { literalString: 'Price' }, value: 'Price' }, { label: { literalString: 'Cold start' }, value: 'Cold start' }, { label: { literalString: 'Score' }, value: 'Score' }] } } },
          { id: 'q', component: { TextField: { label: { literalString: 'Filter' }, text: { path: '/q' } } } },
          { id: 't1', component: { List: { children: { template: { componentId: 'rowTpl', dataBinding: '/rows' } } } } },
          { id: 'rowTpl', component: { Text: { text: { path: '/summary' } } } },
        ],
      },
      dataModelUpdate: { surfaceId: 'est', contents: [{ key: 'req', valueNumber: 50 }, { key: 'costLabel', valueString: '$15.00 USD' }, { key: 'tier', valueString: 'WORKERS PAID' }] },
    }),
    arrow: `import { reactive, html } from '@arrow-js/core';
const ROWS = [['Cloudflare Workers',15,0,99],['Fly Machines',28,180,88],['Vercel Edge',42,12,91],['AWS Lambda',58,240,84]];
const s = reactive({ req: 50, sort: 'Price', q: '' });
const rows = () => {
  const idx = s.sort === 'Cold start' ? 2 : s.sort === 'Score' ? 3 : 1;
  return ROWS.filter(r => !s.q || r[0].toLowerCase().includes(s.q.toLowerCase())).sort((a,b) => a[idx] - b[idx]);
};
export default html\`<div class="col">
  <div class="row">
    <div class="card"><small>Est. monthly cost</small><strong>\${() => (s.req * 0.3).toFixed(2)} USD</strong></div>
    <span class="badge">\${() => s.req <= 10 ? 'FREE TIER' : 'WORKERS PAID'}</span>
  </div>
  <label>Requests (M/mo): \${() => s.req}M <input type="range" min="1" max="200" value="\${() => s.req}" @input="\${e => s.req = +e.target.value}" /></label>
  <select @change="\${e => s.sort = e.target.value}"><option>Price</option><option>Cold start</option><option>Score</option></select>
  <input placeholder="Search…" @input="\${e => s.q = e.target.value}" />
  <table><thead><tr><th>Runtime</th><th>Price</th><th>Cold start</th><th>Score</th></tr></thead>
  <tbody>\${() => rows().map(r => html\`<tr><td>\${r[0]}</td><td>\${r[1]}</td><td>\${r[2]}</td><td>\${r[3]}</td></tr>\`)}</tbody></table>
</div>\`;`,
    vanilla: `<style>.col{display:grid;gap:14px;font:14px system-ui}.row{display:flex;gap:12px}.card{padding:12px;border:1px solid #333;border-radius:8px;flex:1}table{width:100%;border-collapse:collapse}th,td{padding:6px 8px;border-bottom:1px solid #333;text-align:left}</style>
<div class="col"><div class="row"><div class="card"><small>Est. monthly cost</small><div id="cost">15.00 USD</div></div><span id="tier">WORKERS PAID</span></div>
<label>Requests (M/mo) <input id="req" type="range" min="1" max="200" value="50"></label>
<select id="sort"><option>Price</option><option>Cold start</option><option>Score</option></select>
<input id="q" placeholder="Search…">
<table><thead><tr><th>Runtime</th><th>Price</th><th>Cold start</th><th>Score</th></tr></thead><tbody id="tb"></tbody></table></div>
<script>
const ROWS=[['Cloudflare Workers',15,0,99],['Fly Machines',28,180,88],['Vercel Edge',42,12,91],['AWS Lambda',58,240,84]];
const $=id=>document.getElementById(id);
function draw(){
  const r=+$('req').value, s=$('sort').value, q=$('q').value.toLowerCase();
  $('cost').textContent=(r*0.3).toFixed(2)+' USD';
  $('tier').textContent=r<=10?'FREE TIER':'WORKERS PAID';
  const idx=s==='Cold start'?2:s==='Score'?3:1;
  const out=ROWS.filter(x=>!q||x[0].toLowerCase().includes(q)).sort((a,b)=>a[idx]-b[idx]);
  $('tb').innerHTML=out.map(x=>'<tr>'+x.map(c=>'<td>'+c+'</td>').join('')+'</tr>').join('');
}
['req','sort','q'].forEach(id=>$(id).addEventListener('input',draw)); draw();
</script>`,
    react: `import { useState, useMemo } from 'react';
import { Surface, Badge, Input, Select, Table } from '@cloudflare/kumo';
const ROWS = [['Cloudflare Workers',15,0,99],['Fly Machines',28,180,88],['Vercel Edge',42,12,91],['AWS Lambda',58,240,84]];
export function EdgeEstimator() {
  const [req, setReq] = useState(50);
  const [sort, setSort] = useState('Price');
  const [q, setQ] = useState('');
  const cost = (req * 0.3).toFixed(2);
  const tier = req <= 10 ? 'FREE TIER' : 'WORKERS PAID';
  const rows = useMemo(() => {
    const idx = sort === 'Cold start' ? 2 : sort === 'Score' ? 3 : 1;
    return ROWS.filter(r => !q || String(r[0]).toLowerCase().includes(q.toLowerCase())).sort((a, b) => Number(a[idx]) - Number(b[idx]));
  }, [q, sort]);
  return (
    <div className="flex flex-col gap-3.5">
      <div className="grid grid-cols-2 gap-3">
        <Surface className="p-4"><div className="text-xs uppercase text-kumo-subtle">Est. monthly cost</div><div className="text-2xl font-semibold tabular-nums">{cost} USD</div></Surface>
        <div className="flex items-center"><Badge variant="brand">{tier}</Badge></div>
      </div>
      <label className="grid gap-1 text-sm"><span>Requests (M/mo): {req}M</span><input type="range" min={1} max={200} value={req} onChange={e => setReq(+e.target.value)} /></label>
      <div className="grid grid-cols-2 gap-3">
        <Select value={sort} onChange={e => setSort(e.target.value)} options={['Price', 'Cold start', 'Score']} />
        <Input value={q} onChange={e => setQ(e.target.value)} placeholder="Search…" />
      </div>
      <Table columns={['Runtime', 'Price', 'Cold start', 'Score']} rows={rows} />
    </div>
  );
}`,
  },
  {
    id: 'telemetry',
    name: '2. Live Workers Telemetry (3 KPIs + sparkline + bar chart + kv)',
    cosmic: JSON.stringify({
      renderer: 'canvas',
      spec: {
        type: 'col', gap: 12, children: [
          { type: 'row', gap: 12, children: [
            { type: 'metric', label: 'p99 latency', value: '11.4', unit: 'ms', delta: -8.2, grow: 1 },
            { type: 'metric', label: 'Throughput', value: '42.8k', unit: 'req/s', delta: 14.1, grow: 1 },
            { type: 'metric', label: 'Error rate', value: '0.02', unit: '%', delta: -0.4, grow: 1 },
          ]},
          { type: 'sparkline', label: 'Edge latency (60 FPS)', data: [14,13,12,11,12,11,10,11,12,11], live: true, h: 120 },
          { type: 'bar', label: 'Regional share', items: [{ label: 'DFW', value: 42 }, { label: 'FRA', value: 31 }, { label: 'SIN', value: 27 }] },
          { type: 'kv', items: [{ k: 'Worker', v: 'cosmic' }, { k: 'Cold start', v: '0 ms', tone: 'good' }] },
        ],
      },
    }),
    jsonRender: JSON.stringify({
      root: 'c', elements: {
        c: { type: 'Stack', props: { gap: 12 }, children: ['r', 'sp', 'bar', 'kv'] },
        r: { type: 'Grid', props: { cols: 3, gap: 12 }, children: ['m1', 'm2', 'm3'] },
        m1: { type: 'Metric', props: { label: 'p99 latency', value: '11.4', unit: 'ms', delta: -8.2 } },
        m2: { type: 'Metric', props: { label: 'Throughput', value: '42.8k', unit: 'req/s', delta: 14.1 } },
        m3: { type: 'Metric', props: { label: 'Error rate', value: '0.02', unit: '%', delta: -0.4 } },
        sp: { type: 'LineChart', props: { label: 'Edge latency', data: [14,13,12,11,12,11,10,11,12,11], height: 120 } },
        bar: { type: 'BarChart', props: { label: 'Regional share', items: [{ label: 'DFW', value: 42 }, { label: 'FRA', value: 31 }, { label: 'SIN', value: 27 }] } },
        kv: { type: 'KeyValue', props: { items: [{ k: 'Worker', v: 'cosmic' }, { k: 'Cold start', v: '0 ms', tone: 'good' }] } },
      },
    }),
    a2ui: JSON.stringify({
      surfaceUpdate: {
        surfaceId: 'tel',
        components: [
          { id: 'c', component: { Column: { children: { explicitList: ['r', 'sp', 'bar', 'kv'] } } } },
          { id: 'r', component: { Row: { children: { explicitList: ['m1', 'm2', 'm3'] } } } },
          { id: 'm1', component: { Card: { child: 'm1t' } } }, { id: 'm1t', component: { Text: { text: { literalString: 'p99 latency: 11.4ms (-8.2%)' } } } },
          { id: 'm2', component: { Card: { child: 'm2t' } } }, { id: 'm2t', component: { Text: { text: { literalString: 'Throughput: 42.8k req/s (+14.1%)' } } } },
          { id: 'm3', component: { Card: { child: 'm3t' } } }, { id: 'm3t', component: { Text: { text: { literalString: 'Error rate: 0.02% (-0.4%)' } } } },
          { id: 'sp', component: { Text: { text: { literalString: 'Sparkline: [14,13,12,11,12,11,10,11,12,11]' } } } },
          { id: 'bar', component: { Text: { text: { literalString: 'Regions: DFW 42%, FRA 31%, SIN 27%' } } } },
          { id: 'kv', component: { Text: { text: { literalString: 'Worker: cosmic · Cold start: 0 ms' } } } },
        ],
      },
    }),
    arrow: `import { reactive, html } from '@arrow-js/core';
const s = reactive({ pts: [14,13,12,11,12,11,10,11,12,11] });
const bars = [['DFW',42],['FRA',31],['SIN',27]];
export default html\`<div class="col">
  <div class="grid3">
    <div class="card"><small>p99 latency</small><b>11.4 ms</b><em>-8.2%</em></div>
    <div class="card"><small>Throughput</small><b>42.8k req/s</b><em>+14.1%</em></div>
    <div class="card"><small>Error rate</small><b>0.02 %</b><em>-0.4%</em></div>
  </div>
  <svg viewBox="0 0 300 100"><polyline fill="none" stroke="#f6821f" stroke-width="2" points="\${() => s.pts.map((v,i)=>i*33+','+(100-v*5)).join(' ')}" /></svg>
  <div class="bars">\${bars.map(([k,v]) => html\`<div><span>\${k}</span><div class="bar" style="width:\${v}%">\${v}%</div></div>\`)}</div>
  <div class="kv"><span>Worker: cosmic</span><span>Cold start: 0 ms</span></div>
</div>\`;`,
    vanilla: `<style>.col{display:grid;gap:12px;font:14px system-ui}.g3{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}.c{padding:12px;border:1px solid #333;border-radius:8px}.b{background:#f6821f;height:14px;border-radius:4px}</style>
<div class="col"><div class="g3"><div class="c"><small>p99 latency</small><div>11.4 ms (-8.2%)</div></div><div class="c"><small>Throughput</small><div>42.8k req/s (+14.1%)</div></div><div class="c"><small>Error rate</small><div>0.02% (-0.4%)</div></div></div>
<canvas id="sp" width="600" height="120"></canvas>
<div><div>DFW 42%<div class="b" style="width:42%"></div></div><div>FRA 31%<div class="b" style="width:31%"></div></div><div>SIN 27%<div class="b" style="width:27%"></div></div></div>
<div>Worker: cosmic · Cold start: 0 ms</div></div>
<script>const ctx=document.getElementById('sp').getContext('2d'),pts=[14,13,12,11,12,11,10,11,12,11];ctx.strokeStyle='#f6821f';ctx.beginPath();pts.forEach((v,i)=>ctx[i?'lineTo':'moveTo'](i*65,120-v*6));ctx.stroke();</script>`,
    react: `import { Surface } from '@cloudflare/kumo';
const PTS = [14,13,12,11,12,11,10,11,12,11];
const BARS = [['DFW', 42], ['FRA', 31], ['SIN', 27]];
export function Telemetry() {
  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-3 gap-3">
        <Surface className="p-3"><div className="text-xs">p99 latency</div><div className="text-xl font-semibold">11.4 ms</div><div className="text-xs text-green-400">-8.2%</div></Surface>
        <Surface className="p-3"><div className="text-xs">Throughput</div><div className="text-xl font-semibold">42.8k req/s</div><div className="text-xs text-green-400">+14.1%</div></Surface>
        <Surface className="p-3"><div className="text-xs">Error rate</div><div className="text-xl font-semibold">0.02 %</div><div className="text-xs text-green-400">-0.4%</div></Surface>
      </div>
      <Surface className="p-3"><svg viewBox="0 0 300 100" className="w-full h-28"><polyline fill="none" stroke="#f6821f" strokeWidth="2" points={PTS.map((v,i) => \`\${i*33},\${100-v*5}\`).join(' ')} /></svg></Surface>
      <Surface className="p-3 space-y-2">{BARS.map(([k, v]) => <div key={k}><div className="text-xs">{k} ({v}%)</div><div className="h-3 bg-orange-500 rounded" style={{ width: \`\${v}%\` }} /></div>)}</Surface>
      <div className="flex gap-4 text-xs"><span>Worker: cosmic</span><span className="text-green-400">Cold start: 0 ms</span></div>
    </div>
  );
}`,
  },
  {
    id: 'triage',
    name: '3. Incident Triage Form (tabs + select + toggle + textarea + submit)',
    cosmic: JSON.stringify({
      renderer: 'kumo',
      spec: {
        type: 'col', gap: 12, children: [
          { type: 'heading', text: 'Incident #4092 · Elevated 5xx', size: 18 },
          { type: 'select', id: 'sev', label: 'Severity', options: ['SEV-1', 'SEV-2', 'SEV-3'], value: 'SEV-2' },
          { type: 'toggle', id: 'rb', label: 'Auto-rollback previous deploy', value: true },
          { type: 'textarea', id: 'note', label: 'Operator note', placeholder: 'Root cause or mitigation…' },
          { type: 'button', id: 'go', label: 'Execute mitigation', variant: 'primary', submit: ['sev', 'rb', 'note'] },
        ],
      },
    }),
    jsonRender: JSON.stringify({
      root: 'c', elements: {
        c: { type: 'Stack', props: { gap: 12 }, children: ['h', 'sev', 'rb', 'note', 'go'] },
        h: { type: 'Heading', props: { text: 'Incident #4092 · Elevated 5xx', level: 3 } },
        sev: { type: 'Select', props: { label: 'Severity', options: ['SEV-1', 'SEV-2', 'SEV-3'], bindPath: '/sev' } },
        rb: { type: 'Switch', props: { label: 'Auto-rollback previous deploy', bindPath: '/rb' } },
        note: { type: 'Textarea', props: { label: 'Operator note', placeholder: 'Root cause or mitigation…', bindPath: '/note' } },
        go: { type: 'Button', props: { label: 'Execute mitigation', variant: 'primary', action: { name: 'mitigate', params: { sev: '/sev', rb: '/rb', note: '/note' } } } },
      },
      data: { sev: 'SEV-2', rb: true, note: '' },
    }),
    a2ui: JSON.stringify({
      surfaceUpdate: {
        surfaceId: 'inc',
        components: [
          { id: 'c', component: { Column: { children: { explicitList: ['h', 'sev', 'rb', 'note', 'go'] } } } },
          { id: 'h', component: { Text: { text: { literalString: 'Incident #4092 · Elevated 5xx' }, usageHint: 'h2' } } },
          { id: 'sev', component: { MultipleChoice: { selections: { path: '/sev' }, options: [{ label: { literalString: 'SEV-1' }, value: 'SEV-1' }, { label: { literalString: 'SEV-2' }, value: 'SEV-2' }, { label: { literalString: 'SEV-3' }, value: 'SEV-3' }] } } },
          { id: 'rb', component: { CheckBox: { label: { literalString: 'Auto-rollback previous deploy' }, value: { path: '/rb' } } } },
          { id: 'note', component: { TextField: { label: { literalString: 'Operator note' }, text: { path: '/note' } } } },
          { id: 'go', component: { Button: { child: 'got', action: { name: 'mitigate', context: [{ key: 'sev', value: { path: '/sev' } }, { key: 'rb', value: { path: '/rb' } }, { key: 'note', value: { path: '/note' } }] } } } },
          { id: 'got', component: { Text: { text: { literalString: 'Execute mitigation' } } } },
        ],
      },
      dataModelUpdate: { surfaceId: 'inc', contents: [{ key: 'sev', valueString: 'SEV-2' }, { key: 'rb', valueBoolean: true }, { key: 'note', valueString: '' }] },
    }),
    arrow: `import { reactive, html } from '@arrow-js/core';
const s = reactive({ sev: 'SEV-2', rb: true, note: '' });
export default html\`<form class="col" @submit="\${e => { e.preventDefault(); window.emit('mitigate', { ...s }); }}">
  <h3>Incident #4092 · Elevated 5xx</h3>
  <select @change="\${e => s.sev = e.target.value}"><option>SEV-1</option><option selected>SEV-2</option><option>SEV-3</option></select>
  <label><input type="checkbox" checked="\${() => s.rb}" @change="\${e => s.rb = e.target.checked}" /> Auto-rollback previous deploy</label>
  <textarea placeholder="Root cause or mitigation…" @input="\${e => s.note = e.target.value}"></textarea>
  <button type="submit">Execute mitigation</button>
</form>\`;`,
    vanilla: `<form id="f" style="display:grid;gap:12px;font:14px system-ui"><h3>Incident #4092 · Elevated 5xx</h3>
<select name="sev"><option>SEV-1</option><option selected>SEV-2</option><option>SEV-3</option></select>
<label><input type="checkbox" name="rb" checked> Auto-rollback previous deploy</label>
<textarea name="note" placeholder="Root cause or mitigation…"></textarea>
<button type="submit">Execute mitigation</button></form>
<script>document.getElementById('f').addEventListener('submit',e=>{e.preventDefault();const d=new FormData(e.target);window.postMessage({sev:d.get('sev'),rb:d.has('rb'),note:d.get('note')},'*');});</script>`,
    react: `import { useState } from 'react';
import { Button, Select, Switch } from '@cloudflare/kumo';
export function TriageForm({ onSubmit }) {
  const [sev, setSev] = useState('SEV-2');
  const [rb, setRb] = useState(true);
  const [note, setNote] = useState('');
  return (
    <form className="flex flex-col gap-3" onSubmit={e => { e.preventDefault(); onSubmit({ sev, rb, note }); }}>
      <h3 className="text-lg font-semibold">Incident #4092 · Elevated 5xx</h3>
      <Select value={sev} onChange={e => setSev(e.target.value)} options={['SEV-1', 'SEV-2', 'SEV-3']} />
      <Switch checked={rb} onCheckedChange={setRb} label="Auto-rollback previous deploy" />
      <textarea className="rounded border p-2" value={note} onChange={e => setNote(e.target.value)} placeholder="Root cause or mitigation…" />
      <Button type="submit" variant="primary">Execute mitigation</Button>
    </form>
  );
}`,
  },
];

const TARGETS = [
  ['cosmic', 'cosmic JSON'],
  ['jsonRender', 'Vercel json-render'],
  ['a2ui', 'Google A2UI'],
  ['arrow', 'ArrowJS TS+HTML'],
  ['vanilla', 'Vanilla HTML/JS/CSS'],
  ['react', 'React/Kumo JSX'],
];

console.log('cosmic expanded benchmark (3 real agent UI tasks × 6 targets)\n');
const totals = Object.fromEntries(TARGETS.map(([k]) => [k, 0]));

for (const t of TASKS) {
  console.log(t.name);
  const baseTok = estTokens(t.cosmic);
  const parsed = JSON.parse(t.cosmic);
  const t0 = performance.now();
  for (let i = 0; i < 500; i++) normalizeRenderArgs(parsed);
  const normMs = (performance.now() - t0) / 500;

  for (const [k, label] of TARGETS) {
    const tok = estTokens(t[k]);
    totals[k] += tok;
    const ratio = (tok / baseTok).toFixed(2) + '×';
    const extra = k === 'cosmic' ? `  [validate: ${normMs.toFixed(3)}ms]` : '';
    console.log(`  ${label.padEnd(20)} ${String(t[k].length).padStart(4)} chars  (~${String(tok).padStart(3)} tok)  ${ratio.padStart(6)}${extra}`);
  }
  console.log('');
}

console.log('TOTAL ACROSS ALL 3 TASKS:');
const baseTotal = totals.cosmic;
for (const [k, label] of TARGETS) {
  console.log(`  ${label.padEnd(20)} ~${String(totals[k]).padStart(4)} tok  (${(totals[k] / baseTotal).toFixed(2)}× vs cosmic)`);
}

const tree = col({ gap: 12, pad: 16 },
  row({ gap: 12 }, { id: 'a', grow: 1, h: 78 }, { id: 'b', grow: 1, h: 78 }, { id: 'c', grow: 1, h: 78 }),
  { id: 'slider', h: 52 },
  { id: 'table', h: 240 },
);
const l0 = performance.now();
for (let i = 0; i < 1000; i++) solveLayout(tree, 960);
console.log(`\nsolveLayout() avg over 1,000 passes: ${((performance.now() - l0) / 1000).toFixed(4)} ms/pass`);
