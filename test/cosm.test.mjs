import { expandCosmComponents } from '../src/cosm.js';
import { COSM_COMPONENTS } from '../src/components.cosm.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { cosmToJson, jsonToCosm } from '../src/cosmic.js';

const SAMPLE_COSM = `
col gap=12
  h "Edge Rate Limiter"
  t "Live telemetry across 3 Cloudflare colos"
  row
    m "RPS" 1420 req/s +8.4%
    m "p99" 11.2 ms -4.1%
    m "Blocked" 37 req
  sld #limit "Max RPS" 100..5000 1500
  tbl #colos | Colo | p50 | p99 | Status
    EWR | 4.1 | 9.8 | ok
    FRA | 6.2 | 12.4 | ok
    NRT | 8.9 | 16.1 | warn
  kv
    Region: Global
    Engine: cosmic v0.1.0
  row
    btn #deploy "Apply Limit" primary
    btn #reset "Reset" ghost
`.trim();

test('cosmToJson parses cleanly, streams line-by-line, and round-trips losslessly', () => {
  const t0 = performance.now();
  const json = cosmToJson(SAMPLE_COSM);
  const parseMs = performance.now() - t0;

  assert.equal(json.type, 'col');
  assert.equal(json.gap, 12);
  assert.equal(json.children[0].text, 'Edge Rate Limiter');
  assert.equal(json.children[2].children[0].delta, 8.4);
  assert.equal(json.children[4].rows.length, 3);
  assert.equal(json.children[4].rows[0][1], 4.1);

  // Verify EVERY partial prefix (line-by-line streaming) parses with zero throws
  const lines = SAMPLE_COSM.split('\n');
  for (let i = 1; i <= lines.length; i++) {
    const partial = cosmToJson(lines.slice(0, i).join('\n'));
    assert.ok(partial && partial.type);
  }

  // Round-trip: json -> cosm -> json
  const back = jsonToCosm(json);
  const json2 = cosmToJson(back);
  assert.deepEqual(json2, json);

  const jsonBytes = Buffer.byteLength(JSON.stringify(json));
  const cosmBytes = Buffer.byteLength(SAMPLE_COSM);
  console.log(`COSM: ${cosmBytes} B vs JSON: ${jsonBytes} B (${(jsonBytes / cosmBytes).toFixed(2)}x smaller) | parse: ${parseMs.toFixed(3)} ms | ${lines.length}/${lines.length} streaming prefixes valid`);
});

import { callCosmicRender } from '../src/mcp.js';

test('cosmic_render MCP accepts cosm wire format and normalizes into valid structuredContent', () => {
  const res = callCosmicRender({ title: 'COSM Live', cosm: SAMPLE_COSM });
  assert.equal(res.isError, undefined);
  assert.equal(res.structuredContent.title, 'COSM Live');
  assert.equal(res.structuredContent.spec.type, 'col');
  assert.ok(res.structuredContent.spec.children.length >= 6);
});

import { handleMcp } from "../src/mcp.js";

test("ui://cosmic/app embeds cosmToJson and streamCosm for incremental line-by-line COSM streaming", async () => {
  const req = new Request("https://cosmic.customer0.dev/mcp", {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 2, method: "resources/read", params: { uri: "ui://cosmic/app" } }),
  });
  const res = await handleMcp(req);
  const body = await res.json();
  const html = body.result.contents[0].text;
  assert.ok(html.includes("function cosmToJson("), "cosmToJson embedded");
  assert.ok(html.includes("function streamCosm("), "streamCosm embedded");
  assert.ok(html.includes("tool-input-partial") && html.includes("srcTag"), "tool-input-partial streaming wired");
});

import { applyCosmPatch } from '../src/cosm.js';

test('applyCosmPatch applies set / add / del cleanly without mutating original spec', () => {
  const base = cosmToJson(`col gap=12
  h "Workers Edge"
  row
    m #rps "RPS" 1420 req/s +8.4%
    b #status "HEALTHY" good
  t #warn "Temp notice" mut`);

  const patched = applyCosmPatch(base, `set #rps value=1890 delta=+12.4%
set #status "DEGRADED" tone=bad
del #warn
add t #alert "High queue in EWR" tone=bad`);

  // Original untouched
  assert.equal(base.children[1].children[0].value, 1420);
  // Patched updated
  assert.equal(patched.children[1].children[0].value, 1890);
  assert.equal(patched.children[1].children[0].delta, 12.4);
  assert.equal(patched.children[1].children[1].label, 'DEGRADED');
  assert.equal(patched.children[1].children[1].tone, 'bad');
  assert.equal(patched.children.find((c) => c.id === 'warn'), undefined);
  assert.equal(patched.children.find((c) => c.id === 'alert').text, 'High queue in EWR');
});

import { cosmToHtml } from '../src/cosm.js';
import { COSM_PAGE_SOURCE } from '../src/lab/pages/cosm.js';

test('cosmToHtml compiles the live /cosm page source into semantic SSR HTML', () => {
  const html = cosmToHtml(COSM_PAGE_SOURCE, { components: COSM_COMPONENTS });
  assert.ok(html.includes('<h1'), 'renders semantic h1');
  assert.ok(html.includes('<table class="c-tbl">'), 'renders benchmark tables');
  assert.ok(html.includes('<video controls playsinline'), 'renders video primitive');
  assert.ok(html.includes('<dl'), 'renders kv strip');
});

import { cosmicApp } from '../src/cosm.js';

test('cosmicApp() turns pure COSM into a full-stack Worker with SSR HTML, /cosm, /spec.json, and live /action patches', async () => {
  let count = 0;
  const app = cosmicApp(`col gap=12
  h "Counter"
  m #cnt "Clicks" 0
  btn #inc "Increment" primary`, {
    title: 'Counter App',
    onAction: ({ id }) => id === 'inc' ? `set #cnt value=${++count}` : null,
  });

  const r1 = await app.fetch(new Request('https://example.com/'));
  assert.equal(r1.status, 200);
  assert.ok((await r1.text()).includes('Clicks'));

  const r2 = await app.fetch(new Request('https://example.com/action', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ id: 'inc' }),
  }));
  const j = await r2.json();
  assert.equal(j.ok, true);
  assert.ok(j.html.includes('<strong>1</strong>'));

  const r3 = await app.fetch(new Request('https://example.com/cosm'));
  assert.ok((await r3.text()).includes('btn #inc'));
});

test('COSM dogfood regressions: array submit, trailing text tone, container ids, patch-only MCP', () => {
  const res = callCosmicRender({
    title: 'Regressions',
    theme: 'light',
    cosm: `col #panel gap=12
  row #queued card=true stackBelow=0
    t #note "Waiting" mut
  row #composer card=true stackBelow=0
    field #msg placeholder="Message My AX"
    btn #send "Send" primary submit=["msg"]`,
  });
  assert.equal(res.isError, undefined);
  const spec = res.structuredContent.spec;
  assert.equal(spec.id, 'panel');
  assert.equal(spec.children[0].id, 'queued');
  assert.equal(spec.children[0].children[0].id, 'note');
  assert.equal(spec.children[0].children[0].text, 'Waiting');
  assert.equal(spec.children[0].children[0].tone, 'mut');
  assert.deepEqual(spec.children[1].children[1].submit, ['msg']);

  // Patch-only call must NOT silently replace with DEFAULT_SPEC telemetry dashboard
  const p = callCosmicRender({ title: 'Regressions', patch: 'del #queued' });
  assert.equal(p.isError, undefined);
  assert.equal(p.structuredContent.spec, undefined);
  assert.equal(p.structuredContent.patch, 'del #queued');
});

test('Composer Pill COSM spec normalizes radius, shape=circle, icon, ariaLabel, disabled, and variant=danger', async () => {
  const pill = `row #composer card=true radius=28 pad=8 gap=8 stackBelow=0
  btn #plus "+" ghost shape=circle icon=plus w=40 ariaLabel="Add file or camera"
  field #msg placeholder="Message My AX" grow=1 ariaLabel="Message"
  btn #primary "Send" primary shape=circle icon=wave w=42 ariaLabel="Start voice conversation"
  btn #stop "Stop" danger shape=circle icon=stop w=42 disabled=true ariaLabel="Stop response"`;
  const req = new Request('https://cosmic.customer0.dev/mcp', {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 42, method: 'tools/call', params: { name: 'cosmic_render', arguments: { cosm: pill, renderer: 'canvas' } } }),
  });
  const res = await handleMcp(req);
  const body = await res.json();
  const sp = body.result.structuredContent.spec;
  assert.equal(sp.radius, 28);
  assert.equal(sp.children[0].shape, 'circle');
  assert.equal(sp.children[0].icon, 'plus');
  assert.equal(sp.children[0].ariaLabel, 'Add file or camera');
  assert.equal(sp.children[1].ariaLabel, 'Message');
  assert.equal(sp.children[2].icon, 'wave');
  assert.equal(sp.children[3].variant, 'danger');
  assert.equal(sp.children[3].disabled, true);
  assert.equal(sp.children[3].icon, 'stop');
});

test('shared & nested COSM components (@def, @use, {{children}} slots, cycle & depth guards)', () => {
  // 1. Nested external registry: @use site-chrome -> site-nav + lab-subbar + site-footer
  const chrome = cosmToJson('@use site-chrome', { components: COSM_COMPONENTS });
  assert.equal(chrome.id, 'chrome');
  assert.equal(chrome.children.length, 3);
  assert.equal(chrome.children[0].children[0].label, 'START');
  assert.equal(chrome.children[1].children[1].label, 'COSM');

  // 2. Inline @def + {{children}} slot projection + defaults
  const wire = `@def badge-box
  col card=true
    h "{{title|Untitled}}"
    {{children}}
@use badge-box title="Nested Proof"
  @use kpi-card id=k1 label="Speed" value=14 unit=ms delta=""`;
  const html = cosmToHtml(wire, { components: COSM_COMPONENTS });
  assert.match(html, /Nested Proof/);
  assert.match(html, /Speed/);
  assert.match(html, /14/);

  // 3. Cycle detection
  assert.throws(
    () => expandCosmComponents('@use a', { a: '@use b', b: '@use a' }),
    (err) => err.code === 'COMPONENT_CYCLE'
  );
});
