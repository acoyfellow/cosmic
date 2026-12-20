// cosmic 3D — zero-dependency WebGL2 engine for the pure-cosmic 3D section on / (/3d 301s to /#3d).
// 50,000 lit instances (600,000 triangles) in ONE gl.drawElementsInstanced call over Float32Array SoA, plus a
// real-time raymarched SDF mode. Every label, tab, button and profiler readout is painted by cosmic on <canvas id="c">;
// only the WebGL2 viewport (<canvas id="gl3d-portal">) is a DOM node, positioned with translate3d over its solveLayout() rect.
// Everything in E3D_LIB is inlined into the cosmic client via Function.prototype.toString(); gl3dCreate / e3dView receive
// their helpers explicitly (L) so bundler renames can't break them.

export const E3D_MODES = ['grid', 'terrain', 'galaxy', 'boids', 'cockpit', 'sdf'];
export const E3D_LABELS = { grid: '2D GRID', terrain: 'TERRAIN', galaxy: 'GALAXY', boids: 'BOIDS 3D', cockpit: 'COCKPIT', sdf: 'SDF RAYMARCH' };
export const E3D_CONFIG = { instances: 50000, trisPerInstance: 12, indicesPerInstance: 36, drawCalls: 1, modes: E3D_MODES, labels: E3D_LABELS, sparkline: 120 };
// camera presets per mode: [yaw, pitch, dist]
export const E3D_CAMS = { grid: [0.7, 0.62, 175], terrain: [0.9, 0.5, 160], galaxy: [0.4, 0.75, 200], boids: [0.6, 0.35, 150], cockpit: [0, 0, 0], sdf: [0.8, 0.32, 4.6] };

// ---------- pure SoA simulation (no DOM, no GL) ----------
export function createField(n) {
  const f = {
    n, side: Math.ceil(Math.sqrt(n)),
    x: new Float32Array(n), y: new Float32Array(n), z: new Float32Array(n),
    vx: new Float32Array(n), vy: new Float32Array(n), vz: new Float32Array(n),
    s: new Float32Array(n), seed: new Float32Array(n), seed2: new Float32Array(n), hue: new Float32Array(n),
    inst: new Float32Array(n * 4),
  };
  let a = 0x2f6b1d3 >>> 0;
  const rnd = () => { a = (Math.imul(a, 1664525) + 1013904223) >>> 0; return a / 4294967296; };
  for (let i = 0; i < n; i++) {
    f.seed[i] = rnd(); f.seed2[i] = rnd();
    f.x[i] = (rnd() - 0.5) * 240; f.y[i] = (rnd() - 0.5) * 80; f.z[i] = (rnd() - 0.5) * 240; f.s[i] = 0.4;
  }
  return f;
}

export function fieldStep(f, mode, t, dt) {
  const { n, side, x, y, z, vx, vy, vz, s, seed, seed2, hue, inst } = f;
  const ease = Math.min(1, dt * 3.2);
  const half = side / 2;
  if (mode === 'boids') {
    // 3 Lissajous attractors; each agent orbits its flock's attractor (swirl) with cohesion + jitter, speed-clamped.
    const ax = [Math.sin(t * 0.31) * 55, Math.cos(t * 0.23) * 60, Math.sin(t * 0.17 + 2) * 45];
    const ay = [Math.sin(t * 0.41) * 18, Math.cos(t * 0.37) * 22, Math.sin(t * 0.29 + 1) * 16];
    const az = [Math.cos(t * 0.27) * 50, Math.sin(t * 0.19) * 45, Math.cos(t * 0.33 + 3) * 60];
    for (let i = 0; i < n; i++) {
      const k = i % 3;
      const dx = ax[k] - x[i], dy = ay[k] - y[i], dz = az[k] - z[i];
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz) + 1e-3;
      const r0 = 12 + seed[i] * 26;
      const pull = (d - r0) / d;
      const sw = k === 1 ? -1 : 1;
      let ux = vx[i] + (dx * pull * 1.6 + sw * dz / d * 14 + (seed2[i] - 0.5) * 6) * dt;
      let uy = vy[i] + (dy * pull * 1.6 + Math.sin(t * 2 + seed[i] * 40) * 4) * dt;
      let uz = vz[i] + (dz * pull * 1.6 - sw * dx / d * 14) * dt;
      const sp = Math.sqrt(ux * ux + uy * uy + uz * uz) + 1e-6;
      const lim = sp > 26 ? 26 / sp : sp < 6 ? 6 / sp : 1;
      ux *= lim; uy *= lim; uz *= lim;
      vx[i] = ux; vy[i] = uy; vz[i] = uz;
      x[i] += ux * dt; y[i] += uy * dt; z[i] += uz * dt;
      s[i] += (0.32 - s[i]) * ease;
      hue[i] = Math.min(1, (sp * lim - 6) / 20);
    }
  } else {
    for (let i = 0; i < n; i++) {
      let tx, ty, tz, ts, h;
      if (mode === 'grid' || mode === 'terrain') {
        const gx = (i % side) - half, gz = Math.floor(i / side) - half;
        tx = gx; tz = gz;
        if (mode === 'grid') {
          const r = Math.sqrt(gx * gx + gz * gz);
          ty = Math.sin(r * 0.18 - t * 2.4) * 1.2 * Math.exp(-r * 0.012);
          ts = 0.42; h = 0.5 + ty * 0.4;
        } else {
          ty = 9 * Math.sin(gx * 0.045 + t * 0.25) * Math.cos(gz * 0.038 - t * 0.12)
            + 4 * Math.sin((gx + gz) * 0.1 - t * 0.5) + 1.6 * Math.sin(gx * 0.21) * Math.sin(gz * 0.17 + t * 0.8);
          ts = 0.52; h = (ty + 14) / 28;
        }
      } else if (mode === 'galaxy') {
        const arm = i & 3;
        const r = Math.pow(seed[i], 0.55) * 95 + 2;
        const jit = (seed2[i] - 0.5) * (14 / (1 + r * 0.05));
        const ang = arm * 1.5707963 + r * 0.055 + jit * 0.08 + t * (0.9 / (1 + r * 0.04));
        tx = Math.cos(ang) * r + jit; tz = Math.sin(ang) * r - jit;
        ty = (seed2[i] - 0.5) * 2 * (6 * Math.exp(-r * 0.03) + 1.2) * Math.sin(seed[i] * 91);
        ts = 0.22 + 0.25 * Math.exp(-r * 0.04); h = 1 - Math.min(1, r / 95) * 0.85;
      } else {
        // cockpit: instances stream past a first-person camera through a cylinder tunnel
        const ang = seed[i] * 6.2831853 + t * 0.12;
        const rr = 9 + seed2[i] * 34;
        tx = Math.cos(ang) * rr; ty = Math.sin(ang) * rr * 0.6;
        tz = ((seed2[i] * 9973.1 % 1) * 420 + t * 70) % 420 - 400;
        ts = 0.35 + seed[i] * 0.4; h = (tz + 400) / 420;
        if (Math.abs(tz - z[i]) > 120) { x[i] = tx; y[i] = ty; z[i] = tz; }
      }
      x[i] += (tx - x[i]) * ease; y[i] += (ty - y[i]) * ease; z[i] += (tz - z[i]) * ease;
      s[i] += (ts - s[i]) * ease;
      hue[i] = h < 0 ? 0 : h > 1 ? 1 : h;
    }
  }
  for (let i = 0, j = 0; i < n; i++, j += 4) { inst[j] = x[i]; inst[j + 1] = y[i]; inst[j + 2] = z[i]; inst[j + 3] = s[i]; }
  return f;
}

// column-major 4x4 helpers
export function mat4Persp(fovy, aspect, near, far) {
  const f = 1 / Math.tan(fovy / 2), nf = 1 / (near - far);
  return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * nf, -1, 0, 0, 2 * far * near * nf, 0]);
}
export function mat4LookAt(e, c, u) {
  let zx = e[0] - c[0], zy = e[1] - c[1], zz = e[2] - c[2];
  let l = Math.hypot(zx, zy, zz) || 1; zx /= l; zy /= l; zz /= l;
  let xx = u[1] * zz - u[2] * zy, xy = u[2] * zx - u[0] * zz, xz = u[0] * zy - u[1] * zx;
  l = Math.hypot(xx, xy, xz) || 1; xx /= l; xy /= l; xz /= l;
  const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
  return new Float32Array([xx, yx, zx, 0, xy, yy, zy, 0, xz, yz, zz, 0,
    -(xx * e[0] + xy * e[1] + xz * e[2]), -(yx * e[0] + yy * e[1] + yz * e[2]), -(zx * e[0] + zy * e[1] + zz * e[2]), 1]);
}
export function mat4Mul(a, b) {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
    o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
  }
  return o;
}
// MVP → screen: returns { x, y, w, visible } in CSS pixels
export function projectPoint(m, p, W, H) {
  const cx = m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12];
  const cy = m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13];
  const cw = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15];
  if (cw <= 1e-4) return { x: 0, y: 0, w: cw, visible: false };
  const nx = cx / cw, ny = cy / cw;
  return { x: (nx * 0.5 + 0.5) * W, y: (0.5 - ny * 0.5) * H, w: cw, visible: nx > -1.4 && nx < 1.4 && ny > -1.4 && ny < 1.4 };
}


// view(mode, cam { yaw, pitch, dist }, t, aspect, L) → { mvp, proj, eye, tgt }. Pure; shared by the WebGL2 path and the
// Canvas2D fallback so both project through the identical MVP.
export function e3dView(mode, cam, t, aspect, L) {
  const tgt = [0, 0, 0];
  let view, proj, eye;
  if (mode === 'cockpit') {
    eye = [Math.sin(t * 0.4) * 3 + cam.yaw * -8, Math.cos(t * 0.3) * 2 + cam.pitch * 8, 8];
    const roll = Math.sin(t * 0.25) * 0.15 - cam.yaw * 0.2;
    view = L.mat4LookAt(eye, [eye[0] * 0.5, eye[1] * 0.5, -60], [Math.sin(roll), Math.cos(roll), 0]);
    proj = L.mat4Persp(1.2, aspect, 0.5, 600);
  } else {
    const cp = Math.cos(cam.pitch);
    eye = [Math.sin(cam.yaw) * cp * cam.dist, Math.sin(cam.pitch) * cam.dist, Math.cos(cam.yaw) * cp * cam.dist];
    view = L.mat4LookAt(eye, tgt, [0, 1, 0]);
    proj = mode === 'sdf' ? L.mat4Persp(2 * Math.atan(1 / 1.6), aspect, 0.05, 100) : L.mat4Persp(0.9, aspect, 0.5, 2000);
  }
  return { mvp: L.mat4Mul(proj, view), proj, eye, tgt };
}

// ---------- WebGL2 renderer (serialized into the cosmic client; receives its helpers explicitly via L) ----------
// gl3dCreate(canvas, L, CFG) → engine { ok, reason, gpu, drawCalls, instances, tris, stepMs, frames, errors, frame(v) }.
// frame({ mode, yaw, pitch, dist, t, dt, w, h, dpr }) steps the SoA field and issues exactly ONE draw call:
// gl.drawElementsInstanced over CFG.instances cubes, or one fullscreen-triangle SDF raymarch. No WebGL2 → ok: false.
export function gl3dCreate(canvas, L, CFG) {
  const N = CFG.instances;
  const E = { ok: false, reason: '', gpu: '', drawCalls: 0, instances: 0, tris: 0, stepMs: 0, frames: 0, errors: 0, frame: () => false };
  const VS_I = `#version 300 es
layout(location=0) in vec3 a_pos; layout(location=1) in vec3 a_nrm; layout(location=2) in vec4 a_inst; layout(location=3) in float a_hue;
uniform mat4 u_vp; out vec3 v_n; out vec3 v_w; out float v_h;
void main(){ vec3 w = a_pos * a_inst.w + a_inst.xyz; v_n = a_nrm; v_w = w; v_h = a_hue; gl_Position = u_vp * vec4(w, 1.0); }`;
  const FS_I = `#version 300 es
precision highp float;
in vec3 v_n; in vec3 v_w; in float v_h; uniform vec3 u_eye; uniform float u_fog; out vec4 o;
void main(){
  vec3 n = normalize(v_n); vec3 L = normalize(vec3(0.45, 0.9, 0.3));
  vec3 base = mix(vec3(0.24, 0.22, 0.205), vec3(0.953, 0.502, 0.125), smoothstep(0.05, 0.75, v_h));
  base = mix(base, vec3(1.0, 0.9, 0.78), smoothstep(0.82, 1.0, v_h));
  float d = max(dot(n, L), 0.0); vec3 V = normalize(u_eye - v_w);
  float rim = pow(1.0 - max(dot(n, V), 0.0), 3.0);
  vec3 c = base * (0.3 + 0.8 * d) + vec3(0.953, 0.502, 0.125) * rim * 0.3;
  float f = 1.0 - exp(-length(u_eye - v_w) * u_fog);
  o = vec4(mix(c, vec3(0.0784, 0.0745, 0.0706), clamp(f, 0.0, 1.0)), 1.0);
}`;
  const VS_S = `#version 300 es
void main(){ vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2)); gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }`;
  const FS_S = `#version 300 es
precision highp float;
uniform vec2 u_res; uniform float u_t; uniform vec3 u_eye; uniform vec3 u_tgt; out vec4 o;
float smin(float a, float b, float k){ float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0); return mix(b, a, h) - k * h * (1.0 - h); }
float sdBox(vec3 p, vec3 b){ vec3 q = abs(p) - b; return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0); }
float sdTorus(vec3 p, vec2 t){ vec2 q = vec2(length(p.xz) - t.x, p.y); return length(q) - t.y; }
float map(vec3 p){
  float g = p.y + 1.0;
  vec3 q = p - vec3(0.0, 0.35, 0.0);
  float core = max(sdBox(q, vec3(0.55)) - 0.08, -(length(q) - 0.7));
  float s1 = length(p - vec3(sin(u_t * 0.9) * 1.25, 0.4 + 0.35 * sin(u_t * 1.7), cos(u_t * 0.9) * 1.25)) - 0.38;
  float s2 = length(p - vec3(cos(u_t * 0.7) * 1.05, 0.95 + 0.25 * cos(u_t * 1.3), -sin(u_t * 0.7) * 1.05)) - 0.3;
  vec3 tp = q; float c = cos(u_t * 0.5), s = sin(u_t * 0.5); tp.xy = mat2(c, -s, s, c) * tp.xy;
  float d = smin(smin(core, s1, 0.45), s2, 0.45);
  d = smin(d, sdTorus(tp, vec2(1.05, 0.07)), 0.12);
  return min(d, g);
}
vec3 nrm(vec3 p){ vec2 e = vec2(0.0015, 0.0); return normalize(vec3(map(p + e.xyy) - map(p - e.xyy), map(p + e.yxy) - map(p - e.yxy), map(p + e.yyx) - map(p - e.yyx))); }
float shadow(vec3 ro, vec3 rd){ float r = 1.0, t = 0.02; for (int i = 0; i < 48; i++) { float h = map(ro + rd * t); if (h < 0.0005) return 0.0; r = min(r, 10.0 * h / t); t += clamp(h, 0.01, 0.25); if (t > 8.0) break; } return clamp(r, 0.0, 1.0); }
void main(){
  vec2 uv = (gl_FragCoord.xy * 2.0 - u_res) / u_res.y;
  vec3 ro = u_eye; vec3 f = normalize(u_tgt - ro); vec3 r = normalize(cross(f, vec3(0.0, 1.0, 0.0))); vec3 u = cross(r, f);
  vec3 rd = normalize(f * 1.6 + uv.x * r + uv.y * u);
  vec3 bg = vec3(0.0784, 0.0745, 0.0706);
  vec3 col = bg + 0.025 * (1.0 - uv.y) * vec3(0.953, 0.502, 0.125);
  float t = 0.0; bool hit = false;
  for (int i = 0; i < 110; i++) { float d = map(ro + rd * t); if (d < 0.0008 * t) { hit = true; break; } t += d; if (t > 30.0) break; }
  if (hit) {
    vec3 p = ro + rd * t; vec3 n = nrm(p); vec3 L = normalize(vec3(0.6, 0.8, 0.4));
    float dif = max(dot(n, L), 0.0) * shadow(p + n * 0.003, L);
    float fres = pow(1.0 - max(dot(n, -rd), 0.0), 3.0);
    bool ground = p.y < -0.99;
    float chk = mod(floor(p.x * 2.0) + floor(p.z * 2.0), 2.0);
    vec3 alb = ground ? vec3(0.10, 0.095, 0.09) + 0.03 * chk : vec3(0.86, 0.83, 0.79);
    float ao = clamp(map(p + n * 0.12) / 0.12, 0.0, 1.0);
    col = alb * (0.14 * ao + 0.9 * dif) + vec3(0.953, 0.502, 0.125) * fres * (ground ? 0.12 : 1.15);
    col = mix(col, bg, 1.0 - exp(-0.004 * t * t));
  }
  o = vec4(col, 1.0);
}`;
  let gl = null;
  try { gl = canvas && canvas.getContext ? canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' }) : null; } catch (e) { gl = null; }
  if (!gl) { E.reason = 'this browser / headless software mode did not provide a WebGL2 context'; return E; }
  const compile = (type, src) => {
    const sh = gl.createShader(type); gl.shaderSource(sh, src); gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error('shader: ' + gl.getShaderInfoLog(sh));
    return sh;
  };
  const program = (vs, fs) => {
    const p = gl.createProgram();
    gl.attachShader(p, compile(gl.VERTEX_SHADER, vs)); gl.attachShader(p, compile(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('link: ' + gl.getProgramInfoLog(p));
    return p;
  };
  let progI, progS, vao, instBuf, hueBuf, field;
  const U = {}, US = {};
  try {
    progI = program(VS_I, FS_I); progS = program(VS_S, FS_S);
    for (const n of ['u_vp', 'u_eye', 'u_fog']) U[n] = gl.getUniformLocation(progI, n);
    for (const n of ['u_res', 'u_t', 'u_eye', 'u_tgt']) US[n] = gl.getUniformLocation(progS, n);
    // unit cube: 6 faces × 4 verts (pos + normal), 12 triangles, 36 indices
    const P = [], I = [];
    for (const nr of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
      const a = nr.findIndex((v) => v !== 0), b = (a + 1) % 3, c = (a + 2) % 3, base = P.length / 6;
      for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const p = [0, 0, 0]; p[a] = nr[a]; p[b] = u; p[c] = v * nr[a]; P.push(p[0], p[1], p[2], nr[0], nr[1], nr[2]); }
      I.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
    vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(P), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(I), gl.STATIC_DRAW);
    field = L.createField(N);
    instBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, instBuf); gl.bufferData(gl.ARRAY_BUFFER, field.inst.byteLength, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 0, 0); gl.vertexAttribDivisor(2, 1);
    hueBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, hueBuf); gl.bufferData(gl.ARRAY_BUFFER, field.hue.byteLength, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 1, gl.FLOAT, false, 0, 0); gl.vertexAttribDivisor(3, 1);
    gl.bindVertexArray(null);
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE);
    try { const ext = gl.getExtension('WEBGL_debug_renderer_info'); E.gpu = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)); } catch (e) { E.gpu = 'webgl2'; }
  } catch (e) {
    E.reason = String((e && e.message) || e).slice(0, 200); return E;
  }
  if (canvas.addEventListener) canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); E.ok = false; E.reason = 'WebGL2 context lost'; });
  E.ok = true;
  E.frame = (v) => {
    if (!E.ok || (gl.isContextLost && gl.isContextLost())) return false;
    try {
      const d = Math.min(v.dpr || 1, v.mode === 'sdf' ? 1 : 2);
      const bw = Math.max(1, Math.round(v.w * d)), bh = Math.max(1, Math.round(v.h * d));
      if (canvas.width !== bw || canvas.height !== bh) { canvas.width = bw; canvas.height = bh; }
      const V = L.e3dView(v.mode, v, v.t, v.w / Math.max(1, v.h), L);
      gl.viewport(0, 0, bw, bh);
      gl.clearColor(0.0784, 0.0745, 0.0706, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      let calls = 0;
      if (v.mode === 'sdf') {
        E.stepMs = 0;
        gl.disable(gl.DEPTH_TEST); gl.useProgram(progS); gl.bindVertexArray(null);
        gl.uniform2f(US.u_res, bw, bh); gl.uniform1f(US.u_t, v.t);
        gl.uniform3f(US.u_eye, V.eye[0], V.eye[1], V.eye[2]); gl.uniform3f(US.u_tgt, V.tgt[0], V.tgt[1] + 0.2, V.tgt[2]);
        gl.drawArrays(gl.TRIANGLES, 0, 3); calls++;
        gl.enable(gl.DEPTH_TEST);
        E.instances = 1; E.tris = 1;
      } else {
        const t0 = performance.now();
        L.fieldStep(field, v.mode, v.t, v.dt);
        E.stepMs = E.stepMs * 0.85 + (performance.now() - t0) * 0.15;
        gl.useProgram(progI);
        gl.bindBuffer(gl.ARRAY_BUFFER, instBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, field.inst);
        gl.bindBuffer(gl.ARRAY_BUFFER, hueBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, field.hue);
        gl.uniformMatrix4fv(U.u_vp, false, V.mvp); gl.uniform3f(U.u_eye, V.eye[0], V.eye[1], V.eye[2]);
        gl.uniform1f(U.u_fog, v.mode === 'cockpit' ? 0.006 : v.mode === 'galaxy' ? 0.0022 : 0.003);
        gl.bindVertexArray(vao);
        gl.drawElementsInstanced(gl.TRIANGLES, CFG.indicesPerInstance, gl.UNSIGNED_SHORT, 0, N); calls++;
        gl.bindVertexArray(null);
        E.instances = N; E.tris = N * CFG.trisPerInstance;
      }
      E.drawCalls = calls; E.frames++;
      return true;
    } catch (e) {
      E.errors++; E.reason = String((e && e.message) || e).slice(0, 200);
      return false;
    }
  };
  return E;
}

// everything the cosmic client inlines for the 3D section (pure math + the renderer), emitted as `var <name> = (...)`
export const E3D_LIB = { createField, fieldStep, mat4Persp, mat4LookAt, mat4Mul, projectPoint, e3dView, gl3dCreate };
