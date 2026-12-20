// cosmic /3d — zero-dependency WebGL2 3D engine served by the Worker.
// 50,000 lit instances (600,000 triangles) in ONE gl.drawElementsInstanced call over Float32Array SoA,
// a real-time raymarched SDF mode, a 3D-projected live native DOM card and an engine profiler HUD.
// createField / fieldStep / mat4Persp / mat4LookAt / mat4Mul / projectPoint are pure and are inlined into the page
// via Function.prototype.toString(); engine3dMain receives them explicitly (L) so bundler renames can't break it.
import { head, topNav, THEME_JS, NAME_SHIM, jsonScript } from './pages.js';

export const E3D_MODES = ['grid', 'terrain', 'galaxy', 'boids', 'cockpit', 'sdf'];
export const E3D_LABELS = { grid: '2D GRID', terrain: 'TERRAIN', galaxy: 'GALAXY', boids: 'BOIDS 3D', cockpit: 'COCKPIT', sdf: 'SDF RAYMARCH' };
export const E3D_CONFIG = { instances: 50000, trisPerInstance: 12, indicesPerInstance: 36, drawCalls: 1, modes: E3D_MODES, labels: E3D_LABELS, sparkline: 120 };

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

export const E3D_LIB = { createField, fieldStep, mat4Persp, mat4LookAt, mat4Mul, projectPoint };

// ---------- browser engine (serialized) ----------
export function engine3dMain(CFG, L) {
  const { createField, fieldStep, mat4Persp, mat4LookAt, mat4Mul, projectPoint } = L;
  const $ = (id) => document.getElementById(id);
  const stage = $('stage3d'), canvas = $('gl3d'), card = $('card3d'), cardIn = $('card3d-in'), cardEcho = $('card3d-echo');
  const hud = { dc: $('hud-dc'), inst: $('hud-inst'), tris: $('hud-tris'), step: $('hud-step'), fps: $('hud-fps'), mode: $('hud-mode'), gpu: $('hud-gpu') };
  const spark = $('hud-spark'), sctx = spark && spark.getContext ? spark.getContext('2d') : null;
  const statusEl = $('status3d'), orbitBtn = $('orbit3d');
  const N = CFG.instances, MODES = CFG.modes, LABELS = CFG.labels;
  const fmt = (v) => Math.round(v).toLocaleString('en-US');
  const ST = { mode: 'grid', orbit: false, dragging: false, supported: false, reason: '', t: 0, fps: 0, frameMs: 0, stepMs: 0, drawCalls: 0, instances: 0, tris: 0, frames: 0, errors: 0, cardText: cardIn ? cardIn.value : '' };
  const CAM = { yaw: 0.7, pitch: 0.55, dist: 170, tgt: [0, 0, 0] };
  const DEF = { grid: [0.7, 0.62, 175], terrain: [0.9, 0.5, 160], galaxy: [0.4, 0.75, 200], boids: [0.6, 0.35, 150], cockpit: [0, 0, 0], sdf: [0.8, 0.32, 4.6] };
  const ring = new Float32Array(CFG.sparkline); let ringI = 0;
  let gl = null, field = null, progI = null, progS = null, vao = null, instBuf = null, hueBuf = null, U = {}, US = {}, gpuName = '';
  let mvp = new Float32Array(16), eye = [0, 0, 0];

  function setStatus(s) { if (statusEl) statusEl.textContent = s; }
  function fallback(reason) {
    ST.supported = false; ST.reason = reason;
    if (canvas) canvas.style.display = 'none';
    if (card) card.style.display = 'none';
    const box = $('fallback3d');
    if (box) { box.hidden = false; const r = $('fallback3d-reason'); if (r) r.textContent = reason; }
    setStatus('WebGL2 unavailable · ' + reason);
  }

  function compile(type, src) {
    const sh = gl.createShader(type); gl.shaderSource(sh, src); gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error('shader: ' + gl.getShaderInfoLog(sh));
    return sh;
  }
  function program(vs, fs) {
    const p = gl.createProgram();
    gl.attachShader(p, compile(gl.VERTEX_SHADER, vs)); gl.attachShader(p, compile(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('link: ' + gl.getProgramInfoLog(p));
    return p;
  }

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

  function cube() {
    // 6 faces × 4 verts (pos + normal), 12 triangles, 36 indices
    const P = [], I = [];
    const F = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
    for (const nrm of F) {
      const a = nrm.findIndex((v) => v !== 0), b = (a + 1) % 3, c = (a + 2) % 3, base = P.length / 6;
      for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const p = [0, 0, 0]; p[a] = nrm[a]; p[b] = u; p[c] = v * nrm[a];
        P.push(p[0], p[1], p[2], nrm[0], nrm[1], nrm[2]);
      }
      I.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
    return { v: new Float32Array(P), i: new Uint16Array(I) };
  }

  function initGL() {
    if (!canvas || !canvas.getContext) return fallback('no canvas element');
    try { gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' }); } catch (e) { gl = null; }
    if (!gl) return fallback('this browser / headless software mode did not provide a WebGL2 context');
    try {
      progI = program(VS_I, FS_I); progS = program(VS_S, FS_S);
      for (const n of ['u_vp', 'u_eye', 'u_fog']) U[n] = gl.getUniformLocation(progI, n);
      for (const n of ['u_res', 'u_t', 'u_eye', 'u_tgt']) US[n] = gl.getUniformLocation(progS, n);
      const geo = cube();
      vao = gl.createVertexArray(); gl.bindVertexArray(vao);
      const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, geo.v, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
      gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
      const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, geo.i, gl.STATIC_DRAW);
      field = createField(N);
      instBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, instBuf); gl.bufferData(gl.ARRAY_BUFFER, field.inst.byteLength, gl.DYNAMIC_DRAW);
      gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 0, 0); gl.vertexAttribDivisor(2, 1);
      hueBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, hueBuf); gl.bufferData(gl.ARRAY_BUFFER, field.hue.byteLength, gl.DYNAMIC_DRAW);
      gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 1, gl.FLOAT, false, 0, 0); gl.vertexAttribDivisor(3, 1);
      gl.bindVertexArray(null);
      gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE);
      try { const ext = gl.getExtension('WEBGL_debug_renderer_info'); gpuName = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : String(gl.getParameter(gl.RENDERER)); } catch (e) { gpuName = 'webgl2'; }
      ST.supported = true;
      canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); ST.supported = false; fallback('WebGL2 context lost'); });
    } catch (e) {
      gl = null; fallback(String(e && e.message || e).slice(0, 200));
    }
  }

  let W = 1, H = 1, dprUsed = 1;
  function resize() {
    if (!canvas || !stage) return;
    const r = stage.getBoundingClientRect();
    W = Math.max(1, r.width); H = Math.max(1, r.height);
    const cap = ST.mode === 'sdf' ? 1 : 2;
    dprUsed = Math.min(window.devicePixelRatio || 1, cap);
    const bw = Math.round(W * dprUsed), bh = Math.round(H * dprUsed);
    if (canvas.width !== bw || canvas.height !== bh) { canvas.width = bw; canvas.height = bh; }
  }

  function setMode(m) {
    if (!MODES.includes(m)) return { ok: false, error: 'unknown mode', modes: MODES };
    ST.mode = m; const d = DEF[m]; CAM.yaw = d[0]; CAM.pitch = d[1]; CAM.dist = d[2];
    for (const b of document.querySelectorAll('[data-mode3d]')) b.setAttribute('aria-pressed', String(b.getAttribute('data-mode3d') === m));
    if (hud.mode) hud.mode.textContent = LABELS[m];
    resize();
    setStatus(LABELS[m] + (ST.supported ? '' : ' · (no WebGL2)'));
    return { ok: ST.supported, mode: m };
  }
  function orbit(on) {
    ST.orbit = on == null ? !ST.orbit : !!on;
    if (orbitBtn) orbitBtn.setAttribute('aria-pressed', String(ST.orbit));
    return ST.orbit;
  }

  // ---- input: orbit drag / wheel zoom / pinch; native card goes pointer-events:none while orbiting ----
  const ptrs = new Map(); let pinch0 = 0;
  function dragStart(e) {
    ptrs.set(e.pointerId, [e.clientX, e.clientY]);
    ST.dragging = true; if (card) card.style.pointerEvents = 'none';
    try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
    if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch0 = Math.hypot(a[0] - b[0], a[1] - b[1]); }
  }
  function dragMove(e) {
    if (!ptrs.has(e.pointerId)) return;
    const prev = ptrs.get(e.pointerId); const dx = e.clientX - prev[0], dy = e.clientY - prev[1];
    ptrs.set(e.pointerId, [e.clientX, e.clientY]);
    if (ptrs.size === 2) {
      const [a, b] = [...ptrs.values()]; const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (pinch0 > 0) CAM.dist = Math.max(DEF[ST.mode][2] * 0.25, Math.min(DEF[ST.mode][2] * 3, CAM.dist * pinch0 / d)); pinch0 = d;
    } else { CAM.yaw -= dx * 0.006; CAM.pitch = Math.max(-1.45, Math.min(1.45, CAM.pitch + dy * 0.006)); }
    e.preventDefault();
  }
  function dragEnd(e) {
    ptrs.delete(e.pointerId);
    if (ptrs.size === 0) { ST.dragging = false; if (card) card.style.pointerEvents = 'auto'; }
  }
  if (canvas) {
    canvas.addEventListener('pointerdown', dragStart);
    canvas.addEventListener('pointermove', dragMove);
    canvas.addEventListener('pointerup', dragEnd);
    canvas.addEventListener('pointercancel', dragEnd);
    canvas.addEventListener('wheel', (e) => {
      // embedded (CFG.wheel === 'modifier'): plain wheel scrolls the page; ctrl/⌘ + wheel or trackpad pinch zooms
      if (CFG.wheel === 'modifier' && !(e.ctrlKey || e.metaKey)) return;
      e.preventDefault(); const base = DEF[ST.mode][2] || 1;
      CAM.dist = Math.max(base * 0.25, Math.min(base * 3, CAM.dist * Math.exp(e.deltaY * 0.001)));
      ST.dragging = true; if (card) card.style.pointerEvents = 'none';
      clearTimeout(dragEnd.t); dragEnd.t = setTimeout(() => { if (!ptrs.size) { ST.dragging = false; if (card) card.style.pointerEvents = 'auto'; } }, 160);
    }, { passive: false });
  }
  for (const b of document.querySelectorAll('[data-mode3d]')) b.addEventListener('click', () => setMode(b.getAttribute('data-mode3d')));
  if (orbitBtn) orbitBtn.addEventListener('click', () => orbit());
  if (cardIn) cardIn.addEventListener('input', () => { ST.cardText = cardIn.value; if (cardEcho) cardEcho.textContent = cardIn.value.length + ' chars · native <input>'; });
  addEventListener('keydown', (e) => {
    if (!RUN.on || (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName || ''))) return;
    const k = Number(e.key); if (k >= 1 && k <= MODES.length) setMode(MODES[k - 1]);
    if (e.key === 'o' || e.key === 'O') orbit();
  });
  addEventListener('resize', resize);

  // ---- camera + DOM card projection ----
  function camera() {
    const aspect = W / H;
    let view, proj;
    if (ST.mode === 'cockpit') {
      eye = [Math.sin(ST.t * 0.4) * 3 + CAM.yaw * -8, Math.cos(ST.t * 0.3) * 2 + CAM.pitch * 8, 8];
      const roll = Math.sin(ST.t * 0.25) * 0.15 - CAM.yaw * 0.2;
      view = mat4LookAt(eye, [eye[0] * 0.5, eye[1] * 0.5, -60], [Math.sin(roll), Math.cos(roll), 0]);
      proj = mat4Persp(1.2, aspect, 0.5, 600);
    } else {
      const cp = Math.cos(CAM.pitch);
      eye = [CAM.tgt[0] + Math.sin(CAM.yaw) * cp * CAM.dist, CAM.tgt[1] + Math.sin(CAM.pitch) * CAM.dist, CAM.tgt[2] + Math.cos(CAM.yaw) * cp * CAM.dist];
      view = mat4LookAt(eye, CAM.tgt, [0, 1, 0]);
      proj = ST.mode === 'sdf' ? mat4Persp(2 * Math.atan(1 / 1.6), aspect, 0.05, 100) : mat4Persp(0.9, aspect, 0.5, 2000);
    }
    mvp = mat4Mul(proj, view);
    return proj;
  }
  const CARD_ANCHOR = { grid: [0, 16, 0], terrain: [0, 26, 0], galaxy: [0, 22, 0], boids: [0, 30, 0], cockpit: [0, 0, -70], sdf: [0, 1.75, 0] };
  const CARD_WORLD_H = { grid: 34, terrain: 34, galaxy: 38, boids: 34, cockpit: 30, sdf: 0.9 };
  function placeCard(proj) {
    if (!card) return;
    const pr = projectPoint(mvp, CARD_ANCHOR[ST.mode], W, H);
    if (!pr.visible) { card.style.visibility = 'hidden'; return; }
    const pxPerUnit = (H / 2) * proj[5] / pr.w;
    const sc = Math.max(0.35, Math.min(1.35, (CARD_WORLD_H[ST.mode] * pxPerUnit) / 150));
    card.style.visibility = 'visible';
    card.style.transform = 'translate3d(' + (pr.x - 130 * sc).toFixed(1) + 'px,' + (pr.y - 150 * sc).toFixed(1) + 'px,0) scale(' + sc.toFixed(3) + ')';
    card.style.zIndex = String(2);
  }

  // ---- profiler HUD ----
  let hudT = 0;
  function drawHud(now) {
    if (now - hudT < 200) return; hudT = now;
    if (hud.dc) hud.dc.textContent = String(ST.drawCalls);
    if (hud.inst) hud.inst.textContent = fmt(ST.instances);
    if (hud.tris) hud.tris.textContent = fmt(ST.tris);
    if (hud.step) hud.step.textContent = ST.stepMs.toFixed(2);
    if (hud.fps) hud.fps.textContent = ST.fps.toFixed(0);
    if (hud.gpu && gpuName) hud.gpu.textContent = gpuName.slice(0, 48);
    if (!sctx) return;
    const w = spark.width, h = spark.height, n = ring.length;
    sctx.clearRect(0, 0, w, h);
    sctx.strokeStyle = 'rgba(162,157,151,0.35)'; sctx.lineWidth = 1;
    const y16 = h - (16.67 / 40) * h; sctx.beginPath(); sctx.moveTo(0, y16); sctx.lineTo(w, y16); sctx.stroke();
    sctx.strokeStyle = '#f38020'; sctx.lineWidth = 1.5; sctx.beginPath();
    for (let k = 0; k < n; k++) {
      const v = ring[(ringI + k) % n]; const px = (k / (n - 1)) * w, py = h - Math.min(1, v / 40) * h;
      if (k) sctx.lineTo(px, py); else sctx.moveTo(px, py);
    }
    sctx.stroke();
  }

  // ---- frame loop ----
  let last = 0, fpsAcc = 0, fpsN = 0, fpsT = 0;
  // rAF only spins while the stage is on screen (CFG.gate + IntersectionObserver); setActive(false) parks the loop.
  const RUN = { on: true, raf: 0 };
  function setActive(on) { RUN.on = !!on; if (RUN.on && !RUN.raf) RUN.raf = requestAnimationFrame(frame); return RUN.on; }
  function frame(now) {
    RUN.raf = 0;
    if (!RUN.on) { last = 0; return; }
    RUN.raf = requestAnimationFrame(frame);
    try {
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
      const fm = last ? now - last : 16.67; last = now;
      ring[ringI] = fm; ringI = (ringI + 1) % ring.length; ST.frameMs = fm;
      fpsAcc += fm; fpsN++; if (now - fpsT > 500) { ST.fps = fpsN * 1000 / fpsAcc; fpsAcc = 0; fpsN = 0; fpsT = now; }
      ST.t += dt; ST.frames++;
      if (ST.orbit && !ST.dragging) CAM.yaw += dt * 0.35;
      if (!gl || !ST.supported) return;
      resize();
      const proj = camera();
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0.0784, 0.0745, 0.0706, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      let calls = 0;
      if (ST.mode === 'sdf') {
        ST.stepMs = 0;
        gl.disable(gl.DEPTH_TEST); gl.useProgram(progS); gl.bindVertexArray(null);
        gl.uniform2f(US.u_res, canvas.width, canvas.height); gl.uniform1f(US.u_t, ST.t);
        gl.uniform3f(US.u_eye, eye[0], eye[1], eye[2]); gl.uniform3f(US.u_tgt, CAM.tgt[0], CAM.tgt[1] + 0.2, CAM.tgt[2]);
        gl.drawArrays(gl.TRIANGLES, 0, 3); calls++;
        gl.enable(gl.DEPTH_TEST);
        ST.instances = 1; ST.tris = 1;
      } else {
        const t0 = performance.now();
        fieldStep(field, ST.mode, ST.t, dt);
        ST.stepMs = ST.stepMs * 0.85 + (performance.now() - t0) * 0.15;
        gl.useProgram(progI);
        gl.bindBuffer(gl.ARRAY_BUFFER, instBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, field.inst);
        gl.bindBuffer(gl.ARRAY_BUFFER, hueBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, field.hue);
        gl.uniformMatrix4fv(U.u_vp, false, mvp); gl.uniform3f(U.u_eye, eye[0], eye[1], eye[2]);
        gl.uniform1f(U.u_fog, ST.mode === 'cockpit' ? 0.006 : ST.mode === 'galaxy' ? 0.0022 : 0.003);
        gl.bindVertexArray(vao);
        gl.drawElementsInstanced(gl.TRIANGLES, CFG.indicesPerInstance, gl.UNSIGNED_SHORT, 0, N); calls++;
        gl.bindVertexArray(null);
        ST.instances = N; ST.tris = N * CFG.trisPerInstance;
      }
      ST.drawCalls = calls;
      placeCard(proj);
      drawHud(now);
    } catch (e) {
      ST.errors++; if (ST.errors === 1) setStatus('render error · ' + String(e && e.message || e).slice(0, 120));
    }
  }

  window.__cosmic3d = {
    version: CFG.version,
    modes: MODES.slice(), labels: Object.assign({}, LABELS),
    get supported() { return ST.supported; },
    get mode() { return ST.mode; },
    setMode, orbit, setActive,
    get running() { return RUN.on; },
    camera(o) { if (o) { if (typeof o.yaw === 'number') CAM.yaw = o.yaw; if (typeof o.pitch === 'number') CAM.pitch = Math.max(-1.45, Math.min(1.45, o.pitch)); if (typeof o.dist === 'number') CAM.dist = o.dist; } return { yaw: CAM.yaw, pitch: CAM.pitch, dist: CAM.dist, eye: eye.slice() }; },
    setCardText(s) { if (cardIn) { cardIn.value = String(s); cardIn.dispatchEvent(new Event('input')); } return ST.cardText; },
    stats() { return { supported: ST.supported, reason: ST.reason, mode: ST.mode, label: LABELS[ST.mode], drawCalls: ST.drawCalls, instances: ST.instances, tris: ST.tris, stepMs: +ST.stepMs.toFixed(3), fps: +ST.fps.toFixed(1), frameMs: +ST.frameMs.toFixed(2), frames: ST.frames, orbit: ST.orbit, gpu: gpuName, errors: ST.errors, running: RUN.on }; },
    get state() { return { mode: ST.mode, orbit: ST.orbit, dragging: ST.dragging, cardText: ST.cardText, cardPointerEvents: card ? card.style.pointerEvents || 'auto' : null, supported: ST.supported }; },
  };

  initGL();
  const qm = (location.search.match(/[?&]mode=([a-z]+)/) || [])[1];
  setMode(MODES.includes(qm) ? qm : 'grid');
  if (/[?&]orbit=1/.test(location.search)) orbit(true);
  setActive(true);
  if (CFG.gate && typeof IntersectionObserver === 'function' && $(CFG.gate)) new IntersectionObserver((es) => setActive(es[es.length - 1].isIntersecting), { rootMargin: '200px 0px' }).observe($(CFG.gate));
  return window.__cosmic3d;
}

export const E3D_CSS = `[hidden]{display:none!important}
#stage3d{position:relative;width:100%;height:min(72vh,720px);min-height:360px;background:#141312;border:1px solid var(--line);border-radius:14px;overflow:hidden;margin:18px 0;touch-action:none;contain:strict}
#gl3d{display:block;width:100%;height:100%;cursor:grab}
#gl3d:active{cursor:grabbing}
#card3d{position:absolute;left:0;top:0;width:260px;transform-origin:0 0;will-change:transform;background:rgba(27,26,24,0.92);border:1px solid #3a3633;border-radius:12px;padding:12px 14px;color:#faf9f7;box-shadow:0 0 0 1px rgba(243,128,32,0.25),0 12px 40px rgba(0,0,0,0.45);visibility:hidden}
#card3d .k{margin:0 0 6px;font-size:10px}
#card3d label{display:block;font-size:12px;color:#a29d97;margin:0 0 6px}
#card3d input{width:100%;font:500 16px/1.2 "Google Sans Flex",system-ui,sans-serif;background:#141312;color:#faf9f7;border:1px solid #3a3633;border-radius:8px;padding:9px 10px;outline:none}
#card3d input:focus{border-color:#f38020;box-shadow:0 0 0 3px rgba(243,128,32,0.2)}
#card3d-echo{font:400 11px/1.4 "Google Sans Code",ui-monospace,monospace;color:#a29d97;margin-top:6px}
#hud3d{position:absolute;top:12px;left:12px;z-index:3;pointer-events:none;background:rgba(20,19,18,0.82);border:1px solid #2c2a27;border-radius:10px;padding:10px 12px;font:500 11px/1.5 "Google Sans Code",ui-monospace,Menlo,monospace;letter-spacing:.06em;color:#a29d97;min-width:200px}
#hud3d b{color:#faf9f7;font-weight:500;float:right;margin-left:14px}
#hud3d .t{color:#f38020;letter-spacing:.12em;margin-bottom:4px}
#hud3d canvas{display:block;margin-top:6px;width:200px;height:36px}
#hud-gpu{display:block;font-size:9px;color:#6b655f;margin-top:4px;max-width:200px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
#fallback3d[hidden]{display:none}
#fallback3d{position:absolute;inset:0;display:grid;place-items:center;text-align:center;padding:24px;color:#a29d97;font:500 13px/1.6 "Google Sans Code",ui-monospace,monospace}
#fallback3d b{color:#f38020;display:block;font-size:14px;letter-spacing:.1em;margin-bottom:8px}
.modes3d{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.modes3d button{font:500 12px/1 "Google Sans Code",ui-monospace,Menlo,monospace;letter-spacing:.1em;background:none;color:var(--mut);border:1px solid var(--line);border-radius:999px;padding:10px 14px;cursor:pointer;min-height:38px}
.modes3d button[aria-pressed=true]{color:#141312;background:var(--brand);border-color:var(--brand)}
.modes3d button.agent{margin-left:auto;color:var(--fg)}
.modes3d button.agent[aria-pressed=true]{color:#141312}
#status3d{font:500 12px/1.4 "Google Sans Code",ui-monospace,monospace;color:var(--mut);letter-spacing:.04em}
.grid2{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin:24px 0}
@media (max-width:720px){.grid2{grid-template-columns:1fr}#hud3d{min-width:0;font-size:10px}#hud3d canvas{width:140px}.modes3d button.agent{margin-left:0}}
.grid2 h3{margin:0 0 6px;font-size:15px}.grid2 p{margin:0;color:var(--mut);font-size:14px}`;

// modes toolbar + stage (canvas, HUD, projected DOM card, fallback) + explainer cards — shared by /3d and the homepage
export function e3dBody() {
  const C = E3D_CONFIG;
  const n = C.instances.toLocaleString('en-US');
  return `<div class="modes3d" role="toolbar" aria-label="Engine mode">
${C.modes.map((m, i) => `<button type="button" data-mode3d="${m}" aria-pressed="${i === 0}" title="key ${i + 1}">${C.labels[m]}</button>`).join('\n')}
<button type="button" class="agent" id="orbit3d" aria-pressed="false" title="key O">AGENT ORBIT</button>
</div>
<div id="stage3d">
<canvas id="gl3d" aria-label="WebGL2 3D engine viewport" role="img"></canvas>
<div id="hud3d" aria-live="off"><div class="t">ENGINE PROFILER · <span id="hud-mode">2D GRID</span></div>
<div>DRAW CALLS <b id="hud-dc">0</b></div><div>INSTANCES <b id="hud-inst">0</b></div><div>TRIS <b id="hud-tris">0</b></div><div>STEP ms <b id="hud-step">0.00</b></div><div>FPS <b id="hud-fps">0</b></div>
<canvas id="hud-spark" width="400" height="72" aria-label="frame-time sparkline (40 ms full scale, line at 16.67 ms)"></canvas><span id="hud-gpu"></span></div>
<div id="card3d"><p class="k">LIVE DOM · MVP → translate3d</p><label for="card3d-in">This is a native, editable &lt;input&gt;:</label><input id="card3d-in" type="text" value="cosmic in 3D" autocomplete="off" spellcheck="false"><div id="card3d-echo">12 chars · native &lt;input&gt;</div></div>
<div id="fallback3d" hidden><div><b>WEBGL2 UNAVAILABLE</b><span id="fallback3d-reason">no WebGL2 context</span><br>The engine needs WebGL2. Try a GPU-enabled browser; the API at <code>window.__cosmic3d</code> still answers.</div></div>
</div>
<p id="status3d" role="status" aria-live="polite">booting…</p>
<div class="grid2">
<div class="card"><h3>1 draw call, ${n} instances</h3><p>Each instance is 4 floats (xyz + scale) plus a hue, simulated on the CPU in flat <code>Float32Array</code> SoA (x / y / z / vx / vy / vz / s) and uploaded with one <code>bufferSubData</code> per frame. Modes: 2D GRID, TERRAIN, GALAXY, BOIDS 3D, COCKPIT — every transition is a spring morph.</p></div>
<div class="card"><h3>SDF raymarch</h3><p>A fullscreen-triangle fragment shader marches a hollowed rounded box, two orbiting spheres and a spinning torus blended with polynomial <code>smin</code>, with soft penumbra shadows, cheap AO and <code>#f38020</code> Fresnel rim light.</p></div>
<div class="card"><h3>Projected native DOM</h3><p>The card is a real <code>&lt;div&gt;</code> with an <code>&lt;input&gt;</code>. Its world anchor goes through MVP → NDC → CSS pixels, then <code>translate3d + scale</code> by depth. While you orbit it switches to <code>pointer-events: none</code> so drags never get stolen.</p></div>
<div class="card"><h3>Agent API</h3><p><code>window.__cosmic3d.setMode('galaxy')</code>, <code>.orbit(true)</code>, <code>.camera({ yaw, pitch, dist })</code>, <code>.setCardText(s)</code>, <code>.stats()</code> → draw calls, instances, tris, step ms, FPS. Query: <code>?mode=sdf&amp;orbit=1</code>. Keys 1–6 and O.</p></div>
</div>`;
}

export function render3d() {
  const C = E3D_CONFIG;
  const n = C.instances.toLocaleString('en-US'), tris = (C.instances * C.trisPerInstance).toLocaleString('en-US');
  return `${head('cosmic 3D — 50,000 WebGL2 instances in 1 draw call, raymarched SDF, projected DOM', 'A zero-dependency WebGL2 3D engine: ' + n + ' lit instances (' + tris + ' triangles) in one drawElementsInstanced call from Float32Array SoA, a real-time raymarched SDF mode, a 3D-projected live native DOM card and an engine profiler HUD.', '/3d', E3D_CSS)}
<body>
<div class="wrap">
${topNav('/3d')}
<p class="k">3D · ZERO-DEP WEBGL2 · 1 DRAW CALL</p>
<h1>${n} instances. One draw call.</h1>
<p class="lede">${n} lit cubes (${tris} triangles) stream from flat <code>Float32Array</code> SoA buffers into a single <code>gl.drawElementsInstanced</code> call. Switch to a real-time raymarched SDF with <code>smin</code> CSG, soft penumbra shadows and ember Fresnel rims. The card floating in the scene is a real DOM node — type in it — projected with the same MVP matrix. Drag to orbit, scroll or pinch to zoom.</p>
${e3dBody()}
<footer><a href="/">← cosmic</a> · customer0 · MIT · <a href="https://github.com/acoyfellow/cosmic/blob/main/src/engine3d.js">src/engine3d.js</a></footer>
</div>
<script>${THEME_JS}</script>
<script>${NAME_SHIM}
${Object.entries(E3D_LIB).map(([k, f]) => 'var ' + k + ' = (' + f.toString() + ');').join('\n\n')}
(${engine3dMain.toString()})(${jsonScript(Object.assign({ version: '0.1.0' }, C))}, { ${Object.keys(E3D_LIB).map((k) => k + ': ' + k).join(', ')} });</script>
</body>
</html>`;
}
