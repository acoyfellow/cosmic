// cosmic world3d: a zero-dependency 3D engine in one file. WebGL2, with a WebGL1 + ANGLE_instanced_arrays fallback.
//
//   import { createWorld3D, Frame } from '/world3d.js';
//   const world = createWorld3D(canvas, { terrain: { heightFn: (x, z) => 3 - (x * x + z * z) / 400, radius: 60 }, sea: true });
//   world.resize(1280, 720);
//   world.setSun({ time: 0.35 });
//   world.setCamera([12, 8, 12], [0, 3, 0]);
//   function draw(dt) {
//     world.begin();
//     world.box([0, 4, 0], [2, 2, 2], '#e07b2c', { yaw: 0.4 });
//     world.limb([0, 3, 0], [2, 3, 0], 0.2, '#efe4cf');
//     world.render(dt);
//   }
//
// Conventions: y is up, one unit is about one metre, angles are radians. Colors are '#rgb', '#rrggbb', or linear [r, g, b]
// (values above 1 are allowed and bloom). Sizes are full widths. begin() clears the frame's boxes, ovals, limbs, lights and
// particles; static ones stay until clearStatic(). Everything above the "WebGL" heading is pure and runs without a browser.

// ---------- math ----------

const TAU = Math.PI * 2;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const mix = (a, b, k) => a + (b - a) * k;
const mix3 = (a, b, k) => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];
const scale3 = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const smoothstep = (lo, hi, v) => { const t = clamp((v - lo) / (hi - lo), 0, 1); return t * t * (3 - 2 * t); };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const normalize = (a) => scale3(a, 1 / (Math.hypot(a[0], a[1], a[2]) || 1));
const packTaper = (opts) => { const t = opts.taper ?? 1; return opts.taperDir === "-y" || opts.taperDir === -1 || opts.taperDir === "bottom" ? -(t + 1) : t; };
function normalizeNearFade(nf) {
  if (nf === false) return [-1e6, -1e5];
  if (typeof nf === "number") return nf > 0 ? [0, nf] : [-1e6, -1e5];
  if (Array.isArray(nf) && nf.length >= 2) return nf[1] > nf[0] ? [nf[0], nf[1]] : [-1e6, -1e5];
  return [0.2, 1.5];
}
function raySphere(o, d, c, r) {
  const ocx = o[0] - c[0], ocy = o[1] - c[1], ocz = o[2] - c[2];
  const b = ocx * d[0] + ocy * d[1] + ocz * d[2];
  const disc = b * b - (ocx * ocx + ocy * ocy + ocz * ocz - r * r);
  if (disc < 0) return -1;
  const s = Math.sqrt(disc);
  return -b - s >= 0 ? -b - s : (-b + s >= 0 ? -b + s : -1);
}
function rayBox(o, d, min, max, maxDist) {
  let tmin = 0, tmax = maxDist;
  for (let i = 0; i < 3; i++) {
    const di = d[i];
    if (Math.abs(di) < 1e-12) {
      if (o[i] < min[i] || o[i] > max[i]) return -1;
    } else {
      const inv = 1 / di;
      let t1 = (min[i] - o[i]) * inv, t2 = (max[i] - o[i]) * inv;
      if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
      if (t1 > tmin) tmin = t1;
      if (t2 < tmax) tmax = t2;
      if (tmin > tmax) return -1;
    }
  }
  return tmin;
}

/** Product a * b of two column-major 4x4 matrices. */
export function mulMat4(a, b) {
  const out = new Float32Array(16);
  for (let col = 0; col < 4; col++) {
    for (let row = 0; row < 4; row++) {
      let sum = 0;
      for (let k = 0; k < 4; k++) sum += a[k * 4 + row] * b[col * 4 + k];
      out[col * 4 + row] = sum;
    }
  }
  return out;
}

/** Perspective projection. fov is the vertical angle. */
export function perspective(fov, aspect, near, far) {
  const f = 1 / Math.tan(fov / 2);
  return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, 2 * far * near / (near - far), 0]);
}

/** Symmetric orthographic projection. */
export function ortho(halfWidth, halfHeight, near, far) {
  return new Float32Array([1 / halfWidth, 0, 0, 0, 0, 1 / halfHeight, 0, 0, 0, 0, -2 / (far - near), 0, 0, 0, -(far + near) / (far - near), 1]);
}

/** View matrix plus the camera's world-space axes. */
export function lookAt(eye, target) {
  const back = normalize([eye[0] - target[0], eye[1] - target[1], eye[2] - target[2]]);
  const right = normalize(cross(Math.abs(back[1]) > 0.999 ? [1, 0, 0] : [0, 1, 0], back));
  const up = cross(back, right);
  const matrix = new Float32Array([
    right[0], up[0], back[0], 0,
    right[1], up[1], back[1], 0,
    right[2], up[2], back[2], 0,
    -dot(right, eye), -dot(up, eye), -dot(back, eye), 1,
  ]);
  return { matrix, right, up, forward: scale3(back, -1) };
}

const _x = [0, 0, 0], _y = [0, 0, 0], _z = [0, 0, 0], _p = [0, 0, 0], _a = [0, 0, 0], _b = [0, 0, 0], EMPTY = {};

/** Write forward, up and side axes into x, y, z (optionally scaled by sc). Yaw turns +x toward +z; pitch lifts the nose. */
function writeBasis(yaw = 0, pitch = 0, roll = 0, x, y, z, sc = 1) {
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
  x[0] = cy * cp * sc; x[1] = sp * sc; x[2] = sy * cp * sc;
  const ux = -cy * sp, uy = cp, uz = -sy * sp, sx = -sy, sz = cy;
  if (roll) {
    const c = Math.cos(roll), s = Math.sin(roll);
    y[0] = (ux * c + sx * s) * sc; y[1] = uy * c * sc; y[2] = (uz * c + sz * s) * sc;
    z[0] = (sx * c - ux * s) * sc; z[1] = -uy * s * sc; z[2] = (sz * c - uz * s) * sc;
  } else {
    y[0] = ux * sc; y[1] = uy * sc; y[2] = uz * sc;
    z[0] = sx * sc; z[1] = 0; z[2] = sz * sc;
  }
}

/** A local coordinate frame: +x forward, +y up, +z to the side. Build a character in it, then move the frame. */
export class Frame {
  constructor(x = 0, y = 0, z = 0, yaw = 0, scale = 1, pitch = 0, roll = 0) {
    this.set(x, y, z, yaw, scale, pitch, roll);
  }

  set(x, y, z, yaw = 0, scale = 1, pitch = 0, roll = 0) {
    const forward = [0, 0, 0], up = [0, 0, 0], side = [0, 0, 0];
    writeBasis(yaw, pitch, roll, forward, up, side, scale);
    this.origin = [x, y, z];
    this.scale = scale;
    this.forward = forward;
    this.up = up;
    this.side = side;
    return this;
  }

  /** Local point to world. */
  p(x, y, z) {
    const v = this.v(x, y, z), o = this.origin;
    return [o[0] + v[0], o[1] + v[1], o[2] + v[2]];
  }

  /** Local direction to world, scaled but not moved. */
  v(x, y, z) {
    const { forward: f, up: u, side: s } = this;
    return [f[0] * x + u[0] * y + s[0] * z, f[1] * x + u[1] * y + s[1] * z, f[2] * x + u[2] * y + s[2] * z];
  }
}

const hexColors = new Map();
/** '#rgb' or '#rrggbb' to linear light. Arrays are already linear and pass through. */
export function toLinear(color) {
  if (typeof color !== 'string') return color;
  let rgb = hexColors.get(color);
  if (!rgb) {
    const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(color)?.[1];
    if (!hex) throw new Error('world3d: bad color ' + color);
    const full = hex.length === 3 ? hex.replace(/./g, '$&$&') : hex;
    rgb = [0, 2, 4].map((i) => (parseInt(full.slice(i, i + 2), 16) / 255) ** 2.2);
    if (hexColors.size > 1024) hexColors.clear();
    hexColors.set(color, rgb);
  }
  return rgb;
}

/** Small seeded random generator, so scattered things land in the same place every time. */
function random(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- meshes: { positions, normals, indices }, triangles wound counter-clockwise from outside ----------

/** A unit cube with rounded edges. */
export function createRoundedBoxMesh(radius = 0.17) {
  const positions = [], normals = [], indices = [];
  const inner = 0.5 - radius;
  const steps = [-0.5, -0.5 + radius * 0.35, -inner, inner, 0.5 - radius * 0.35, 0.5], n = steps.length;
  for (let face = 0; face < 6; face++) {
    const axis = face >> 1, sign = face & 1 ? 1 : -1, first = positions.length / 3;
    for (const a of steps) {
      for (const b of steps) {
        const cube = [0, 0, 0];
        cube[axis] = sign * 0.5;
        cube[(axis + 1) % 3] = a;
        cube[(axis + 2) % 3] = b;
        // Pull each point onto a sphere around the nearest point of the inner box
        const core = cube.map((v) => clamp(v, -inner, inner));
        const normal = normalize(cube.map((v, i) => v - core[i]));
        positions.push(...core.map((v, i) => v + normal[i] * radius));
        normals.push(...normal);
      }
    }
    for (let i = 0; i < n - 1; i++) {
      for (let j = 0; j < n - 1; j++) {
        const q = first + i * n + j;
        if (sign > 0) indices.push(q, q + n, q + 1, q + 1, q + n, q + n + 1);
        else indices.push(q, q + 1, q + n, q + 1, q + n + 1, q + n);
      }
    }
  }
  return { positions, normals, indices };
}

/** A sphere of diameter 1. */
export function createOvalMesh(segments = 14, rings = 9) {
  const positions = [], normals = [], indices = [];
  for (let r = 0; r <= rings; r++) {
    for (let s = 0; s <= segments; s++) {
      const around = s / segments * TAU, down = r / rings * Math.PI;
      const n = [Math.cos(around) * Math.sin(down), Math.cos(down), Math.sin(around) * Math.sin(down)];
      normals.push(...n);
      positions.push(n[0] / 2, n[1] / 2, n[2] / 2);
    }
  }
  for (let r = 0; r < rings; r++) {
    for (let s = 0; s < segments; s++) {
      const q = r * (segments + 1) + s, below = q + segments + 1;
      if (r > 0) indices.push(q, q + 1, below);
      if (r < rings - 1) indices.push(q + 1, below + 1, below);
    }
  }
  return { positions, normals, indices };
}

/** Indices of a round grid: `spokes` + 1 columns of `rings` points, center first. */
function polarIndices(rings, spokes, openCenter = false) {
  const indices = [];
  for (let s = 0; s < spokes; s++) {
    for (let r = 0; r < rings - 1; r++) {
      const q = s * rings + r, next = q + rings;
      if (r > 0 || openCenter) indices.push(q, next, q + 1);
      indices.push(next, next + 1, q + 1);
    }
  }
  return indices;
}

/** Build one angular column of a heightFn terrain. */
function writeHeightColumn(s, spokes, radii, radius, heightFn, colorFn, positions, normals, tints) {
  const rings = radii.length - 1, step = radius / rings / 2;
  const angle = (s % spokes) / spokes * TAU, c = Math.cos(angle), sn = Math.sin(angle);
  let i = s * radii.length;
  for (let r = 0; r < radii.length; r++, i++) {
    const d = radii[r], x = c * d, z = sn * d, y = heightFn(x, z);
    const nx = heightFn(x - step, z) - heightFn(x + step, z), ny = 2 * step, nz = heightFn(x, z - step) - heightFn(x, z + step);
    const inv = 1 / (Math.hypot(nx, ny, nz) || 1);
    const p3 = i * 3;
    positions[p3] = x; positions[p3 + 1] = y; positions[p3 + 2] = z;
    normals[p3] = nx * inv; normals[p3 + 1] = ny * inv; normals[p3 + 2] = nz * inv;
    if (colorFn) {
      const tint = colorFn(x, z, y, 1 - ny * inv), p4 = i * 4;
      if (tint) { tints[p4] = tint[0]; tints[p4 + 1] = tint[1]; tints[p4 + 2] = tint[2]; tints[p4 + 3] = tint[3] ?? 1; }
      else { tints[p4] = 0; tints[p4 + 1] = 0; tints[p4 + 2] = 0; tints[p4 + 3] = 0; }
    }
  }
}

/**
 * A round heightfield. heightFn(x, z) gives the height. colorFn(x, z, height, slope), if given, returns [r, g, b, amount]
 * to paint over the built-in grass, rock and sand; the result is in `tints`.
 */
export function createTerrainMesh({ heightFn, radius = 100, rings = 120, spokes = 256, radii, colorFn }) {
  const rads = radii || Array.from({ length: rings + 1 }, (_, r) => r / rings * radius);
  const colVerts = rads.length, count = colVerts * (spokes + 1);
  const positions = new Float32Array(count * 3), normals = new Float32Array(count * 3), tints = new Float32Array(count * 4);
  for (let s = 0; s < spokes; s++) writeHeightColumn(s, spokes, rads, radius, heightFn, colorFn, positions, normals, tints);
  const seam = spokes * colVerts;
  positions.copyWithin(seam * 3, 0, colVerts * 3);
  normals.copyWithin(seam * 3, 0, colVerts * 3);
  tints.copyWithin(seam * 4, 0, colVerts * 4);
  return { positions, normals, tints, indices: polarIndices(colVerts, spokes, rads[0] > 0), radii: rads, spokes, colVerts, extraSize: 4 };
}

/** Grass tufts as [x, y, z, random] rows. Skips steep ground, ground near the sea, and wherever filter(x, z, y) is false. */
export function scatterGrass({ heightFn, radius, count = 14000, above = -Infinity, maxSlope = 0.6, filter, seed = 1 }) {
  const rnd = random(seed), out = [];
  for (let tries = 0; tries < count * 6 && out.length < count * 4; tries++) {
    const angle = rnd() * TAU, d = Math.sqrt(rnd()) * radius, spin = rnd();
    const x = Math.cos(angle) * d, z = Math.sin(angle) * d, y = heightFn(x, z);
    if (y < above || Math.abs(heightFn(x + 0.5, z) - y) + Math.abs(heightFn(x, z + 0.5) - y) > maxSlope) continue;
    if (filter && !filter(x, z, y)) continue;
    out.push(x, y - 0.05, z, spin);
  }
  return new Float32Array(out);
}

// ---------- instances ----------

/**
 * Floats per instance. Three axis rows with the position in w, then color + glow, then taper, sway, gloss, sway base / material:
 *   xAxis.xyz, x | yAxis.xyz, y | zAxis.xyz, z | r, g, b, glow | taper, sway, gloss, base
 * Taper narrows the +y end (p.y = +0.5 scales xz by taper; p.y = -0.5 stays 1.0).
 */
export const INSTANCE_FLOATS = 20;

/**
 * Floats per custom animated mesh instance:
 *   x, y, z, scale | r, g, b, yaw | phase, lean, glow, seed
 */
export const MESH_FLOATS = 12;

/** Floats per grass tuft instance: x, y, z, random. */
export const GRASS_FLOATS = 4;

/** A growing Float32Array of instances, ready to upload. */
export class InstanceBuffer {
  constructor(capacity = 256) {
    this.data = new Float32Array(capacity * INSTANCE_FLOATS);
    this.count = 0;
  }

  clear() { this.count = 0; }

  /** Axes are full-length edge vectors. `taper` narrows the +y end (p.y = +0.5); -y stays full width. */
  push(xAxis, yAxis, zAxis, position, color, opts = EMPTY) {
    let i = this.count++ * INSTANCE_FLOATS;
    if (i === this.data.length) {
      const bigger = new Float32Array(Math.max(INSTANCE_FLOATS, this.data.length * 2));
      bigger.set(this.data);
      this.data = bigger;
    }
    const d = this.data, rgb = toLinear(color);
    d[i++] = xAxis[0]; d[i++] = xAxis[1]; d[i++] = xAxis[2]; d[i++] = position[0];
    d[i++] = yAxis[0]; d[i++] = yAxis[1]; d[i++] = yAxis[2]; d[i++] = position[1];
    d[i++] = zAxis[0]; d[i++] = zAxis[1]; d[i++] = zAxis[2]; d[i++] = position[2];
    d[i++] = rgb[0]; d[i++] = rgb[1]; d[i++] = rgb[2]; d[i++] = opts.glow ?? 0;
    d[i++] = packTaper(opts); d[i++] = opts.sway ?? 0; d[i++] = opts.gloss ?? 0.3; d[i++] = opts.material ?? opts.base ?? 0;
  }
}

function frameV(f, v, s) {
  const ff = f.forward, fu = f.up, fs = f.side, x = v[0] * s, y = v[1] * s, z = v[2] * s;
  v[0] = ff[0] * x + fu[0] * y + fs[0] * z; v[1] = ff[1] * x + fu[1] * y + fs[1] * z; v[2] = ff[2] * x + fu[2] * y + fs[2] * z;
}
function frameP(f, p, o) {
  const ff = f.forward, fu = f.up, fs = f.side, fo = f.origin, x = p[0], y = p[1], z = p[2];
  o[0] = fo[0] + (ff[0] * x + fu[0] * y + fs[0] * z); o[1] = fo[1] + (ff[1] * x + fu[1] * y + fs[1] * z); o[2] = fo[2] + (ff[2] * x + fu[2] * y + fs[2] * z);
}

/** Add a box or oval centered at `position`. opts: frame, yaw, pitch, roll, and the InstanceBuffer.push() look options. */
export function pushSolid(buffer, position, size, color, opts = EMPTY) {
  writeBasis(opts.yaw, opts.pitch, opts.roll, _x, _y, _z);
  const f = opts.frame, sx = Math.max(1e-4, size[0]), sy = Math.max(1e-4, size[1]), sz = Math.max(1e-4, size[2]);
  if (f) {
    if (f instanceof Frame && f.p === Frame.prototype.p && f.v === Frame.prototype.v) {
      frameV(f, _x, sx); frameV(f, _y, sy); frameV(f, _z, sz); frameP(f, position, _p);
      buffer.push(_x, _y, _z, _p, color, opts);
    } else {
      buffer.push(
        f.v(_x[0] * sx, _x[1] * sx, _x[2] * sx),
        f.v(_y[0] * sy, _y[1] * sy, _y[2] * sy),
        f.v(_z[0] * sz, _z[1] * sz, _z[2] * sz),
        f.p(position[0], position[1], position[2]),
        color, opts,
      );
    }
  } else {
    _x[0] *= sx; _x[1] *= sx; _x[2] *= sx; _y[0] *= sy; _y[1] *= sy; _y[2] *= sy; _z[0] *= sz; _z[1] *= sz; _z[2] *= sz;
    buffer.push(_x, _y, _z, position, color, opts);
  }
}

function writeLimb(a, b, radius, overlap, x, y, z, c) {
  const gx = b[0] - a[0], gy = b[1] - a[1], gz = b[2] - a[2], len = Math.sqrt(gx * gx + gy * gy + gz * gz);
  let ux = 0, uy = 1, uz = 0;
  if (len > 1e-6) { const inv = 1 / len; ux = gx * inv; uy = gy * inv; uz = gz * inv; }
  let cx = uz, cy = 0, cz = -ux;
  if (Math.abs(uy) > 0.9) { cx = 0; cy = -uz; cz = uy; }
  const cl = 1 / (Math.sqrt(cx * cx + cy * cy + cz * cz) || 1), d = radius * 2, yl = Math.max(1e-4, len * overlap);
  cx *= cl; cy *= cl; cz *= cl;
  x[0] = cx * d; x[1] = cy * d; x[2] = cz * d;
  y[0] = ux * yl; y[1] = uy * yl; y[2] = uz * yl;
  z[0] = (cy * uz - cz * uy) * d; z[1] = (cz * ux - cx * uz) * d; z[2] = (cx * uy - cy * ux) * d;
  c[0] = (a[0] + b[0]) / 2; c[1] = (a[1] + b[1]) / 2; c[2] = (a[2] + b[2]) / 2;
}

/** Axes and center of a limb from a to b. It is 8% longer than the gap, so that joints overlap. */
export function limbBasis(a, b, radius, overlap = 1.08) {
  const x = [0, 0, 0], y = [0, 0, 0], z = [0, 0, 0], center = [0, 0, 0];
  writeLimb(a, b, radius, overlap, x, y, z, center);
  return { x, y, z, center };
}

/** Add a limb. opts.taper narrows it at b. With opts.frame, a, b and radius are in that frame. */
export function pushLimb(buffer, a, b, radius, color, opts = EMPTY) {
  const f = opts.frame, ov = opts.overlap ?? 1.08;
  if (f) {
    if (f instanceof Frame && f.p === Frame.prototype.p) {
      frameP(f, a, _a); frameP(f, b, _b); writeLimb(_a, _b, radius * f.scale, ov, _x, _y, _z, _p);
    } else {
      writeLimb(f.p(a[0], a[1], a[2]), f.p(b[0], b[1], b[2]), radius * f.scale, ov, _x, _y, _z, _p);
    }
  } else {
    writeLimb(a, b, radius, ov, _x, _y, _z, _p);
  }
  buffer.push(_x, _y, _z, _p, color, opts);
}

// ---------- sun, moon and sky ----------

/**
 * Light and sky colors for a time of day: 0 midnight, 0.25 sunrise, 0.5 noon, 0.75 sunset.
 * overcast, snow (0..1) and wind set the weather. Pass direction (toward the sun), color, zenith, horizon, moon, night, fog or clouds to override.
 */
export function sunAt({ time = 0.4, direction, color, zenith, horizon, moon, night, overcast = 0, fog, clouds, snow = 0, wind = 0.5 } = {}) {
  const angle = (time - 0.25) * TAU;
  const sun = normalize(direction || [Math.cos(angle) * 0.92, Math.sin(angle) * 0.72 + 0.02, 0.5]);
  const height = direction ? clamp(sun[1] / 0.8, -1, 1) : Math.sin(angle), across = direction ? sun[0] : Math.cos(angle);
  const moonDir = moon ? normalize(moon) : normalize([-across * 0.7 + 0.2, Math.max(0.25, -height * 0.75), -0.55]);
  const day = smoothstep(-0.12, 0.28, height), dusk = Math.exp(-(((height - 0.05) / 0.24) ** 2));

  let top = mix3([0.012, 0.02, 0.05], [0.05, 0.14, 0.38], day), low = mix3([0.03, 0.045, 0.085], [0.27, 0.37, 0.46], day);
  low = mix3(low, [0.95, 0.4, 0.13], dusk * 0.8);
  top = mix3(top, [0.2, 0.16, 0.34], dusk * 0.5);
  top = mix3(top, scale3([0.17, 0.2, 0.24], 0.15 + day), overcast * 0.6);
  low = mix3(low, scale3([0.36, 0.38, 0.4], 0.12 + day), overcast * 0.5);

  // One light casts the shadows. It hands over to the moon as the sun sets, while both are dark.
  const sunUp = height > -0.02, power = sunUp ? smoothstep(-0.02, 0.22, height) : smoothstep(-0.02, -0.2, height);
  const light = sunUp ? scale3(mix3([2.9, 2.35, 1.6], [3.1, 1.15, 0.3], dusk), power * (1 - overcast * 0.55)) : scale3([0.3, 0.4, 0.68], power);
  return {
    direction: direction ? sun : (sunUp ? sun : moonDir),
    color: color ? toLinear(color) : light,
    zenith: zenith ? toLinear(zenith) : top,
    horizon: horizon ? toLinear(horizon) : low,
    moon: moonDir,
    night: night ?? (1 - smoothstep(-0.2, 0.16, height)),
    fog: fog ?? 0.00075 + overcast * 0.0016 + dusk * 0.0005,
    clouds: clouds ?? 0.35 + overcast * 0.6,
    snow,
    wind,
  };
}

// ---------- shaders: GLSL ES 1.00, so one source runs on WebGL1 and WebGL2 ----------

const MAX_LIGHTS = 6;
// The scene is drawn into 8-bit targets as sqrt(color / 8), which leaves room for light up to 8 times white.

const NOISE = `
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) { return noise(p) * .5 + noise(p * 2.03 + 3.1) * .27 + noise(p * 4.1 + 1.7) * .15 + noise(p * 8.3) * .08; }
`;

const SKY = `
uniform vec3 sunDir, sunColor, zenith, horizon;
uniform float night;
vec3 skyColor(vec3 d) {
  float y = max(d.y, 0.), s = max(dot(d, sunDir), 0.);
  vec3 c = mix(horizon, zenith, 1. - exp(-y * 3.6));
  return c + sunColor * (pow(s, 6.) * .1 + pow(s, 40.) * .16) * (1. - smoothstep(0., .9, y) * .5);
}
vec4 encode(vec3 c) { return vec4(sqrt(clamp(c, 0., 7.9) / 8.), 1.); }
`;

export const PBR_MICRO_NORMAL_GLSL = `
float s0Hash(vec3 p) {
  p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3));
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}
float s0Noise(vec3 x) {
  vec3 i = floor(x), f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(s0Hash(i+vec3(0,0,0)), s0Hash(i+vec3(1,0,0)), f.x),
        mix(s0Hash(i+vec3(0,1,0)), s0Hash(i+vec3(1,1,0)), f.x), f.y),
    mix(mix(s0Hash(i+vec3(0,0,1)), s0Hash(i+vec3(1,0,1)), f.x),
        mix(s0Hash(i+vec3(0,1,1)), s0Hash(i+vec3(1,1,1)), f.x), f.y), f.z);
}
float s0Fbm(vec3 p) {
  return s0Noise(p) * 0.65 + s0Noise(p * 2.3) * 0.35;
}
vec3 s0PerturbNormal(vec3 N, vec3 worldPos, float freq, float amp) {
  if (amp <= 0.0001) return N;
  float e = 0.025;
  vec3 p = worldPos * freq;
  float de = e * freq;
  float n0 = s0Fbm(p);
  float nx = s0Fbm(p + vec3(de, 0.0, 0.0)) - n0;
  float ny = s0Fbm(p + vec3(0.0, de, 0.0)) - n0;
  float nz = s0Fbm(p + vec3(0.0, 0.0, de)) - n0;
  return normalize(N - vec3(nx, ny, nz) * (amp / e));
}
vec3 s0ShadeOrganic(vec3 albedo, vec3 N, vec3 V, vec3 L, float ao, float rough) {
  vec3 H = normalize(L + V);
  float ndl = max(dot(N, L), 0.0);
  float ndh = max(dot(N, H), 0.0);
  float ndv = max(dot(N, V), 0.001);
  float a = max(0.08, rough * rough);
  float a2 = a * a;
  float d = (ndh * ndh) * (a2 - 1.0) + 1.0;
  float ggx = a2 / (3.1415926 * d * d + 1e-4);
  float fres = 0.04 + 0.96 * pow(1.0 - max(dot(H, V), 0.0), 5.0);
  vec3 spec = vec3(ggx * fres * ndl * 0.45);
  vec3 key = albedo * ndl * vec3(1.12, 1.04, 0.94);
  vec3 skyFill = albedo * (0.28 + 0.22 * N.y) * vec3(0.58, 0.72, 0.92);
  float rim = pow(1.0 - ndv, 3.2) * (0.35 + 0.65 * max(0.0, N.y));
  return (key + skyFill) * ao + spec * (0.4 + 0.6 * ao) + vec3(0.35, 0.48, 0.62) * rim * 0.32 * ao;
}
`;
const LIGHTING = PBR_MICRO_NORMAL_GLSL + `

uniform sampler2D shadowMap;
uniform mat4 shadowMatrix;
uniform vec3 camera;
uniform vec4 lightPos[${MAX_LIGHTS}];
uniform vec3 lightColor[${MAX_LIGHTS}];
uniform float fogDensity, shadowTexel, shadowOffset, shadowBias;
float unpackDepth(vec4 c) { return dot(c, vec4(1., 1. / 255., 1. / 65025., 1. / 16581375.)); }
float shadowTap(vec2 uv, float z) {
  vec2 q = uv / shadowTexel - .5, f = fract(q);
  uv = (floor(q) + .5) * shadowTexel;
  vec2 e = vec2(shadowTexel, 0.);
  return mix(mix(step(z, unpackDepth(texture2D(shadowMap, uv))), step(z, unpackDepth(texture2D(shadowMap, uv + e.xy))), f.x),
    mix(step(z, unpackDepth(texture2D(shadowMap, uv + e.yx))), step(z, unpackDepth(texture2D(shadowMap, uv + e.xx))), f.x), f.y);
}
float shadow(vec3 p, vec3 n) {
  vec3 s = (shadowMatrix * vec4(p + n * shadowOffset, 1.)).xyz * .5 + .5;
  if (s.x < .01 || s.y < .01 || s.x > .99 || s.y > .99 || s.z > 1.) return 1.;
  vec2 k = vec2(.8, .3) * shadowTexel, edge = abs(s.xy - .5) * 2.;
  float lit = (shadowTap(s.xy + k, s.z - shadowBias) + shadowTap(s.xy - k, s.z - shadowBias)) * .5;
  return mix(lit, 1., smoothstep(.85, .98, max(edge.x, edge.y)));
}
vec3 shade(vec3 albedo, vec3 n, vec3 p, float sun, float gloss, float wrap) {
  vec3 v = normalize(camera - p);
  float nl = dot(n, sunDir);
  vec3 c = albedo * (mix(horizon * vec3(.3, .24, .2), zenith * .8 + horizon * .34, n.y * .5 + .5) + sunColor * max((nl + wrap) / (1. + wrap), 0.) * sun);
  c += sunColor * sun * gloss * pow(max(dot(n, normalize(v + sunDir)), 0.), 42.) * max(nl, 0.);
  c += skyColor(reflect(-v, n)) * pow(1. - max(dot(n, v), 0.), 4.) * (.12 + gloss * .5);
  for (int i = 0; i < ${MAX_LIGHTS}; i++) {
    vec3 l = lightPos[i].xyz - p;
    float q = dot(l, l), a = lightPos[i].w / (q + 1.5);
    if (a > .004) c += albedo * lightColor[i] * a * max(dot(n, l) / sqrt(q + 1e-4) * .7 + .3, 0.);
  }
  return c;
}
vec3 addFog(vec3 c, vec3 p) {
  vec3 v = p - camera;
  float d = length(v);
  v /= d;
  float k = 1. - exp(-d * fogDensity * (1. + 2.2 * exp(-max(p.y, 0.) * .16)));
  return mix(c, skyColor(vec3(v.x, max(v.y, .03), v.z)), clamp(k, 0., 1.));
}
`;

// Solid instanced vertex shader: a4.x (taper) narrows the +y end (p.y = +0.5 -> taper; p.y = -0.5 -> 1.0), or -y when negative.
function solidVertex({ sway = true, swayBase } = EMPTY) {
  const swayDecl = typeof sway === "string" ? sway + "\n" : "";
  const lift = swayBase === "local" ? "p.y + .5" : typeof swayBase === "number" ? `w.y - ${Number(swayBase).toFixed(4)}` : "w.y - a4.w";
  const swayCall = sway === false ? ""
    : typeof sway === "string" ? "w += swayOffset(w, p, a4.y, a4.w);"
    : `float s = a4.y * (sin(time * 1.3 + a0.w * .21 + a2.w * .17) + .5 * sin(time * 2.9 + a0.w * .6)) * wind * max(0., ${lift});\n  w.xz += vec2(s, s * .6);`;
  return `
attribute vec3 p, n;
attribute float aAo;
attribute vec4 a0, a1, a2, a3, a4;
uniform mat4 viewProj;
uniform float time, wind;
varying vec3 vNormal, vPos, vColor;
varying vec4 vLook;
varying float vAo;
${swayDecl}void main() {
  vAo = aAo;
  float t = a4.x < 0. ? -a4.x - 1. : a4.x;
  float td = a4.x < 0. ? -1. : 1.;
  float narrow = mix(1., t, td > 0. ? p.y + .5 : .5 - p.y);
  vec3 q = vec3(p.x * narrow, p.y, p.z * narrow);
  vec3 w = a0.xyz * q.x + a1.xyz * q.y + a2.xyz * q.z + vec3(a0.w, a1.w, a2.w);
  vec3 m = vec3(n.x, n.y + td * (1. - t) * .5 * length(n.xz), n.z);
  vNormal = normalize(a0.xyz * m.x / dot(a0.xyz, a0.xyz) + a1.xyz * m.y / dot(a1.xyz, a1.xyz) + a2.xyz * m.z / dot(a2.xyz, a2.xyz));
  ${swayCall}
  vColor = a3.rgb;
  vLook = vec4(a3.a, a4.z, a4.w, a4.y);
  vPos = w;
  gl_Position = viewProj * vec4(w, 1.);
}`;
}
const SOLID_VERTEX = solidVertex();

const ANIMATED_VERTEX = `
attribute vec3 p, n;
attribute float aAo;
attribute vec4 w, a0, a1, a2;
uniform mat4 viewProj;
uniform float time;
varying vec3 vNormal, vPos, vColor;
varying vec2 vLook;
varying float vAo;
void main() {
  vAo = aAo;
  vec3 q = p;
  float ph = a2.x, seed = a2.w;
  if (w.w < .5) { }
  else if (w.w < 1.5) { float e = ph + w.y; q.x += cos(e) * .42 * w.z; q.y += max(0., sin(e)) * .4 * w.z; }
  else if (w.w < 2.5) { q.y += sin(time * 38. + seed * 40. + p.x) * .85 * w.z; }
  else { q.z += sin(p.x * 1.9 + ph * 1.2) * .24; q.y *= 1. + .22 * sin(p.x * 2.6 + ph * 1.2); }
  float t = a2.y, ct = cos(t), st = sin(t);
  q = vec3(q.x * ct - q.y * st, q.x * st + q.y * ct, q.z);
  vec3 m = vec3(n.x * ct - n.y * st, n.x * st + n.y * ct, n.z);
  float c = cos(a1.w), s = sin(a1.w);
  vPos = a0.xyz + vec3(q.x * c - q.z * s, q.y, q.x * s + q.z * c) * a0.w;
  vNormal = vec3(m.x * c - m.z * s, m.y, m.x * s + m.z * c);
  vec3 k = a1.rgb;
  float z = .85 + .3 * fract(seed * 7.);
  vColor = w.x < .5 ? k * z : w.x < 1.5 ? k * .2 + .012 : w.x < 2.5 ? k * .4 + .34 : w.x < 3.5 ? k * .55 * z : k * .7 + vec3(.5, .32, .1);
  vLook = vec2(w.x > 3.5 ? 1.1 : w.x > 2.5 ? .05 + a2.z * .35 : 0., w.x < .5 || w.x > 2.5 ? .75 : .35);
  gl_Position = viewProj * vec4(vPos, 1.);
}`;

const PACK_DEPTH = `
precision highp float;
void main() {
  vec4 e = fract(gl_FragCoord.z * vec4(1., 255., 65025., 16581375.));
  gl_FragColor = e - e.yzww * vec4(1. / 255., 1. / 255., 1. / 255., 0.);
}`;

const SCREEN_VERTEX = `
attribute vec2 p;
varying vec2 uv;
void main() { uv = p * .5 + .5; gl_Position = vec4(p, 0., 1.); }`;

const FRAGMENT = 'precision highp float;\n';

function customGroundShaders(surface, extraSize = 4) {
  const extraType = ['float', 'vec2', 'vec3', 'vec4'][clamp(extraSize, 1, 4) - 1];
  const vs = `
attribute vec3 p, n;
attribute ${extraType} a0;
uniform mat4 viewProj;
varying vec3 vNormal, vPos;
varying ${extraType} vExtra;
void main() { vNormal = n; vPos = p; vExtra = a0; gl_Position = viewProj * vec4(p, 1.); }`;
  const fs = FRAGMENT + NOISE + SKY + LIGHTING + `
varying vec3 vNormal, vPos;
varying ${extraType} vExtra;
uniform vec3 grassDark, grassLight, rockColor, sandColor;
uniform float seaLevel, snow, time;
${surface}
void main() {
  vec3 n = normalize(vNormal);
  vec3 color = vec3(0.);
  float gloss = 0.;
  vec3 emission = vec3(0.);
  surface(vPos, n, vExtra, color, gloss, emission);
  gl_FragColor = encode(addFog(shade(color, n, vPos, shadow(vPos, n), gloss, .1) + emission, vPos));
}`;
  return [vs, fs];
}

function customSolidShaders(surface, opts = EMPTY) {
  const vs = solidVertex(opts);
  const fs = surface ? FRAGMENT + NOISE + SKY + LIGHTING + `
varying vec3 vNormal, vPos, vColor;
varying vec4 vLook;
varying float vAo;
uniform vec4 uPbr;
uniform float seaLevel, snow, time, wind;
${surface}
void main() {
  vec3 n = normalize(vNormal);
  vec3 color = vColor;
  float glow = vLook.x, gloss = vLook.y, material = vLook.z, sway = vLook.w;
  surface(vPos, n, color, glow, gloss, material);
  if (uPbr.z > .5 && uPbr.y > 0.) { float pbrFade = 1. - smoothstep(25., 140., length(camera - vPos)); if (pbrFade > .001) n = s0PerturbNormal(n, vPos, uPbr.x, uPbr.y * pbrFade); }
  float sunV = shadow(vPos, n);
  vec3 litC = uPbr.z > .5 ? mix(s0ShadeOrganic(color, n, normalize(camera - vPos), sunDir, vAo, uPbr.w), shade(color, n, vPos, sunV, gloss * .9, .15) * vAo, .25) * (.45 + .55 * sunV) : shade(color, n, vPos, sunV, gloss * .9, .15) * vAo;
  gl_FragColor = encode(addFog(litC + color * glow * (1. + 2.2 * glow), vPos));
}` : SHADERS.solid[1];
  return [vs, fs];
}

function customGrassShaders(surface) {
  const vs = SHADERS.grass[0]
    .replace("varying vec3 vColor, vPos, vNormal;", "varying vec3 vColor, vPos, vNormal;\nvarying float vTip;")
    .replace("vPos = a0.xyz + v;", "vPos = a0.xyz + v;\n  vTip = p.y;");
  const fs = FRAGMENT + NOISE + SKY + LIGHTING + `
varying vec3 vColor, vPos, vNormal;
varying float vTip;
uniform vec3 grassDark, grassLight;
uniform float seaLevel, snow, time, wind;
${surface}
void main() {
  vec3 n = normalize(vNormal);
  vec3 color = vColor;
  surface(vPos, n, color, vTip);
  vec3 c = shade(color, n, vPos, shadow(vPos, vec3(0, 1, 0)), 0., .35);
  c += color * sunColor * pow(max(dot(normalize(vPos - camera), sunDir), 0.), 5.) * .6;
  gl_FragColor = encode(addFog(c, vPos));
}`;
  return [vs, fs];
}

const SHADERS = {
  solid: [SOLID_VERTEX, FRAGMENT + SKY + LIGHTING + `
varying vec3 vNormal, vPos, vColor;
varying vec4 vLook;
varying float vAo;
uniform vec4 uPbr;
void main() {
  vec3 n = normalize(vNormal);
  if (uPbr.z > .5 && uPbr.y > 0.) { float pbrFade = 1. - smoothstep(25., 140., length(camera - vPos)); if (pbrFade > .001) n = s0PerturbNormal(n, vPos, uPbr.x, uPbr.y * pbrFade); }
  float glow = vLook.x, sunV = shadow(vPos, n);
  vec3 litC = uPbr.z > .5 ? mix(s0ShadeOrganic(vColor, n, normalize(camera - vPos), sunDir, vAo, uPbr.w), shade(vColor, n, vPos, sunV, vLook.y * .9, .15) * vAo, .25) * (.45 + .55 * sunV) : shade(vColor, n, vPos, sunV, vLook.y * .9, .15) * vAo;
  gl_FragColor = encode(addFog(litC + vColor * glow * (1. + 2.2 * glow), vPos));
}`],

  solidDepth: [SOLID_VERTEX, PACK_DEPTH],

  animated: [ANIMATED_VERTEX, FRAGMENT + SKY + LIGHTING + `
varying vec3 vNormal, vPos, vColor;
varying vec2 vLook;
varying float vAo;
uniform vec4 uPbr;
void main() {
  vec3 n = normalize(vNormal);
  if (!gl_FrontFacing && dot(n, camera - vPos) < 0.) n = -n;
  if (uPbr.z > .5 && uPbr.y > 0.) { float pbrFade = 1. - smoothstep(25., 140., length(camera - vPos)); if (pbrFade > .001) n = s0PerturbNormal(n, vPos, uPbr.x, uPbr.y * pbrFade); }
  float sunV = shadow(vPos, n);
  vec3 o = uPbr.z > .5 ? mix(s0ShadeOrganic(vColor, n, normalize(camera - vPos), sunDir, vAo, uPbr.w), shade(vColor, n, vPos, sunV, vLook.y, .2) * vAo, .25) * (.45 + .55 * sunV) : shade(vColor, n, vPos, sunV, vLook.y, .2) * vAo;
  o += vColor * vLook.x * (.6 + night * 1.5);
  gl_FragColor = encode(addFog(o, vPos));
}`],

  animatedDepth: [ANIMATED_VERTEX, PACK_DEPTH],

  ground: [`
attribute vec3 p, n;
attribute vec4 a0;
uniform mat4 viewProj;
varying vec3 vNormal, vPos;
varying vec4 vTint;
void main() { vNormal = n; vPos = p; vTint = a0; gl_Position = viewProj * vec4(p, 1.); }`,
  FRAGMENT + NOISE + SKY + LIGHTING + `
varying vec3 vNormal, vPos;
varying vec4 vTint;
uniform vec3 grassDark, grassLight, rockColor, sandColor;
uniform float seaLevel, snow;
void main() {
  float near = 1. - smoothstep(30., 110., length(camera - vPos));
  vec2 q = vPos.xz;
  float broad = fbm(q * .21), fine = mix(.5, fbm(q * 1.9), near), grain = mix(.5, noise(q * 9.), near * near);
  vec3 n = normalize(normalize(vNormal) + vec3(noise(q * 1.3) - .5, 0., noise(q * 1.3 + 7.) - .5) * .5 * near);
  vec3 c = mix(grassDark, grassLight, broad) * (.72 + .55 * fine);
  c = mix(c, rockColor * mix(.65, 1.35, fine), smoothstep(.2, .42, 1. - n.y + broad * .12));
  float shore = vPos.y - seaLevel;
  c = mix(c, sandColor * (.8 + .35 * grain), 1. - smoothstep(.7, 1.7, shore + broad * .7));
  c = mix(c, vTint.rgb * (.7 + .4 * fine + .2 * grain), vTint.a);
  float wet = 1. - smoothstep(.3, 1.1, shore);
  c *= 1. - wet * .5;
  c = mix(c, vec3(.6, .64, .7) * (.9 + .12 * fine), snow * smoothstep(.5, .8, n.y + broad * .35 - .12) * (1. - wet));
  gl_FragColor = encode(addFog(shade(c, n, vPos, shadow(vPos, n), wet * .6, .1), vPos));
}`],

  groundDepth: ['attribute vec3 p; uniform mat4 viewProj; void main() { gl_Position = viewProj * vec4(p, 1.); }', PACK_DEPTH],

  grass: [`
attribute vec3 p;
attribute vec4 a0;
uniform mat4 viewProj;
uniform float time, wind, snow, grassDistance;
uniform vec3 camera, grassDark, grassLight;
varying vec3 vColor, vPos, vNormal;
void main() {
  float r = a0.w, tall = fract(r * 40.), angle = r * 251., c = cos(angle), s = sin(angle);
  float size = (.55 + tall * .7) * (1. - smoothstep(.65, 1., distance(a0.xyz, camera) / grassDistance)) * (1. - snow * .6);
  vec3 v = vec3(p.x * c - p.z * s, p.y, p.x * s + p.z * c) * size;
  float w = (sin(time * 1.7 + a0.x * .18 + a0.z * .12) + .4 * sin(time * 4.1 + a0.x)) * wind * p.y * p.y * .35;
  v.xz += vec2(w, w * .5);
  vPos = a0.xyz + v;
  vColor = mix(mix(grassDark, grassLight, tall) * 1.25 * (.35 + .95 * p.y), vec3(.78, .82, .88), snow * .75 * p.y);
  vNormal = normalize(vec3(c * .25, 1., s * .25));
  gl_Position = viewProj * vec4(vPos, 1.);
}`, FRAGMENT + SKY + LIGHTING + `
varying vec3 vColor, vPos, vNormal;
void main() {
  vec3 c = shade(vColor, normalize(vNormal), vPos, shadow(vPos, vec3(0, 1, 0)), 0., .35);
  c += vColor * sunColor * pow(max(dot(normalize(vPos - camera), sunDir), 0.), 5.) * .6;
  gl_FragColor = encode(addFog(c, vPos));
}`],

  sea: [`
attribute vec3 p;
uniform mat4 viewProj;
uniform float seaLevel;
varying vec3 vPos;
void main() { vPos = vec3(p.x, seaLevel, p.z); gl_Position = viewProj * vec4(vPos, 1.); }`, FRAGMENT + NOISE + SKY + LIGHTING + `
varying vec3 vPos;
uniform float time, wind, shoreRadius, seaLevel, seaPolar;
uniform vec3 deepColor, shallowColor;
uniform sampler2D depthMap;
float wave(vec2 p) {
  return noise(p * .16 + vec2(time * .22, time * .1)) * 1.6 + noise(p * .47 - vec2(time * .31, -time * .2)) * .62 + noise(p * 1.35 + vec2(time * .5, time * .62)) * .2;
}
void main() {
  vec2 q = vPos.xz, e = vec2(.35, 0.);
  float far = 1. / (1. + length(camera - vPos) * .012), h = wave(q);
  vec3 n = normalize(vec3((h - wave(q + e.xy)) * (1. + wind), 1.35 / far, (h - wave(q + e.yx)) * (1. + wind)));
  vec3 v = normalize(vPos - camera), r = reflect(v, n);
  r = normalize(vec3(r.x, abs(r.y) + .02, r.z));
  float fresnel = .02 + .98 * pow(1. - max(dot(-v, n), 0.), 5.);
  float glint = max(dot(r, sunDir), 0.), sparkle = pow(glint, 260.) * 9. + pow(glint, 36.) * .35;
  // The map holds ground height from -12 to 12; depth = seaLevel - groundHeight.
  float rad = length(q), depth;
  if (seaPolar > .5) {
    float g = texture2D(depthMap, vec2(fract(atan(q.y, q.x) / 6.2831853), rad / 352.)).r * 24. - 12.;
    depth = mix(seaLevel - g, 9., smoothstep(320., 346., rad));
  } else {
    float g = texture2D(depthMap, q / shoreRadius * .5 + .5).r * 24. - 12.;
    depth = mix(seaLevel - g, 9., smoothstep(.85, 1., rad / shoreRadius));
  }
  float shallow = 1. - smoothstep(.3, 7.5, depth + (fbm(q * .06) - .5) * 3.);
  vec3 water = mix(deepColor, shallowColor, shallow) * (zenith * 1.7 + horizon * .8 + sunColor * .28 * max(sunDir.y, 0.));
  vec3 c = mix(water, skyColor(r), fresnel) + sunColor * sparkle * far * 1.4;
  float line = fract(depth * .42 + time * .07 + fbm(q * .09) * 1.3);
  float foam = (smoothstep(.76, .99, line) * (1. - smoothstep(1.6, 5.2, depth)) + (1. - smoothstep(.12, .55, depth)) * .7) * smoothstep(.36, .62, fbm(q * .8 + time * .12));
  c += foam * (horizon * .55 + sunColor * .4) * .75;
  for (int i = 0; i < ${MAX_LIGHTS}; i++) {
    vec3 l = lightPos[i].xyz - vPos;
    float a = lightPos[i].w / (dot(l, l) + 2.);
    if (a > .004) c += lightColor[i] * a * pow(max(dot(r, normalize(l)), 0.), 18.);
  }
  gl_FragColor = encode(addFog(c, vPos));
}`],

  sky: ['attribute vec2 p; varying vec2 uv; void main() { uv = p; gl_Position = vec4(p, .99999, 1.); }', FRAGMENT + NOISE + SKY + `
varying vec2 uv;
uniform vec3 camRight, camUp, camForward, moonDir;
uniform vec2 halfView;
uniform float time, clouds;
void main() {
  vec3 d = normalize(camRight * uv.x * halfView.x + camUp * uv.y * halfView.y + camForward);
  float s = dot(d, sunDir), m = dot(d, moonDir);
  vec3 c = skyColor(d);
  c += sunColor * (1. - night) * smoothstep(.9994, .9997, s) * 7.;
  c += vec3(.85, .88, .95) * smoothstep(.99935, .99945, m) * night * (1.4 - .5 * noise(d.xz * 160.));
  c += vec3(.2, .24, .34) * pow(max(m, 0.), 220.) * night * .6;
  if (d.y > 0.) {
    vec2 q = d.xz / (d.y + .16);
    if (night > .02) {
      vec2 g = d.xz / (1. + d.y) * 90., i = floor(g);
      float h = hash(i);
      vec2 o = fract(g) - .5 - .35 * (vec2(hash(i + 3.), hash(i + 8.)) - .5);
      c += (1. - smoothstep(0., .13, length(o))) * step(.86, h) * (h - .8) * 9. * night * (.65 + .35 * sin(time * 2. + h * 90.)) * smoothstep(0., .25, d.y) * mix(vec3(1., .8, .6), vec3(.7, .85, 1.), hash(i + 1.));
    }
    float cloud = fbm(q * .75 + vec2(time * .008, time * .003)) + .35 * fbm(q * 2.6 - time * .01) - .18;
    float cover = smoothstep(.62 - clouds * .42, .95 - clouds * .3, cloud) * smoothstep(.015, .2, d.y);
    float lit = smoothstep(0., 1., fbm(q * .75 + sunDir.xz * .16 + vec2(time * .008, time * .003)) - cloud + .75);
    c = mix(c, mix(zenith * .7 + horizon * .55, horizon * .7 + sunColor * (.24 + .5 * pow(max(s, 0.), 8.)), lit), cover * .85);
  }
  gl_FragColor = encode(c);
}`],

  particles: [`
attribute vec4 a0, a1;
uniform mat4 viewProj;
uniform float pointScale, particleMaxSize;
uniform vec2 particleNearFade;
varying vec4 vColor;
void main() {
  gl_Position = viewProj * vec4(a0.xyz, 1.);
  gl_PointSize = min(pointScale * a0.w / gl_Position.w, particleMaxSize);
  vColor = a1 * smoothstep(particleNearFade.x, particleNearFade.y, gl_Position.w);
}`, FRAGMENT + `
varying vec4 vColor;
void main() {
  vec2 q = gl_PointCoord * 2. - 1.;
  float d = dot(q, q), a = 1. - d;
  if (d > 1.) discard;
  gl_FragColor = vec4(sqrt(max(vColor.rgb, 0.) / 8.) * (a * a * .75 + (1. - smoothstep(0., .2, d)) * .9) * vColor.a, 0.);
}`],

  bright: [SCREEN_VERTEX, FRAGMENT + `
varying vec2 uv;
uniform sampler2D source;
uniform vec2 texel;
vec3 tap(vec2 o) { vec3 c = texture2D(source, uv + o * texel).rgb; c = c * c * 8.; return min(max(c - 1.05, 0.) * .8 + c * .012, vec3(5.)); }
void main() { gl_FragColor = vec4(sqrt((tap(vec2(-1, -1)) + tap(vec2(1, -1)) + tap(vec2(-1, 1)) + tap(vec2(1, 1))) * .25 / 8.), 1.); }`],

  blur: [SCREEN_VERTEX, FRAGMENT + `
varying vec2 uv;
uniform sampler2D source;
uniform vec2 texel;
vec3 tap(float o) { vec3 c = texture2D(source, uv + o * texel).rgb; return c * c; }
void main() { gl_FragColor = vec4(sqrt(tap(0.) * .227 + (tap(1.385) + tap(-1.385)) * .316 + (tap(3.23) + tap(-3.23)) * .0703), 1.); }`],

  final: [SCREEN_VERTEX, FRAGMENT + `
varying vec2 uv;
uniform sampler2D source, bloomNear, bloomFar;
uniform float time, aspect, bloom, exposure, vignette, saturation, fade;
vec3 light(sampler2D s) { vec3 c = texture2D(s, uv).rgb; return c * c * 8.; }
void main() {
  vec3 c = light(source) + (light(bloomNear) * .55 + light(bloomFar) * .75) * bloom;
  vec2 q = (uv - .5) * vec2(min(aspect, 1.5), 1.);
  c *= (1. - dot(q, q) * vignette) * exposure;
  c = c * (2.51 * c + .03) / (c * (2.43 * c + .59) + .14);
  c = pow(clamp(c, 0., 1.), vec3(1. / 2.2));
  c = mix(vec3(dot(c, vec3(.3, .59, .11))), c, saturation);
  // A little noise hides the banding of 8-bit gradients
  c += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)) + time * .37)) - .5) * .012;
  c *= 1. - clamp(fade, 0., 1.);
  gl_FragColor = vec4(c, 1.);
}`],
};

// ---------- WebGL ----------

/** The few WebGL calls the engine needs, the same on both versions. */
class Device {
  constructor(gl) {
    this.gl = gl;
    this.webgl2 = typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext;
    this.programs = {};
    this.sources = {};
    this.used = new Set();
    this.drawCalls = 0;
    this.maxSamples = this.webgl2 ? gl.getParameter(gl.MAX_SAMPLES) : 0;
    if (!this.webgl2) {
      const ext = gl.getExtension('ANGLE_instanced_arrays');
      if (!ext || !gl.getExtension('OES_element_index_uint')) throw new Error('world3d: this browser has no instanced drawing');
      this.instancing = {
        divisor: (loc, n) => ext.vertexAttribDivisorANGLE(loc, n),
        elements: (count, type, n) => ext.drawElementsInstancedANGLE(gl.TRIANGLES, count, type, 0, n),
        arrays: (count, n) => ext.drawArraysInstancedANGLE(gl.TRIANGLES, 0, count, n),
      };
    } else {
      this.instancing = {
        divisor: (loc, n) => gl.vertexAttribDivisor(loc, n),
        elements: (count, type, n) => gl.drawElementsInstanced(gl.TRIANGLES, count, type, 0, n),
        arrays: (count, n) => gl.drawArraysInstanced(gl.TRIANGLES, 0, count, n),
      };
    }
    this.screen = this.buffer(new Float32Array([-1, -1, 3, -1, -1, 3]));
  }

  compile(name) {
    const gl = this.gl, program = gl.createProgram(), pair = this.sources[name] || SHADERS[name];
    pair.forEach((source, i) => {
      const shader = gl.createShader(i ? gl.FRAGMENT_SHADER : gl.VERTEX_SHADER);
      gl.shaderSource(shader, i ? source : 'precision highp float;\n' + source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(`world3d: ${name} shader: ${gl.getShaderInfoLog(shader)}`);
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    });
    // Some drivers are slow or wrong when attribute 0 is an instanced one
    if (name !== 'particles') gl.bindAttribLocation(program, 0, 'p');
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(`world3d: ${name} link: ${gl.getProgramInfoLog(program)}`);
    const uniforms = [], attributes = {};
    for (let i = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS) - 1; i >= 0; i--) {
      const { name: full, type } = gl.getActiveUniform(program, i);
      uniforms.push([full.replace('[0]', ''), gl.getUniformLocation(program, full), type]);
    }
    for (let i = gl.getProgramParameter(program, gl.ACTIVE_ATTRIBUTES) - 1; i >= 0; i--) {
      const a = gl.getActiveAttrib(program, i).name;
      attributes[a] = gl.getAttribLocation(program, a);
    }
    return { program, uniforms, attributes };
  }

  /** Select a program and set every uniform it uses from `values`. */
  use(name, values) {
    const gl = this.gl, p = this.current = this.programs[name] ||= this.compile(name);
    gl.useProgram(p.program);
    let unit = 0;
    for (const [key, loc, type] of p.uniforms) {
      const v = values[key];
      if (v === undefined) throw new Error(`world3d: ${name} needs ${key}`);
      if (type === gl.FLOAT) gl.uniform1f(loc, v);
      else if (type === gl.FLOAT_VEC2) gl.uniform2fv(loc, v);
      else if (type === gl.FLOAT_VEC3) gl.uniform3fv(loc, v);
      else if (type === gl.FLOAT_VEC4) gl.uniform4fv(loc, v);
      else if (type === gl.FLOAT_MAT4) gl.uniformMatrix4fv(loc, false, v);
      else {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, v);
        gl.uniform1i(loc, unit++);
      }
    }
  }

  buffer(data, { index = false, dynamic = false } = {}) {
    const gl = this.gl, target = index ? gl.ELEMENT_ARRAY_BUFFER : gl.ARRAY_BUFFER, buffer = gl.createBuffer();
    gl.bindBuffer(target, buffer);
    gl.bufferData(target, data, dynamic ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
    return buffer;
  }

  mesh({ positions, normals, indices, tints, parts, ao, extraSize = 4, dynamic = false }) {
    const f32 = (a) => a && this.buffer(a instanceof Float32Array ? a : new Float32Array(a), { dynamic });
    const big = positions.length / 3 > 65535;
    const idx = indices instanceof Uint16Array || indices instanceof Uint32Array ? indices : (big ? new Uint32Array(indices) : new Uint16Array(indices));
    return {
      p: f32(positions), n: f32(normals), a0: f32(tints), w: f32(parts), ao: f32(ao),
      a0Size: extraSize,
      indices: this.buffer(idx, { index: true }),
      type: idx instanceof Uint32Array ? this.gl.UNSIGNED_INT : this.gl.UNSIGNED_SHORT,
      count: idx.length,
    };
  }

  /** Point an attribute at a buffer of floats. Attributes the current program does not use are skipped. */
  attribute(name, buffer, size, stride = 0, offset = 0, divisor = 0) {
    const gl = this.gl, loc = this.current.attributes[name];
    if (loc === undefined) return;
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, size, gl.FLOAT, false, stride * 4, offset * 4);
    this.instancing.divisor(loc, divisor);
    this.used.add(loc);
  }

  finish() {
    for (const loc of this.used) {
      this.instancing.divisor(loc, 0);
      this.gl.disableVertexAttribArray(loc);
    }
    this.used.clear();
    this.drawCalls++;
  }

  drawMesh(mesh, instances = null, count = 0, start = 0) {
    const gl = this.gl;
    this.attribute('p', mesh.p, 3);
    if (mesh.n) this.attribute('n', mesh.n, 3);
    if (mesh.ao) this.attribute('aAo', mesh.ao, 1);
    else { const loc = this.current.attributes.aAo; if (loc !== undefined) { gl.disableVertexAttribArray(loc); if (gl.vertexAttrib1f) gl.vertexAttrib1f(loc, 1.0); } }
    if (mesh.a0) this.attribute('a0', mesh.a0, mesh.a0Size || 4);
    if (instances) for (let i = 0; i < 5; i++) this.attribute('a' + i, instances, 4, INSTANCE_FLOATS, i * 4 + start * INSTANCE_FLOATS, 1);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.indices);
    if (instances) this.instancing.elements(mesh.count, mesh.type, count);
    else gl.drawElements(gl.TRIANGLES, mesh.count, mesh.type, 0);
    this.finish();
  }

  drawAnimated(mesh, instances, count, start = 0) {
    const gl = this.gl;
    this.attribute('p', mesh.p, 3);
    if (mesh.n) this.attribute('n', mesh.n, 3);
    if (mesh.ao) this.attribute('aAo', mesh.ao, 1);
    else { const loc = this.current.attributes.aAo; if (loc !== undefined) { gl.disableVertexAttribArray(loc); if (gl.vertexAttrib1f) gl.vertexAttrib1f(loc, 1.0); } }
    if (mesh.w) this.attribute('w', mesh.w, 4);
    for (let i = 0; i < 3; i++) this.attribute('a' + i, instances, 4, MESH_FLOATS, i * 4 + start * MESH_FLOATS, 1);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.indices);
    this.instancing.elements(mesh.count, mesh.type, count);
    this.finish();
  }

  /** Draw a full-screen pass, into `target` if there is one. */
  drawScreen(name, values, target) {
    const gl = this.gl;
    if (target) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, target.framebuffer);
      gl.viewport(0, 0, target.width, target.height);
    }
    this.use(name, values);
    this.attribute('p', this.screen, 2);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    this.finish();
  }

  texture(width, height, pixels = null, smooth = true, wrapX = false) {
    const gl = this.gl, texture = gl.createTexture(), filter = smooth ? gl.LINEAR : gl.NEAREST;
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    this.setWrap(width, height, wrapX);
    return texture;
  }

  setWrap(width, height, wrapX) {
    const gl = this.gl, canRepeat = this.webgl2 || ((width & (width - 1)) === 0 && (height & (height - 1)) === 0);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrapX && canRepeat ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }

  /** A texture to draw into. `samples` adds a multisampled buffer that resolve() copies into the texture (WebGL2 only). */
  target(width, height, { depth = false, smooth = true, samples = 0 } = {}) {
    const gl = this.gl, target = { width, height, texture: this.texture(width, height, null, smooth), framebuffer: gl.createFramebuffer(), renderbuffers: [] };
    gl.bindFramebuffer(gl.FRAMEBUFFER, target.framebuffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, target.texture, 0);
    const attach = (format, point, count) => {
      const rb = gl.createRenderbuffer();
      gl.bindRenderbuffer(gl.RENDERBUFFER, rb);
      if (count) gl.renderbufferStorageMultisample(gl.RENDERBUFFER, count, format, width, height);
      else gl.renderbufferStorage(gl.RENDERBUFFER, format, width, height);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, point, gl.RENDERBUFFER, rb);
      target.renderbuffers.push(rb);
    };
    const count = this.webgl2 ? Math.min(samples, this.maxSamples) : 0;
    if (count > 1) {
      target.multisampled = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, target.multisampled);
      attach(gl.RGBA8, gl.COLOR_ATTACHMENT0, count);
      attach(gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT, count);
    } else if (depth) {
      // On WebGL1 only the depth + stencil format has 24 bits of depth
      if (this.webgl2) attach(gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT, 0);
      else attach(gl.DEPTH_STENCIL, gl.DEPTH_STENCIL_ATTACHMENT, 0);
    }
    return target;
  }

  resolve({ multisampled, framebuffer, width, height }) {
    if (!multisampled) return;
    const gl = this.gl;
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, multisampled);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, framebuffer);
    gl.blitFramebuffer(0, 0, width, height, 0, 0, width, height, gl.COLOR_BUFFER_BIT, gl.NEAREST);
  }

  freeTarget(target) {
    if (!target) return;
    const gl = this.gl;
    gl.deleteTexture(target.texture);
    gl.deleteFramebuffer(target.framebuffer);
    if (target.multisampled) gl.deleteFramebuffer(target.multisampled);
    target.renderbuffers.forEach((rb) => gl.deleteRenderbuffer(rb));
  }

  freeMesh(mesh) {
    if (mesh) for (const b of [mesh.p, mesh.n, mesh.a0, mesh.w, mesh.ao, mesh.indices]) if (b) this.gl.deleteBuffer(b);
  }

  free() {
    this.gl.deleteBuffer(this.screen);
    for (const name in this.programs) this.gl.deleteProgram(this.programs[name].program);
    this.programs = {};
  }
}

/** A CPU array and its GPU copy. The GPU buffer is only made again when the array has grown. */
class Stream {
  constructor(device) { this.device = device; this.bytes = 0; this.buffer = null; }

  upload(data, length, from = 0, fullLength = length) {
    const gl = this.device.gl;
    if (this.bytes !== data.byteLength) {
      const end = Math.max(length, fullLength);
      if (end <= 0) return;
      this.free();
      this.buffer = this.device.buffer(data.byteLength, { dynamic: true });
      this.bytes = data.byteLength;
      from = 0;
      length = end;
    } else if (length <= from) {
      return;
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, from * 4, data.subarray(from, length));
  }

  free() { if (this.buffer) this.device.gl.deleteBuffer(this.buffer); this.buffer = null; this.bytes = 0; }
}

/** Managed GPU-backed instance group for custom animated meshes (12 floats), solid meshes (20 floats), or grass tufts (4 floats). */
class MeshInstances {
  constructor(capacity, mesh) {
    this.stride = typeof mesh === 'number' ? mesh : (mesh?.floats || MESH_FLOATS);
    this.capacity = Math.max(1, capacity | 0);
    this.mesh = typeof mesh === 'number' ? null : (mesh || null);
    this.data = new Float32Array(this.capacity * this.stride);
    this.count = 0;
    this._stream = null;
    this._dirtyFrom = 0;
    this._dirtyTo = 0;
    this._uploaded = false;
    this._uploadedCount = 0;
  }

  clear() { this.count = 0; this._uploadedCount = 0; return this; }

  push(a, b, c, d, e, f, g, h, k, l, m, n) {
    const s = this.stride;
    let i = this.count++ * s;
    if (i >= this.data.length) {
      const bigger = new Float32Array(Math.max(s, this.data.length * 2));
      bigger.set(this.data);
      this.data = bigger;
      this.capacity = bigger.length / s;
    }
    const arr = this.data;
    if (s === GRASS_FLOATS) {
      arr[i++] = a; arr[i++] = b; arr[i++] = c; arr[i++] = d ?? 0;
    } else if (s === MESH_FLOATS) {
      if (typeof e === 'number') {
        arr[i++] = a; arr[i++] = b; arr[i++] = c; arr[i++] = d;
        arr[i++] = e; arr[i++] = f; arr[i++] = g; arr[i++] = h ?? 0;
        arr[i++] = k ?? 0; arr[i++] = l ?? 0; arr[i++] = m ?? 0; arr[i++] = n ?? 0;
      } else {
        const rgb = toLinear(e ?? '#fff');
        arr[i++] = a; arr[i++] = b; arr[i++] = c; arr[i++] = d ?? 1;
        arr[i++] = rgb[0]; arr[i++] = rgb[1]; arr[i++] = rgb[2]; arr[i++] = f ?? 0;
        arr[i++] = g ?? 0; arr[i++] = h ?? 0; arr[i++] = k ?? 0; arr[i++] = l ?? 0;
      }
    } else {
      const rgb = toLinear(e), opts = f || EMPTY;
      arr[i++] = a[0]; arr[i++] = a[1]; arr[i++] = a[2]; arr[i++] = d[0];
      arr[i++] = b[0]; arr[i++] = b[1]; arr[i++] = b[2]; arr[i++] = d[1];
      arr[i++] = c[0]; arr[i++] = c[1]; arr[i++] = c[2]; arr[i++] = d[2];
      arr[i++] = rgb[0]; arr[i++] = rgb[1]; arr[i++] = rgb[2]; arr[i++] = opts.glow ?? 0;
      arr[i++] = packTaper(opts); arr[i++] = opts.sway ?? 0; arr[i++] = opts.gloss ?? 0.3; arr[i++] = opts.material ?? opts.base ?? 0;
    }
    return this;
  }

  commit(from = 0, to = this.count) {
    const f = Math.max(0, from | 0), t = Math.min(this.capacity, to | 0);
    if (t <= f) return this;
    if (this._dirtyTo <= this._dirtyFrom) {
      this._dirtyFrom = f;
      this._dirtyTo = t;
    } else {
      if (f < this._dirtyFrom) this._dirtyFrom = f;
      if (t > this._dirtyTo) this._dirtyTo = t;
    }
    return this;
  }
}

const PARTICLE_FLOATS = 8;

/** Seven leaning blades, the shape of one grass tuft. */
function grassTuft() {
  const out = [];
  for (let i = 0; i < 7; i++) {
    const c = Math.cos(i * 0.9), s = Math.sin(i * 0.9), x = Math.cos(i * 2.4) * 0.34, z = Math.sin(i * 2.4) * 0.34;
    out.push(x - c * 0.055, 0, z - s * 0.055, x + c * 0.055, 0, z + s * 0.055, x + s * 0.18, 0.75 + (i % 3) * 0.2, z + c * 0.18);
  }
  return new Float32Array(out);
}

/** Ground height around the terrain as a square of pixels (-12..12), for sea foam and shallow water. */
function groundHeightMap({ heightFn, radius }, size = 256) {
  const pixels = new Uint8Array(size * size * 4);
  for (let j = 0, i = 0; j < size; j++) {
    for (let k = 0; k < size; k++, i += 4) {
      const h = heightFn(((k + 0.5) / size * 2 - 1) * radius, ((j + 0.5) / size * 2 - 1) * radius);
      pixels[i] = clamp((h + 12) / 24, 0, 1) * 255;
    }
  }
  return pixels;
}

/** Build terrain CPU buffers for columnFn mode. */
function createColumnTerrainData(terrain) {
  const spokes = terrain.spokes ?? 512, radii = terrain.radii;
  if (!radii || !radii.length) throw new Error('world3d: columnFn terrain needs radii');
  const colVerts = radii.length, count = colVerts * (spokes + 1), extraSize = terrain.extra ?? 2;
  const positions = new Float32Array(count * 3), normals = new Float32Array(count * 3);
  const tints = extraSize > 0 ? new Float32Array(count * extraSize) : null;
  const indices = polarIndices(colVerts, spokes, radii[0] > 0);
  const data = { positions, normals, tints, indices, radii, spokes, colVerts, extraSize, dynamic: true };
  for (let i = 0; i < spokes; i++) terrain.columnFn(i, positions, normals, tints, i * colVerts);
  const seam = spokes * colVerts;
  positions.copyWithin(seam * 3, 0, colVerts * 3);
  normals.copyWithin(seam * 3, 0, colVerts * 3);
  if (tints) tints.copyWithin(seam * extraSize, 0, colVerts * extraSize);
  return data;
}

class World3D {
  constructor(canvas, options = {}) {
    const { terrain, near = 0.2, far = 2400, msaa = 4, post, sun, context } = options;
    if (terrain && typeof terrain.heightFn !== 'function' && typeof terrain.columnFn !== 'function') {
      throw new Error('world3d: terrain needs a heightFn or columnFn');
    }
    const shadow = options.shadow === false ? { size: 0 } : { size: 2048, ...options.shadow };
    const sea = options.sea ? { level: 0, radius: far * 0.9, deep: [0.006, 0.035, 0.045], shallow: [0.03, 0.16, 0.15], ...(options.sea === true ? {} : options.sea) } : null;
    this.canvas = canvas;
    this.sea = sea;
    const hasGrass = options.grass !== false && (Boolean(options.grass) || Boolean(terrain && typeof terrain.heightFn === 'function'));
    const solids = {
      surface: options.solidSurface || options.solids?.surface || null,
      sway: options.solids?.sway,
      swayBase: options.solids?.swayBase,
      doubleSided: !!options.solids?.doubleSided,
    };
    this.settings = {
      near, far, msaa, shadow, sea,
      solidSurface: solids.surface,
      solids,
      terrain: terrain ? { radius: 100, ...terrain } : null,
      grass: hasGrass ? { distance: 105, ...(options.grass === true || !options.grass ? {} : options.grass) } : null,
    };
    this.particlesConfig = {
      maxSize: options.particles?.maxSize ?? 256,
      nearFade: normalizeNearFade(options.particles?.nearFade),
    };
    /** Change any of these at any time. */
    this.post = { bloom: 1, exposure: 0.95, vignette: 0.62, saturation: 1.16, fade: 0, ...post };
    this.time = 0;
    this.terrainBudget = 7;
    this.terrainCursor = 0;
    this.terrainDirty = null;
    this.seaPolar = false;
    this.seaMapData = null;
    this.customMeshes = new Set();
    this.customInstances = new Set();
    this.meshDraws = [];
    this.grassDraws = [];
    this.customMaps = new Map();
    this.customUniforms = Object.create(null);
    this.stats = { instances: 0, drawCalls: 0, triangles: 0, lights: 0, particles: 0 };
    this.boxes = new InstanceBuffer(1024);
    this.ovals = new InstanceBuffer(512);
    this.staticBoxes = new InstanceBuffer(256);
    this.staticOvals = new InstanceBuffer(64);
    this.boxesDS = new InstanceBuffer(32);
    this.ovalsDS = new InstanceBuffer(32);
    this.staticBoxesDS = new InstanceBuffer(16);
    this.staticOvalsDS = new InstanceBuffer(16);
    this.staticDirty = true;
    this.particles = new Float32Array(1024 * PARTICLE_FLOATS);
    this.particleCount = 0;
    this.lights = [];
    this.lightPos = new Float32Array(MAX_LIGHTS * 4);
    this.lightColor = new Float32Array(MAX_LIGHTS * 3);
    this.sunConfig = {};
    this.setSun(sun);
    this.setCamera([20, 14, 20], [0, 0, 0]);

    // The scene is drawn into its own targets, so the canvas needs no depth or antialiasing
    const attributes = { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance', ...context };
    const gl = (!options.webgl1 && canvas.getContext('webgl2', attributes)) || canvas.getContext('webgl', attributes);
    if (!gl) throw new Error('world3d: WebGL is not available');
    this.gl = gl;
    this.onLost = (e) => e.preventDefault();
    this.onRestored = () => { this.create(); this.resize(this.width, this.height); };
    canvas.addEventListener('webglcontextlost', this.onLost);
    canvas.addEventListener('webglcontextrestored', this.onRestored);
    this.create();
    this.resize(canvas.width, canvas.height);
  }

  /** True on WebGL2, false on the WebGL1 fallback. */
  get webgl2() { return this.device.webgl2; }

  /** Make everything that lives on the GPU. Runs again if the browser drops the context and gives it back. */
  create() {
    const { terrain, sea, grass, shadow } = this.settings;
    const g = this.device = new Device(this.gl);
    this.targets = null;
    this.staticDirty = true;
    this.boxMesh = g.mesh(createRoundedBoxMesh());
    this.boxMesh.floats = INSTANCE_FLOATS;
    this.boxMesh.doubleSided = this.settings.solids.doubleSided;
    this.ovalMesh = g.mesh(createOvalMesh());
    this.ovalMesh.floats = INSTANCE_FLOATS;
    this.ovalMesh.doubleSided = this.settings.solids.doubleSided;
    this.streams = {
      boxes: new Stream(g), ovals: new Stream(g), staticBoxes: new Stream(g), staticOvals: new Stream(g),
      boxesDS: new Stream(g), ovalsDS: new Stream(g), staticBoxesDS: new Stream(g), staticOvalsDS: new Stream(g),
      particles: new Stream(g),
    };
    this.solidList = [
      [this.boxMesh, this.staticBoxes, this.streams.staticBoxes, false],
      [this.boxMesh, this.boxes, this.streams.boxes, false],
      [this.ovalMesh, this.staticOvals, this.streams.staticOvals, false],
      [this.ovalMesh, this.ovals, this.streams.ovals, false],
      [this.boxMesh, this.staticBoxesDS, this.streams.staticBoxesDS, true],
      [this.boxMesh, this.boxesDS, this.streams.boxesDS, true],
      [this.ovalMesh, this.staticOvalsDS, this.streams.staticOvalsDS, true],
      [this.ovalMesh, this.ovalsDS, this.streams.ovalsDS, true],
    ];
    const maxTex = this.gl.getParameter(this.gl.MAX_TEXTURE_SIZE) || 4096;
    const maxRb = this.gl.getParameter(this.gl.MAX_RENDERBUFFER_SIZE) || 4096;
    this.maxTarget = Math.min(maxTex, maxRb);
    this.shadowSize = shadow.size ? Math.min(shadow.size, this.maxTarget) : 1;
    this.shadowTarget = g.target(this.shadowSize, this.shadowSize, { depth: true, smooth: false });

    const sol = this.settings.solids;
    if (sol.surface || sol.sway !== undefined || sol.swayBase !== undefined) {
      g.sources.solid = customSolidShaders(sol.surface, sol);
      if (sol.sway !== undefined || sol.swayBase !== undefined) g.sources.solidDepth = [solidVertex(sol), PACK_DEPTH];
    }
    if (terrain) {
      if (!this.groundData) {
        this.groundData = typeof terrain.columnFn === 'function'
          ? createColumnTerrainData(terrain)
          : { ...createTerrainMesh(terrain), dynamic: true };
        this.terrainDirty = new Uint8Array(this.groundData.spokes);
      }
      if (terrain.surface) g.sources.ground = customGroundShaders(terrain.surface, this.groundData.extraSize);
      this.groundMesh = g.mesh(this.groundData);
    }
    if (grass) {
      if (grass.surface) g.sources.grass = customGrassShaders(grass.surface);
      if (!this.grassData) {
        if (grass.data) this.grassData = grass.data instanceof Float32Array ? grass.data : new Float32Array(grass.data);
        else if (terrain && typeof terrain.heightFn === 'function') this.grassData = scatterGrass({ heightFn: terrain.heightFn, radius: terrain.radius, above: sea ? sea.level + 1.6 : -Infinity, ...grass });
      }
      this.grassTuft = g.buffer(grassTuft());
      if (this.grassData) this.grassBuffer = g.buffer(this.grassData);
    }
    if (sea) {
      const radii = [0, 0.02, 0.05, 0.1, 0.2, 0.4, 0.7, 1].map((k) => k * sea.radius), spokes = 64, positions = [];
      for (let s = 0; s <= spokes; s++) for (const r of radii) positions.push(Math.cos(s / spokes * TAU) * r, 0, Math.sin(s / spokes * TAU) * r);
      this.seaMesh = g.mesh({ positions, indices: polarIndices(radii.length, spokes) });
      if (this.seaMapData) {
        const { pixels, w, h } = this.seaMapData;
        this.depthMap = g.texture(w, h, pixels, true, true);
      } else {
        this.depthMap = terrain && typeof terrain.heightFn === 'function'
          ? g.texture(256, 256, this.depthData ||= groundHeightMap(terrain))
          : g.texture(1, 1, new Uint8Array([0, 0, 0, 255]));
      }
    }
    // Re-upload retained custom meshes, instances, and maps on context restore
    for (const m of this.customMeshes) Object.assign(m, g.mesh(m));
    for (const inst of this.customInstances) {
      inst._stream = new Stream(g);
      inst._uploaded = false;
      inst._uploadedCount = 0;
      if (inst.count > 0) inst.commit(0, inst.count);
    }
    if (!this.grassTuft && [...this.customInstances].some((i) => i.stride === GRASS_FLOATS)) this.grassTuft = g.buffer(grassTuft());
    const palette = { grassDark: [0.075, 0.105, 0.028], grassLight: [0.17, 0.175, 0.05], rock: [0.2, 0.177, 0.155], sand: [0.5, 0.4, 0.26], ...terrain?.palette };
    this.uniforms = {
      shadowMap: this.shadowTarget.texture,
      shadowTexel: 1 / this.shadowSize,
      uPbr: [0, 0, 0, 0.5],
      depthMap: this.depthMap,
      seaLevel: sea ? sea.level : -1e6,
      seaPolar: this.seaPolar ? 1 : 0,
      shoreRadius: terrain ? terrain.radius : 1,
      deepColor: toLinear(sea?.deep), shallowColor: toLinear(sea?.shallow),
      grassDark: toLinear(palette.grassDark), grassLight: toLinear(palette.grassLight), rockColor: toLinear(palette.rock), sandColor: toLinear(palette.sand),
      grassDistance: grass?.distance ?? 105,
      particleMaxSize: this.particlesConfig.maxSize,
      particleNearFade: this.particlesConfig.nearFade,
      lightPos: this.lightPos, lightColor: this.lightColor, halfView: [1, 1],
    };
    for (const [name, entry] of this.customMaps) {
      entry.texture = g.texture(entry.w, entry.h, entry.pixels, true, entry.wrapX);
      this.uniforms[name] = entry.texture;
    }
    for (const name in this.customUniforms) this.uniforms[name] = this.customUniforms[name];
    this.depthUniforms = { viewProj: null, time: 0, wind: 0 };
    this.passUniforms = { source: null, texel: [0, 0] };
    this.finalUniforms = { source: null, bloomNear: null, bloomFar: null, time: 0, aspect: 1, bloom: 0, exposure: 0, vignette: 0, saturation: 0, fade: 0 };
  }

  // ----- custom meshes & instances -----

  /** Create a custom instanced mesh (animated 12-float by default, or solid 20-float with solid: true). */
  createMesh({ positions, normals, indices, parts, ao, pbr = false, doubleSided = false, solid = false }) {
    const pos = positions instanceof Float32Array ? positions : new Float32Array(positions);
    const nrm = normals instanceof Float32Array ? normals : new Float32Array(normals);
    const prt = solid ? null : (parts ? (parts instanceof Float32Array ? parts : new Float32Array(parts)) : new Float32Array((pos.length / 3) * 4));
    const big = pos.length / 3 > 65535;
    const idx = indices instanceof Uint16Array || indices instanceof Uint32Array ? indices : (big ? new Uint32Array(indices) : new Uint16Array(indices));
    const aoArr = ao ? (ao instanceof Float32Array ? ao : new Float32Array(ao)) : null;
    const pbrCfg = pbr === true ? { freq: 18, amp: 0.08, roughness: 0.48 } : (pbr && typeof pbr === "object" ? { freq: pbr.freq ?? 18, amp: pbr.amp ?? 0.08, roughness: pbr.roughness ?? 0.48 } : null);
    const mesh = {
      positions: pos, normals: nrm, parts: prt, ao: aoArr, pbr: pbrCfg, indices: idx,
      doubleSided: !!doubleSided, floats: solid ? INSTANCE_FLOATS : MESH_FLOATS, animated: !solid,
    };
    Object.assign(mesh, this.device.mesh(mesh));
    this.customMeshes.add(mesh);
    return mesh;
  }

  releaseMesh(mesh) {
    if (!mesh || !this.customMeshes.delete(mesh)) return this;
    this.device.freeMesh(mesh);
    return this;
  }

  /** Create a GPU-backed instance buffer for a custom mesh (or boxMesh/ovalMesh). */
  createInstances(capacity, mesh) {
    const inst = new MeshInstances(capacity, mesh);
    inst._stream = new Stream(this.device);
    this.customInstances.add(inst);
    return inst;
  }

  releaseInstances(inst) {
    if (!inst || !this.customInstances.delete(inst)) return this;
    if (inst._stream) inst._stream.free();
    return this;
  }

  /** Create a caller-managed grass instance buffer (4 floats/tuft: x, y, z, random) for columnFn or tiled culling. */
  createGrass(capacityOrData = 256) {
    const isData = ArrayBuffer.isView(capacityOrData) || Array.isArray(capacityOrData);
    const cap = isData ? Math.max(1, Math.floor(capacityOrData.length / GRASS_FLOATS)) : capacityOrData;
    const inst = new MeshInstances(cap, GRASS_FLOATS);
    if (isData && capacityOrData.length >= GRASS_FLOATS) {
      inst.data.set(capacityOrData.subarray ? capacityOrData.subarray(0, cap * GRASS_FLOATS) : capacityOrData.slice(0, cap * GRASS_FLOATS));
      inst.count = cap;
    }
    inst._stream = new Stream(this.device);
    this.customInstances.add(inst);
    if (!this.grassTuft) this.grassTuft = this.device.buffer(grassTuft());
    return inst;
  }

  releaseGrass(grass) { return this.releaseInstances(grass); }

  /** Queue a grass slice draw of `count` tufts starting at `start`. */
  drawGrass(grass, count = grass.count, start = 0) {
    if (!grass || !count || count <= 0) return this;
    this.grassDraws.push({ instances: grass, count, start });
    return this;
  }

  /** Queue an instanced draw of `count` rows starting at `start`. shadow: true | false | shadowMesh; lit: true | false. */
  drawMesh(mesh, instances, count = instances.count, start = 0, { shadow = true, lit = true } = {}) {
    if (!count || count <= 0 || (!shadow && !lit)) return this;
    this.meshDraws.push({ mesh, instances, count, start, shadow, lit });
    return this;
  }

  /** Attach or clear a custom GLSL surface hook (and optional sway/swayBase) for solids. */
  setSolidSurface(surface, opts) {
    const sol = this.settings.solids;
    sol.surface = this.settings.solidSurface = surface || null;
    if (opts) {
      if ("sway" in opts) sol.sway = opts.sway;
      if ("swayBase" in opts) sol.swayBase = opts.swayBase;
    }
    const g = this.device;
    for (const k of ["solid", "solidDepth"]) {
      if (g.programs[k]) { this.gl.deleteProgram(g.programs[k].program); delete g.programs[k]; }
    }
    if (sol.surface || sol.sway !== undefined || sol.swayBase !== undefined) g.sources.solid = customSolidShaders(sol.surface, sol);
    else delete g.sources.solid;
    if (sol.sway !== undefined || sol.swayBase !== undefined) g.sources.solidDepth = [solidVertex(sol), PACK_DEPTH];
    else delete g.sources.solidDepth;
    return this;
  }

  /** Attach or clear a custom GLSL surface hook for the grass fragment shader. */
  setGrassSurface(surface) {
    if (this.settings.grass) this.settings.grass.surface = surface || null;
    else if (surface) this.settings.grass = { distance: 105, surface };
    const g = this.device;
    if (g.programs.grass) { this.gl.deleteProgram(g.programs.grass.program); delete g.programs.grass; }
    if (surface) g.sources.grass = customGrassShaders(surface);
    else delete g.sources.grass;
    return this;
  }

  /** Configure particle max point size (px) and near-fade [start, end] (or false to disable). */
  setParticles({ maxSize, nearFade } = EMPTY) {
    if (maxSize !== undefined) this.particlesConfig.maxSize = maxSize;
    if (nearFade !== undefined) this.particlesConfig.nearFade = normalizeNearFade(nearFade);
    return this;
  }

  // ----- mutable terrain, polar sea map, custom maps & uniforms -----

  /** Mark angular spoke columns [s0..s1] (inclusive, wrapping modulo spokes) for budgeted rebuild. */
  updateTerrain({ spokes: range } = EMPTY) {
    if (!this.groundData || !range) return this;
    const n = this.groundData.spokes, dirty = this.terrainDirty;
    const s0 = Math.floor(range[0]), s1 = Math.floor(range[1]);
    if (!Number.isFinite(s0) || !Number.isFinite(s1)) return this;
    const steps = Math.min(n, Math.max(0, s1 - s0 + 1));
    for (let k = 0; k < steps; k++) {
      const col = (((s0 + k) % n) + n) % n;
      dirty[col] = 1;
    }
    return this;
  }

  rebuildColumn(col) {
    const gd = this.groundData, terrain = this.settings.terrain, { colVerts, extraSize, positions, normals, tints, spokes } = gd;
    if (typeof terrain.columnFn === 'function') {
      terrain.columnFn(col, positions, normals, tints, col * colVerts);
    } else {
      writeHeightColumn(col, spokes, gd.radii, terrain.radius, terrain.heightFn, terrain.colorFn, positions, normals, tints);
    }
    this.uploadTerrainColumn(col);
    if (col === 0) {
      const seam = spokes * colVerts;
      positions.copyWithin(seam * 3, 0, colVerts * 3);
      normals.copyWithin(seam * 3, 0, colVerts * 3);
      if (tints) tints.copyWithin(seam * extraSize, 0, colVerts * extraSize);
      this.uploadTerrainColumn(spokes);
    }
  }

  uploadTerrainColumn(col) {
    const gm = this.groundMesh, gd = this.groundData;
    if (!gm) return;
    const gl = this.gl, v0 = col * gd.colVerts, v1 = v0 + gd.colVerts;
    gl.bindBuffer(gl.ARRAY_BUFFER, gm.p);
    gl.bufferSubData(gl.ARRAY_BUFFER, v0 * 12, gd.positions.subarray(v0 * 3, v1 * 3));
    gl.bindBuffer(gl.ARRAY_BUFFER, gm.n);
    gl.bufferSubData(gl.ARRAY_BUFFER, v0 * 12, gd.normals.subarray(v0 * 3, v1 * 3));
    if (gm.a0 && gd.tints) {
      const es = gd.extraSize;
      gl.bindBuffer(gl.ARRAY_BUFFER, gm.a0);
      gl.bufferSubData(gl.ARRAY_BUFFER, v0 * es * 4, gd.tints.subarray(v0 * es, v1 * es));
    }
  }

  flushTerrain() {
    if (!this.groundData || !this.terrainDirty) return;
    const dirty = this.terrainDirty, n = dirty.length, budget = Math.max(0, this.terrainBudget | 0);
    if (!budget) return;
    let done = 0, checked = 0, cur = this.terrainCursor;
    while (done < budget && checked < n) {
      if (dirty[cur]) {
        dirty[cur] = 0;
        this.rebuildColumn(cur);
        done++;
      }
      cur = (cur + 1) % n;
      checked++;
    }
    this.terrainCursor = cur;
  }

  /** Synchronously rebuild every terrain column and upload the full mesh. */
  rebuildTerrain() {
    if (!this.groundData) return this;
    const gd = this.groundData, terrain = this.settings.terrain, { colVerts, extraSize, positions, normals, tints, spokes } = gd;
    for (let col = 0; col < spokes; col++) {
      if (typeof terrain.columnFn === 'function') terrain.columnFn(col, positions, normals, tints, col * colVerts);
      else writeHeightColumn(col, spokes, gd.radii, terrain.radius, terrain.heightFn, terrain.colorFn, positions, normals, tints);
    }
    const seam = spokes * colVerts;
    positions.copyWithin(seam * 3, 0, colVerts * 3);
    normals.copyWithin(seam * 3, 0, colVerts * 3);
    if (tints) tints.copyWithin(seam * extraSize, 0, colVerts * extraSize);
    this.terrainDirty.fill(0);
    const gm = this.groundMesh;
    if (gm) {
      const gl = this.gl;
      gl.bindBuffer(gl.ARRAY_BUFFER, gm.p); gl.bufferSubData(gl.ARRAY_BUFFER, 0, positions);
      gl.bindBuffer(gl.ARRAY_BUFFER, gm.n); gl.bufferSubData(gl.ARRAY_BUFFER, 0, normals);
      if (gm.a0 && tints) { gl.bindBuffer(gl.ARRAY_BUFFER, gm.a0); gl.bufferSubData(gl.ARRAY_BUFFER, 0, tints); }
    }
    return this;
  }

  /** Upload a polar ground-height map (not water depth) for the sea shader with wrapX: true. */
  setSeaMap(pixels, w = 256, h = 192) {
    this.seaMapData = { pixels, w, h };
    this.seaPolar = true;
    const gl = this.gl;
    if (!this.depthMap) {
      this.depthMap = this.device.texture(w, h, pixels, true, true);
    } else {
      gl.bindTexture(gl.TEXTURE_2D, this.depthMap);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
      this.device.setWrap(w, h, true);
    }
    this.uniforms.depthMap = this.depthMap;
    this.uniforms.seaPolar = 1;
    return this;
  }

  /** Upload or update a custom RGBA texture bound to uniform `name` in shaders (e.g. terrain.surface). */
  setMap(name, pixels, w, h, { wrapX = true, wrapY = false, mipmap = false, anisotropy = 0 } = EMPTY) {
    let entry = this.customMaps.get(name);
    const gl = this.gl;
    if (!entry) {
      const texture = this.device.texture(w, h, pixels, true, wrapX);
      entry = { pixels, w, h, wrapX, wrapY, mipmap, anisotropy, texture };
      this.customMaps.set(name, entry);
    } else {
      entry.pixels = pixels; entry.w = w; entry.h = h; entry.wrapX = wrapX; entry.wrapY = wrapY; entry.mipmap = mipmap; entry.anisotropy = anisotropy;
      gl.bindTexture(gl.TEXTURE_2D, entry.texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
      this.device.setWrap(w, h, wrapX);
    }
    const pot = (w & (w - 1)) === 0 && (h & (h - 1)) === 0;
    if (wrapY || mipmap || anisotropy > 0) {
      gl.bindTexture(gl.TEXTURE_2D, entry.texture);
      if (wrapY && pot) gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
      if (mipmap && pot) {
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      }
      if (anisotropy > 0 && gl.getExtension) {
        const ext = gl.getExtension("EXT_texture_filter_anisotropic") || gl.getExtension("WEBKIT_EXT_texture_filter_anisotropic");
        if (ext) {
          const maxA = gl.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT) || 1;
          gl.texParameterf(gl.TEXTURE_2D, ext.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(anisotropy, maxA));
        }
      }
    }
    this.uniforms[name] = entry.texture;
    return this;
  }

  /** Set a custom scalar or 2/3/4-float vector uniform available to custom shaders (e.g. terrain.surface). */
  setUniform(name, value) {
    this.customUniforms[name] = value;
    this.uniforms[name] = value;
    return this;
  }

  // ----- scene -----

  /** Start a new frame. */
  begin() {
    this.boxes.clear();
    this.ovals.clear();
    this.boxesDS.clear();
    this.ovalsDS.clear();
    this.meshDraws.length = 0;
    this.grassDraws.length = 0;
    this.particleCount = 0;
    this.lights.length = 0;
    return this;
  }

  /** opts: frame, yaw, pitch, roll, glow, gloss, material, doubleSided, taper (narrows the +y end, 0..1; taperDir "-y" narrows -y), sway (bends in the wind above opts.base). */
  box(position, size, color, opts) { pushSolid(opts?.doubleSided ? this.boxesDS : this.boxes, position, size, color, opts); return this; }

  /** Like box(), but round. */
  oval(position, size, color, opts) { pushSolid(opts?.doubleSided ? this.ovalsDS : this.ovals, position, size, color, opts); return this; }

  /** A rounded bar from a to b. opts: frame, taper (narrows the +y / b end, 0..1), overlap, glow, gloss, sway. */
  limb(a, b, radius, color, opts) { pushLimb(this.boxes, a, b, radius, color, opts); return this; }

  /** Boxes, ovals and limbs that stay in the scene and are uploaded once. */
  staticBox(position, size, color, opts) { pushSolid(opts?.doubleSided ? this.staticBoxesDS : this.staticBoxes, position, size, color, opts); this.staticDirty = true; return this; }
  staticOval(position, size, color, opts) { pushSolid(opts?.doubleSided ? this.staticOvalsDS : this.staticOvals, position, size, color, opts); this.staticDirty = true; return this; }
  staticLimb(a, b, radius, color, opts) { pushLimb(this.staticBoxes, a, b, radius, color, opts); this.staticDirty = true; return this; }
  clearStatic() { this.staticBoxes.clear(); this.staticOvals.clear(); this.staticBoxesDS.clear(); this.staticOvalsDS.clear(); this.staticDirty = true; return this; }

  /** A point light. The six that matter most to the camera's target are used. */
  light(x, y, z, power, color) { this.lights.push({ x, y, z, power, color: toLinear(color) }); return this; }

  /** A soft glowing dot of the given radius. Dots add light, so they never darken what is behind them. */
  particle(x, y, z, size, color, alpha = 1) {
    let i = this.particleCount++ * PARTICLE_FLOATS;
    if (i === this.particles.length) {
      const bigger = new Float32Array(i * 2);
      bigger.set(this.particles);
      this.particles = bigger;
    }
    const d = this.particles, rgb = toLinear(color);
    d[i++] = x; d[i++] = y; d[i++] = z; d[i++] = size;
    d[i++] = rgb[0]; d[i++] = rgb[1]; d[i++] = rgb[2]; d[i++] = alpha;
    return this;
  }

  /** fov is the vertical angle in radians. */
  setCamera(position, target, fov = 0.84) { this.camera = { position: [...position], target: [...target], fov }; return this; }

  /** World-space ray for canvas CSS pixel (x, y), or NDC when opts.ndc is true. */
  screenRay(x, y, opts = EMPTY) {
    const { position, target, fov } = this.camera;
    const w = opts.width || this.canvas?.clientWidth || this.width || 1;
    const h = opts.height || this.canvas?.clientHeight || this.height || 1;
    const nx = opts.ndc ? x : (x / w) * 2 - 1;
    const ny = opts.ndc ? y : 1 - (y / h) * 2;
    const aspect = w / h, tan = Math.tan(fov / 2);
    const { right, up, forward } = lookAt(position, target);
    const sx = nx * tan * aspect, sy = ny * tan;
    return {
      origin: [position[0], position[1], position[2]],
      dir: normalize([
        right[0] * sx + up[0] * sy + forward[0],
        right[1] * sx + up[1] * sy + forward[1],
        right[2] * sx + up[2] * sy + forward[2],
      ]),
    };
  }

  /** Cast a screen ray against optional items (spheres/AABBs) and terrain heightfield. */
  pick(x, y, opts = EMPTY) {
    const { origin, dir } = this.screenRay(x, y, opts);
    const maxDist = opts.maxDist ?? this.settings.far;
    let best = null, bestDist = maxDist;
    const items = opts.items;
    if (items) {
      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        const t = it.center ? raySphere(origin, dir, it.center, it.radius) : (it.min && it.max ? rayBox(origin, dir, it.min, it.max, bestDist) : -1);
        if (t >= 0 && t < bestDist) {
          bestDist = t;
          best = { kind: "item", id: it.id, point: [origin[0] + dir[0] * t, origin[1] + dir[1] * t, origin[2] + dir[2] * t], dist: t };
        }
      }
    }
    const heightFn = opts.heightFn || (opts.terrain !== false ? this.settings.terrain?.heightFn : null);
    if (heightFn) {
      const radius = opts.heightFn ? (opts.radius || 0) : (this.settings.terrain?.radius || 0);
      const r2 = radius * radius, baseStep = opts.step || 0.5;
      const ox = origin[0], oy = origin[1], oz = origin[2], dx = dir[0], dy = dir[1], dz = dir[2];
      let t = 0, prevT = 0, wasInside = false;
      while (t <= bestDist) {
        const px = ox + dx * t, py = oy + dy * t, pz = oz + dz * t;
        const inside = !r2 || px * px + pz * pz <= r2;
        if (inside) {
          const h = heightFn(px, pz);
          if (py <= h) {
            let lo = wasInside ? prevT : t, hi = t;
            if (hi > lo) {
              for (let k = 0; k < 8; k++) {
                const mid = (lo + hi) * 0.5;
                if (oy + dy * mid <= heightFn(ox + dx * mid, oz + dz * mid)) hi = mid;
                else lo = mid;
              }
            }
            const hitT = hi, hx = ox + dx * hitT, hz = oz + dz * hitT;
            if (hitT < bestDist) {
              bestDist = hitT;
              best = { kind: "terrain", point: [hx, heightFn(hx, hz), hz], dist: hitT };
            }
            break;
          }
        }
        wasInside = inside;
        prevT = t;
        const step = baseStep * (1 + t * 0.015);
        t = t < bestDist && t + step > bestDist ? bestDist : t + step;
      }
    }
    return best;
  }

  /** See sunAt(). Values you leave out keep what they were. */
  setSun(config) {
    this.sunConfig = { ...this.sunConfig, ...config };
    this.sun = sunAt(this.sunConfig);
    return this;
  }

  /** Size of the drawing buffer in pixels. Multiply by devicePixelRatio yourself. */
  resize(width, height) {
    const gl = this.gl, max = this.maxTarget || 4096;
    const w = clamp(Math.round(width) || 1, 1, max), h = clamp(Math.round(height) || 1, 1, max);
    this.width = w;
    this.height = h;
    if (this.canvas.width !== w) this.canvas.width = w;
    if (this.canvas.height !== h) this.canvas.height = h;
    if (gl.isContextLost() || (this.targets && this.targets.main.width === w && this.targets.main.height === h)) return this;
    this.freeTargets();
    const g = this.device, part = (k) => g.target(Math.max(2, Math.round(w / k)), Math.max(2, Math.round(h / k)));
    this.targets = { main: g.target(w, h, { depth: true, samples: this.settings.msaa }), near: part(4), nearSwap: part(4), far: part(14), farSwap: part(14) };
    return this;
  }

  /** The shadow camera covers what the view is looking at. It moves in whole texels, so shadow edges do not crawl. */
  shadowView() {
    const { position: eye, target } = this.camera, { direction } = this.sun;
    const distance = Math.hypot(eye[0] - target[0], eye[1] - target[1], eye[2] - target[2]);
    const half = this.settings.shadow.extent || clamp(distance * 0.95 + 8, 12, 128);
    const texel = 2 * half / this.shadowSize, depth = half * 2 + 150;
    const center = this.settings.shadow.center;
    const focus = center ? [center[0], center[1], center[2]] : [mix(target[0], eye[0], 0.25), target[1], mix(target[2], eye[2], 0.25)];
    const { right, up, forward } = lookAt(direction, [0, 0, 0]);
    const x = Math.round(dot(right, focus) / texel) * texel, y = Math.round(dot(up, focus) / texel) * texel, z = dot(forward, focus) - depth / 2;
    const from = [0, 1, 2].map((i) => right[i] * x + up[i] * y + forward[i] * z);
    const view = lookAt(from, [0, 1, 2].map((i) => from[i] + forward[i]));
    return { matrix: mulMat4(ortho(half, half, 0, depth), view.matrix), offset: texel * 2 + 0.01, bias: (texel * 1.5 + 0.01) / depth };
  }

  packLights() {
    const lights = this.lights, n = Math.min(lights.length, MAX_LIGHTS);
    if (lights.length > MAX_LIGHTS) {
      const tx = this.camera.target[0], ty = this.camera.target[1], tz = this.camera.target[2];
      for (let i = 0; i < lights.length; i++) {
        const l = lights[i], dx = l.x - tx, dy = l.y - ty, dz = l.z - tz;
        l.w = l.power / (60 + dx * dx + dy * dy + dz * dz);
      }
      lights.sort((a, b) => b.w - a.w);
    }
    const pos = this.lightPos, col = this.lightColor;
    pos.fill(0); col.fill(0);
    for (let i = 0; i < n; i++) {
      const l = lights[i], p = i * 4, c = i * 3;
      pos[p] = l.x; pos[p + 1] = l.y; pos[p + 2] = l.z; pos[p + 3] = l.power;
      col[c] = l.color[0]; col[c + 1] = l.color[1]; col[c + 2] = l.color[2];
    }
    return n;
  }

  drawSolids() {
    const { gl, device: g, solidList: list } = this;
    for (let i = 0; i < list.length; i++) {
      const [mesh, buf, stream, ds] = list[i];
      if (!buf.count) continue;
      const two = ds || mesh.doubleSided;
      if (two) gl.disable(gl.CULL_FACE);
      g.drawMesh(mesh, stream.buffer, buf.count);
      if (two) gl.enable(gl.CULL_FACE);
    }
  }

  flushInstances() {
    for (const inst of this.customInstances) {
      const s = inst.stride, full = inst.count * s;
      const needsFull = !inst._uploaded || inst._stream.bytes !== inst.data.byteLength;
      if (needsFull) {
        const end = Math.max(full, inst._dirtyTo * s);
        if (end > 0) {
          inst._stream.upload(inst.data, end, 0, end);
          inst._uploaded = true;
          inst._uploadedCount = Math.max(inst.count, inst._dirtyTo);
        }
        inst._dirtyFrom = 0;
        inst._dirtyTo = 0;
      } else if (inst._dirtyTo > inst._dirtyFrom) {
        const from = inst._dirtyFrom * s;
        const endCount = Math.max(inst._dirtyTo, inst.count > inst._uploadedCount ? inst.count : 0);
        inst._stream.upload(inst.data, endCount * s, from, full);
        if (endCount > inst._uploadedCount) inst._uploadedCount = endCount;
        inst._dirtyFrom = 0;
        inst._dirtyTo = 0;
      } else if (inst.count > inst._uploadedCount) {
        inst._stream.upload(inst.data, full, inst._uploadedCount * s, full);
        inst._uploadedCount = inst.count;
      }
    }
  }

  drawCustomMeshes(shadowPass, uniforms) {
    const draws = this.meshDraws;
    if (!draws.length) return;
    const { gl, device: g } = this;
    let activeProgram = null;
    for (let i = 0; i < draws.length; i++) {
      const d = draws[i];
      if (shadowPass ? !d.shadow : !d.lit) continue;
      const m = shadowPass ? (d.shadow === true ? d.mesh : d.shadow) : d.mesh;
      const buf = d.instances._stream?.buffer;
      if (!buf || d.count <= 0) continue;
      const isAnim = d.instances.stride === MESH_FLOATS;
      const prog = shadowPass ? (isAnim ? 'animatedDepth' : 'solidDepth') : (isAnim ? 'animated' : 'solid');
      if (activeProgram !== prog) { g.use(prog, uniforms); activeProgram = prog; }
      if (!shadowPass) {
        const u = g.current.uniforms.find(([k]) => k === 'uPbr');
        if (u) { const p = m.pbr; gl.uniform4fv(u[1], p ? [p.freq, p.amp, 1, p.roughness] : [0, 0, 0, 0.5]); }
      }
      if (m.doubleSided) gl.disable(gl.CULL_FACE);
      if (isAnim) g.drawAnimated(m, buf, d.count, d.start);
      else g.drawMesh(m, buf, d.count, d.start);
      if (m.doubleSided) gl.enable(gl.CULL_FACE);
    }
  }

  /** Draw the frame and move the wind, waves and clouds on by dt seconds. Returns false if there is no context to draw with. */
  render(dt = 0) {
    const { gl, device: g, streams, sun, camera, settings, width, height } = this;
    if (this.disposed || gl.isContextLost() || !this.targets) return false;
    this.time += dt;
    g.drawCalls = 0;

    this.flushTerrain();
    streams.boxes.upload(this.boxes.data, this.boxes.count * INSTANCE_FLOATS);
    streams.ovals.upload(this.ovals.data, this.ovals.count * INSTANCE_FLOATS);
    if (this.boxesDS.count) streams.boxesDS.upload(this.boxesDS.data, this.boxesDS.count * INSTANCE_FLOATS);
    if (this.ovalsDS.count) streams.ovalsDS.upload(this.ovalsDS.data, this.ovalsDS.count * INSTANCE_FLOATS);
    if (this.staticDirty) {
      streams.staticBoxes.upload(this.staticBoxes.data, this.staticBoxes.count * INSTANCE_FLOATS);
      streams.staticOvals.upload(this.staticOvals.data, this.staticOvals.count * INSTANCE_FLOATS);
      if (this.staticBoxesDS.count) streams.staticBoxesDS.upload(this.staticBoxesDS.data, this.staticBoxesDS.count * INSTANCE_FLOATS);
      if (this.staticOvalsDS.count) streams.staticOvalsDS.upload(this.staticOvalsDS.data, this.staticOvalsDS.count * INSTANCE_FLOATS);
      this.staticDirty = false;
    }
    this.flushInstances();
    streams.particles.upload(this.particles, this.particleCount * PARTICLE_FLOATS);

    const aspect = width / height, tan = Math.tan(camera.fov / 2), view = lookAt(camera.position, camera.target), shadow = this.shadowView();
    const lights = this.packLights(), u = this.uniforms;
    u.viewProj = mulMat4(perspective(camera.fov, aspect, settings.near, settings.far), view.matrix);
    // Wrapped, because sines of very large numbers get rough on phones
    u.time = this.time % 5000;
    u.seaLevel = this.sea ? this.sea.level : -1e6;
    u.seaPolar = this.seaPolar ? 1 : 0;
    u.camera = camera.position; u.camRight = view.right; u.camUp = view.up; u.camForward = view.forward;
    u.halfView[0] = tan * aspect; u.halfView[1] = tan; u.pointScale = height / tan; u.aspect = aspect;
    u.particleMaxSize = this.particlesConfig.maxSize; u.particleNearFade = this.particlesConfig.nearFade;
    u.sunDir = sun.direction; u.sunColor = sun.color; u.zenith = sun.zenith; u.horizon = sun.horizon; u.moonDir = sun.moon; u.night = sun.night;
    u.fogDensity = sun.fog; u.clouds = sun.clouds; u.snow = sun.snow; u.wind = sun.wind;
    u.shadowMatrix = shadow.matrix; u.shadowOffset = shadow.offset; u.shadowBias = shadow.bias;

    gl.disable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.depthMask(true);
    gl.enable(gl.CULL_FACE);
    gl.clearColor(1, 1, 1, 1);

    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowTarget.framebuffer);
    gl.viewport(0, 0, this.shadowSize, this.shadowSize);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    if (settings.shadow.size) {
      const du = this.depthUniforms;
      du.viewProj = shadow.matrix; du.time = u.time; du.wind = u.wind;
      g.use('solidDepth', du);
      this.drawSolids();
      this.drawCustomMeshes(true, du);
      if (this.groundMesh) { g.use('groundDepth', du); g.drawMesh(this.groundMesh); }
    }

    const { main, near, nearSwap, far, farSwap } = this.targets;
    gl.bindFramebuffer(gl.FRAMEBUFFER, main.multisampled || main.framebuffer);
    gl.viewport(0, 0, width, height);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    g.use('solid', u);
    this.drawSolids();
    this.drawCustomMeshes(false, u);
    gl.disable(gl.CULL_FACE);
    if (this.groundMesh) { g.use('ground', u); g.drawMesh(this.groundMesh); }
    if ((this.grassBuffer && this.grassData?.length) || this.grassDraws.length) {
      g.use('grass', u);
      if (this.grassBuffer && this.grassData?.length) {
        g.attribute('p', this.grassTuft, 3);
        g.attribute('a0', this.grassBuffer, 4, 0, 0, 1);
        g.instancing.arrays(21, this.grassData.length / 4);
        g.finish();
      }
      for (let i = 0; i < this.grassDraws.length; i++) {
        const d = this.grassDraws[i], buf = d.instances._stream?.buffer;
        if (!buf || d.count <= 0) continue;
        g.attribute('p', this.grassTuft, 3);
        g.attribute('a0', buf, 4, GRASS_FLOATS, d.start * GRASS_FLOATS, 1);
        g.instancing.arrays(21, d.count);
        g.finish();
      }
    }
    if (this.seaMesh) { g.use('sea', u); g.drawMesh(this.seaMesh); }
    g.drawScreen('sky', u);
    if (this.particleCount) {
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.depthMask(false);
      g.use('particles', u);
      g.attribute('a0', streams.particles.buffer, 4, PARTICLE_FLOATS, 0);
      g.attribute('a1', streams.particles.buffer, 4, PARTICLE_FLOATS, 4);
      gl.drawArrays(gl.POINTS, 0, this.particleCount);
      g.finish();
      gl.disable(gl.BLEND);
      gl.depthMask(true);
    }

    // Bloom: keep what is brighter than white, then blur it at a quarter size and again at a fourteenth
    const post = this.post || EMPTY, bloom = post.bloom ?? 1;
    gl.disable(gl.DEPTH_TEST);
    g.resolve(main);
    if (bloom > 0) {
      const pu = this.passUniforms, t = pu.texel;
      const pass = (name, from, to, x, y) => { pu.source = from.texture; t[0] = x; t[1] = y; g.drawScreen(name, pu, to); };
      pass('bright', main, near, 1 / width, 1 / height);
      pass('blur', near, nearSwap, 1 / nearSwap.width, 0);
      pass('blur', nearSwap, near, 0, 1 / near.height);
      pass('blur', near, far, 1 / far.width, 0);
      pass('blur', far, farSwap, 0, 1.6 / farSwap.height);
      pass('blur', farSwap, far, 1.6 / far.width, 0);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, width, height);
    const fu = this.finalUniforms;
    fu.source = main.texture; fu.bloomNear = near.texture; fu.bloomFar = far.texture;
    fu.time = u.time; fu.aspect = aspect;
    fu.bloom = bloom;
    fu.exposure = post.exposure ?? 0.95;
    fu.vignette = post.vignette ?? 0.62;
    fu.saturation = post.saturation ?? 1.16;
    fu.fade = post.fade ?? 0;
    g.drawScreen('final', fu);

    const boxes = this.boxes.count + this.staticBoxes.count + this.boxesDS.count + this.staticBoxesDS.count;
    const ovals = this.ovals.count + this.staticOvals.count + this.ovalsDS.count + this.staticOvalsDS.count, st = this.stats;
    let customInst = 0, customTris = 0, customGrass = 0;
    for (let i = 0; i < this.meshDraws.length; i++) {
      const d = this.meshDraws[i];
      if (!d.lit) continue;
      customInst += d.count;
      customTris += d.count * d.mesh.count / 3;
    }
    for (let i = 0; i < this.grassDraws.length; i++) customGrass += this.grassDraws[i].count;
    st.instances = boxes + ovals + customInst; st.drawCalls = g.drawCalls; st.lights = lights; st.particles = this.particleCount;
    // Triangles in view, not counting the second pass for shadows
    st.triangles = (boxes * this.boxMesh.count + ovals * this.ovalMesh.count + (this.groundMesh?.count || 0) + (this.seaMesh?.count || 0)) / 3 + customTris + ((this.grassData ? this.grassData.length / 4 : 0) + customGrass) * 7;
    return true;
  }

  freeTargets() {
    if (this.targets) for (const name in this.targets) this.device.freeTarget(this.targets[name]);
    this.targets = null;
  }

  /** Give back all GPU memory. The canvas can be used for a new world afterwards. */
  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    const { canvas, gl, device: g } = this;
    canvas.removeEventListener('webglcontextlost', this.onLost);
    canvas.removeEventListener('webglcontextrestored', this.onRestored);
    this.freeTargets();
    g.freeTarget(this.shadowTarget);
    for (const mesh of [this.boxMesh, this.ovalMesh, this.groundMesh, this.seaMesh]) g.freeMesh(mesh);
    for (const mesh of this.customMeshes) g.freeMesh(mesh);
    this.customMeshes.clear();
    for (const inst of this.customInstances) if (inst._stream) inst._stream.free();
    this.customInstances.clear();
    for (const name in this.streams) this.streams[name].free();
    if (this.grassBuffer) gl.deleteBuffer(this.grassBuffer);
    if (this.grassTuft) gl.deleteBuffer(this.grassTuft);
    if (this.depthMap) gl.deleteTexture(this.depthMap);
    for (const entry of this.customMaps.values()) if (entry.texture) gl.deleteTexture(entry.texture);
    this.customMaps.clear();
    g.free();
  }
}

/**
 * Make a world on a canvas. All options are optional:
 *   terrain  { heightFn(x, z), radius, rings, spokes, radii, colorFn(x, z, y, slope), palette: { grassDark, grassLight, rock, sand } }
 *            or { radii, spokes, extra, columnFn(i, positions, normals, extra, firstVertex), surface }
 *   sea      true, or { level, radius, deep, shallow }
 *   grass    on when there is terrain with heightFn; false, or { count, distance, maxSlope, above, filter(x, z, y), seed, data }
 *   solids   { surface } (or top-level solidSurface) custom GLSL hook for solid lit fragment shader
 *   shadow   false, or { size: 2048, extent, center } (use 1024 on phones; extent is the half width covered, center overrides focus)
 *   msaa     4 (WebGL2 only; 0 turns it off)
 *   post     { bloom, exposure, vignette, saturation, fade }, also live on world.post
 *   sun      see sunAt()
 *   near, far, webgl1 (force the fallback), context (extra WebGL context attributes)
 * Throws if the browser cannot draw it.
 */
export function createWorld3D(canvas, options) { return new World3D(canvas, options); }
