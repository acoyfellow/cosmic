import assert from 'node:assert/strict';
import { test } from 'node:test';
import { htmlToCosm } from '../src/html2cosm.js';
import { cosmToJson, cosmToHtml } from '../src/cosm.js';
import worker from '../src/index.js';

test('htmlToCosm converts a full HTML form with auto-wired submit=[...] and round-trips through cosmToJson + cosmToHtml', () => {
  const html = `<!doctype html>
  <html><head><title>Deploy</title><style>body{color:red}</style><script>alert(1)</script></head>
  <body>
    <main>
      <div class="wrapper"><div><div>
        <h1>Deploy Worker</h1>
        <p>Configure your edge deployment.</p>
        <form>
          <label for="svc">Service name</label>
          <input id="svc" type="text" placeholder="edge-api" />
          <label>Concurrency <input id="conc" type="range" min="1" max="128" value="64" /></label>
          <label><input id="live" type="checkbox" checked /> Auto-refresh</label>
          <label for="env">Environment</label>
          <select id="env"><option>dev</option><option selected>prod</option></select>
          <button type="submit" class="primary">Ship now</button>
        </form>
      </div></div></div>
    </main>
  </body></html>`;

  const res = htmlToCosm(html);
  assert.ok(res.cosm.includes('h "Deploy Worker" size=24'));
  assert.ok(res.cosm.includes('in #svc "Service name" placeholder="edge-api"'));
  assert.ok(res.cosm.includes('sld #conc "Concurrency" 1..128 64'));
  assert.ok(res.cosm.includes('tgl #live "Auto-refresh" on'));
  assert.ok(res.cosm.includes('sel #env "Environment" "dev|prod" value="prod"'));
  assert.ok(res.cosm.includes('btn #ship-now "Ship now" primary submit=[svc,conc,live,env]'));
  assert.ok(!res.cosm.includes('alert(1)'));
  assert.ok(res.stats.droppedTags >= 1);
  assert.ok(res.stats.cosmBytes < res.stats.htmlBytes);

  // Must parse cleanly into valid Cosmic JSON and SSR HTML
  const spec = cosmToJson(res.cosm);
  assert.equal(spec.type, 'col');
  assert.ok(Array.isArray(spec.children) && spec.children.length >= 2);
  const ssr = cosmToHtml(spec);
  assert.ok(ssr.includes('Deploy Worker'));
  assert.ok(ssr.includes('Ship now'));
});

test('htmlToCosm converts HTML tables into COSM/2 pipe tables', () => {
  const html = `
    <table id="runtimes">
      <thead><tr><th>Runtime</th><th>p99</th><th>Status</th></tr></thead>
      <tbody>
        <tr><td>Cloudflare Workers</td><td>11ms</td><td>live</td></tr>
        <tr><td>AWS Lambda</td><td>240ms</td><td>warm</td></tr>
      </tbody>
    </table>`;
  const res = htmlToCosm(html);
  assert.ok(res.cosm.includes('table #runtimes'));
  assert.ok(res.cosm.includes('| Runtime | p99 | Status'));
  assert.ok(res.cosm.includes('| Cloudflare Workers | 11ms | live'));
  assert.ok(res.cosm.includes('| AWS Lambda | 240ms | warm'));
  const spec = cosmToJson(res.cosm);
  const tbl = spec.children.find((c) => c.type === 'table');
  assert.ok(tbl);
  assert.deepEqual(tbl.columns, ['Runtime', 'p99', 'Status']);
  assert.equal(tbl.rows.length, 2);
});

test('htmlToCosm strips XSS scripts, inline handlers, and hidden nodes', () => {
  const evil = `
    <div>
      <script>fetch("https://evil.test")</script>
      <div style="display:none">secret hidden</div>
      <div hidden>also hidden</div>
      <button onclick="stealCookies()" class="danger">Reset</button>
    </div>`;
  const res = htmlToCosm(evil);
  assert.ok(!res.cosm.includes('evil.test'));
  assert.ok(!res.cosm.includes('stealCookies'));
  assert.ok(!res.cosm.includes('secret hidden'));
  assert.ok(!res.cosm.includes('also hidden'));
  assert.ok(res.cosm.includes('btn #reset "Reset" danger'));
});

test('POST /api/html2cosm returns COSM/2, parsed spec, and compression stats', async () => {
  const embedRes = await worker.fetch(new Request('https://cosmic.customer0.dev/embed'), {});
  const embedHtml = await embedRes.text();
  const apiRes = await worker.fetch(
    new Request('https://cosmic.customer0.dev/api/html2cosm', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ html: embedHtml }),
    }),
    {}
  );
  assert.equal(apiRes.status, 200);
  const data = await apiRes.json();
  assert.equal(data.ok, true);
  assert.ok(data.cosm.includes('Live DOM inside a canvas card.'));
  assert.equal(data.spec.type, 'col');
  assert.ok(data.stats.ratio > 2, `expected >2x shrink, got ${data.stats.ratio}x`);
});
