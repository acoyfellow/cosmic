import { describe, test, expect } from 'bun:test';
import { cosmToHtml, cosmicApp } from '../src/cosm.js';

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
