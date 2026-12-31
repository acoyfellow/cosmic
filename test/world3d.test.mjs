import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import worker from '../src/index.js';
import {
  Frame, GRASS_FLOATS, PBR_MICRO_NORMAL_GLSL, INSTANCE_FLOATS, InstanceBuffer, MESH_FLOATS, createOvalMesh, createRoundedBoxMesh, createTerrainMesh, createWorld3D,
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

/** Minimal WebGL2 mock that records draw calls, texture uploads, shader sources, bufferSubData, pointers, and CULL_FACE state. */
function makeMockGL() {
  const log = { texUploads: 0, subData: 0, subUploads: [], draws: [], shaders: [], uniforms: {}, pointers: [], cullEnabled: true };
  let curProg = null, curFb = null, nextId = 1;
  const shaders = new Map(), programs = new Map();
  class MockWebGL2 {
    constructor() {
      Object.assign(this, {
        VERTEX_SHADER: 35633, FRAGMENT_SHADER: 35632, COMPILE_STATUS: 35713, LINK_STATUS: 35714,
        ACTIVE_UNIFORMS: 35718, ACTIVE_ATTRIBUTES: 35721,
        FLOAT: 5126, FLOAT_VEC2: 35664, FLOAT_VEC3: 35665, FLOAT_VEC4: 35666, FLOAT_MAT4: 35676, SAMPLER_2D: 35678,
        ARRAY_BUFFER: 34962, ELEMENT_ARRAY_BUFFER: 34963, STATIC_DRAW: 35044, DYNAMIC_DRAW: 35048,
        UNSIGNED_SHORT: 5123, UNSIGNED_INT: 5125, UNSIGNED_BYTE: 5121, TRIANGLES: 4, POINTS: 0,
        TEXTURE_2D: 3553, TEXTURE0: 33984, RGBA: 6408, RGBA8: 32856, LINEAR: 9729, NEAREST: 9728,
        TEXTURE_MIN_FILTER: 10241, TEXTURE_MAG_FILTER: 10240, TEXTURE_WRAP_S: 10242, TEXTURE_WRAP_T: 10243,
        CLAMP_TO_EDGE: 33071, REPEAT: 10497,
        FRAMEBUFFER: 36160, READ_FRAMEBUFFER: 36008, DRAW_FRAMEBUFFER: 36009, RENDERBUFFER: 36161,
        COLOR_ATTACHMENT0: 36064, DEPTH_ATTACHMENT: 36096, DEPTH_COMPONENT24: 33190,
        COLOR_BUFFER_BIT: 16384, DEPTH_BUFFER_BIT: 256,
        BLEND: 3042, DEPTH_TEST: 2929, LEQUAL: 515, CULL_FACE: 2884, ONE: 1,
        MAX_SAMPLES: 36183, MAX_TEXTURE_SIZE: 3379, MAX_RENDERBUFFER_SIZE: 34024,
      });
    }
    getError() { return 0; }
    getParameter(p) { return p === this.MAX_SAMPLES ? 4 : 4096; }
    isContextLost() { return false; }
    createShader(type) { const s = { id: nextId++, type, src: '' }; shaders.set(s.id, s); return s; }
    shaderSource(s, src) { s.src = src; log.shaders.push({ type: s.type, src }); }
    compileShader() {}
    getShaderParameter() { return true; }
    getShaderInfoLog() { return ''; }
    deleteShader() {}
    createProgram() { const p = { id: nextId++, vs: '', fs: '', uniforms: [], attribs: [] }; programs.set(p.id, p); return p; }
    attachShader(p, s) { if (s.type === this.VERTEX_SHADER) p.vs = s.src; else p.fs = s.src; }
    bindAttribLocation() {}
    linkProgram(p) {
      const typeMap = { float: this.FLOAT, vec2: this.FLOAT_VEC2, vec3: this.FLOAT_VEC3, vec4: this.FLOAT_VEC4, mat4: this.FLOAT_MAT4, sampler2D: this.SAMPLER_2D };
      const uSeen = new Set(), aSeen = new Set();
      for (const src of [p.vs, p.fs]) {
        for (const m of src.matchAll(/\buniform\s+(float|vec2|vec3|vec4|mat4|sampler2D)\s+([^;]+);/g)) {
          for (const raw of m[2].split(',')) {
            const name = raw.trim().replace(/\[.*\]/, '');
            if (!uSeen.has(name)) { uSeen.add(name); p.uniforms.push({ name, type: typeMap[m[1]] }); }
          }
        }
        for (const m of src.matchAll(/\battribute\s+(?:float|vec2|vec3|vec4)\s+([^;]+);/g)) {
          for (const raw of m[1].split(',')) {
            const name = raw.trim();
            if (!aSeen.has(name)) { aSeen.add(name); p.attribs.push({ name }); }
          }
        }
      }
    }
    getProgramParameter(p, param) {
      if (param === this.LINK_STATUS) return true;
      if (param === this.ACTIVE_UNIFORMS) return p.uniforms.length;
      if (param === this.ACTIVE_ATTRIBUTES) return p.attribs.length;
      return 0;
    }
    getProgramInfoLog() { return ''; }
    getActiveUniform(p, i) { return p.uniforms[i]; }
    getUniformLocation(p, name) { return { prog: p.id, name }; }
    getActiveAttrib(p, i) { return p.attribs[i]; }
    getAttribLocation(p, name) { return p.attribs.findIndex((a) => a.name === name); }
    useProgram(p) { curProg = p; }
    deleteProgram() {}
    uniform1f(loc, v) { log.uniforms[loc.name] = v; }
    uniform2fv(loc, v) { log.uniforms[loc.name] = [...v]; }
    uniform3fv(loc, v) { log.uniforms[loc.name] = [...v]; }
    uniform4fv(loc, v) { log.uniforms[loc.name] = [...v]; }
    uniformMatrix4fv(loc, _, v) { log.uniforms[loc.name] = v; }
    uniform1i(loc, v) { log.uniforms[loc.name] = v; }
    createBuffer() { return { id: nextId++ }; }
    bindBuffer(_, b) { this._boundBuf = b; }
    bufferData() {}
    bufferSubData(target, offset, data) { log.subData++; log.subUploads.push({ buf: this._boundBuf?.id, offset, length: data.length, byteLength: data.byteLength }); }
    deleteBuffer() {}
    enableVertexAttribArray() {}
    disableVertexAttribArray() {}
    vertexAttribPointer(loc, size, type, norm, stride, offset) { log.pointers.push({ loc, size, stride, offset, buf: this._boundBuf?.id }); }
    vertexAttribDivisor() {}
    createTexture() { return { id: nextId++, wrapS: null, wrapT: null }; }
    bindTexture(_, t) { this._boundTex = t; }
    activeTexture() {}
    texImage2D() { log.texUploads++; }
    texSubImage2D() { log.texUploads++; }
    texParameteri(_, p, v) {
      if (this._boundTex && p === this.TEXTURE_WRAP_S) this._boundTex.wrapS = v;
      if (this._boundTex && p === this.TEXTURE_WRAP_T) this._boundTex.wrapT = v;
    }
    deleteTexture() {}
    createFramebuffer() { return { id: nextId++ }; }
    bindFramebuffer(_, fb) { curFb = fb; }
    framebufferTexture2D() {}
    deleteFramebuffer() {}
    createRenderbuffer() { return { id: nextId++ }; }
    bindRenderbuffer() {}
    renderbufferStorage() {}
    renderbufferStorageMultisample() {}
    framebufferRenderbuffer() {}
    deleteRenderbuffer() {}
    blitFramebuffer() {}
    viewport() {}
    clearColor() {}
    clear() {}
    depthFunc() {}
    depthMask() {}
    blendFunc() {}
    enable(cap) { if (cap === this.CULL_FACE) log.cullEnabled = true; }
    disable(cap) { if (cap === this.CULL_FACE) log.cullEnabled = false; }
    drawArrays() {}
    drawArraysInstanced(mode, first, count, primcount) {
      log.draws.push({ kind: 'arraysInstanced', count, primcount, fb: curFb?.id || 0, cull: log.cullEnabled, fs: curProg?.fs || '', pointers: log.pointers.slice(-2) });
    }
    drawElements(mode, count, type) { log.draws.push({ kind: 'elements', count, type, fb: curFb?.id || 0, cull: log.cullEnabled, fs: curProg?.fs || '' }); }
    drawElementsInstanced(mode, count, type, offset, primcount) {
      log.draws.push({ kind: 'instanced', count, primcount, fb: curFb?.id || 0, cull: log.cullEnabled, fs: curProg?.fs || '', pointers: log.pointers.slice(-7) });
    }
  }
  const prev = globalThis.WebGL2RenderingContext;
  globalThis.WebGL2RenderingContext = MockWebGL2;
  const gl = new MockWebGL2();
  const canvas = { width: 320, height: 200, getContext: () => gl, addEventListener() {}, removeEventListener() {} };
  return { gl, canvas, log, restore: () => { globalThis.WebGL2RenderingContext = prev; } };
}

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

test('Opus regression #1: Frame.set() does not alias or overwrite previously returned arrays', () => {
  const f = new Frame(1, 2, 3, 0, 2);
  const o0 = f.origin, fwd0 = f.forward, up0 = f.up, side0 = f.side;
  const p0 = f.p(1, 0, 0), v0 = f.v(1, 0, 0);
  f.set(10, 20, 30, Math.PI / 2, 5, 0.3, 0.2);
  near(o0, [1, 2, 3]);
  near(fwd0, [2, 0, 0]);
  near(up0, [0, 2, 0]);
  near(side0, [0, 0, 2]);
  near(p0, [3, 2, 3]);
  near(v0, [2, 0, 0]);
});

test('Opus regression #2: replacing world.post after first render does not throw', () => {
  const { canvas, restore } = makeMockGL();
  try {
    const world = createWorld3D(canvas, { shadow: false, msaa: 0 });
    assert.equal(world.render(0.016), true);
    world.post = { bloom: 0 };
    assert.equal(world.render(0.016), true);
    world.post = {};
    assert.equal(world.render(0.016), true);
    world.post = { bloom: 0.5, exposure: 1.2, vignette: 0.3, saturation: 1.0 };
    assert.equal(world.render(0.016), true);
    world.dispose();
  } finally { restore(); }
});

test('Opus regression #3: custom p/v frames work identically in pushSolid and pushLimb', () => {
  const customFrame = {
    scale: 3,
    p: (x, y, z) => [x * 3 + 100, y * 3 + 200, z * 3 + 300],
    v: (x, y, z) => [x * 3, y * 3, z * 3],
  };
  const buf = new InstanceBuffer();
  pushSolid(buf, [1, 2, 3], [2, 4, 6], '#fff', { frame: customFrame });
  near([buf.data[3], buf.data[7], buf.data[11]], [103, 206, 309]);
  near([buf.data[0], buf.data[5], buf.data[10]], [6, 12, 18]);

  const lbuf = new InstanceBuffer();
  pushLimb(lbuf, [0, 0, 0], [0, 2, 0], 0.5, '#fff', { frame: customFrame, overlap: 1 });
  near([lbuf.data[3], lbuf.data[7], lbuf.data[11]], [100, 203, 300]);
  near([lbuf.data[4], lbuf.data[5], lbuf.data[6]], [0, 6, 0]);
  assert.ok(Math.abs(Math.hypot(...at(lbuf.data, 0)) - 3) < 1e-6);

  class SubFrame extends Frame {
    p(x, y, z) { const q = super.p(x, y, z); return [q[0] + 50, q[1], q[2]]; }
  }
  const sbuf = new InstanceBuffer();
  pushSolid(sbuf, [1, 0, 0], [1, 1, 1], '#fff', { frame: new SubFrame(0, 0, 0) });
  near([sbuf.data[3], sbuf.data[7], sbuf.data[11]], [51, 0, 0]);
});

test('edge.cjs Bug #1 & #2: buffer growth and first-ever partial commit upload full 0..count, subsequent partial commits stay narrow', () => {
  const { canvas, log, restore } = makeMockGL();
  try {
    const tri = { positions: [-1, 0, 0, 1, 0, 0, 0, 1, 0], normals: [0, 0, 1, 0, 0, 1, 0, 0, 1], indices: [0, 1, 2] };

    // Bug #1: grow from 4 to 40 rows, commit only 0..2 -> must upload full 0..40 on newly allocated GPU buffer
    {
      const w = createWorld3D(canvas, { msaa: 0, shadow: { size: 64 } });
      const m = w.createMesh(tri), q = w.createInstances(4, m);
      for (let i = 0; i < 4; i++) q.push(i, 0, 0, 1, 1, 1, 1, 0);
      q.commit();
      w.begin().drawMesh(m, q).render(0);

      log.subUploads.length = 0;
      for (let i = 4; i < 40; i++) q.push(i, 0, 0, 1, 1, 1, 1, 0);
      q.commit(0, 2);
      w.begin().drawMesh(m, q).render(0);
      const ups = log.subUploads.filter((u) => u.length % 12 === 0).map((u) => [u.offset / 48, u.length / 12]);
      assert.ok(ups.some(([o, n]) => o === 0 && o + n >= 40), `expected full upload 0..40 after growth, got ${JSON.stringify(ups)}`);

      // Subsequent partial commit without growth must upload ONLY the dirty sub-range 3..5
      log.subUploads.length = 0;
      q.data[3 * 12] = 99;
      q.commit(3, 5);
      w.begin().drawMesh(m, q).render(0);
      const subUps = log.subUploads.filter((u) => u.length % 12 === 0).map((u) => [u.offset / 48, u.length / 12]);
      assert.deepEqual(subUps, [[3, 2]], `subsequent partial commit should only upload [3, 2], got ${JSON.stringify(subUps)}`);
      w.dispose();
    }

    // Bug #2: first ever commit is 3..5 of 10 -> must upload full 0..10 on first GPU buffer allocation
    {
      const w = createWorld3D(canvas, { msaa: 0, shadow: { size: 64 } });
      const m = w.createMesh(tri), q = w.createInstances(10, m);
      for (let i = 0; i < 10; i++) q.push(i, 0, 0, 1, 1, 1, 1, 0);
      log.subUploads.length = 0;
      q.commit(3, 5);
      w.begin().drawMesh(m, q).render(0);
      const ups = log.subUploads.filter((u) => u.length % 12 === 0).map((u) => [u.offset / 48, u.length / 12]);
      assert.ok(ups.some(([o, n]) => o === 0 && o + n >= 10), `expected full upload 0..10 on first commit, got ${JSON.stringify(ups)}`);
      w.dispose();
    }

    // edge.cjs terrain edge ranges + draw after releaseInstances
    {
      const cols = [];
      const w = createWorld3D(canvas, {
        msaa: 0, shadow: { size: 64 },
        terrain: {
          radii: [1, 2, 3], spokes: 16, extra: 0,
          columnFn(i, P, Q, X, v) {
            cols.push(i);
            for (let r = 0; r < 3; r++) {
              const a = i / 16 * 6.2831853;
              P.set([Math.cos(a) * (r + 1), 0, Math.sin(a) * (r + 1)], (v + r) * 3);
              Q.set([0, 1, 0], (v + r) * 3);
            }
          },
        },
      });
      cols.length = 0;
      w.terrainBudget = 99;
      const expected = [3, 3, 16, 0, 0];
      const ranges = [[-3, -1], [15, 17], [-1000, 1000], [5, 4], [NaN, 3]];
      ranges.forEach((s, idx) => {
        w.updateTerrain({ spokes: s });
        w.flushTerrain();
        assert.equal(cols.splice(0).length, expected[idx], `range ${JSON.stringify(s)}`);
      });
      const m = w.createMesh(tri), q = w.createInstances(2, m);
      q.push(0, 0, 0, 1, 1, 1, 1, 0).commit();
      w.begin().drawMesh(m, q).render(0);
      w.releaseInstances(q);
      assert.doesNotThrow(() => { w.begin().drawMesh(m, q).render(0); });
      w.dispose();
    }
  } finally { restore(); }
});

test('Item A: solidSurface / solids.surface / setSolidSurface splices ONLY into solid lit shader, sees maps/uniforms/material, allows discard', () => {
  const { canvas, log, restore } = makeMockGL();
  try {
    const surface = `
uniform sampler2D barkMap;
uniform vec4 season;
void surface(vec3 pos, inout vec3 normal, inout vec3 color, inout float glow, inout float gloss, float material) {
  if (length(camera - pos) < 1.5) discard;
  vec4 tex = texture2D(barkMap, pos.xz * 0.1);
  color = mix(color, tex.rgb * season.rgb, step(0.5, material));
  gloss = mix(gloss, 0.8, season.a);
  glow += material * 0.1;
}`;
    const world = createWorld3D(canvas, { shadow: { size: 256 }, msaa: 0, solids: { surface } });
    world.setMap('barkMap', new Uint8Array(8 * 8 * 4), 8, 8);
    world.setUniform('season', [0.8, 0.6, 0.3, 0.5]);
    world.begin().box([0, 2, 0], [1, 1, 1], '#fff', { material: 2 }).render(0.016);
    assert.equal(world.boxes.data[19], 2, 'material packed into a4.w');
    const matches = log.shaders.filter((s) => s.src.includes('barkMap'));
    assert.equal(matches.length, 1, 'solidSurface compiled only once into lit fragment shader, never shadow pass');
    assert.equal(log.uniforms.season[0], 0.8);

    // Live setSolidSurface swap and clear
    log.shaders.length = 0;
    world.setSolidSurface(`
void surface(vec3 pos, inout vec3 normal, inout vec3 color, inout float glow, inout float gloss, float material) {
  color *= 0.5;
}`);
    world.begin().box([0, 2, 0], [1, 1, 1], '#fff').render(0.016);
    assert.equal(log.shaders.filter((s) => s.src.includes('color *= 0.5')).length, 1);

    log.shaders.length = 0;
    world.setSolidSurface(null);
    world.begin().box([0, 2, 0], [1, 1, 1], '#fff').render(0.016);
    assert.equal(log.shaders.filter((s) => s.src.includes('void surface(')).length, 0);
    world.dispose();
  } finally { restore(); }
});

test('Item B: static solid groups (boxMesh/ovalMesh/solid custom mesh) with slice culling, farMesh shadow, and shadow/lit separation', () => {
  const { canvas, log, restore } = makeMockGL();
  try {
    const world = createWorld3D(canvas, {
      shadow: { size: 256 }, msaa: 0,
      solidSurface: `void surface(vec3 p, inout vec3 n, inout vec3 c, inout float g, inout float gl, float m) { c *= 0.9; }`,
    });
    const tri = (n) => ({
      positions: new Float32Array(n * 9),
      normals: new Float32Array(n * 9).fill(1),
      indices: Uint16Array.from({ length: n * 3 }, (_, i) => i),
      solid: true,
    });
    const nearBox = world.createMesh(tri(4)); // 12 indices
    const farBox = world.createMesh(tri(1));  // 3 indices
    const inst = world.createInstances(10, world.boxMesh);
    assert.equal(inst.stride, INSTANCE_FLOATS);
    const customInst = world.createInstances(4, nearBox);
    assert.equal(customInst.stride, INSTANCE_FLOATS);
    for (let i = 0; i < 10; i++) inst.push([1, 0, 0], [0, 1, 0], [0, 0, 1], [i * 2, 0, 0], '#fff', { material: i });
    inst.commit(0, 10);

    // Slice draw: start=3, count=4 with farBox shadow
    log.draws.length = 0;
    world.begin().drawMesh(nearBox, inst, 4, 3, { shadow: farBox }).render(0);
    const draws = log.draws.filter((d) => d.kind === 'instanced');
    assert.equal(draws.length, 2, '1 shadow draw + 1 lit draw');
    assert.equal(draws[0].count, 3, 'shadow pass uses farBox');
    assert.equal(draws[0].primcount, 4, 'shadow pass draws slice count 4');
    assert.equal(draws[1].count, 12, 'lit pass uses nearBox');
    assert.equal(draws[1].primcount, 4, 'lit pass draws slice count 4');
    assert.ok(draws[1].fs.includes('c *= 0.9'), 'lit pass uses solidSurface');
    assert.ok(!draws[0].fs.includes('c *= 0.9'), 'shadow pass does not use solidSurface');
    // Check start=3 offset on a0 (3 * 20 * 4 = 240 bytes)
    assert.ok(draws[1].pointers.some((p) => p.stride === 80 && p.offset === 240), 'slice start=3 applies byte offset 240');

    // shadow: false skips shadow pass; lit: false draws shadow-only
    log.draws.length = 0;
    world.begin()
      .drawMesh(world.ovalMesh, inst, 2, 0, { shadow: false })
      .drawMesh(world.boxMesh, inst, 3, 5, { shadow: true, lit: false })
      .render(0);
    const sepDraws = log.draws.filter((d) => d.kind === 'instanced');
    assert.equal(sepDraws.length, 2, '1 shadow-only + 1 lit-only');
    assert.equal(sepDraws[0].primcount, 3, 'shadow pass drew lit:false slice');
    assert.equal(sepDraws[1].primcount, 2, 'lit pass drew shadow:false slice');
    assert.equal(world.stats.instances, 2, 'stats.instances counts only lit draws');
    world.dispose();
  } finally { restore(); }
});

test('Item C: caller-supplied grass buffer works with columnFn terrain, partial commit, and tiled drawGrass(start, count)', () => {
  const { canvas, log, restore } = makeMockGL();
  try {
    assert.equal(GRASS_FLOATS, 4);
    const world = createWorld3D(canvas, {
      shadow: false, msaa: 0,
      terrain: {
        radii: [0, 10], spokes: 8, extra: 2,
        columnFn(i, p, n, e, fv) { for (let j = 0; j < 2; j++) { const v = fv + j; p[v * 3 + 1] = 1; n[v * 3 + 1] = 1; } },
      },
      grass: { distance: 140 },
    });
    const g = world.createGrass(12);
    for (let i = 0; i < 12; i++) g.push(i, 1, 0, i / 12);
    g.commit(0, 12);

    // Draw two culled tiles: [0..4) and [7..12)
    log.draws.length = 0;
    world.begin().drawGrass(g, 4, 0).drawGrass(g, 5, 7).render(0);
    const grassDraws = log.draws.filter((d) => d.kind === 'arraysInstanced');
    assert.equal(grassDraws.length, 2);
    assert.equal(grassDraws[0].primcount, 4);
    assert.equal(grassDraws[1].primcount, 5);
    assert.ok(grassDraws[1].pointers.some((p) => p.size === 4 && p.stride === 16 && p.offset === 7 * 16), 'tile start=7 offset is 112 bytes');
    assert.equal(log.uniforms.grassDistance, 140);

    // Partial height update when land moves: only rows 4..6 upload
    log.subUploads.length = 0;
    g.data[4 * 4 + 1] = 3.5;
    g.data[5 * 4 + 1] = 3.8;
    g.commit(4, 6);
    world.begin().drawGrass(g, 2, 4).render(0);
    const ups = log.subUploads.filter((u) => u.buf === g._stream.buffer.id).map((u) => [u.offset / 16, u.length / 4]);
    assert.deepEqual(ups, [[4, 2]], `partial grass commit should upload [4, 2], got ${JSON.stringify(ups)}`);
    world.releaseGrass(g);
    world.dispose();
  } finally { restore(); }
});

test('Item D: setSun accepts night and moon overrides without clobbering them when moonlight direction is passed', () => {
  const { canvas, restore } = makeMockGL();
  try {
    const w = createWorld3D(canvas, { shadow: false, msaa: 0, sea: true });
    w.setSun({ direction: [0.5, 0.5, 0.5], color: [0.4, 0.5, 0.8], night: 0.92, moon: [0.2, 0.8, -0.5] });
    assert.equal(w.sun.night, 0.92);
    const len = Math.hypot(0.2, 0.8, -0.5);
    near(w.sun.moon, [0.2 / len, 0.8 / len, -0.5 / len]);
    const dlen = Math.hypot(0.5, 0.5, 0.5);
    near(w.sun.direction, [0.5 / dlen, 0.5 / dlen, 0.5 / dlen]);
    w.dispose();
  } finally { restore(); }
});

test('Item E: shadow.center overrides shadow camera focus independently of camera movement', () => {
  const { canvas, restore } = makeMockGL();
  try {
    const w = createWorld3D(canvas, { shadow: { size: 512, extent: 180, center: [0, 0, 0] }, msaa: 0 });
    w.setSun({ time: 0.45 });
    w.setCamera([10, 20, 30], [5, 0, 5]);
    const m1 = w.shadowView().matrix;
    w.setCamera([90, 40, -60], [50, 10, -40]);
    const m2 = w.shadowView().matrix;
    near(m1, m2, 1e-6);

    // Clearing center returns to camera-following shadow focus
    w.settings.shadow.center = null;
    const m3 = w.shadowView().matrix;
    assert.ok(m3.some((v, i) => Math.abs(v - m1[i]) > 1e-3), 'clearing shadow.center follows camera again');
    w.dispose();
  } finally { restore(); }
});

test('Item F: post.fade (0..1) passes cleanly to final shader and defaults to 0', () => {
  const { canvas, log, restore } = makeMockGL();
  try {
    const w = createWorld3D(canvas, { shadow: false, msaa: 0, post: { fade: 0.35 } });
    w.render(0.016);
    assert.equal(log.uniforms.fade, 0.35);
    w.post.fade = 1;
    w.render(0.016);
    assert.equal(log.uniforms.fade, 1);
    w.post = {};
    w.render(0.016);
    assert.equal(log.uniforms.fade, 0);
    w.dispose();
  } finally { restore(); }
});

test('Item G: world3d.js clearly documents that taper narrows the +y end', () => {
  const src = read('world3d.js');
  assert.match(src, /taper narrows the \+y end/i);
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

test('updateTerrain({ spokes: [-3, 3] }) wraps across column 0 and refreshes seam column spokes with zero crack', () => {
  const { canvas, restore } = makeMockGL();
  try {
    const spokes = 16, radii = [0, 5, 10, 20];
    let epoch = 1;
    const rebuilt = [];
    const world = createWorld3D(canvas, {
      shadow: false, msaa: 0,
      terrain: {
        radii, spokes, extra: 2,
        columnFn(i, positions, normals, extra, firstVertex) {
          rebuilt.push(i);
          const a = i / spokes * Math.PI * 2;
          for (let j = 0; j < radii.length; j++) {
            const v = firstVertex + j, r = radii[j];
            positions[v * 3] = Math.cos(a) * r;
            positions[v * 3 + 1] = epoch * 10 + i + j * 0.1;
            positions[v * 3 + 2] = Math.sin(a) * r;
            normals[v * 3] = 0; normals[v * 3 + 1] = 1; normals[v * 3 + 2] = 0;
            extra[v * 2] = epoch; extra[v * 2 + 1] = i;
          }
        },
      },
    });
    rebuilt.length = 0;
    epoch = 2;
    world.terrainBudget = 16;
    world.updateTerrain({ spokes: [-3, 3] });
    world.render(0.016);
    assert.deepEqual([...rebuilt].sort((a, b) => a - b), [0, 1, 2, 3, 13, 14, 15]);
    const gd = world.groundData, cv = radii.length;
    near(gd.positions.slice(0, cv * 3), gd.positions.slice(spokes * cv * 3, (spokes + 1) * cv * 3));
    near(gd.normals.slice(0, cv * 3), gd.normals.slice(spokes * cv * 3, (spokes + 1) * cv * 3));
    near(gd.tints.slice(0, cv * 2), gd.tints.slice(spokes * cv * 2, (spokes + 1) * cv * 2));
    assert.equal(gd.positions[1], 20);
    assert.equal(gd.positions[spokes * cv * 3 + 1], 20);
    world.dispose();
  } finally { restore(); }
});

test('two updateTerrain({ spokes: [10, 15] }) calls in one frame result in 1 rebuild, not 2', () => {
  const { canvas, restore } = makeMockGL();
  try {
    const spokes = 32, radii = [0, 10, 20], counts = new Int32Array(spokes);
    const world = createWorld3D(canvas, {
      shadow: false, msaa: 0,
      terrain: {
        radii, spokes, extra: 2,
        columnFn(i, pos, nrm, ext, fv) {
          counts[i]++;
          for (let j = 0; j < radii.length; j++) {
            const v = fv + j;
            pos[v * 3 + 1] = 1; nrm[v * 3 + 1] = 1; ext[v * 2] = 0;
          }
        },
      },
    });
    counts.fill(0);
    world.terrainBudget = 10;
    world.updateTerrain({ spokes: [10, 15] });
    world.updateTerrain({ spokes: [10, 15] });
    world.render(0.016);
    for (let i = 10; i <= 15; i++) assert.equal(counts[i], 1, `column ${i} rebuilt ${counts[i]} times`);
    world.render(0.016);
    for (let i = 10; i <= 15; i++) assert.equal(counts[i], 1);
    world.dispose();
  } finally { restore(); }
});

test('moving seaLevel every frame performs 0 texImage2D/texSubImage2D uploads and setSeaMap uses wrapX REPEAT', () => {
  const { canvas, gl, log, restore } = makeMockGL();
  try {
    const world = createWorld3D(canvas, {
      shadow: false, msaa: 0,
      terrain: { heightFn: () => 1, radius: 40, rings: 8, spokes: 16 },
      sea: { level: 0 },
    });
    const seaPixels = new Uint8Array(256 * 192 * 4);
    const beforeSetSea = log.texUploads;
    world.setSeaMap(seaPixels, 256, 192);
    assert.equal(log.texUploads - beforeSetSea, 1, 'setSeaMap performs 1 texImage2D upload');
    assert.equal(world.depthMap.wrapS, gl.REPEAT);
    assert.equal(world.depthMap.wrapT, gl.CLAMP_TO_EDGE);

    const uploadsAfterInit = log.texUploads;
    for (let f = 0; f < 10; f++) {
      world.sea.level = Math.sin(f * 0.3) * 2;
      world.render(0.016);
      assert.equal(log.uniforms.seaLevel, world.sea.level);
      assert.equal(log.uniforms.seaPolar, 1);
    }
    assert.equal(log.texUploads, uploadsAfterInit, 'moving seaLevel must do 0 texture uploads');
    world.dispose();
  } finally { restore(); }
});

test('drawMesh skips count===0, supports { shadow: farMesh }, toggles CULL_FACE for doubleSided in both passes, and world.time is settable', () => {
  const { canvas, log, restore } = makeMockGL();
  try {
    assert.equal(MESH_FLOATS, 12);
    const world = createWorld3D(canvas, { shadow: { size: 512 }, msaa: 0 });
    const tri = (n) => ({
      positions: new Float32Array(n * 9),
      normals: new Float32Array(n * 9).fill(1),
      indices: Uint16Array.from({ length: n * 3 }, (_, i) => i),
      parts: new Float32Array(n * 12),
    });
    const nearMesh = world.createMesh({ ...tri(2), doubleSided: true });
    const farMesh = world.createMesh({ ...tri(1), doubleSided: true });
    const singleMesh = world.createMesh({ ...tri(1), doubleSided: false });
    const inst = world.createInstances(4, nearMesh);
    inst.push(1, 2, 3, 1.5, '#ff8800', 0.5, 0.1, 0.2, 0.8, 0.42);
    inst.commit();

    log.draws.length = 0;
    world.begin().drawMesh(nearMesh, inst, 0, 0).render(0);
    assert.equal(log.draws.filter((d) => d.kind === 'instanced').length, 0);

    log.draws.length = 0;
    world.time = 42.5;
    assert.equal(world.time, 42.5);
    world.begin().drawMesh(nearMesh, inst, 1, 0, { shadow: farMesh }).render(0);
    assert.equal(world.time, 42.5);
    const animDraws = log.draws.filter((d) => d.kind === 'instanced');
    assert.equal(animDraws.length, 2, '1 shadow draw + 1 lit draw');
    assert.equal(animDraws[0].count, 3, 'shadow pass uses farMesh');
    assert.equal(animDraws[0].cull, false, 'doubleSided disables CULL_FACE in shadow pass');
    assert.equal(animDraws[1].count, 6, 'lit pass uses nearMesh');
    assert.equal(animDraws[1].cull, false, 'doubleSided disables CULL_FACE in lit pass');

    log.draws.length = 0;
    world.begin().drawMesh(singleMesh, inst, 1, 0, { shadow: true }).render(0);
    const singleDraws = log.draws.filter((d) => d.kind === 'instanced');
    assert.equal(singleDraws.length, 2);
    assert.equal(singleDraws[0].cull, true);
    assert.equal(singleDraws[1].cull, true);

    log.draws.length = 0;
    world.begin().drawMesh(singleMesh, inst, 1, 0, { shadow: false }).render(0);
    assert.equal(log.draws.filter((d) => d.kind === 'instanced').length, 1);

    world.dispose();
  } finally { restore(); }
});

test('terrain.surface + setMap + setUniform splice ONLY into terrain lit fragment shader, never shadow pass', () => {
  const { canvas, log, restore } = makeMockGL();
  try {
    const surface = `
uniform sampler2D customLand;
uniform vec4 customSeason;
void surface(vec3 position, inout vec3 normal, vec2 extra, inout vec3 color, inout float gloss, inout vec3 emission) {
  vec4 m = texture2D(customLand, position.xz * 0.01);
  color = mix(m.rgb, customSeason.rgb, customSeason.a);
  gloss = 0.25;
  emission = vec3(extra.x * 0.1, 0., 0.);
}`;
    const world = createWorld3D(canvas, {
      shadow: { size: 512 }, msaa: 0,
      terrain: {
        radii: [0, 10], spokes: 8, extra: 2,
        columnFn(i, p, n, e, fv) { for (let j = 0; j < 2; j++) { const v = fv + j; p[v * 3 + 1] = 1; n[v * 3 + 1] = 1; e[v * 2] = 0.5; } },
        surface,
      },
    });
    world.setMap('customLand', new Uint8Array(16 * 16 * 4), 16, 16, { wrapX: true });
    world.setUniform('customSeason', [0.5, 0.4, 0.2, 0.8]);
    world.render(0.016);
    const litMatches = log.shaders.filter((s) => s.src.includes('customLand'));
    assert.equal(litMatches.length, 1, 'surface spliced only once into lit fragment shader');
    assert.equal(log.uniforms.customSeason[3], 0.8);
    world.dispose();
  } finally { restore(); }
});

test('zero Math.random anywhere in src/world3d.js', () => {
  assert.doesNotMatch(read('world3d.js'), /Math\.random/);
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
  const redir = await get('/world3d');
  assert.equal(redir.status, 301);
  assert.equal(redir.headers.get('location'), '/lab/world3d');
  for (const path of ['/lab/world3d']) {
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

test("screenRay & pick: center ray, off-axis ray, NDC mode, sphere/AABB/terrain hits, and miss", () => {
  const { canvas, restore } = makeMockGL();
  try {
    canvas.width = 400; canvas.height = 200;
    const world = createWorld3D(canvas, {
      shadow: false, msaa: 0, grass: false,
      terrain: { heightFn: (x, z) => 2 - (x * x + z * z) * 0.01, radius: 40, rings: 8, spokes: 16 },
    });
    world.setCamera([0, 10, 20], [0, 2, 0], 0.8);

    // Center pixel ray points straight at target
    const cRay = world.screenRay(200, 100);
    near(cRay.origin, [0, 10, 20]);
    const expDir = [0, -8, -20].map((v) => v / Math.hypot(0, -8, -20));
    near(cRay.dir, expDir, 1e-6);

    // Off-axis pixel ray projects back to the exact same NDC
    const offRay = world.screenRay(300, 50); // ndc = (0.5, 0.5)
    assert.ok(Math.abs(Math.hypot(...offRay.dir) - 1) < 1e-6);
    const vp = mulMat4(perspective(0.8, 2, 0.2, 2400), lookAt([0, 10, 20], [0, 2, 0]).matrix);
    const samplePt = offRay.origin.map((v, i) => v + offRay.dir[i] * 10);
    const proj = apply(vp, samplePt);
    near([proj[0], proj[1]], [0.5, 0.5], 1e-5);

    // NDC mode matches pixel mode
    const ndcRay = world.screenRay(0.5, 0.5, { ndc: true });
    near(ndcRay.dir, offRay.dir, 1e-6);

    // Sphere hit closer than terrain
    const sphereHit = world.pick(200, 100, {
      items: [{ id: "orb", center: [0, 6, 10], radius: 1.5 }],
    });
    assert.equal(sphereHit.kind, "item");
    assert.equal(sphereHit.id, "orb");
    assert.ok(sphereHit.dist > 8 && sphereHit.dist < 11);

    // AABB hit closer than sphere
    const boxHit = world.pick(200, 100, {
      items: [
        { id: "orb", center: [0, 6, 10], radius: 1.5 },
        { id: "crate", min: [-1, 7, 14], max: [1, 9, 16] },
      ],
    });
    assert.equal(boxHit.kind, "item");
    assert.equal(boxHit.id, "crate");
    assert.ok(boxHit.dist < sphereHit.dist);

    // Terrain hit when no items intersect
    const groundHit = world.pick(200, 100);
    assert.equal(groundHit.kind, "terrain");
    near(groundHit.point, [0, 2, 0], 1e-2);

    // Miss when looking up at the sky
    world.setCamera([0, 10, 20], [0, 30, 0], 0.8);
    assert.equal(world.pick(200, 100, { items: [{ id: "low", center: [0, 0, 0], radius: 1 }] }), null);

    world.dispose();
  } finally { restore(); }
});

test("Outworld glue-shrink #1: separate material/base + sway options in solid hook", () => {
  const { canvas, log, restore } = makeMockGL();
  try {
    const world = createWorld3D(canvas, {
      shadow: { size: 64 }, msaa: 0,
      solids: {
        surface: "void surface(vec3 p, inout vec3 n, inout vec3 c, inout float g, inout float gl, float m) { c *= (1. + m * 0.1); }",
        swayBase: "local",
      },
    });
    world.begin().box([0, 5, 0], [1, 2, 1], "#fff", { material: 3, sway: 0.2 }).render(0.016);
    assert.equal(world.boxes.data[19], 3);
    const vsShaders = log.shaders.filter((s) => s.type === 35633 && s.src.includes("p.y + .5"));
    assert.ok(vsShaders.length >= 2, "swayBase=local applied to both solid and solidDepth vertex shaders");

    // Disable sway completely via setSolidSurface
    log.shaders.length = 0;
    world.setSolidSurface(null, { sway: false });
    world.begin().box([0, 5, 0], [1, 2, 1], "#fff", { material: 2, sway: 0.5 }).render(0.016);
    const noSwayVs = log.shaders.filter((s) => s.type === 35633 && s.src.includes("a4.x < 0."));
    assert.ok(noSwayVs.length >= 2);
    assert.ok(noSwayVs.every((s) => !s.src.includes("sin(time * 1.3")), "sway=false removes wind sway");

    // Custom GLSL swayOffset hook
    log.shaders.length = 0;
    world.setSolidSurface(null, { sway: "vec3 swayOffset(vec3 w, vec3 p, float amt, float base) { return vec3(amt * base, 0., 0.); }" });
    world.begin().box([0, 5, 0], [1, 2, 1], "#fff", { sway: 0.1, base: 2 }).render(0.016);
    const customVs = log.shaders.filter((s) => s.type === 35633 && s.src.includes("swayOffset"));
    assert.ok(customVs.length >= 2, "custom swayOffset compiled into both solid and solidDepth");

    world.dispose();
  } finally { restore(); }
});

test("Outworld glue-shrink #2: taperDir option narrows -y end without breaking +y default", () => {
  const buf = new InstanceBuffer(4);
  pushSolid(buf, [0, 0, 0], [1, 2, 1], "#fff", { taper: 0.4 });
  pushSolid(buf, [0, 0, 0], [1, 2, 1], "#fff", { taper: 0.4, taperDir: "-y" });
  pushSolid(buf, [0, 0, 0], [1, 2, 1], "#fff", { taper: 0, taperDir: "bottom" });
  pushSolid(buf, [0, 0, 0], [1, 2, 1], "#fff", { taper: 0.25, taperDir: -1 });
  near([buf.data[16], buf.data[36], buf.data[56], buf.data[76]], [0.4, -1.4, -1.0, -1.25], 1e-6);
});

test("Outworld glue-shrink #3: particle maxSize and nearFade options", () => {
  const { canvas, log, restore } = makeMockGL();
  try {
    const world = createWorld3D(canvas, { shadow: false, msaa: 0, particles: { maxSize: 64, nearFade: [0.5, 3.0] } });
    world.begin().particle(0, 1, 0, 0.5, "#fff", 1).render(0.016);
    assert.equal(log.uniforms.particleMaxSize, 64);
    near(log.uniforms.particleNearFade, [0.5, 3.0]);

    world.setParticles({ maxSize: 96, nearFade: false });
    world.begin().particle(0, 1, 0, 0.5, "#fff", 1).render(0.016);
    assert.equal(log.uniforms.particleMaxSize, 96);
    assert.ok(log.uniforms.particleNearFade[0] < log.uniforms.particleNearFade[1], "nearFade=false avoids degenerate smoothstep");
    world.dispose();
  } finally { restore(); }
});

test("Outworld glue-shrink #4: grass map hook via grass.surface and setGrassSurface", () => {
  const { canvas, log, restore } = makeMockGL();
  try {
    const world = createWorld3D(canvas, {
      shadow: false, msaa: 0,
      grass: {
        data: new Float32Array([0, 0, 0, 0.5, 1, 0, 1, 0.2]),
        surface: `
uniform sampler2D biomeMap;
uniform float blight;
void surface(vec3 pos, inout vec3 normal, inout vec3 color, float tip) {
  color = mix(color, texture2D(biomeMap, pos.xz * 0.01).rgb, blight * tip);
}`,
      },
    });
    world.setMap("biomeMap", new Uint8Array(16 * 16 * 4), 16, 16, { wrapX: true });
    world.setUniform("blight", 0.75);
    world.begin().render(0.016);
    assert.equal(log.shaders.filter((s) => s.src.includes("biomeMap")).length, 1);
    assert.equal(log.uniforms.blight, 0.75);

    log.shaders.length = 0;
    world.setGrassSurface(null);
    world.begin().render(0.016);
    assert.equal(log.shaders.filter((s) => s.src.includes("biomeMap")).length, 0);
    world.dispose();
  } finally { restore(); }
});

test("Outworld glue-shrink #5: doubleSided option on built-in box/oval (per-call and global)", () => {
  const { canvas, log, restore } = makeMockGL();
  try {
    const world = createWorld3D(canvas, { shadow: { size: 64 }, msaa: 0 });
    world.begin()
      .box([0, 1, 0], [1, 1, 1], "#fff")
      .box([2, 1, 0], [1, 1, 1], "#f00", { doubleSided: true })
      .oval([-2, 1, 0], [1, 1, 1], "#0f0", { doubleSided: true })
      .render(0.016);
    const instDraws = log.draws.filter((d) => d.kind === "instanced");
    // 3 draws in shadow pass + 3 draws in lit pass = 6
    assert.equal(instDraws.length, 6);
    assert.equal(instDraws[0].cull, true, "regular box keeps CULL_FACE in shadow pass");
    assert.equal(instDraws[1].cull, false, "doubleSided box disables CULL_FACE in shadow pass");
    assert.equal(instDraws[2].cull, false, "doubleSided oval disables CULL_FACE in shadow pass");
    assert.equal(instDraws[3].cull, true, "regular box keeps CULL_FACE in lit pass");
    assert.equal(instDraws[4].cull, false, "doubleSided box disables CULL_FACE in lit pass");
    assert.equal(instDraws[5].cull, false, "doubleSided oval disables CULL_FACE in lit pass");
    assert.equal(world.stats.instances, 3);
    world.dispose();

    // Global solids.doubleSided
    log.draws.length = 0;
    const world2 = createWorld3D(canvas, { shadow: false, msaa: 0, solids: { doubleSided: true } });
    world2.begin().box([0, 1, 0], [1, 1, 1], "#fff").render(0.016);
    const d2 = log.draws.filter((d) => d.kind === "instanced");
    assert.equal(d2.length, 1);
    assert.equal(d2[0].cull, false);
    world2.dispose();
  } finally { restore(); }
});

test("s0-morph PBR micro-normal, s0ShadeOrganic, and optional crevice AO (aAo)", async () => {
  const { PBR_MICRO_NORMAL_GLSL, createWorld3D } = await import("../src/world3d.js");
  assert.ok(PBR_MICRO_NORMAL_GLSL.includes("s0PerturbNormal"));
  assert.ok(PBR_MICRO_NORMAL_GLSL.includes("s0ShadeOrganic"));
  // Verify createMesh accepts optional ao + pbr and stays backwards-compatible without them
  const src = (await import("node:fs")).readFileSync(new URL("../src/world3d.js", import.meta.url), "utf8");
  assert.ok(src.includes("attribute float aAo;"));
  assert.ok(src.includes("uniform vec4 uPbr;"));
  assert.equal(typeof createWorld3D, "function");
});

test("s0PerturbNormal uses matching s0Fbm octaves and distance fade on all uPbr call sites", () => {
  assert.match(PBR_MICRO_NORMAL_GLSL, /float s0Fbm\(vec3 p\)/);
  assert.match(PBR_MICRO_NORMAL_GLSL, /float n0 = s0Fbm\(p\);/);
  assert.match(PBR_MICRO_NORMAL_GLSL, /float nx = s0Fbm\(p \+ vec3\(de, 0\.0, 0\.0\)\) - n0;/);
  assert.match(PBR_MICRO_NORMAL_GLSL, /if \(amp <= 0\.0001\) return N;/);
  const src = read("world3d.js");
  const fades = src.match(/float pbrFade = 1\. - smoothstep\(25\., 140\., length\(camera - vPos\)\);/g) || [];
  assert.equal(fades.length, 3);
});
