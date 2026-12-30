import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mcpToolsToCosm } from '../src/mcp2cosm.js';
import { lintCosm, diffCosm } from '../src/cosm-check.js';
import { cosmToJson, applyCosmPatch } from '../src/cosm.js';
import worker from '../src/index.js';

test('mcpToolsToCosm compiles MCP tools/list schemas into interactive COSM/2 cockpit that round-trips cleanly', () => {
  const tools = [
    {
      name: 'deploy_worker',
      description: 'Deploy a Cloudflare Worker to production.',
      inputSchema: {
        type: 'object',
        required: ['service'],
        properties: {
          service: { type: 'string', description: 'Worker name' },
          env: { type: 'string', enum: ['dev', 'staging', 'prod'], default: 'prod' },
          concurrency: { type: 'integer', minimum: 1, maximum: 128, default: 64 },
          dryRun: { type: 'boolean', default: true },
        },
      },
    },
  ];
  const res = mcpToolsToCosm(tools, { title: 'Worker Ops' });
  assert.ok(res.cosm.includes('h "Worker Ops" size=22'));
  assert.ok(res.cosm.includes('sel #deploy-worker-env "Env" "dev|staging|prod" value="prod"'));
  assert.ok(res.cosm.includes('sld #deploy-worker-concurrency "Concurrency" 1..128 64'));
  assert.ok(res.cosm.includes('tgl #deploy-worker-dryrun "Dry Run" on'));
  assert.ok(res.cosm.includes('submit=[deploy-worker-service,deploy-worker-env,deploy-worker-concurrency,deploy-worker-dryrun]'));

  const spec = cosmToJson(res.cosm);
  assert.equal(spec.type, 'col');
  const lint = lintCosm(res.cosm);
  assert.equal(lint.ok, true, JSON.stringify(lint.errors));
});

test('lintCosm catches duplicate #ids and broken expr / submit / filterTable references', () => {
  const bad = [
    'col',
    '  in #q "Search" filterTable=missing_tbl',
    '  sld #req "Reqs" 1..100 10',
    '  sld #req "Dup" 1..100 20',
    '  m #cost "Cost" expr="$nope * 2"',
    '  btn #go "Go" submit=[q,ghost]',
  ].join('\n');
  const res = lintCosm(bad);
  assert.equal(res.ok, false);
  const codes = res.errors.map((e) => e.code);
  assert.ok(codes.includes('duplicate_id'));
  assert.ok(codes.includes('missing_ref'));
  assert.ok(codes.includes('missing_expr_ref'));
});

test('diffCosm emits minimal applyCosmPatch delta that applies cleanly onto beforeSpec', () => {
  const before = [
    'col',
    '  h #title "Edge Status"',
    '  m #p99 "p99" "11ms"',
    '  btn #old "Legacy" ghost',
    '  btn #ship "Deploy" primary',
  ].join('\n');
  const after = [
    'col',
    '  h #title "Edge Status"',
    '  m #p99 "p99" "8ms"',
    '  btn #ship "Ship Now" primary',
  ].join('\n');

  const d = diffCosm(before, after);
  assert.ok(d.patch.includes('set #p99 value="8ms"'));
  assert.ok(d.patch.includes('set #ship label="Ship Now"'));
  assert.ok(d.patch.includes('del #old'));
  assert.ok(d.stats.patchBytes < d.stats.fullBytes);

  // Verify the generated patch actually applies cleanly via applyCosmPatch
  const patched = applyCosmPatch(cosmToJson(before), d.patch);
  const byId = Object.fromEntries(patched.children.filter((c) => c.id).map((c) => [c.id, c]));
  assert.equal(byId.p99.value, '8ms');
  assert.equal(byId.ship.label, 'Ship Now');
  assert.equal(byId.old, undefined);
});

test('POST /api/mcp2cosm returns COSM/2 cockpit + lint-clean spec', async () => {
  const res = await worker.fetch(
    new Request('https://cosmic.customer0.dev/api/mcp2cosm', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        title: 'Quick MCP',
        tools: [{ name: 'ping', description: 'Ping host', inputSchema: { type: 'object', properties: { host: { type: 'string' } } } }],
      }),
    }),
    {}
  );
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.ok, true);
  assert.ok(data.cosm.includes('Run Ping'));
  assert.equal(data.lint.ok, true);
});
