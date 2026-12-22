import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SoASceneGraph,
  ObjectSceneGraph,
  mergeRects,
  populate,
  benchmarkSingleNode,
  benchmarkMemory,
} from '../../src/experimental/soa-dirty.mjs';

const N = 10000;

test('SoA layout: typed buffers, 10k nodes, 24 bytes/node', () => {
  const g = new SoASceneGraph(N);
  assert.ok(g.x instanceof Float32Array);
  assert.ok(g.y instanceof Float32Array);
  assert.ok(g.w instanceof Float32Array);
  assert.ok(g.h instanceof Float32Array);
  assert.ok(g.hash instanceof Uint32Array);
  assert.ok(g.flags instanceof Uint32Array);
  assert.equal(g.x.length, N);
  assert.equal(g.byteLength, N * 24);
  assert.equal(g.bytesPerNode, 24);
});

test('idle graph yields 0 dirty rects', () => {
  const g = populate(new SoASceneGraph(N), N);
  assert.equal(g.dirtyCount, 0);
  const rects = g.collectDirtyRects();
  assert.equal(rects.length, 0);
  assert.equal(g.collectDirtyRects().length, 0);
});

test('mutating 1 metric out of 10,000 yields exactly 1 dirty rect', () => {
  const g = populate(new SoASceneGraph(N), N);
  const id = 4242;
  const oldRect = { x: g.x[id], y: g.y[id], w: g.w[id], h: g.h[id] };

  g.setX(id, oldRect.x + 7.25);
  assert.equal(g.dirtyCount, 1);

  const rects = g.collectDirtyRects();
  assert.equal(rects.length, 1);
  assert.equal(rects[0].x, Math.fround(oldRect.x + 7.25));
  assert.equal(rects[0].y, oldRect.y);
  assert.equal(rects[0].w, oldRect.w);
  assert.equal(rects[0].h, oldRect.h);

  assert.equal(g.dirtyCount, 0);
  assert.equal(g.collectDirtyRects().length, 0);
  assert.equal(g.isDirty(id), false);
});

test('repeated marks of the same node collapse to 1 rect', () => {
  const g = populate(new SoASceneGraph(N), N);
  g.setX(10, 1); g.setX(10, 2); g.setY(10, 3); g.setHash(10, 99);
  assert.equal(g.dirtyCount, 1);
  const rects = g.collectDirtyRects();
  assert.equal(rects.length, 1);
  assert.equal(rects[0].x, 2);
  assert.equal(rects[0].y, 3);
});

test('two distant nodes -> 2 rects; overlapping nodes -> 1 merged rect', () => {
  const g = new SoASceneGraph(N);
  g.setRect(0, 0, 0, 10, 10);
  g.setRect(1, 500, 500, 10, 10);
  g.setRect(2, 9000, 9000, 10, 10);
  assert.equal(g.collectDirtyRects().length, 3);

  g.setRect(0, 100, 100, 10, 10);
  g.setRect(1, 105, 105, 10, 10);
  const merged = g.collectDirtyRects();
  assert.equal(merged.length, 1);
  assert.deepEqual(merged[0], { x: 100, y: 100, w: 15, h: 15 });

  assert.equal(g.collectDirtyRects().length, 0);
});

test('touching rects merge; separated rects do not', () => {
  const merged = mergeRects([
    { x: 0, y: 0, w: 10, h: 10 },
    { x: 10, y: 0, w: 10, h: 10 },
    { x: 100, y: 100, w: 5, h: 5 },
  ]);
  assert.equal(merged.length, 2);
  assert.deepEqual(merged[0], { x: 0, y: 0, w: 20, h: 10 });
  assert.deepEqual(merged[1], { x: 100, y: 100, w: 5, h: 5 });
});

test('markDirty on any of 10k nodes yields exactly 1 rect (sweep all ids)', () => {
  const g = populate(new SoASceneGraph(N), N);
  for (let id = 0; id < N; id++) {
    g.setY(id, id + 0.5);
    const rects = g.collectDirtyRects();
    assert.equal(rects.length, 1, `id ${id}`);
    assert.equal(rects[0].y, id + 0.5);
    assert.equal(g.collectDirtyRects().length, 0);
  }
});

test('SoA and object graph agree on dirty-rect output', () => {
  const soa = populate(new SoASceneGraph(N), N, 77);
  const obj = populate(new ObjectSceneGraph(N), N, 77);
  const ids = [3, 500, 9999, 1234, 4321];
  for (const id of ids) {
    soa.setX(id, soa.x[id] + 1.5);
    obj.setX(id, obj.nodes[id].x + 1.5);
  }
  const a = soa.collectDirtyRects().sort((p, q) => p.x - q.x || p.y - q.y);
  const b = obj.collectDirtyRects().sort((p, q) => p.x - q.x || p.y - q.y);
  assert.equal(a.length, b.length);
  for (let i = 0; i < a.length; i++) {
    assert.deepEqual(a[i], b[i]);
  }
});

test('benchmark: single-node update + dirty-rect diff on 10,000 nodes', () => {
  const r = benchmarkSingleNode(N, 20000);
  assert.equal(r.count, N);
  assert.ok(Number.isFinite(r.soaMsPerOp) && r.soaMsPerOp > 0);
  assert.ok(Number.isFinite(r.objMsPerOp) && r.objMsPerOp > 0);
  assert.ok(r.soaMsPerOp < 0.05, `SoA op too slow: ${r.soaMsPerOp}ms`);
});

test('benchmark: memory footprint SoA vs JS object estimate', () => {
  const m = benchmarkMemory(N);
  assert.equal(m.soaBytesPerNode, 24);
  assert.equal(m.soaBytes, N * 24);
  assert.equal(m.objectModelBytesPerNode, 72);
  assert.ok(m.soaBytes < m.objectModelTotalBytes);
});
