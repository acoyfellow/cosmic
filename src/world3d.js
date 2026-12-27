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

/** Forward, up and side axes for a heading. Yaw turns +x toward +z, so yaw = Math.atan2(dz, dx). Pitch lifts the nose. */
function basis(yaw = 0, pitch = 0, roll = 0) {
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
  const forward = [cy * cp, sp, sy * cp];
  let up = [-cy * sp, cp, -sy * sp], side = [-sy, 0, cy];
  if (roll) {
    const c = Math.cos(roll), s = Math.sin(roll), u = up;
    up = [0, 1, 2].map((i) => u[i] * c + side[i] * s);
    side = [0, 1, 2].map((i) => side[i] * c - u[i] * s);
  }
  return [forward, up, side];
}

/** A local coordinate frame: +x forward, +y up, +z to the side. Build a character in it, then move the frame. */
export class Frame {
  constructor(x = 0, y = 0, z = 0, yaw = 0, scale = 1, pitch = 0, roll = 0) { this.set(x, y, z, yaw, scale, pitch, roll); }

  set(x, y, z, yaw = 0, scale = 1, pitch = 0, roll = 0) {
    const [forward, up, side] = basis(yaw, pitch, roll);
    this.origin = [x, y, z];
    this.scale = scale;
    this.forward = scale3(forward, scale);
    this.up = scale3(up, scale);
    this.side = scale3(side, scale);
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
function polarIndices(rings, spokes) {
  const indices = [];
  for (let s = 0; s < spokes; s++) {
    for (let r = 0; r < rings - 1; r++) {
      const q = s * rings + r, next = q + rings;
      if (r > 0) indices.push(q, next, q + 1);
      indices.push(next, next + 1, q + 1);
    }
  }
  return indices;
}

/**
 * A round heightfield. heightFn(x, z) gives the height. colorFn(x, z, height, slope), if given, returns [r, g, b, amount]
 * to paint over the built-in grass, rock and sand; the result is in `tints`.
 */
export function createTerrainMesh({ heightFn, radius = 100, rings = 120, spokes = 256, colorFn }) {
  const count = (rings + 1) * (spokes + 1), step = radius / rings / 2;
  const positions = new Float32Array(count * 3), normals = new Float32Array(count * 3), tints = new Float32Array(count * 4);
  for (let s = 0, i = 0; s <= spokes; s++) {
    // The last column repeats the first exactly, so there is no seam
    const angle = (s % spokes) / spokes * TAU, c = Math.cos(angle), sn = Math.sin(angle);
    for (let r = 0; r <= rings; r++, i++) {
      const d = r / rings * radius, x = c * d, z = sn * d, y = heightFn(x, z);
      const n = normalize([heightFn(x - step, z) - heightFn(x + step, z), 2 * step, heightFn(x, z - step) - heightFn(x, z + step)]);
      positions.set([x, y, z], i * 3);
      normals.set(n, i * 3);
      const tint = colorFn && colorFn(x, z, y, 1 - n[1]);
      if (tint) tints.set([tint[0], tint[1], tint[2], tint[3] ?? 1], i * 4);
    }
  }
  return { positions, normals, tints, indices: polarIndices(rings + 1, spokes) };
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
 * Floats per instance. Three axis rows with the position in w, then color + glow, then taper, sway, gloss, sway base:
 *   xAxis.xyz, x | yAxis.xyz, y | zAxis.xyz, z | r, g, b, glow | taper, sway, gloss, base
 */
export const INSTANCE_FLOATS = 20;

/** A growing Float32Array of instances, ready to upload. */
export class InstanceBuffer {
  constructor(capacity = 256) {
    this.data = new Float32Array(capacity * INSTANCE_FLOATS);
    this.count = 0;
  }

  clear() { this.count = 0; }

  /** Axes are full-length edge vectors. The part narrows to `taper` at the +y end. */
  push(xAxis, yAxis, zAxis, position, color, { glow = 0, taper = 1, sway = 0, gloss = 0.3, base = 0 } = {}) {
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
    d[i++] = rgb[0]; d[i++] = rgb[1]; d[i++] = rgb[2]; d[i++] = glow;
    d[i++] = taper; d[i++] = sway; d[i++] = gloss; d[i++] = base;
  }
}

/** Add a box or oval centered at `position`. opts: frame, yaw, pitch, roll, and the InstanceBuffer.push() look options. */
export function pushSolid(buffer, position, size, color, opts = {}) {
  const [x, y, z] = basis(opts.yaw, opts.pitch, opts.roll), f = opts.frame;
  // A zero-width side has no normal, so keep a hair of thickness
  const axes = [x, y, z].map((axis, i) => {
    const a = scale3(axis, Math.max(1e-4, size[i]));
    return f ? f.v(a[0], a[1], a[2]) : a;
  });
  buffer.push(axes[0], axes[1], axes[2], f ? f.p(position[0], position[1], position[2]) : position, color, opts);
}

/** Axes and center of a limb from a to b. It is 8% longer than the gap, so that joints overlap. */
export function limbBasis(a, b, radius, overlap = 1.08) {
  const gap = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], length = Math.hypot(gap[0], gap[1], gap[2]);
  const along = length > 1e-6 ? scale3(gap, 1 / length) : [0, 1, 0];
  const x = normalize(cross(Math.abs(along[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], along));
  return {
    x: scale3(x, radius * 2),
    y: scale3(along, Math.max(1e-4, length * overlap)),
    z: scale3(cross(x, along), radius * 2),
    center: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2],
  };
}

/** Add a limb. opts.taper narrows it at b. With opts.frame, a, b and radius are in that frame. */
export function pushLimb(buffer, a, b, radius, color, opts = {}) {
  const f = opts.frame;
  const l = f ? limbBasis(f.p(a[0], a[1], a[2]), f.p(b[0], b[1], b[2]), radius * f.scale, opts.overlap) : limbBasis(a, b, radius, opts.overlap);
  buffer.push(l.x, l.y, l.z, l.center, color, opts);
}

// ---------- sun, moon and sky ----------

/**
 * Light and sky colors for a time of day: 0 midnight, 0.25 sunrise, 0.5 noon, 0.75 sunset.
 * overcast, snow (0..1) and wind set the weather. Pass direction (toward the sun), color, zenith, horizon, fog or clouds to override.
 */
export function sunAt({ time = 0.4, direction, color, zenith, horizon, overcast = 0, fog, clouds, snow = 0, wind = 0.5 } = {}) {
  const angle = (time - 0.25) * TAU;
  const sun = normalize(direction || [Math.cos(angle) * 0.92, Math.sin(angle) * 0.72 + 0.02, 0.5]);
  const height = direction ? clamp(sun[1] / 0.8, -1, 1) : Math.sin(angle), across = direction ? sun[0] : Math.cos(angle);
  const moon = normalize([-across * 0.7 + 0.2, Math.max(0.25, -height * 0.75), -0.55]);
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
    direction: sunUp ? sun : moon,
    color: color ? toLinear(color) : light,
    zenith: zenith ? toLinear(zenith) : top,
    horizon: horizon ? toLinear(horizon) : low,
    moon,
    night: 1 - smoothstep(-0.2, 0.16, height),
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

const LIGHTING = `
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

const SOLID_VERTEX = `
attribute vec3 p, n;
attribute vec4 a0, a1, a2, a3, a4;
uniform mat4 viewProj;
uniform float time, wind;
varying vec3 vNormal, vPos, vColor;
varying vec2 vLook;
void main() {
  float narrow = mix(1., a4.x, p.y + .5);
  vec3 q = vec3(p.x * narrow, p.y, p.z * narrow);
  vec3 w = a0.xyz * q.x + a1.xyz * q.y + a2.xyz * q.z + vec3(a0.w, a1.w, a2.w);
  vec3 m = vec3(n.x, n.y + (1. - a4.x) * .5 * length(n.xz), n.z);
  vNormal = normalize(a0.xyz * m.x / dot(a0.xyz, a0.xyz) + a1.xyz * m.y / dot(a1.xyz, a1.xyz) + a2.xyz * m.z / dot(a2.xyz, a2.xyz));
  float s = a4.y * (sin(time * 1.3 + a0.w * .21 + a2.w * .17) + .5 * sin(time * 2.9 + a0.w * .6)) * wind * max(0., w.y - a4.w);
  w.xz += vec2(s, s * .6);
  vColor = a3.rgb;
  vLook = vec2(a3.a, a4.z);
  vPos = w;
  gl_Position = viewProj * vec4(w, 1.);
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

const SHADERS = {
  solid: [SOLID_VERTEX, FRAGMENT + SKY + LIGHTING + `
varying vec3 vNormal, vPos, vColor;
varying vec2 vLook;
void main() {
  vec3 n = normalize(vNormal);
  float glow = vLook.x;
  gl_FragColor = encode(addFog(shade(vColor, n, vPos, shadow(vPos, n), vLook.y * .9, .15) + vColor * glow * (1. + 2.2 * glow), vPos));
}`],

  solidDepth: [SOLID_VERTEX, PACK_DEPTH],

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
varying vec3 vPos;
void main() { vPos = p; gl_Position = viewProj * vec4(p, 1.); }`, FRAGMENT + NOISE + SKY + LIGHTING + `
varying vec3 vPos;
uniform float time, wind, shoreRadius;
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
  // The map holds water depth from -12 to 12. Past the terrain it is deep.
  float depth = mix(texture2D(depthMap, q / shoreRadius * .5 + .5).r * 24. - 12., 9., smoothstep(.85, 1., length(q) / shoreRadius));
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
uniform float pointScale;
varying vec4 vColor;
void main() {
  gl_Position = viewProj * vec4(a0.xyz, 1.);
  gl_PointSize = min(pointScale * a0.w / gl_Position.w, 256.);
  vColor = a1 * smoothstep(.2, 1.5, gl_Position.w);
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
uniform float time, aspect, bloom, exposure, vignette, saturation;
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
    this.used = new Set();
    this.drawCalls = 0;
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
    const gl = this.gl, program = gl.createProgram();
    SHADERS[name].forEach((source, i) => {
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

  mesh({ positions, normals, indices, tints }) {
    const f32 = (a) => a && this.buffer(a instanceof Float32Array ? a : new Float32Array(a));
    const big = positions.length / 3 > 65535;
    return {
      p: f32(positions), n: f32(normals), a0: f32(tints),
      indices: this.buffer(big ? new Uint32Array(indices) : new Uint16Array(indices), { index: true }),
      type: big ? this.gl.UNSIGNED_INT : this.gl.UNSIGNED_SHORT,
      count: indices.length,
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

  drawMesh(mesh, instances = null, count = 0) {
    const gl = this.gl;
    this.attribute('p', mesh.p, 3);
    if (mesh.n) this.attribute('n', mesh.n, 3);
    if (mesh.a0) this.attribute('a0', mesh.a0, 4);
    if (instances) for (let i = 0; i < 5; i++) this.attribute('a' + i, instances, 4, INSTANCE_FLOATS, i * 4, 1);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.indices);
    if (instances) this.instancing.elements(mesh.count, mesh.type, count);
    else gl.drawElements(gl.TRIANGLES, mesh.count, mesh.type, 0);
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

  texture(width, height, pixels = null, smooth = true) {
    const gl = this.gl, texture = gl.createTexture(), filter = smooth ? gl.LINEAR : gl.NEAREST;
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return texture;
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
    const count = this.webgl2 ? Math.min(samples, gl.getParameter(gl.MAX_SAMPLES)) : 0;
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
    if (mesh) for (const b of [mesh.p, mesh.n, mesh.a0, mesh.indices]) if (b) this.gl.deleteBuffer(b);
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

  upload(data, length) {
    const gl = this.device.gl;
    if (!length) return;
    if (this.bytes !== data.byteLength) {
      this.free();
      this.buffer = this.device.buffer(data.byteLength, { dynamic: true });
      this.bytes = data.byteLength;
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, data.subarray(0, length));
  }

  free() { if (this.buffer) this.device.gl.deleteBuffer(this.buffer); this.buffer = null; this.bytes = 0; }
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

/** Water depth around the terrain as a square of pixels, for foam and shallow water. */
function waterDepthMap({ heightFn, radius }, level, size = 256) {
  const pixels = new Uint8Array(size * size * 4);
  for (let j = 0, i = 0; j < size; j++) {
    for (let k = 0; k < size; k++, i += 4) {
      const depth = level - heightFn(((k + 0.5) / size * 2 - 1) * radius, ((j + 0.5) / size * 2 - 1) * radius);
      pixels[i] = clamp((depth + 12) / 24, 0, 1) * 255;
    }
  }
  return pixels;
}

class World3D {
  constructor(canvas, options = {}) {
    const { terrain, near = 0.2, far = 2400, msaa = 4, post, sun, context } = options;
    if (terrain && typeof terrain.heightFn !== 'function') throw new Error('world3d: terrain needs a heightFn');
    const shadow = options.shadow === false ? { size: 0 } : { size: 2048, ...options.shadow };
    const sea = options.sea ? { level: 0, radius: far * 0.9, deep: [0.006, 0.035, 0.045], shallow: [0.03, 0.16, 0.15], ...(options.sea === true ? {} : options.sea) } : null;
    this.canvas = canvas;
    this.settings = {
      near, far, msaa, shadow, sea,
      terrain: terrain ? { radius: 100, ...terrain } : null,
      grass: terrain && options.grass !== false ? { distance: 105, ...(options.grass === true ? {} : options.grass) } : null,
    };
    /** Change any of these at any time. */
    this.post = { bloom: 1, exposure: 0.95, vignette: 0.62, saturation: 1.16, ...post };
    this.time = 0;
    this.stats = { instances: 0, drawCalls: 0, triangles: 0, lights: 0, particles: 0 };
    this.boxes = new InstanceBuffer(1024);
    this.ovals = new InstanceBuffer(512);
    this.staticBoxes = new InstanceBuffer(256);
    this.staticOvals = new InstanceBuffer(64);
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
    this.ovalMesh = g.mesh(createOvalMesh());
    this.streams = { boxes: new Stream(g), ovals: new Stream(g), staticBoxes: new Stream(g), staticOvals: new Stream(g), particles: new Stream(g) };
    this.shadowSize = shadow.size ? Math.min(shadow.size, this.gl.getParameter(this.gl.MAX_TEXTURE_SIZE)) : 1;
    this.shadowTarget = g.target(this.shadowSize, this.shadowSize, { depth: true, smooth: false });

    if (terrain) this.groundMesh = g.mesh(this.groundData ||= createTerrainMesh(terrain));
    if (grass) {
      this.grassData ||= scatterGrass({ heightFn: terrain.heightFn, radius: terrain.radius, above: sea ? sea.level + 1.6 : -Infinity, ...grass });
      this.grassTuft = g.buffer(grassTuft());
      this.grassBuffer = g.buffer(this.grassData);
    }
    if (sea) {
      const radii = [0, 0.02, 0.05, 0.1, 0.2, 0.4, 0.7, 1].map((k) => k * sea.radius), spokes = 64, positions = [];
      for (let s = 0; s <= spokes; s++) for (const r of radii) positions.push(Math.cos(s / spokes * TAU) * r, sea.level, Math.sin(s / spokes * TAU) * r);
      this.seaMesh = g.mesh({ positions, indices: polarIndices(radii.length, spokes) });
      this.depthMap = terrain
        ? g.texture(256, 256, this.depthData ||= waterDepthMap(terrain, sea.level))
        : g.texture(1, 1, new Uint8Array([255, 0, 0, 255]));
    }
    const palette = { grassDark: [0.075, 0.105, 0.028], grassLight: [0.17, 0.175, 0.05], rock: [0.2, 0.177, 0.155], sand: [0.5, 0.4, 0.26], ...terrain?.palette };
    this.uniforms = {
      shadowMap: this.shadowTarget.texture,
      shadowTexel: 1 / this.shadowSize,
      depthMap: this.depthMap,
      seaLevel: sea ? sea.level : -1e6,
      shoreRadius: terrain ? terrain.radius : 1,
      deepColor: toLinear(sea?.deep), shallowColor: toLinear(sea?.shallow),
      grassDark: toLinear(palette.grassDark), grassLight: toLinear(palette.grassLight), rockColor: toLinear(palette.rock), sandColor: toLinear(palette.sand),
      grassDistance: grass?.distance,
      lightPos: this.lightPos, lightColor: this.lightColor,
    };
  }

  // ----- scene -----

  /** Start a new frame. */
  begin() {
    this.boxes.clear();
    this.ovals.clear();
    this.particleCount = 0;
    this.lights.length = 0;
    return this;
  }

  /** opts: frame, yaw, pitch, roll, glow, gloss, taper (top width, 0..1), sway (bends in the wind above opts.base). */
  box(position, size, color, opts) { pushSolid(this.boxes, position, size, color, opts); return this; }

  /** Like box(), but round. */
  oval(position, size, color, opts) { pushSolid(this.ovals, position, size, color, opts); return this; }

  /** A rounded bar from a to b. opts: frame, taper (width at b, 0..1), overlap, glow, gloss, sway. */
  limb(a, b, radius, color, opts) { pushLimb(this.boxes, a, b, radius, color, opts); return this; }

  /** Boxes, ovals and limbs that stay in the scene and are uploaded once. */
  staticBox(position, size, color, opts) { pushSolid(this.staticBoxes, position, size, color, opts); this.staticDirty = true; return this; }
  staticOval(position, size, color, opts) { pushSolid(this.staticOvals, position, size, color, opts); this.staticDirty = true; return this; }
  staticLimb(a, b, radius, color, opts) { pushLimb(this.staticBoxes, a, b, radius, color, opts); this.staticDirty = true; return this; }
  clearStatic() { this.staticBoxes.clear(); this.staticOvals.clear(); this.staticDirty = true; return this; }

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

  /** See sunAt(). Values you leave out keep what they were. */
  setSun(config) {
    this.sunConfig = { ...this.sunConfig, ...config };
    this.sun = sunAt(this.sunConfig);
    return this;
  }

  /** Size of the drawing buffer in pixels. Multiply by devicePixelRatio yourself. */
  resize(width, height) {
    const gl = this.gl, max = gl.getParameter(gl.MAX_RENDERBUFFER_SIZE) || 4096;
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
    const focus = [mix(target[0], eye[0], 0.25), target[1], mix(target[2], eye[2], 0.25)];
    const { right, up, forward } = lookAt(direction, [0, 0, 0]);
    const x = Math.round(dot(right, focus) / texel) * texel, y = Math.round(dot(up, focus) / texel) * texel, z = dot(forward, focus) - depth / 2;
    const from = [0, 1, 2].map((i) => right[i] * x + up[i] * y + forward[i] * z);
    const view = lookAt(from, [0, 1, 2].map((i) => from[i] + forward[i]));
    return { matrix: mulMat4(ortho(half, half, 0, depth), view.matrix), offset: texel * 2 + 0.01, bias: (texel * 1.5 + 0.01) / depth };
  }

  packLights() {
    const t = this.camera.target;
    const weight = (l) => l.power / (60 + (l.x - t[0]) ** 2 + (l.y - t[1]) ** 2 + (l.z - t[2]) ** 2);
    const best = this.lights.length > MAX_LIGHTS ? [...this.lights].sort((a, b) => weight(b) - weight(a)) : this.lights;
    this.lightPos.fill(0);
    this.lightColor.fill(0);
    best.slice(0, MAX_LIGHTS).forEach((l, i) => {
      this.lightPos.set([l.x, l.y, l.z, l.power], i * 4);
      this.lightColor.set(l.color, i * 3);
    });
    return Math.min(best.length, MAX_LIGHTS);
  }

  drawSolids() {
    const g = this.device, s = this.streams;
    for (const [mesh, name] of [[this.boxMesh, 'staticBoxes'], [this.boxMesh, 'boxes'], [this.ovalMesh, 'staticOvals'], [this.ovalMesh, 'ovals']]) {
      if (this[name].count) g.drawMesh(mesh, s[name].buffer, this[name].count);
    }
  }

  /** Draw the frame and move the wind, waves and clouds on by dt seconds. Returns false if there is no context to draw with. */
  render(dt = 0) {
    const { gl, device: g, streams, sun, camera, settings, width, height } = this;
    if (this.disposed || gl.isContextLost() || !this.targets) return false;
    this.time += dt;
    g.drawCalls = 0;

    for (const name of ['boxes', 'ovals']) streams[name].upload(this[name].data, this[name].count * INSTANCE_FLOATS);
    if (this.staticDirty) for (const name of ['staticBoxes', 'staticOvals']) streams[name].upload(this[name].data, this[name].count * INSTANCE_FLOATS);
    this.staticDirty = false;
    streams.particles.upload(this.particles, this.particleCount * PARTICLE_FLOATS);

    const aspect = width / height, tan = Math.tan(camera.fov / 2), view = lookAt(camera.position, camera.target), shadow = this.shadowView();
    const lights = this.packLights();
    const u = Object.assign(this.uniforms, {
      viewProj: mulMat4(perspective(camera.fov, aspect, settings.near, settings.far), view.matrix),
      // Wrapped, because sines of very large numbers get rough on phones
      time: this.time % 5000,
      camera: camera.position, camRight: view.right, camUp: view.up, camForward: view.forward,
      halfView: [tan * aspect, tan], pointScale: height / tan, aspect,
      sunDir: sun.direction, sunColor: sun.color, zenith: sun.zenith, horizon: sun.horizon, moonDir: sun.moon, night: sun.night,
      fogDensity: sun.fog, clouds: sun.clouds, snow: sun.snow, wind: sun.wind,
      shadowMatrix: shadow.matrix, shadowOffset: shadow.offset, shadowBias: shadow.bias,
      ...this.post,
    });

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
      const fromSun = { ...u, viewProj: shadow.matrix };
      g.use('solidDepth', fromSun);
      this.drawSolids();
      if (this.groundMesh) { g.use('groundDepth', fromSun); g.drawMesh(this.groundMesh); }
    }

    const { main, near, nearSwap, far, farSwap } = this.targets;
    gl.bindFramebuffer(gl.FRAMEBUFFER, main.multisampled || main.framebuffer);
    gl.viewport(0, 0, width, height);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    g.use('solid', u);
    this.drawSolids();
    gl.disable(gl.CULL_FACE);
    if (this.groundMesh) { g.use('ground', u); g.drawMesh(this.groundMesh); }
    if (this.grassBuffer && this.grassData.length) {
      g.use('grass', u);
      g.attribute('p', this.grassTuft, 3);
      g.attribute('a0', this.grassBuffer, 4, 0, 0, 1);
      g.instancing.arrays(21, this.grassData.length / 4);
      g.finish();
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
    gl.disable(gl.DEPTH_TEST);
    g.resolve(main);
    if (this.post.bloom > 0) {
      const blur = (from, to, x, y) => g.drawScreen('blur', { source: from.texture, texel: [x / to.width, y / to.height] }, to);
      g.drawScreen('bright', { source: main.texture, texel: [1 / width, 1 / height] }, near);
      blur(near, nearSwap, 1, 0);
      blur(nearSwap, near, 0, 1);
      blur(near, far, 1, 0);
      blur(far, farSwap, 0, 1.6);
      blur(farSwap, far, 1.6, 0);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, width, height);
    g.drawScreen('final', { ...u, source: main.texture, bloomNear: near.texture, bloomFar: far.texture });

    const boxes = this.boxes.count + this.staticBoxes.count, ovals = this.ovals.count + this.staticOvals.count;
    Object.assign(this.stats, {
      instances: boxes + ovals, drawCalls: g.drawCalls, lights, particles: this.particleCount,
      // Triangles in view, not counting the second pass for shadows
      triangles: (boxes * this.boxMesh.count + ovals * this.ovalMesh.count + (this.groundMesh?.count || 0) + (this.seaMesh?.count || 0)) / 3 + (this.grassData ? this.grassData.length / 4 * 7 : 0),
    });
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
    for (const name in this.streams) this.streams[name].free();
    if (this.grassBuffer) { gl.deleteBuffer(this.grassBuffer); gl.deleteBuffer(this.grassTuft); }
    if (this.depthMap) gl.deleteTexture(this.depthMap);
    g.free();
  }
}

/**
 * Make a world on a canvas. All options are optional:
 *   terrain  { heightFn(x, z), radius, rings, spokes, colorFn(x, z, y, slope), palette: { grassDark, grassLight, rock, sand } }
 *   sea      true, or { level, radius, deep, shallow }
 *   grass    on when there is terrain; false, or { count, distance, maxSlope, above, filter(x, z, y), seed }
 *   shadow   false, or { size: 2048, extent } (use 1024 on phones; extent is the half width covered, in units)
 *   msaa     4 (WebGL2 only; 0 turns it off)
 *   post     { bloom, exposure, vignette, saturation }, also live on world.post
 *   sun      see sunAt()
 *   near, far, webgl1 (force the fallback), context (extra WebGL context attributes)
 * Throws if the browser cannot draw it.
 */
export function createWorld3D(canvas, options) { return new World3D(canvas, options); }
