import assert from 'node:assert/strict';
import { test } from 'node:test';
import worker from '../src/index.js';
import {
  createGenomeRegistry,
  registerDomain,
  bake,
  listDomains,
  hasDomain,
  MeshBuilder,
  genomeHash,
} from '../src/world3d-genome.js';

test('GET /world3d-genome.js serves valid ESM with CORS *', async () => {
  const res = await worker.fetch(new Request('https://cosmic.customer0.dev/world3d-genome.js'), {});
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('content-type'), 'text/javascript; charset=utf-8');
  assert.equal(res.headers.get('access-control-allow-origin'), '*');
  const src = await res.text();
  assert.ok(src.includes('export function createGenomeRegistry'));
  assert.ok(src.includes('export function compileArch'));
});

test('arch domain compiles all evoTier 0..5 deterministically with ao, regions, bounds, and LOD scaling', () => {
  const reg = createGenomeRegistry();
  assert.deepEqual(reg.listDomains(), ['arch', 'geology', 'fx']);

  for (let tier = 0; tier <= 5; tier++) {
    const low = reg.bake('arch', { seed: 1337, evoTier: tier }, { detail: 0.1, noCache: true });
    const high = reg.bake('arch', { seed: 1337, evoTier: tier }, { detail: 0.95, noCache: true });
    const again = reg.bake('arch', { seed: 1337, evoTier: tier }, { detail: 0.95, noCache: true });

    // Bit-identical across replay/rewind (outOfStep: 0)
    assert.deepEqual(Array.from(high.positions), Array.from(again.positions));
    assert.deepEqual(Array.from(high.normals), Array.from(again.normals));
    assert.deepEqual(Array.from(high.indices), Array.from(again.indices));
    assert.deepEqual(Array.from(high.ao), Array.from(again.ao));
    assert.deepEqual(Array.from(high.regions), Array.from(again.regions));

    // Valid typed arrays & vertex counts
    assert.ok(high.positions instanceof Float32Array && high.positions.length > 0);
    assert.equal(high.normals.length, high.positions.length);
    assert.equal(high.ao.length, high.positions.length / 3);
    assert.equal(high.regions.length, high.positions.length / 3);
    assert.ok(high.indices.length > 0 && high.indices.length % 3 === 0);
    assert.ok(high.bounds.radius > 0);
    for (let i = 0; i < high.ao.length; i++) {
      assert.ok(high.ao[i] >= 0 && high.ao[i] <= 1, 'ao in [0,1]');
    }
    if (tier !== 3) {
      assert.ok(high.meta.tris >= low.meta.tris, `tier ${tier} high detail >= low detail`);
    }
  }
});

test('maxTris cap reduces triangle count automatically and custom domains (fauna/flora) plug in cleanly', () => {
  const reg = createGenomeRegistry();
  const full = reg.bake('arch', { seed: 7, evoTier: 5 }, { detail: 1.0, noCache: true });
  const capped = reg.bake('arch', { seed: 7, evoTier: 5 }, { detail: 1.0, maxTris: 400, noCache: true });
  assert.ok(capped.meta.tris < full.meta.tris, `expected capped (${capped.meta.tris}) < full (${full.meta.tris})`);

  // Plug in a custom flora compiler
  reg.registerDomain('flora', (g, { detail }) => {
    const b = new MeshBuilder();
    b.cylinder(0, 0, 0, 0.2, 0.05, 1.2 * (g.scale || 1), Math.round(5 + detail * 8), { region: 1 });
    return b.finish({ domain: 'flora' });
  });
  assert.equal(reg.hasDomain('flora'), true);
  const f = reg.bake('flora', { seed: 9, scale: 2 }, { detail: 0.5 });
  assert.equal(f.meta.domain, 'flora');
  assert.ok(f.bounds.max[1] > 2.3);

  // Geology & FX built-ins
  for (const family of ['crystal', 'crater', 'vent']) {
    const g = reg.bake('geology', { seed: 11, family }, { detail: 0.6 });
    assert.ok(g.meta.tris > 10);
  }
  for (const family of ['ring', 'bolt']) {
    const fx = reg.bake('fx', { seed: 12, family }, { detail: 0.6 });
    assert.ok(fx.meta.tris > 10);
  }
  assert.equal(genomeHash('arch', { a: 1, b: 2 }, 0.5), genomeHash('arch', { b: 2, a: 1 }, 0.5));
});
