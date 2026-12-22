import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CosmLog,
  replayAt,
  provenanceAt,
  branchAt,
  hitToPatch,
  applyPatch,
  specToRects,
  pointInRect,
  buildWorkload,
} from '../../src/experimental/time-travel.mjs';

function baseSpec() {
  return {
    nodes: {
      a: { id: 'a', x: 0, y: 0, w: 100, h: 100, z: 0, fill: '#111111' },
      b: { id: 'b', x: 50, y: 50, w: 100, h: 100, z: 5, fill: '#222222' },
      c: { id: 'c', x: 300, y: 300, w: 50, h: 50, z: 1, fill: '#333333' },
    },
    meta: { name: 'fixture' },
  };
}

test('log assigns contiguous indexes 0..N and records provenance', () => {
  const log = new CosmLog();
  log.setProp('a', 'fill', '#ff0000');
  log.setProp('b', 'x', 80);
  log.delNode('c');
  log.addNode({ id: 'd', x: 10, y: 10, w: 20, h: 20, z: 2, fill: '#444444' });
  assert.equal(log.length, 4);
  assert.deepEqual(log.patches.map((p) => p.index), [0, 1, 2, 3]);
  assert.equal(log.provenance.a.index, 0);
  assert.equal(log.provenance.d.op, 'add');
});

test('replayAt reconstructs exact spec and never mutates base', () => {
  const base = baseSpec();
  const frozen = JSON.stringify(base);
  const log = new CosmLog();
  log.setProp('a', 'fill', '#ff0000');
  log.addNode({ id: 'd', x: 500, y: 500, w: 10, h: 10, z: 3, fill: '#444444' });
  log.delNode('c');
  assert.deepEqual(replayAt(base, log, -1), base);
  assert.equal(replayAt(base, log, 0).nodes.a.fill, '#ff0000');
  assert.ok(!('c' in replayAt(base, log, 2).nodes));
  assert.equal(JSON.stringify(base), frozen);
});

test('replayAt matches incremental walk across 500 patches', () => {
  const { baseSpec: base, log } = buildWorkload(500);
  const walk = structuredClone(base);
  for (let i = 0; i < log.patches.length; i++) {
    applyPatch(walk, log.patches[i]);
    assert.deepEqual(replayAt(base, log, i), walk);
  }
});

test('hitToPatch maps pixel to topmost node and last patch', () => {
  const base = baseSpec();
  const log = new CosmLog();
  log.setProp('b', 'fill', '#00ff00');
  log.setProp('a', 'fill', '#0000ff');
  log.delNode('c');
  const rects = specToRects(replayAt(base, log, 2));
  const hit = hitToPatch(rects, log.provenance, 75, 75, log.patches);
  assert.equal(hit.nodeId, 'b');
  assert.equal(hit.index, 0);
  assert.equal(hitToPatch(rects, log.provenance, 310, 310, log.patches), null);
});

test('provenanceAt + branchAt fork cleanly', () => {
  const base = baseSpec();
  const log = new CosmLog();
  log.setProp('a', 'x', 1);
  log.setProp('a', 'x', 2);
  log.setProp('b', 'x', 3);
  assert.equal(provenanceAt(base, log, 1).a.index, 1);
  const fork = branchAt(log, 1);
  fork.setProp('c', 'x', 99);
  assert.equal(replayAt(base, fork, 2).nodes.c.x, 99);
  assert.equal(replayAt(base, log, 2).nodes.c.x, 300);
});

test('pointInRect uses half-open bounds', () => {
  const r = { x: 10, y: 10, w: 20, h: 20 };
  assert.equal(pointInRect(r, 10, 10), true);
  assert.equal(pointInRect(r, 30, 10), false);
});
