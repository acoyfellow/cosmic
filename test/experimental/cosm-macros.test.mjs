import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  expandMacros,
  expandMacrosDetailed,
  parseCosm,
  serializeCosm,
  averageCompression,
  defaultRegistry,
  PATTERNS,
  MacroError,
  CosmParseError,
} from '../../src/experimental/cosm-macros.mjs';

test('expands kpi-row and composer macros', () => {
  const kpi = expandMacros('@use kpi-row rps=1420 p99=11.2 err=0.08', defaultRegistry);
  assert.equal(kpi, 'row #kpis gap=8\n  m "RPS" 1420 req/s\n  m "p99" 11.2 ms\n  m "err" 0.08%');
  const comp = expandMacros('@use composer placeholder="Message My AX"', defaultRegistry);
  assert.match(comp, /inp #msg "Message My AX" grow/);
});

test('nested expansion, cycle detection, and depth guard', () => {
  const { text, stats } = expandMacrosDetailed('@use dashboard title="Edge" rps=1420 p99=11.2 err=0.08', defaultRegistry);
  assert.equal(stats.expansions, 2);
  assert.equal(stats.maxDepth, 2);
  assert.ok(!text.includes('@use'));
  assert.throws(() => expandMacros('@use a', { a: '@use b', b: '@use a' }), (e) => e instanceof MacroError && e.code === 'MACRO_CYCLE');
  const chain = {};
  for (let i = 0; i < 12; i++) chain[`m${i}`] = i === 11 ? 'h "end"' : `@use m${i + 1}`;
  assert.throws(() => expandMacros('@use m0', chain, { maxDepth: 4 }), (e) => e.code === 'MACRO_DEPTH_EXCEEDED');
  assert.throws(() => expandMacros('@use kpi-row rps=1', defaultRegistry), (e) => e.code === 'MACRO_MISSING_PARAM');
  assert.throws(() => expandMacros('@use composer placeholder="unterminated', defaultRegistry), CosmParseError);
});

test('round-trips all 5 patterns and compresses >2x on average', () => {
  const bench = averageCompression(PATTERNS, defaultRegistry);
  assert.ok(bench.average.bytesRatio > 2);
  assert.ok(bench.average.tokensRatio > 2);
  for (const p of PATTERNS) {
    const ast = parseCosm(expandMacros(p.source, defaultRegistry));
    assert.deepEqual(parseCosm(serializeCosm(ast)), ast);
  }
});
