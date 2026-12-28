import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import worker from '../src/index.js';
import { loadGlb, parseGlb } from '../src/world3d-gltf.js';

const near = (a, b, eps = 1e-5) => {
  assert.equal(a.length, b.length);
  for (let i = 0; i < a.length; i++) assert.ok(Math.abs(a[i] - b[i]) <= eps, `[${[...a]}] != [${[...b]}]`);
};

/** Pack a glTF JSON object and binary payload Uint8Array into a valid glTF 2.0 .glb ArrayBuffer. */
function makeGlb(gltfJson, binBytes) {
  const jsonRaw = new TextEncoder().encode(JSON.stringify(gltfJson));
  const jsonPad = (4 - (jsonRaw.byteLength % 4)) % 4;
  const jsonChunkLen = jsonRaw.byteLength + jsonPad;
  const binPad = binBytes ? (4 - (binBytes.byteLength % 4)) % 4 : 0;
  const binChunkLen = binBytes ? binBytes.byteLength + binPad : 0;
  const totalLen = 12 + 8 + jsonChunkLen + (binBytes ? 8 + binChunkLen : 0);

  const out = new ArrayBuffer(totalLen);
  const dv = new DataView(out);
  const u8 = new Uint8Array(out);
  dv.setUint32(0, 0x46546c67, true); // 'glTF'
  dv.setUint32(4, 2, true);
  dv.setUint32(8, totalLen, true);

  let off = 12;
  dv.setUint32(off, jsonChunkLen, true);
  dv.setUint32(off + 4, 0x4e4f534a, true); // 'JSON'
  off += 8;
  u8.set(jsonRaw, off);
  for (let i = 0; i < jsonPad; i++) u8[off + jsonRaw.byteLength + i] = 0x20;
  off += jsonChunkLen;

  if (binBytes) {
    dv.setUint32(off, binChunkLen, true);
    dv.setUint32(off + 4, 0x004e4942, true); // 'BIN\0'
    off += 8;
    u8.set(binBytes, off);
  }
  return out;
}

function concatBins(views) {
  let total = 0;
  const offsets = [];
  for (const v of views) {
    const pad = (4 - (total % 4)) % 4;
    total += pad;
    offsets.push(total);
    total += v.byteLength;
  }
  const out = new Uint8Array(total);
  for (let i = 0; i < views.length; i++) {
    const v = views[i];
    out.set(new Uint8Array(v.buffer, v.byteOffset, v.byteLength), offsets[i]);
  }
  return { bin: out, offsets };
}

test('parseGlb decodes positions, normals, indices, baseColorFactor, COLOR_0, and node TRS transforms', () => {
  const pos = new Float32Array([0, 0, 0, 1, 0, 0, 0, 2, 0]);
  const nrm = new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1]);
  const idx = new Uint16Array([0, 1, 2]);
  const col = new Uint8Array([255, 128, 0, 255, 255, 255, 255, 255, 0, 255, 255, 255]);
  const { bin, offsets } = concatBins([pos, nrm, idx, col]);

  const gltf = {
    asset: { version: '2.0' },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [
      { translation: [10, 5, -2], children: [1] },
      { mesh: 0, scale: [2, 1, 1] },
    ],
    materials: [{ pbrMetallicRoughness: { baseColorFactor: [0.5, 1, 0.25, 0.8] } }],
    meshes: [{
      primitives: [{
        attributes: { POSITION: 0, NORMAL: 1, COLOR_0: 3 },
        indices: 2,
        material: 0,
      }],
    }],
    bufferViews: [
      { buffer: 0, byteOffset: offsets[0], byteLength: pos.byteLength },
      { buffer: 0, byteOffset: offsets[1], byteLength: nrm.byteLength },
      { buffer: 0, byteOffset: offsets[2], byteLength: idx.byteLength },
      { buffer: 0, byteOffset: offsets[3], byteLength: col.byteLength },
    ],
    accessors: [
      { bufferView: 0, componentType: 5126, count: 3, type: 'VEC3' },
      { bufferView: 1, componentType: 5126, count: 3, type: 'VEC3' },
      { bufferView: 2, componentType: 5123, count: 3, type: 'SCALAR' },
      { bufferView: 3, componentType: 5121, count: 3, type: 'VEC4', normalized: true },
    ],
  };

  const parsed = parseGlb(makeGlb(gltf, bin));
  assert.ok(parsed.positions instanceof Float32Array);
  assert.ok(parsed.normals instanceof Float32Array);
  assert.ok(parsed.indices instanceof Uint16Array);
  assert.ok(parsed.colors instanceof Float32Array);
  assert.ok(parsed.parts instanceof Float32Array);
  assert.equal(parsed.parts.length, 12);

  // Parent translation [10, 5, -2] + child scale [2, 1, 1]
  near(parsed.positions, [10, 5, -2, 12, 5, -2, 10, 7, -2]);
  near(parsed.normals, [0, 0, 1, 0, 0, 1, 0, 0, 1]);
  assert.deepEqual([...parsed.indices], [0, 1, 2]);
  // Vertex 0 color: (1, 128/255, 0, 1) * (0.5, 1, 0.25, 0.8)
  near(parsed.colors.slice(0, 4), [0.5, 128 / 255, 0, 0.8], 1e-4);
  near(parsed.colors.slice(4, 8), [0.5, 1, 0.25, 0.8], 1e-4);
  // Tight bounds
  near(parsed.bounds.min, [10, 5, -2]);
  near(parsed.bounds.max, [12, 7, -2]);
  near(parsed.bounds.center, [11, 6, -2]);
  assert.ok(Math.abs(parsed.bounds.radius - Math.hypot(1, 1, 0)) < 1e-5);
});

test('parseGlb handles missing normals (auto-computed), UNSIGNED_INT indices, node.matrix, and negative-scale winding flip', () => {
  const pos = new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]);
  const idx = new Uint32Array([0, 1, 2]);
  const { bin, offsets } = concatBins([pos, idx]);

  const gltf = {
    asset: { version: '2.0' },
    nodes: [{
      mesh: 0,
      // Mirror on X + translate +3 on Y
      matrix: [-1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 3, 0, 1],
    }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0 }, indices: 1 }] }],
    bufferViews: [
      { buffer: 0, byteOffset: offsets[0], byteLength: pos.byteLength },
      { buffer: 0, byteOffset: offsets[1], byteLength: idx.byteLength },
    ],
    accessors: [
      { bufferView: 0, componentType: 5126, count: 3, type: 'VEC3' },
      { bufferView: 1, componentType: 5125, count: 3, type: 'SCALAR' },
    ],
  };

  const parsed = parseGlb(makeGlb(gltf, bin));
  near(parsed.positions, [0, 3, 0, -1, 3, 0, 0, 4, 0]);
  // Mirrored triangle flips winding (0, 2, 1) so normal still points +Z
  assert.deepEqual([...parsed.indices], [0, 2, 1]);
  near(parsed.normals, [0, 0, 1, 0, 0, 1, 0, 0, 1]);
  // Default baseColorFactor is white [1,1,1,1]
  near(parsed.colors.slice(0, 4), [1, 1, 1, 1]);
});

test('loadGlb fetches and parses a .glb URL, and rejects non-OK HTTP responses', async () => {
  const pos = new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]);
  const glb = makeGlb({
    asset: { version: '2.0' },
    meshes: [{ primitives: [{ attributes: { POSITION: 0 } }] }],
    bufferViews: [{ buffer: 0, byteOffset: 0, byteLength: pos.byteLength }],
    accessors: [{ bufferView: 0, componentType: 5126, count: 3, type: 'VEC3' }],
  }, new Uint8Array(pos.buffer));

  const prevFetch = globalThis.fetch;
  try {
    globalThis.fetch = async (url) => {
      if (url === 'https://example.test/ok.glb') return new Response(glb, { status: 200 });
      return new Response('missing', { status: 404 });
    };
    const mesh = await loadGlb('https://example.test/ok.glb');
    assert.equal(mesh.positions.length, 9);
    assert.deepEqual([...mesh.indices], [0, 1, 2]);
    await assert.rejects(() => loadGlb('https://example.test/missing.glb'), /HTTP 404/);
  } finally {
    globalThis.fetch = prevFetch;
  }
});

test('parseGlb rejects malformed buffers and world3d.js stays free of glTF code', () => {
  assert.throws(() => parseGlb(new ArrayBuffer(4)), /too short/);
  assert.throws(() => parseGlb(new ArrayBuffer(16)), /invalid GLB magic/);

  const gltfSrc = readFileSync(new URL('../src/world3d-gltf.js', import.meta.url), 'utf8');
  const coreSrc = readFileSync(new URL('../src/world3d.js', import.meta.url), 'utf8');
  assert.doesNotMatch(gltfSrc.replace(/^\/\/.*$/gm, ''), /\bimport\b|\brequire\(/);
  assert.doesNotMatch(gltfSrc, /Math\.random/);
  assert.doesNotMatch(coreSrc, /parseGlb|loadGlb|GLB_MAGIC|CHUNK_JSON/i);
});

test('/world3d-gltf.js serves the exact module with same headers/caching as /world3d.js', async () => {
  const res = await worker.fetch(new Request('https://cosmic.customer0.dev/world3d-gltf.js'), {});
  const body = await res.text();
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('content-type'), 'text/javascript; charset=utf-8');
  assert.equal(res.headers.get('access-control-allow-origin'), '*');
  assert.equal(res.headers.get('cache-control'), 'public, max-age=300');
  assert.equal(body, readFileSync(new URL('../src/world3d-gltf.js', import.meta.url), 'utf8'));
});
