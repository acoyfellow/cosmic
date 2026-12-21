#!/usr/bin/env bun
// Reproducible benchmark: cosmic JSON spec vs React/Kumo JSX vs ArrowJS TS+HTML
// Run: bun run bench
import { solveLayout, row, col } from '../src/cosmic.js';
import { normalizeRenderArgs } from '../src/mcp.js';

const estTokens = (s) => Math.ceil(s.length / 4);

const CASES = [
  {
    name: 'Edge Cost Estimator (reactive slider + metric + badge + sortable/filterable table)',
    cosmic: {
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
    },
    jsx: `import { useState, useMemo } from 'react';
import { Surface, Badge, Input, Select, Table } from '@cloudflare/kumo';
const ROWS = [
  { name: 'Cloudflare Workers', price: 15, cold: 0, score: 99 },
  { name: 'Fly Machines', price: 28, cold: 180, score: 88 },
  { name: 'Vercel Edge', price: 42, cold: 12, score: 91 },
  { name: 'AWS Lambda', price: 58, cold: 240, score: 84 },
];
export function EdgeEstimator() {
  const [req, setReq] = useState(50);
  const [sort, setSort] = useState('Price');
  const [q, setQ] = useState('');
  const cost = (req * 0.3).toFixed(2);
  const tier = req <= 10 ? 'FREE TIER' : 'WORKERS PAID';
  const rows = useMemo(() => {
    const f = ROWS.filter((r) => !q || r.name.toLowerCase().includes(q.toLowerCase()));
    const key = sort === 'Cold start' ? 'cold' : sort === 'Score' ? 'score' : 'price';
    return [...f].sort((a, b) => a[key] - b[key]);
  }, [q, sort]);
  return (
    <div className="flex flex-col gap-3.5">
      <div className="grid grid-cols-2 gap-3">
        <Surface className="p-4"><div className="text-xs uppercase text-kumo-subtle">Est. monthly cost</div><div className="text-2xl font-semibold tabular-nums">{cost} <span className="text-sm text-kumo-subtle">USD</span></div></Surface>
        <div className="flex items-center"><Badge variant="brand">{tier}</Badge></div>
      </div>
      <label className="grid gap-1 text-sm"><span>Requests (M/mo): {req}M</span><input type="range" min={1} max={200} value={req} onChange={(e) => setReq(Number(e.target.value))} /></label>
      <div className="grid grid-cols-2 gap-3">
        <Select value={sort} onChange={(e) => setSort(e.target.value)} options={['Price', 'Cold start', 'Score']} />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search…" />
      </div>
      <Table columns={['Runtime', 'Price', 'Cold start', 'Score']} rows={rows.map((r) => [r.name, r.price, r.cold, r.score])} />
    </div>
  );
}`,
    arrow: `import { reactive, html } from '@arrow-js/core';
const ROWS = [
  { name: 'Cloudflare Workers', price: 15, cold: 0, score: 99 },
  { name: 'Fly Machines', price: 28, cold: 180, score: 88 },
  { name: 'Vercel Edge', price: 42, cold: 12, score: 91 },
  { name: 'AWS Lambda', price: 58, cold: 240, score: 84 },
];
const s = reactive({ req: 50, sort: 'Price', q: '' });
const filtered = () => {
  const key = s.sort === 'Cold start' ? 'cold' : s.sort === 'Score' ? 'score' : 'price';
  return ROWS.filter((r) => !s.q || r.name.toLowerCase().includes(s.q.toLowerCase())).sort((a, b) => a[key] - b[key]);
};
export default html\`
  <div class="col">
    <div class="row">
      <div class="card"><small>Est. monthly cost</small><strong>\${() => (s.req * 0.3).toFixed(2)} USD</strong></div>
      <span class="badge">\${() => s.req <= 10 ? 'FREE TIER' : 'WORKERS PAID'}</span>
    </div>
    <label>Requests (M/mo): \${() => s.req}M
      <input type="range" min="1" max="200" value="\${() => s.req}" @input="\${(e) => { s.req = +e.target.value }}" />
    </label>
    <div class="row">
      <select @change="\${(e) => { s.sort = e.target.value }}">
        <option>Price</option><option>Cold start</option><option>Score</option>
      </select>
      <input placeholder="Search…" @input="\${(e) => { s.q = e.target.value }}" />
    </div>
    <table>
      <thead><tr><th>Runtime</th><th>Price</th><th>Cold start</th><th>Score</th></tr></thead>
      <tbody>\${() => filtered().map((r) => html\`<tr><td>\${r.name}</td><td>\${r.price}</td><td>\${r.cold}</td><td>\${r.score}</td></tr>\`)}</tbody>
    </table>
  </div>
\`;`,
  },
];

console.log('cosmic reproducible benchmark (bun run bench)\n');
for (const c of CASES) {
  const cosmicJson = JSON.stringify(c.cosmic);
  const t0 = performance.now();
  for (let i = 0; i < 1000; i++) normalizeRenderArgs(c.cosmic);
  const normMs = (performance.now() - t0) / 1000;

  const ct = estTokens(cosmicJson);
  const jt = estTokens(c.jsx);
  const at = estTokens(c.arrow);

  console.log(`Case: ${c.name}`);
  console.log(`  cosmic JSON : ${cosmicJson.length} chars (~${ct} tok)  [validate+normalize: ${normMs.toFixed(3)} ms]`);
  console.log(`  React/Kumo  : ${c.jsx.length} chars (~${jt} tok)  [${(jt / ct).toFixed(2)}× more tokens than cosmic]`);
  console.log(`  ArrowJS TS  : ${c.arrow.length} chars (~${at} tok)  [${(at / ct).toFixed(2)}× more tokens than cosmic]\n`);
}

const tree = col({ gap: 12, pad: 16 },
  row({ gap: 12 }, { id: 'a', grow: 1, h: 78 }, { id: 'b', grow: 1, h: 78 }, { id: 'c', grow: 1, h: 78 }),
  { id: 'slider', h: 52 },
  { id: 'table', h: 240 },
);
const l0 = performance.now();
for (let i = 0; i < 1000; i++) solveLayout(tree, 960);
const layMs = (performance.now() - l0) / 1000;
console.log(`solveLayout() avg over 1,000 passes: ${layMs.toFixed(4)} ms/pass`);
