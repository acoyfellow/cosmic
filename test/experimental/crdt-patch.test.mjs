import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PatchReplica,
  CosmPatchError,
  parseOp,
  parsePatch,
  formatOp,
  parseNode,
  formatNodeTokens,
  compareWrite,
} from '../../src/experimental/crdt-patch.mjs';

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffled(arr, seed) {
  const rnd = mulberry32(seed);
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const ACTORS = ['actor-1', 'actor-2', 'actor-3', 'actor-4', 'actor-5', 'actor-6'];

function generateOps({ seed, count = 1000, actors = ACTORS, poolSize = 60, addPool = 45 }) {
  const rnd = mulberry32(seed);
  const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
  const clocks = new Map(actors.map((a) => [a, 0]));
  const types = ['row', 'col', 'h', 't', 'm', 'tbl', 'kv', 'btn', 'field', 'badge'];
  const keys = ['label', 'tone', 'gap', 'pad', 'parent', 'value', 'unit', 'w', 'placeholder'];
  const values = ['12', '0', 'true', 'Scout Score', 'hello world', 'a=b', '#fff', 'say "hi"', 'mut', 'good', '89', '/100', '', 'line1\nline2', '  padded  ', 'slash\\here'];
  const textValues = ['Scout Score', 'hello world', 'a=b', 'say "hi"', '89', '/100', 'line1\nline2', '', 'x'];
  const addIds = Array.from({ length: addPool }, (_, i) => `n${i + 1}`);
  const allIds = Array.from({ length: poolSize }, (_, i) => `n${i + 1}`);
  const hotIds = allIds.slice(0, 8);
  const hotKeys = ['label', 'gap', 'parent', 'value'];
  const ops = [];
  const added = new Set();
  let round = 0;
  while (ops.length < count) {
    round++;
    const k = 1 + Math.floor(rnd() * 3);
    const chosen = [];
    while (chosen.length < k) { const a = pick(actors); if (!chosen.includes(a)) chosen.push(a); }
    for (const actor of chosen) {
      if (ops.length >= count) break;
      let lamport = round;
      if (rnd() < 0.15 && round > 2) lamport = round - 1;
      if (lamport <= clocks.get(actor)) lamport = clocks.get(actor) + 1;
      clocks.set(actor, lamport);
      const r = rnd();
      if (r < 0.25) {
        const id = pick(addIds);
        const attrs = {};
        if (rnd() < 0.4) attrs['0'] = pick(textValues);
        if (rnd() < 0.35) attrs.parent = '#' + pick(allIds);
        const extra = Math.floor(rnd() * 3);
        for (let j = 0; j < extra; j++) attrs[pick(keys.filter((x) => x !== 'parent'))] = pick(values);
        added.add(id);
        ops.push(formatOp({ kind: 'add', id, node: { type: pick(types), id, attrs }, lamport, actor }));
      } else if (r < 0.45) {
        ops.push(formatOp({ kind: 'del', id: pick(allIds), lamport, actor }));
      } else {
        const id = pick(hotIds);
        const key = pick(hotKeys);
        const value = key === 'parent' ? '#' + pick(allIds) : pick(values);
        ops.push(formatOp({ kind: 'set', id, key, value, lamport, actor }));
      }
    }
  }
  return { ops, added: [...added] };
}

test('parse/format round-trip for set, add, del', () => {
  const lines = [
    'set #panel gap=12 @3:actor-a',
    'set #panel label="hello world" @4:actor-b',
    'set #panel label="say \\"hi\\"" @5:actor-b',
    'set #panel label="a=b" @6:actor-b',
    'add row #panel gap=12 pad=8 @1:actor-a',
    'add m #score "Scout Score" 89 /100 @2:actor-a',
    'del #panel @10:actor-a',
  ];
  for (const line of lines) assert.equal(formatOp(parseOp(line)), line);
  assert.throws(() => parseOp('set #panel gap=12'), CosmPatchError);
  assert.throws(() => parsePatch('set #a k=v @1:a\nbad line'), CosmPatchError);
});

test('LWW tie-break and LWW-Element-Set semantics', () => {
  const r = new PatchReplica('a');
  r.applyOp('add row #n @10:a');
  r.applyOp('del #n @10:a');
  assert.equal(r.has('n'), false);
  r.applyOp('set #n label=ghost @12:a');
  assert.equal(r.has('n'), false);
  r.applyOp('add row #n @13:a');
  assert.equal(r.has('n'), true);
  assert.equal(r.get('n').attrs.label, 'ghost');
  assert.equal(compareWrite({ lamport: 1, actor: 'a', tie: 'x' }, { lamport: 2, actor: 'a', tie: 'x' }), -1);
});

test('fuzz: 1,000 concurrent multi-actor patches converge across 5 delivery orders', () => {
  const { ops } = generateOps({ seed: 0xc05a2026, count: 1000 });
  const actorGrouped = ops
    .map((line, i) => ({ line, i, op: parseOp(line) }))
    .sort((x, y) => (x.op.actor < y.op.actor ? -1 : x.op.actor > y.op.actor ? 1 : x.op.lamport - y.op.lamport || x.i - y.i))
    .map((x) => x.line);
  const lamportSorted = ops
    .map((line, i) => ({ line, i, op: parseOp(line) }))
    .sort((x, y) => x.op.lamport - y.op.lamport || (x.op.actor < y.op.actor ? -1 : x.op.actor > y.op.actor ? 1 : 0) || x.i - y.i)
    .map((x) => x.line);
  const orders = [shuffled(ops, 0x51a1), shuffled(ops, 0x51a2), ops.slice().reverse(), actorGrouped, lamportSorted];
  const trees = orders.map((order) => {
    const rep = new PatchReplica('observer');
    for (const line of order) rep.applyOp(line);
    return rep.toCosm();
  });
  assert.equal(new Set(trees).size, 1);
});

test('merge() is commutative and associative', () => {
  const a = new PatchReplica('a');
  a.add('row #root gap=8');
  a.add('m #score 89');
  const b = new PatchReplica('b');
  b.applyOp('set #root gap=16 @1:b');
  b.del('score');
  const ab = new PatchReplica('m1').merge(a).merge(b);
  const ba = new PatchReplica('m2').merge(b).merge(a);
  assert.equal(ab.toCosm(), ba.toCosm());
});
