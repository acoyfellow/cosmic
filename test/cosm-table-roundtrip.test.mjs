import { describe, it, expect } from 'bun:test';
import { cosmToJson, jsonToCosm } from '../src/cosm.js';
import { embedWcJS } from '../src/embed-wc.js';

describe('COSM table parsing, alignment & <cosmic-app>.patch()', () => {
  it('BUG 1: parses bare table with pipe header on its own line (no crash)', () => {
    const out = cosmToJson('col\n  table\n    | What | Clef |\n    | Nests | 5 |');
    expect(out.type).toBe('col');
    expect(out.children.length).toBe(1);
    expect(out.children[0]).toEqual({
      type: 'table',
      columns: ['What', 'Clef'],
      rows: [['Nests', 5]],
    });
  });

  it('BUG 1b: skips markdown separator rows in pipe tables', () => {
    const out = cosmToJson('col\n  table #t\n    | What | Clef | Dice |\n    | --- | ---: | :---: |\n    | Nests | 5 | 4 |');
    expect(out.children[0]).toEqual({
      type: 'table',
      id: 't',
      columns: ['What', 'Clef', 'Dice'],
      rows: [['Nests', 5, 4]],
    });
  });

  it('BUG 2: round-trips jsonToCosm -> cosmToJson losslessly when first header is empty', () => {
    const spec = {
      type: 'table',
      id: 'd',
      h: 196,
      columns: ['', 'Clef', 'Dice'],
      rows: [['Nests now', 5, 4]],
    };
    const wire = jsonToCosm(spec);
    const parsed = cosmToJson(wire);
    expect(parsed.columns).toEqual(['', 'Clef', 'Dice']);
    expect(parsed.rows).toEqual([['Nests now', 5, 4]]);
    expect(parsed.id).toBe('d');
    expect(parsed.h).toBe(196);
  });

  it('BUG 2b: round-trips empty middle header cells without shifting columns', () => {
    const spec = {
      type: 'table',
      columns: ['Name', '', 'Score'],
      rows: [['Alpha', 'ok', 99]],
    };
    const parsed = cosmToJson(jsonToCosm(spec));
    expect(parsed.columns).toEqual(['Name', '', 'Score']);
    expect(parsed.rows).toEqual([['Alpha', 'ok', 99]]);
  });

  it('BUG 3: keeps bare words before the first pipe as the first column heading', () => {
    const out = cosmToJson('table #d h=196 So far | Clef | Dice\n  Nests | 6 | 7');
    expect(out.id).toBe('d');
    expect(out.h).toBe(196);
    expect(out.columns).toEqual(['So far', 'Clef', 'Dice']);
    expect(out.rows).toEqual([['Nests', 6, 7]]);
  });

  it('BUG 5: strips surrounding quotes from table headers and cells', () => {
    const out = cosmToJson('table | "So far" | \'Clef\'\n  "Nests now" | 5');
    expect(out.columns).toEqual(['So far', 'Clef']);
    expect(out.rows).toEqual([['Nests now', 5]]);
  });

  it('handles inline tbl header with trailing pipe cleanly', () => {
    const out = cosmToJson('tbl | A | B |\n  foo | 1');
    expect(out.columns).toEqual(['A', 'B']);
    expect(out.rows).toEqual([['foo', 1]]);
  });

  it('BUG 4 & REQUEST: /embed.js ships per-column numeric alignment and <cosmic-app>.patch()', () => {
    const js = embedWcJS();
    expect(js).toContain('function applyCosmPatch');
    expect(js).toContain('function cosmToJson');
    expect(js).toContain('patch(patchText)');
    expect(js).toContain('var colNum = n.rows.length > 0 && n.rows.every');
    // Verify the generated ESM parses cleanly
    const stripped = js.replace(/\bexport\s+(?=(function|class)\b)/g, '').replace(/import\.meta/g, '({url:"https://cosmic.customer0.dev/embed.js"})');
    expect(() => new Function(stripped)).not.toThrow();
  });
});
