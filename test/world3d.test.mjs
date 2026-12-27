import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import worker from '../src/index.js';
import {
  Frame, INSTANCE_FLOATS, InstanceBuffer, createOvalMesh, createRoundedBoxMesh, createTerrainMesh, createWorld3D,
  limbBasis, lookAt, mulMat4, ortho, perspective, pushLimb, pushSolid, scatterGrass, sunAt, toLinear,
} from '../src/world3d.js';

const read = (f) => readFileSync(new URL('../src/' + f, import.meta.url), 'utf8');
const get = (p) => worker.fetch(new Request('https://cosmic.customer0.dev' + p), {});
const near = (a, b, eps = 1e-6) => {
  assert.equal(a.length, b.length);
  for (let i = 0; i < a.length; i++) assert.ok(Math.abs(a[i] - b[i]) <= eps, `[${[...a]}] is not [${[...b]}]`);
};
const sub = (a, b) => a.map((v, i) => v - b[i]);
const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const apply = (m, [x, y, z]) => {
  const v = [0, 1, 2, 3].map((r) => m[r] * x + m[4 + r] * y + m[8 + r] * z + m[12 + r]);
  return v.slice(0, 3).map((n) => n / v[3]);
};
const at = (list, i, n = 3) => [...list.slice(i * n, i * n + n)];

test('Frame places local points: yaw turns +x to +z, pitch lifts the nose, roll tips the side', () => {
  near(new Frame().set(1, 2, 3).p(4, 5, 6), [5, 7, 9]);
  near(new Frame(1, 2, 3, Math.PI / 2, 2).p(1, 1, 0), [1, 4, 5]);
  near(new Frame(0, 0, 0, 0, 1, Math.PI / 2).v(1, 0, 0), [0, 1, 0]);
  near(new Frame(0, 0, 0, 0, 1, 0, Math.PI / 2).v(0, 1, 0), [0, 0, 1]);
  near(new Frame(0, 0, 0, 0, 1, 0, Math.PI / 2).v(1, 0, 0), [1, 0, 0]);
  near(new Frame(9, 9, 9, 1).v(0, 1, 0), [0, 1, 0]);
  const f = new Frame(1, 2, 3, 0.7, 3, 0.4, -1.1), axes = [f.forward, f.up, f.side];
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) assert.ok(Math.abs(dot(axes[i], axes[j]) - (i === j ? 9 : 0)) < 1e-9);
  near(cross(f.forward, f.up).map((v) => v / 3), f.side);
});

test('matrices: multiply, perspective depth range, ortho box, lookAt', () => {
  const id = mulMat4(ortho(1, 1, 1, -1), ortho(1, 1, 1, -1));
  near(id, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  const p = perspective(Math.PI / 2, 2, 1, 100);
  near(apply(p, [0, 0, -1]), [0, 0, -1]);
  near(apply(p, [0, 0, -100]), [0, 0, 1], 1e-5);
  near(apply(p, [20, 10, -10]), [1, 1, apply(p, [0, 0, -10])[2]]);
  near(apply(ortho(4, 2, 0, 10), [4, -2, -10]), [1, -1, 1]);
  const view = lookAt([3, 4, 5], [0, 1, 2]);
  near(apply(view.matrix, [3, 4, 5]), [0, 0, 0], 1e-5);
  near(apply(view.matrix, [0, 1, 2]), [0, 0, -Math.sqrt(27)], 1e-5);
  near(cross(view.right, view.up), view.forward.map((v) => -v));
  // Order matters: this is projection after view
  near(apply(mulMat4(p, view.matrix), [0, 1, 2]), apply(p, apply(view.matrix, [0, 1, 2])), 1e-5);
  assert.ok([...lookAt([0, 9, 0], [0, 0, 0]).matrix].every(Number.isFinite), 'straight down');
});

/** Unit normals, indices in range, and every triangle facing the way its normals do. */
function checkMesh({ positions, normals, indices }) {
  const count = positions.length / 3;
  assert.equal(normals.length, positions.length);
  assert.equal(indices.length % 3, 0);
  for (let i = 0; i < count; i++) assert.ok(Math.abs(Math.hypot(...at(normals, i)) - 1) < 1e-6);
  for (let i = 0; i < indices.length; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => { assert.ok(indices[i + k] < count); return at(positions, indices[i + k]); });
    const face = cross(sub(b, a), sub(c, a)), normal = at(normals, indices[i]).map((v, k) => v + normals[indices[i + 1] * 3 + k] + normals[indices[i + 2] * 3 + k]);
    assert.ok(Math.hypot(...face) > 1e-12, 'empty triangle ' + i / 3);
    assert.ok(dot(face, normal) > 0, 'triangle ' + i / 3 + ' faces inward');
  }
}

test('rounded box and oval fill a unit cube and face outward', () => {
  for (const [mesh, triangles] of [[createRoundedBoxMesh(), 300], [createRoundedBoxMesh(0.3), 300], [createOvalMesh(), 14 * 8 * 2], [createOvalMesh(24, 16), 24 * 15 * 2]]) {
    checkMesh(mesh);
    assert.equal(mesh.indices.length / 3, triangles);
    for (let axis = 0; axis < 3; axis++) {
      const side = mesh.positions.filter((_, i) => i % 3 === axis);
      assert.ok(Math.max(...side) <= 0.5 + 1e-9 && Math.max(...side) > 0.48);
      assert.ok(Math.min(...side) >= -0.5 - 1e-9 && Math.min(...side) < -0.48);
    }
  }
});

test('terrain follows heightFn, faces up, closes its seam, and takes a tint', () => {
  const heightFn = (x, z) => Math.sin(x * 0.2) * 2 + z * 0.1;
  const mesh = createTerrainMesh({ heightFn, radius: 20, rings: 10, spokes: 24, colorFn: (x) => (x > 0 ? [1, 0.5, 0.25] : null) });
  checkMesh(mesh);
  assert.equal(mesh.positions.length / 3, 11 * 25);
  for (let i = 0; i < 11 * 25; i++) {
    const [x, y, z] = at(mesh.positions, i);
    assert.ok(Math.abs(y - heightFn(x, z)) < 1e-4);
    assert.ok(Math.hypot(x, z) <= 20.001);
  }
  near(mesh.positions.slice(0, 33), mesh.positions.slice(-33));
  near(at(mesh.tints, 5, 4), [1, 0.5, 0.25, 1]);
  near(at(mesh.tints, 12 * 11 + 5, 4), [0, 0, 0, 0]);
});

test('grass is repeatable and stays off steep ground, low ground and filtered places', () => {
  const opts = { heightFn: (x) => (x > 5 ? x * 3 : 2 + x * 0.1), radius: 20, count: 500, above: 1, filter: (x, z) => z > 0 };
  const rows = scatterGrass(opts);
  assert.equal(rows.length, 2000);
  assert.deepEqual(rows, scatterGrass(opts));
  assert.notDeepEqual(rows, scatterGrass({ ...opts, seed: 2 }));
  for (let i = 0; i < 500; i++) {
    const [x, y, z] = at(rows, i, 4);
    assert.ok(x <= 5 && z > 0 && y >= 0.95 && Math.hypot(x, z) <= 20);
  }
  assert.equal(scatterGrass({ ...opts, filter: () => false }).length, 0);
});

test('InstanceBuffer packs 20 floats in the order the shader reads, and grows without losing any', () => {
  const buffer = new InstanceBuffer(1);
  buffer.push([1, 2, 3], [4, 5, 6], [7, 8, 9], [10, 11, 12], [0.25, 0.5, 0.75], { glow: 2, taper: 0.5, sway: 0.125, gloss: 1, base: 3 });
  const first = [1, 2, 3, 10, 4, 5, 6, 11, 7, 8, 9, 12, 0.25, 0.5, 0.75, 2, 0.5, 0.125, 1, 3];
  assert.equal(INSTANCE_FLOATS, first.length);
  near(buffer.data.slice(0, 20), first);
  for (let i = 0; i < 40; i++) buffer.push([i, 0, 0], [0, 1, 0], [0, 0, 1], [0, 0, 0], '#fff');
  assert.equal(buffer.count, 41);
  assert.ok(buffer.data.length >= 41 * 20);
  near(buffer.data.slice(0, 20), first);
  assert.equal(buffer.data[40 * 20], 39);
  near(buffer.data.slice(40 * 20 + 12, 41 * 20), [1, 1, 1, 0, 1, 0, 0.3, 0], 1e-6);
  buffer.clear();
  assert.equal(buffer.count, 0);
});

test('box: size, own rotation and frame combine', () => {
  const buffer = new InstanceBuffer();
  pushSolid(buffer, [1, 0, 0], [2, 4, 6], '#000', { frame: new Frame(0, 10, 0, Math.PI / 2, 2), yaw: Math.PI / 2 });
  const d = buffer.data;
  near([d[3], d[7], d[11]], [0, 10, 2]);
  near(at(d, 0), [-4, 0, 0]);
  near([d[4], d[5], d[6]], [0, 8, 0]);
  near([d[8], d[9], d[10]], [0, 0, -12]);
  pushSolid(buffer, [0, 0, 0], [1, 0, 1], '#000');
  assert.ok(buffer.data[25] > 0, 'a flat box still has a direction');
});

test('limb runs from a to b with a right-handed square section', () => {
  for (const [a, b] of [[[0, 0, 0], [0, 5, 0]], [[1, 2, 3], [-4, 2, 8]], [[0, 0, 0], [3, 0, 0]], [[0, 1, 0], [0.01, -2, 0]]]) {
    const l = limbBasis(a, b, 0.25, 1), half = l.y.map((v) => v / 2);
    near(sub(l.center, half), a, 1e-9);
    near(l.center.map((v, i) => v + half[i]), b, 1e-9);
    assert.ok(Math.abs(Math.hypot(...l.x) - 0.5) < 1e-9 && Math.abs(Math.hypot(...l.z) - 0.5) < 1e-9);
    assert.ok(Math.abs(dot(l.x, l.y)) < 1e-9 && Math.abs(dot(l.x, l.z)) < 1e-9);
    assert.ok(dot(cross(l.x, l.y), l.z) > 0);
  }
  assert.ok(Math.abs(Math.hypot(...limbBasis([0, 0, 0], [10, 0, 0], 1).y) - 10.8) < 1e-9);
  const same = limbBasis([1, 1, 1], [1, 1, 1], 0.5);
  assert.ok([...same.x, ...same.y, ...same.z].every(Number.isFinite) && Math.hypot(...same.y) > 0);
  const buffer = new InstanceBuffer();
  pushLimb(buffer, [0, 0, 0], [0, 1, 0], 0.5, '#fff', { frame: new Frame(5, 0, 0, 0, 2), overlap: 1 });
  near([buffer.data[3], buffer.data[7], buffer.data[11]], [5, 1, 0]);
  near([buffer.data[4], buffer.data[5], buffer.data[6]], [0, 2, 0]);
  assert.ok(Math.abs(Math.hypot(...at(buffer.data, 0)) - 2) < 1e-6);
});

test('colors: hex becomes linear, arrays pass through, anything else is refused', () => {
  near(toLinear('#fff'), [1, 1, 1]);
  near(toLinear('#f00'), toLinear('#ff0000'));
  assert.ok(Math.abs(toLinear('#808080')[0] - (128 / 255) ** 2.2) < 1e-9);
  assert.deepEqual(toLinear([2, 0, 5]), [2, 0, 5]);
  for (const bad of ['red', '#12', '#12345', '']) assert.throws(() => toLinear(bad), /bad color/);
});

test('sun: noon is bright, midnight is moonlit, and the light never jumps between them', () => {
  const noon = sunAt({ time: 0.5 }), midnight = sunAt({ time: 0 }), sum = (c) => c[0] + c[1] + c[2];
  assert.ok(noon.direction[1] > 0.7 && noon.night === 0 && sum(noon.color) > 5);
  assert.ok(midnight.direction[1] > 0.1 && midnight.night === 1 && sum(midnight.color) < 1.5 && sum(midnight.color) > 0.5);
  let last = sunAt({ time: 0 });
  for (let i = 1; i <= 4000; i++) {
    const s = sunAt({ time: i / 4000 });
    assert.ok(Math.abs(Math.hypot(...s.direction) - 1) < 1e-9);
    assert.ok(Math.abs(sum(s.color) - sum(last.color)) < 0.05, 'jump at ' + i / 4000);
    if (dot(s.direction, last.direction) < 0.99) assert.ok(sum(s.color) < 0.05, 'light turned while bright at ' + i / 4000);
    last = s;
  }
  const custom = sunAt({ time: 0.5, direction: [0, 2, 0], color: '#f00', fog: 0, clouds: 0 });
  near(custom.direction, [0, 1, 0]);
  near(custom.color, [1, 0, 0]);
  assert.deepEqual([custom.fog, custom.clouds], [0, 0]);
});

test('createWorld3D says why it cannot start', () => {
  assert.throws(() => createWorld3D({ getContext: () => null }), /WebGL is not available/);
  assert.throws(() => createWorld3D({ getContext: () => null }, { terrain: {} }), /heightFn/);
});

test('/world3d.js is the exact module, with no imports', async () => {
  const res = await get('/world3d.js'), body = await res.text();
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('content-type'), 'text/javascript; charset=utf-8');
  assert.equal(res.headers.get('access-control-allow-origin'), '*');
  assert.equal(body, read('world3d.js'), 'run npm run build:reflex');
  assert.doesNotMatch(body.replace(/^\/\/.*$/gm, ''), /\bimport\b|\brequire\(/);
  assert.doesNotMatch(body, /outworld|outbreak|germ|valley/i);
});

test('/world3d serves a demo whose script parses and imports only the engine', async () => {
  for (const path of ['/world3d', '/lab/world3d']) {
    const res = await get(path), html = await res.text();
    assert.equal(res.status, 200);
    assert.match(res.headers.get('content-type'), /text\/html/);
    const script = html.match(/<script type="module">([\s\S]*?)<\/script>/)[1];
    assert.deepEqual([...script.matchAll(/^import .* from '(.*)';$/gm)].map((m) => m[1]), ['/world3d.js']);
    new Function(script.replace(/^import .*$/m, ''));
  }
});

test('lab buttons with theme-colored text do not sit on a fixed dark background', () => {
  const dir = new URL('../src/lab/pages/', import.meta.url);
  for (const file of readdirSync(dir)) {
    for (const [rule] of readFileSync(new URL(file, dir), 'utf8').matchAll(/(?:\.btn|button)[^{}\n]*\{[^}]*\}/g)) {
      assert.ok(!(/[;{]color:var\(--fg\)/.test(rule) && /background(?:-color)?:#/.test(rule)), file + ': ' + rule);
    }
  }
});
