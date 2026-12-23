export function renderFourDPage() {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>COSM 4D — Hypercube, Clifford Torus & Hopf Fibration in Raw WebGL2</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Google+Sans+Code:wght@400;500&family=Google+Sans+Flex:wght@400;500;600;700&display=swap" rel="stylesheet">
<style>
:root{--bg:#141312;--card:rgba(24,23,21,.84);--fg:#faf9f7;--mut:#a29d97;--line:rgba(255,244,230,.11);--brand:#f38020;--gold:#e8b959}
*{box-sizing:border-box}
html,body{margin:0;height:100%;background:var(--bg);color:var(--fg);font-family:'Google Sans Flex',system-ui,sans-serif;overflow:hidden;-webkit-font-smoothing:antialiased}
canvas{position:fixed;inset:0;width:100vw;height:100vh;display:block;cursor:grab}
canvas:active{cursor:grabbing}
.top{position:fixed;top:14px;left:16px;right:16px;display:flex;align-items:center;justify-content:space-between;gap:10px;pointer-events:none;z-index:10}
.pill{display:flex;align-items:center;gap:10px;pointer-events:auto;background:var(--card);backdrop-filter:blur(16px);border:1px solid var(--line);border-radius:999px;padding:7px 14px}
.dot{width:8px;height:8px;border-radius:50%;background:var(--brand);box-shadow:0 0 12px var(--brand)}
.pill strong{font-size:14px;letter-spacing:-.01em}
.pill span{font-size:11px;color:var(--mut);font-family:'Google Sans Code',monospace}
.hud{position:fixed;top:60px;right:12px;left:auto;width:min(320px,calc(100vw - 24px));max-height:calc(100vh - 108px);overflow-y:auto;overflow-x:hidden;background:var(--card);backdrop-filter:blur(18px);border:1px solid var(--line);border-radius:16px;padding:14px;display:grid;grid-template-columns:minmax(0,1fr);gap:11px;z-index:10;transition:opacity .2s,transform .2s}
.hud>*{min-width:0;max-width:100%}
.hud.hidden{opacity:0;transform:translateY(-8px);pointer-events:none}
.seg{display:grid;grid-template-columns:repeat(3,1fr);gap:4px;background:rgba(0,0,0,.38);padding:3px;border-radius:10px;border:1px solid var(--line)}
button{font:inherit;color:var(--fg);background:var(--card);border:1px solid var(--line);border-radius:9px;padding:7px 11px;font-size:12px;cursor:pointer}
button:hover{border-color:rgba(243,128,32,.6)}
.seg button{background:transparent;border:0;color:var(--mut);padding:6px 4px;border-radius:7px;font-weight:500}
.seg button.on{background:var(--brand);color:#141312;font-weight:600}
label.fld{display:grid;gap:4px;font-size:11.5px;color:var(--mut)}
label.fld .r{display:flex;justify-content:space-between;font-family:'Google Sans Code',monospace}
label.fld .r b{color:var(--gold);font-weight:500}
input[type=range]{width:100%;accent-color:var(--brand);cursor:pointer}
pre.cosm{margin:0;max-width:100%;background:rgba(0,0,0,.42);border:1px solid var(--line);border-radius:10px;padding:9px 10px;font-family:'Google Sans Code',monospace;font-size:10.5px;line-height:1.45;color:#e7dfd5;white-space:pre-wrap;word-break:break-word;overflow-x:auto}
@media (max-width:600px){.pill span{display:none}.top{top:10px;left:10px;right:10px}.hud{left:12px;right:12px;width:auto}.stats{bottom:10px;left:10px;right:10px;justify-content:space-between;font-size:10.5px;padding:5px 11px}}
.stats{position:fixed;bottom:16px;left:16px;background:var(--card);backdrop-filter:blur(14px);border:1px solid var(--line);border-radius:999px;padding:6px 14px;font-family:'Google Sans Code',monospace;font-size:11.5px;color:var(--gold);z-index:10;display:flex;gap:12px}
.stats span.m{color:var(--mut)}
</style>
</head>
<body>
<canvas id="gl"></canvas>

<header class="top">
  <div class="pill">
    <i class="dot"></i>
    <strong>COSM 4D</strong>
    <span>ℝ⁴ → S³ → ℝ³ · raw WebGL2 · 0 deps</span>
  </div>
  <div style="display:flex;gap:8px;pointer-events:auto">
    <button id="btn-auto" type="button">Auto 4D: On</button>
    <button id="btn-hud" type="button">Controls</button>
  </div>
</header>

<div class="stats">
  <span id="st-mode">Tesseract (8-cell)</span>
  <span class="m" id="st-fps">60 FPS</span>
  <span class="m" id="st-pts">32 edges · 24,000 pts</span>
</div>

<aside class="hud" id="hud">
  <div>
    <div style="font-size:10.5px;color:var(--mut);margin-bottom:6px;font-family:'Google Sans Code',monospace">4D MANIFOLD</div>
    <div class="seg" id="seg-mode">
      <button type="button" data-m="0" class="on">Tesseract</button>
      <button type="button" data-m="1">Clifford S³</button>
      <button type="button" data-m="2">Hopf Fiber</button>
    </div>
  </div>

  <label class="fld">
    <span class="r"><span>XW rotation (4th dim)</span><b id="v-xw">0.65 rad/s</b></span>
    <input id="in-xw" type="range" min="-2" max="2" step="0.05" value="0.65">
  </label>
  <label class="fld">
    <span class="r"><span>YW rotation (4th dim)</span><b id="v-yw">0.35 rad/s</b></span>
    <input id="in-yw" type="range" min="-2" max="2" step="0.05" value="0.35">
  </label>
  <label class="fld">
    <span class="r"><span>ZW rotation (4th dim)</span><b id="v-zw">0.20 rad/s</b></span>
    <input id="in-zw" type="range" min="-2" max="2" step="0.05" value="0.20">
  </label>
  <label class="fld">
    <span class="r"><span>4D camera distance (W)</span><b id="v-w">2.35</b></span>
    <input id="in-w" type="range" min="1.45" max="4.0" step="0.05" value="2.35">
  </label>
  <label class="fld">
    <span class="r"><span>Hyperplane slice (w₀)</span><b id="v-slice">0.00</b></span>
    <input id="in-slice" type="range" min="-1.0" max="1.0" step="0.02" value="0.00">
  </label>

  <div>
    <div style="font-size:10.5px;color:var(--mut);margin-bottom:5px;font-family:'Google Sans Code',monospace">COSM WIRE SPEC (LIVE)</div>
    <pre class="cosm" id="cosm-out"></pre>
  </div>
</aside>

<script>
const cv = document.getElementById('gl');
const gl = cv.getContext('webgl2', { antialias: true, alpha: false });

const VS = \`#version 300 es
precision highp float;
layout(location=0) in vec4 aPos4;
layout(location=1) in float aKind;
uniform mat4 uRot4A, uRot4B;
uniform vec2 uOrbit;
uniform float uWDist, uSlice, uAspect, uPtSize;
out float vW, vSliceGlow, vKind;

vec4 rot4(vec4 p, float xy, float xz, float yz, float xw, float yw, float zw) {
  float c, s;
  // XW
  c = cos(xw); s = sin(xw); p = vec4(c*p.x - s*p.w, p.y, p.z, s*p.x + c*p.w);
  // YW
  c = cos(yw); s = sin(yw); p = vec4(p.x, c*p.y - s*p.w, p.z, s*p.y + c*p.w);
  // ZW
  c = cos(zw); s = sin(zw); p = vec4(p.x, p.y, c*p.z - s*p.w, s*p.z + c*p.w);
  // XY
  c = cos(xy); s = sin(xy); p = vec4(c*p.x - s*p.y, s*p.x + c*p.y, p.z, p.w);
  // XZ
  c = cos(xz); s = sin(xz); p = vec4(c*p.x - s*p.z, p.y, s*p.x + c*p.z, p.w);
  // YZ
  c = cos(yz); s = sin(yz); p = vec4(p.x, c*p.y - s*p.z, s*p.y + c*p.z, p.w);
  return p;
}

uniform vec3 uAng3;
uniform vec3 uAng4;

void main() {
  vec4 p = rot4(aPos4, uAng3.x, uAng3.y + uOrbit.x, uAng3.z + uOrbit.y, uAng4.x, uAng4.y, uAng4.z);
  vW = p.w;
  vSliceGlow = exp(-pow((p.w - uSlice) * 3.8, 2.0));
  vKind = aKind;

  // Stereographic projection R^4 -> R^3
  float wScale = 1.0 / max(0.35, uWDist - p.w);
  vec3 p3 = p.xyz * wScale;

  // Perspective projection R^3 -> clip space
  float zDist = 4.2;
  float z = p3.z + zDist;
  float fov = 1.65;
  gl_Position = vec4((p3.x * fov) / uAspect, p3.y * fov, (z - 0.1) / 20.0, z);
  gl_PointSize = clamp(uPtSize * wScale * (3.2 / max(0.6, z)) * (1.0 + 0.9 * vSliceGlow), 1.2, 11.0);
}\`;

const FS = \`#version 300 es
precision highp float;
in float vW, vSliceGlow, vKind;
out vec4 o;
void main() {
  float alpha = 0.88;
  if (vKind > 0.5) {
    vec2 d = gl_PointCoord - 0.5;
    float r2 = dot(d, d);
    if (r2 > 0.25) discard;
    alpha = exp(-r2 * 10.0) * (0.45 + 0.55 * vSliceGlow);
  }
  // Color encodes 4th dimension W: deep burnt amber (-W) -> safety orange (0) -> gold (+W) -> white-gold on slice w0
  float t = clamp(vW * 0.55 + 0.5, 0.0, 1.0);
  vec3 cLow = vec3(0.45, 0.16, 0.06);
  vec3 cMid = vec3(0.95, 0.50, 0.12);
  vec3 cHi  = vec3(0.91, 0.73, 0.35);
  vec3 col = t < 0.5 ? mix(cLow, cMid, t * 2.0) : mix(cMid, cHi, (t - 0.5) * 2.0);
  col = mix(col, vec3(1.0, 0.95, 0.82), vSliceGlow * 0.65);
  o = vec4(col, alpha);
}\`;

function compile(type, src) {
  const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
  return s;
}
const prog = gl.createProgram();
gl.attachShader(prog, compile(gl.VERTEX_SHADER, VS));
gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FS));
gl.linkProgram(prog);
gl.useProgram(prog);

// Build 3 true 4D manifolds
function buildTesseract() {
  // 16 vertices (+/-1, +/-1, +/-1, +/-1) + 32 edges + nested inner 4D cube (32 edges) + 24,000 volumetric 4D edge/face dust
  const edges = [];
  const pts = [];
  for (const sc of [1.0, 0.52]) {
    const verts = [];
    for (let i = 0; i < 16; i++) {
      verts.push([
        (i & 1 ? 1 : -1) * sc,
        (i & 2 ? 1 : -1) * sc,
        (i & 4 ? 1 : -1) * sc,
        (i & 8 ? 1 : -1) * sc,
      ]);
    }
    for (let i = 0; i < 16; i++) {
      for (let b = 0; b < 4; b++) {
        const j = i ^ (1 << b);
        if (j > i) {
          edges.push(...verts[i], 0, ...verts[j], 0);
          // Populate glowing dust along each 4D edge
          for (let k = 0; k < 220; k++) {
            const u = k / 219;
            pts.push(
              verts[i][0] + (verts[j][0] - verts[i][0]) * u,
              verts[i][1] + (verts[j][1] - verts[i][1]) * u,
              verts[i][2] + (verts[j][2] - verts[i][2]) * u,
              verts[i][3] + (verts[j][3] - verts[i][3]) * u,
              1
            );
          }
        }
      }
    }
  }
  // Connect outer & inner hypercubes across all 16 vertices (16 4D struts)
  for (let i = 0; i < 16; i++) {
    const x = i & 1 ? 1 : -1, y = i & 2 ? 1 : -1, z = i & 4 ? 1 : -1, w = i & 8 ? 1 : -1;
    edges.push(x, y, z, w, 0, x*0.52, y*0.52, z*0.52, w*0.52, 0);
  }
  return { edges: new Float32Array(edges), pts: new Float32Array(pts) };
}

function buildCliffordTorus() {
  // Exact 4D Clifford Torus on S^3: (cos u, sin u, cos v, sin v) / sqrt(2) * 1.45
  const N = 24000;
  const pts = new Float32Array(N * 5);
  const edges = [];
  const R = 1.38;
  for (let i = 0; i < N; i++) {
    const u = (i / N) * Math.PI * 2 * 37.0;
    const v = (i / N) * Math.PI * 2;
    const o = i * 5;
    pts[o]   = Math.cos(u) * R * 0.7071;
    pts[o+1] = Math.sin(u) * R * 0.7071;
    pts[o+2] = Math.cos(v) * R * 0.7071;
    pts[o+3] = Math.sin(v) * R * 0.7071;
    pts[o+4] = 1;
  }
  // Add 16 meridian rings as crisp lines
  for (let r = 0; r < 16; r++) {
    const v = (r / 16) * Math.PI * 2;
    for (let s = 0; s < 48; s++) {
      const u0 = (s / 48) * Math.PI * 2;
      const u1 = ((s + 1) / 48) * Math.PI * 2;
      edges.push(
        Math.cos(u0)*R*0.7071, Math.sin(u0)*R*0.7071, Math.cos(v)*R*0.7071, Math.sin(v)*R*0.7071, 0,
        Math.cos(u1)*R*0.7071, Math.sin(u1)*R*0.7071, Math.cos(v)*R*0.7071, Math.sin(v)*R*0.7071, 0
      );
    }
  }
  return { edges: new Float32Array(edges), pts };
}

function buildHopf() {
  // 4D Hopf Fibration S^3 -> S^2: interlocking Villarceau circles
  const fibers = 36, segs = 96;
  const edges = [];
  const pts = [];
  const R = 1.42;
  for (let f = 0; f < fibers; f++) {
    const eta = 0.28 + (f % 4) * 0.28;
    const phi = (f / fibers) * Math.PI * 2;
    for (let s = 0; s < segs; s++) {
      const xi0 = (s / segs) * Math.PI * 2;
      const xi1 = ((s + 1) / segs) * Math.PI * 2;
      const p0 = [Math.cos(xi0 + phi)*Math.sin(eta)*R, Math.sin(xi0 + phi)*Math.sin(eta)*R, Math.cos(xi0)*Math.cos(eta)*R, Math.sin(xi0)*Math.cos(eta)*R];
      const p1 = [Math.cos(xi1 + phi)*Math.sin(eta)*R, Math.sin(xi1 + phi)*Math.sin(eta)*R, Math.cos(xi1)*Math.cos(eta)*R, Math.sin(xi1)*Math.cos(eta)*R];
      edges.push(...p0, 0, ...p1, 0);
      pts.push(...p0, 1);
    }
  }
  return { edges: new Float32Array(edges), pts: new Float32Array(pts) };
}

const manifolds = [buildTesseract(), buildCliffordTorus(), buildHopf()];
const names = ['tesseract', 'clifford', 'hopf'];
const labels = ['Tesseract (8-cell)', 'Clifford Torus (S³)', 'Hopf Fibration (S³→S²)'];

function makeVao(data) {
  const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 20, 0);
  gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 1, gl.FLOAT, false, 20, 16);
  return { vao, count: data.length / 5 };
}
const gpuManifolds = manifolds.map((m) => ({ edges: makeVao(m.edges), pts: makeVao(m.pts) }));

const uAng3 = gl.getUniformLocation(prog, 'uAng3');
const uAng4 = gl.getUniformLocation(prog, 'uAng4');
const uOrbit = gl.getUniformLocation(prog, 'uOrbit');
const uWDist = gl.getUniformLocation(prog, 'uWDist');
const uSlice = gl.getUniformLocation(prog, 'uSlice');
const uAspect = gl.getUniformLocation(prog, 'uAspect');
const uPtSize = gl.getUniformLocation(prog, 'uPtSize');

const st = { mode: 0, xw: 0.65, yw: 0.35, zw: 0.20, wDist: 2.35, slice: 0.0, auto: true, ox: 0.4, oy: 0.25 };
let drag = false, lx = 0, ly = 0;
cv.onpointerdown = (e) => { drag = true; lx = e.clientX; ly = e.clientY; };
window.onpointerup = () => { drag = false; };
window.onpointermove = (e) => {
  if (!drag) return;
  st.ox += (e.clientX - lx) * 0.008;
  st.oy += (e.clientY - ly) * 0.008;
  lx = e.clientX; ly = e.clientY;
};

function updateCosmSpec() {
  document.getElementById('st-mode').textContent = labels[st.mode];
  const gm = gpuManifolds[st.mode];
  document.getElementById('st-pts').textContent = (gm.edges.count / 2) + ' edges · ' + gm.pts.count.toLocaleString() + ' pts';
  document.getElementById('cosm-out').textContent =
\`col pad=0
  scene4d #hyper mode=\${names[st.mode]} xw=\${st.xw.toFixed(2)} yw=\${st.yw.toFixed(2)} zw=\${st.zw.toFixed(2)} w=\${st.wDist.toFixed(2)} slice=\${st.slice.toFixed(2)}\`;
}

document.querySelectorAll('#seg-mode button').forEach((b) => {
  b.onclick = () => {
    document.querySelectorAll('#seg-mode button').forEach((x) => x.classList.remove('on'));
    b.classList.add('on'); st.mode = +b.dataset.m; updateCosmSpec();
  };
});
const hudEl = document.getElementById('hud');
if (window.innerWidth < 680) hudEl.classList.add('hidden');
document.getElementById('btn-hud').onclick = () => hudEl.classList.toggle('hidden');
document.getElementById('btn-auto').onclick = (e) => { st.auto = !st.auto; e.target.textContent = 'Auto 4D: ' + (st.auto ? 'On' : 'Off'); };
for (const [id, key, fmt] of [['in-xw', 'xw', (v) => v.toFixed(2) + ' rad/s'], ['in-yw', 'yw', (v) => v.toFixed(2) + ' rad/s'], ['in-zw', 'zw', (v) => v.toFixed(2) + ' rad/s'], ['in-w', 'wDist', (v) => v.toFixed(2)], ['in-slice', 'slice', (v) => v.toFixed(2)]]) {
  document.getElementById(id).oninput = (e) => {
    st[key] = +e.target.value;
    document.getElementById(id.replace('in-', 'v-')).textContent = fmt(st[key]);
    updateCosmSpec();
  };
}
updateCosmSpec();

let t4x = 0, t4y = 0, t4z = 0, t3 = 0, last = 0, frames = 0, fpsAt = 0;
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
  last = now;
  frames++;
  if (now - fpsAt > 500) {
    document.getElementById('st-fps').textContent = Math.round(frames * 1000 / (now - fpsAt)) + ' FPS';
    frames = 0; fpsAt = now;
  }

  const dpr = Math.min(devicePixelRatio || 1, 2);
  const W = Math.round(innerWidth * dpr), H = Math.round(innerHeight * dpr);
  if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
  gl.viewport(0, 0, W, H);
  gl.clearColor(0.078, 0.075, 0.071, 1.0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE);

  if (st.auto) {
    t4x += st.xw * dt;
    t4y += st.yw * dt;
    t4z += st.zw * dt;
    t3 += 0.22 * dt;
  }
  gl.uniform3f(uAng3, t3 * 0.4, t3, t3 * 0.25);
  gl.uniform3f(uAng4, t4x, t4y, t4z);
  gl.uniform2f(uOrbit, st.ox, st.oy);
  gl.uniform1f(uWDist, st.wDist);
  gl.uniform1f(uSlice, st.slice);
  gl.uniform1f(uAspect, W / Math.max(1, H));
  gl.uniform1f(uPtSize, (st.mode === 1 ? 2.4 : 3.2) * dpr);

  const gm = gpuManifolds[st.mode];
  gl.bindVertexArray(gm.edges.vao);
  gl.drawArrays(gl.LINES, 0, gm.edges.count);
  gl.bindVertexArray(gm.pts.vao);
  gl.drawArrays(gl.POINTS, 0, gm.pts.count);

  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
</script>
</body>
</html>`;
}
