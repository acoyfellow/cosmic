import { describe, test, expect } from 'bun:test';
import { cosmToHtml, cosmToJson, cosmicApp } from '../src/cosm.js';

const SPA_SPEC = {
  type: 'col',
  children: [
    { type: 'heading', text: 'Almanac SPA' },
    { type: 'badge', id: 'status', label: 'Ready', tone: 'brand' },
    {
      type: 'tabs',
      id: 'view',
      active: 'overview',
      tabs: [
        {
          id: 'overview',
          label: 'Overview',
          child: {
            type: 'col',
            children: [
              { type: 'field', id: 'q', placeholder: 'Filter...', filterTable: 'tbl' },
              { type: 'select', id: 'sortBy', options: ['Name', 'Score'], sortTable: 'tbl' },
              { type: 'slider', id: 'req', label: 'Requests', min: 0, max: 100, value: 10 },
              { type: 'metric', id: 'doubled', label: '2x', value: '20', expr: '$req * 2' },
              { type: 'toggle', id: 'live', label: 'Live', value: true },
              { type: 'checkbox', id: 'chk', label: 'Strict', checked: true },
              { type: 'progress', id: 'prog', label: 'Coverage', value: 75 },
              { type: 'sparkline', id: 'spk', label: 'Trend', data: [1, 4, 2, 8] },
              { type: 'textarea', id: 'notes', placeholder: 'Notes' },
              { type: 'table', id: 'tbl', columns: ['Name', 'Score'], rows: [['Beta', 40], ['Alpha', 95], ['Gamma', 12]] },
              { type: 'button', id: 'syncBtn', label: 'Sync', variant: 'primary', submit: ['q', 'req', 'live'] },
            ],
          },
        },
        {
          id: 'matrix',
          label: 'Gap Matrix',
          child: { type: 'slot', id: 'gapSlot', name: 'gap-matrix' },
        },
      ],
    },
  ],
};

describe('cosmicApp SSR -> fast client-side SPA hydration', () => {
  test('cosmToHtml emits semantic SSR HTML for all interactive controls + tabs + slot', () => {
    const html = cosmToHtml(SPA_SPEC);
    expect(html).toContain('role="tablist"');
    expect(html).toContain('data-tab-id="overview"');
    expect(html).toContain('data-tab-id="matrix"');
    expect(html).toContain('data-tab-panel="matrix" hidden');
    expect(html).toContain('data-filter-table="tbl"');
    expect(html).toContain('data-sort-table="tbl"');
    expect(html).toContain('data-expr="$req * 2"');
    expect(html).toContain('data-submit="q,req,live"');
    expect(html).toContain('data-cosm-slot="gap-matrix"');
    expect(html).toContain('type="range"');
    expect(html).toContain('<textarea');
    expect(html).toContain('<progress');
    expect(html).toContain('<polyline');
  });

  test('cosmicApp returns targeted patch string on POST /action without requiring full HTML wipe', async () => {
    const app = cosmicApp(SPA_SPEC, {
      title: 'Almanac',
      onAction: ({ id, values }) => {
        if (id === 'syncBtn') return `set #status text="Synced ${values?.req}" tone=good`;
      },
    });
    const pageRes = await app.fetch(new Request('https://almanac.test/'));
    expect(pageRes.status).toBe(200);
    const html = await pageRes.text();
    expect(html).toContain('window.cosmicApp = api');
    expect(html).toContain('applyPatch');
    expect(html).toContain('mountSlots');
    expect(html).toContain('var __name=function(f){return f};');

    const actRes = await app.fetch(new Request('https://almanac.test/action', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ id: 'syncBtn', values: { req: 42 } }),
    }));
    const data = await actRes.json();
    expect(data.ok).toBe(true);
    expect(data.patch).toBe('set #status text="Synced 42" tone=good');
  });
});

describe('cosmicApp strict-CSP shell, external hydrationScript, typed patches & smol hooks', () => {
  test('supports opts.pageShell, hydrationScriptUrl, exposeSpec=false, readOnly, and request in onAction', async () => {
    let seenMethod = '';
    const app = cosmicApp({
      type: 'col',
      children: [
        { type: 'progress', id: 'tok', label: 'Budget', value: 128, max: 512, unit: ' tok', live: 'polite' },
        { type: 'slot', id: 'outSlot', name: 'output', child: { type: 'text', text: 'SSR fallback' } },
        { type: 'button', id: 'gen', label: 'Generate' },
      ],
    }, {
      hydrationScriptUrl: '/hydrate.js',
      exposeSpec: false,
      readOnly: true,
      headers: { 'content-security-policy': "default-src 'self'" },
      pageShell: (body, meta) => `<!doctype html><html><body><main id="app">${body}</main><script src="${meta.hydrationScriptUrl}"></script></body></html>`,
      onAction: ({ id, request }) => {
        seenMethod = request?.method || '';
        return [{ op: 'set', id: 'tok', props: { value: 256 } }];
      },
    });

    expect(typeof app.hydrationScript).toBe('string');
    expect(app.hydrationScript).toContain('preventDefault');

    const res = await app.fetch(new Request('https://smol.test/'));
    expect(res.headers.get('content-security-policy')).toBe("default-src 'self'");
    const html = await res.text();
    expect(html).toContain('<script src="/hydrate.js"></script>');
    expect(html).not.toContain('fonts.googleapis.com');
    expect(html).toContain('max="512"');
    expect(html).toContain('128 tok');
    expect(html).toContain('aria-live="polite"');
    expect(html).toContain('SSR fallback');

    const jsRes = await app.fetch(new Request('https://smol.test/hydrate.js'));
    expect(jsRes.status).toBe(200);
    expect(jsRes.headers.get('content-type')).toContain('javascript');
    expect(await jsRes.text()).toContain('var __name=function(f){return f};');

    const actRes = await app.fetch(new Request('https://smol.test/action', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ id: 'gen' }),
    }));
    const data = await actRes.json();
    expect(seenMethod).toBe('POST');
    expect(data.ops).toEqual([{ op: 'set', id: 'tok', props: { value: 256 } }]);
  });
});
import { resolveThemeTokens } from '../src/cosm.js';
import { normalizeRenderArgs } from '../src/mcp.js';

describe('shared theme token override across Canvas, Kumo, and cosmicApp SSR', () => {
  test('resolveThemeTokens sanitizes hex colors, aliases brand<->acc, and clamps radius', () => {
    const r = resolveThemeTokens({ mode: 'dark', bg: '#0b0f14', brand: '#38bdf8', fg: 'red;position:fixed', radius: 99 });
    expect(r.mode).toBe('dark');
    expect(r.palette.bg).toBe('#0b0f14');
    expect(r.palette.brand).toBe('#38bdf8');
    expect(r.palette.acc).toBe('#38bdf8');
    expect(r.palette.fg).toBe('#faf9f7'); // injection rejected, falls back to dark default
    expect(r.palette.radius).toBe(32);    // clamped to 32
    expect(r.overrides.fg).toBeUndefined();
  });

  test('cosmicApp applies shared theme tokens to default SSR :root and pageShell meta', async () => {
    const app = cosmicApp({ type: 'heading', text: 'Themed' }, {
      theme: 'dark',
      tokens: { bg: '#0b0f14', card: '#121821', brand: '#38bdf8', radius: 18 },
    });
    const html = await (await app.fetch(new Request('https://themed.test/'))).text();
    expect(html).toContain('--bg:#0b0f14');
    expect(html).toContain('--card:#121821');
    expect(html).toContain('--brand:#38bdf8');
    expect(html).toContain('--radius:18px');
  });

  test('normalizeRenderArgs accepts tokens and object theme for Canvas/Kumo', () => {
    const a = normalizeRenderArgs({ theme: 'dark', tokens: { bg: '#0b0f14', brand: '#38bdf8', radius: 16 }, spec: { type: 'text', text: 'hi' } });
    expect(a.theme).toBe('dark');
    expect(a.tokens).toEqual({ bg: '#0b0f14', brand: '#38bdf8', acc: '#38bdf8', radius: 16 });

    const b = normalizeRenderArgs({ theme: { mode: 'light', acc: '#7c3aed' }, spec: { type: 'text', text: 'hi' } });
    expect(b.theme).toBe('light');
    expect(b.tokens).toEqual({ acc: '#7c3aed', brand: '#7c3aed' });
  });
});
import { applyCosmOps } from '../src/cosm.js';

describe('cosmicApp request-scoped default state, /patch guard, getSpec & server-side applyCosmOps', () => {
  test('isolates visitors by default: POST /action does not leak to next GET / or /spec.json', async () => {
    const app = cosmicApp({
      type: 'col',
      children: [
        { type: 'badge', id: 'status', label: 'Initial', tone: 'brand' },
        { type: 'button', id: 'go', label: 'Go' },
      ],
    }, {
      onAction: () => [{ op: 'set', id: 'status', props: { label: 'Visitor A', tone: 'good' } }],
    });

    const act = await app.fetch(new Request('https://iso.test/action', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ id: 'go' }),
    }));
    const data = await act.json();
    expect(data.ok).toBe(true);
    expect(data.html).toContain('Visitor A');
    expect(data.spec.children[0].label).toBe('Visitor A');

    // Visitor B gets clean baseSpec, never Visitor A's mutation
    const bHtml = await (await app.fetch(new Request('https://iso.test/'))).text();
    expect(bHtml).toContain('Initial');
    expect(bHtml).not.toContain('Visitor A');
    const bSpec = await (await app.fetch(new Request('https://iso.test/spec.json'))).json();
    expect(bSpec.children[0].label).toBe('Initial');
  });

  test('rejects unauthenticated client POST /patch by default (403); allows only with allowClientPatch: true', async () => {
    const base = { type: 'col', children: [{ type: 'text', id: 'msg', text: 'Safe' }] };
    const locked = cosmicApp(base);
    const r403 = await locked.fetch(new Request('https://iso.test/patch', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ patch: 'set #msg text="Hacked"' }),
    }));
    expect(r403.status).toBe(403);
    expect((await r403.json()).error).toBe('client_patch_disabled');

    const open = cosmicApp(base, { allowClientPatch: true, sharedState: true });
    const r200 = await open.fetch(new Request('https://iso.test/patch', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ patch: 'set #msg text="Updated"' }),
    }));
    expect(r200.status).toBe(200);
    expect((await r200.json()).html).toContain('Updated');
    expect(await (await open.fetch(new Request('https://iso.test/'))).text()).toContain('Updated');
  });

  test('opts.getSpec enables per-request state and applyCosmOps handles set/del safely', async () => {
    const app = cosmicApp({ type: 'col', children: [{ type: 'text', id: 'who', text: 'anon' }] }, {
      getSpec: ({ request, baseSpec }) => {
        const u = new URL(request.url).searchParams.get('user') || 'anon';
        return applyCosmOps(baseSpec, [{ op: 'set', id: 'who', props: { text: `hi ${u}` } }]);
      },
    });
    const html = await (await app.fetch(new Request('https://iso.test/?user=jordan'))).text();
    expect(html).toContain('hi jordan');

    const afterDel = applyCosmOps(
      { type: 'col', children: [{ type: 'text', id: 'a', text: 'keep' }, { type: 'text', id: 'b', text: 'drop' }] },
      [{ op: 'del', id: 'b' }, { op: 'set', id: 'a', props: { text: 'kept', __proto__: { polluted: true } } }]
    );
    expect(afterDel.children.length).toBe(1);
    expect(afterDel.children[0].text).toBe('kept');
    expect(({}).polluted).toBeUndefined();
  });
});

test('cosmToHtml bar charts emit zero inline style= attributes for strict style-src self CSP', () => {
  const html = cosmToHtml({ type: 'bar', items: [{ label: 'COSM', value: 180 }, { label: 'HTML', value: 1200 }] });
  expect(html).not.toMatch(/style="/i);
  expect(html).toContain('<progress class="c-bar-prog win"');
});
import worker from '../src/index.js';

describe('GET /cosmic.js bundle + /lab/cosm live cosmicApp() SPA dogfood', () => {
  test('GET /cosmic.js exports self-contained cosmicApp() and theme/ops helpers', async () => {
    const res = await worker.fetch(new Request('https://cosmic.customer0.dev/cosmic.js'), {});
    expect(res.status).toBe(200);
    const js = await res.text();
    expect(js).toContain('export const COSM_PALETTES');
    expect(js).toContain('export function resolveThemeTokens');
    expect(js).toContain('export function applyCosmOps');
    expect(js).toContain('export function cosmicHydrationScript');
    expect(js).toContain('export function cosmicApp');
  });

  test('/lab/cosm serves live cosmicApp() SPA with /lab/cosm/hydrate.js and POST /lab/cosm/action', async () => {
    const htmlRes = await worker.fetch(new Request('https://cosmic.customer0.dev/lab/cosm'), {});
    expect(htmlRes.status).toBe(200);
    const html = await htmlRes.text();
    expect(html).toContain('id="app"');
    expect(html).toContain('/lab/cosm/hydrate.js');
    expect(html).toContain('data-filter-table="bpe-tbl"');
    expect(html).toContain('data-expr="$screens * 271"');

    const jsRes = await worker.fetch(new Request('https://cosmic.customer0.dev/lab/cosm/hydrate.js'), {});
    expect(jsRes.status).toBe(200);
    expect(jsRes.headers.get('content-type')).toContain('javascript');

    const actRes = await worker.fetch(new Request('https://cosmic.customer0.dev/lab/cosm/action', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ id: 'ping-edge', values: { screens: 200 } }),
    }), {});
    expect(actRes.status).toBe(200);
    const data = await actRes.json();
    expect(data.ok).toBe(true);
    expect(data.ops[0].props.label).toContain('saves 386,600 tok/day');
  });
});

test('cosmToJson defaults slider min/max/step so dragging never produces NaN', () => {
  const spec = cosmToJson('sld #rate "Sample rate" 0..100 35 unit=%');
  expect(spec.min).toBe(0);
  expect(spec.max).toBe(100);
  expect(spec.step).toBe(1);
  expect(spec.value).toBe(35);
});

test('/lab/floor serves SSR model floor matrix, external hydrate.js, and JSON feed', async () => {
  const { default: worker } = await import('../src/index.js');
  const r1 = await worker.fetch(new Request('http://127.0.0.1/lab/floor'), {});
  expect(r1.status).toBe(200);
  const html = await r1.text();
  expect(html).toContain('COSM/2 Inverted Model Floor');
  expect(html).toContain('gpt-6-luna');
  expect(html).toContain('smollm2:135m');
  expect(html).toContain('/lab/floor/hydrate.js');

  const r2 = await worker.fetch(new Request('http://127.0.0.1/lab/floor/hydrate.js'), {});
  expect(r2.status).toBe(200);
  expect(await r2.text()).toContain('__cosmicHydrate');

  const r3 = await worker.fetch(new Request('http://127.0.0.1/lab/floor/results.json'), {});
  expect(r3.status).toBe(200);
  const json = await r3.json();
  expect(json.results.length).toBe(12);
});
