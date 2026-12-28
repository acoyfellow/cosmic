import { describe, it, expect } from 'bun:test';
import { cosmToJson, jsonToCosm } from '../src/cosm.js';

describe('COSM table parsing & lossless round-trip', () => {
  it('parses bare table with pipe header on its own line (no crash)', () => {
    const out = cosmToJson('col\n  table\n    | What | Clef |\n    | Nests | 5 |');
    expect(out.type).toBe('col');
    expect(out.children.length).toBe(1);
    expect(out.children[0]).toEqual({
      type: 'table',
      columns: ['What', 'Clef'],
      rows: [['Nests', 5]],
    });
  });

  it('skips markdown separator rows in pipe tables', () => {
    const out = cosmToJson('col\n  table #t\n    | What | Clef | Dice |\n    | --- | ---: | :---: |\n    | Nests | 5 | 4 |');
    expect(out.children[0]).toEqual({
      type: 'table',
      id: 't',
      columns: ['What', 'Clef', 'Dice'],
      rows: [['Nests', 5, 4]],
    });
  });

  it('round-trips jsonToCosm -> cosmToJson losslessly when first header is empty', () => {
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

  it('round-trips empty middle header cells without shifting columns', () => {
    const spec = {
      type: 'table',
      columns: ['Name', '', 'Score'],
      rows: [['Alpha', 'ok', 99]],
    };
    const parsed = cosmToJson(jsonToCosm(spec));
    expect(parsed.columns).toEqual(['Name', '', 'Score']);
    expect(parsed.rows).toEqual([['Alpha', 'ok', 99]]);
  });

  it('handles inline tbl header with trailing pipe cleanly', () => {
    const out = cosmToJson('tbl | A | B |\n  foo | 1');
    expect(out.columns).toEqual(['A', 'B']);
    expect(out.rows).toEqual([['foo', 1]]);
  });
});
