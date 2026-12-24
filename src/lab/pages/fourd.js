import { FLEX_CSS, FLEX_INIT, FLEX_JS, flexNav } from '../../flex-nav.js';

export function renderFourDPage() {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<title>COSM 4D — Quaternion Julia, Tesseract, Clifford S³ & Voice-Reactive WebGL2</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Google+Sans+Code:wght@400;500&family=Google+Sans+Flex:wght@400;500;600;700&display=swap" rel="stylesheet">
<style>
:root{--bg:#141312;--card:rgba(24,23,21,.86);--fg:#faf9f7;--mut:#a29d97;--line:rgba(255,244,230,.11);--brand:#f38020;--gold:#e8b959;--good:#4cc38a}
*{box-sizing:border-box}
html,body{margin:0;height:100%;background:var(--bg);color:var(--fg);font-family:'Google Sans Flex',system-ui,sans-serif;overflow:hidden;-webkit-font-smoothing:antialiased}
canvas{position:fixed;left:var(--fx-l);top:var(--fx-t);width:calc(100% - var(--fx-l));height:calc(100% - var(--fx-t));display:block;cursor:grab}
canvas:active{cursor:grabbing}
.top{position:fixed;top:calc(var(--fx-t) + 12px);left:calc(var(--fx-l) + 16px);right:16px;display:flex;align-items:center;justify-content:space-between;gap:8px;pointer-events:none;z-index:10}
.pill{display:flex;align-items:center;gap:10px;pointer-events:auto;background:var(--card);backdrop-filter:blur(16px);border:1px solid var(--line);border-radius:999px;padding:7px 14px}
.dot{width:8px;height:8px;border-radius:50%;background:var(--brand);box-shadow:0 0 12px var(--brand)}
.pill strong{font-size:14px;letter-spacing:-.01em}
.pill span{font-size:11px;color:var(--mut);font-family:'Google Sans Code',monospace}
.hud{position:fixed;top:calc(var(--fx-t) + 60px);right:12px;left:auto;width:min(330px,calc(100vw - 24px));max-height:calc(100dvh - var(--fx-t) - 116px);overflow-y:auto;overflow-x:hidden;background:var(--card);backdrop-filter:blur(18px);border:1px solid var(--line);border-radius:16px;padding:14px;display:grid;grid-template-columns:minmax(0,1fr);gap:11px;z-index:10;transition:opacity .2s,transform .2s}
.hud>*{min-width:0;max-width:100%}
.hud.hidden{opacity:0;transform:translateY(-8px);pointer-events:none}
.seg{display:grid;grid-template-columns:repeat(4,1fr);gap:4px;background:rgba(0,0,0,.38);padding:3px;border-radius:10px;border:1px solid var(--line)}
button{font:inherit;color:var(--fg);background:var(--card);border:1px solid var(--line);border-radius:9px;padding:7px 10px;font-size:12px;cursor:pointer;white-space:nowrap}
button:hover{border-color:rgba(243,128,32,.6)}
button.live{border-color:var(--brand);background:rgba(243,128,32,.18);color:var(--gold)}
.seg button{background:transparent;border:0;color:var(--mut);padding:6px 2px;border-radius:7px;font-weight:500;font-size:11px}
.seg button.on{background:var(--brand);color:#141312;font-weight:600}
label.fld{display:grid;gap:4px;font-size:11.5px;color:var(--mut)}
label.fld .r{display:flex;justify-content:space-between;font-family:'Google Sans Code',monospace}
label.fld .r b{color:var(--gold);font-weight:500}
input[type=range]{width:100%;accent-color:var(--brand);cursor:pointer}
.vu{height:5px;border-radius:999px;background:rgba(255,255,255,.08);overflow:hidden}
.vu i{display:block;height:100%;width:0%;background:linear-gradient(90deg,var(--brand),var(--gold));transition:width 60ms linear}
pre.cosm{margin:0;max-width:100%;background:rgba(0,0,0,.42);border:1px solid var(--line);border-radius:10px;padding:9px 10px;font-family:'Google Sans Code',monospace;font-size:10.5px;line-height:1.45;color:#e7dfd5;white-space:pre-wrap;word-break:break-word;overflow-x:auto}
.stats{position:fixed;bottom:16px;left:calc(var(--fx-l) + 16px);background:var(--card);backdrop-filter:blur(14px);border:1px solid var(--line);border-radius:999px;padding:6px 14px;font-family:'Google Sans Code',monospace;font-size:11.5px;color:var(--gold);z-index:10;display:flex;gap:12px}
.stats span.m{color:var(--mut)}
@media (max-width:1139px){.pill span{display:none}}
@media (max-width:600px){.top{top:calc(var(--fx-t) + 10px);left:10px;right:10px}.hud{left:12px;right:12px;width:auto}.stats{bottom:10px;left:10px;right:10px;justify-content:space-between;font-size:10.5px;padding:5px 11px}}
${FLEX_CSS}</style>
<script>${FLEX_INIT}</script>
</head>
<body>
${flexNav({ path: '/4d' })}
<canvas id="gl"></canvas>

<header class="top">
  <div class="pill">
    <strong>COSM 4D</strong>
    <span>ℍ Quaternion Julia · ℝ⁴ → S³ · Voice-Reactive</span>
  </div>
  <div style="display:flex;gap:6px;pointer-events:auto">
    <button id="btn-mic" type="button">Mic: Off</button>
    <button id="btn-auto" type="button">Auto: On</button>
    <button id="btn-hud" type="button">Controls</button>
  </div>
</header>

<div class="stats">
  <span id="st-mode">Quaternion Julia 4D (ℍ)</span>
  <span class="m" id="st-fps">60 FPS</span>
  <span class="m" id="st-pts">raymarched 4D SDF</span>
</div>

<aside class="hud" id="hud">
  <div>
    <div style="font-size:10.5px;color:var(--mut);margin-bottom:6px;font-family:'Google Sans Code',monospace">4D MANIFOLD</div>
    <div class="seg" id="seg-mode">
      <button type="button" data-m="3" class="on">Julia 4D</button>
      <button type="button" data-m="0">Tesseract</button>
      <button type="button" data-m="1">Clifford</button>
      <button type="button" data-m="2">Hopf</button>
    </div>
  </div>

  <div>
    <div style="display:flex;justify-content:space-between;font-size:10.5px;color:var(--mut);margin-bottom:4px;font-family:'Google Sans Code',monospace">
      <span>VOICE / AUDIO ENERGY</span><span id="v-audio" style="color:var(--gold)">0%</span>
    </div>
    <div class="vu"><i id="vu-bar"></i></div>
  </div>

  <label class="fld">
    <span class="r"><span>XW rotation (4th dim)</span><b id="v-xw">0.55 rad/s</b></span>
    <input id="in-xw" type="range" min="-2" max="2" step="0.05" value="0.55">
  </label>
  <label class="fld">
    <span class="r"><span>YW rotation (4th dim)</span><b id="v-yw">0.30 rad/s</b></span>
    <input id="in-yw" type="range" min="-2" max="2" step="0.05" value="0.30">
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

<script>${FLEX_JS}</script>
<script>
const cv = document.getElementById('gl');
const gl = cv.getContext('webgl2', { antialias: true, alpha: false });

// --- Program 1: Stereographic 4D geometry (Tesseract, Clifford S3, Hopf) ---
const VS = \`#version 300 es
precision highp float;
layout(location=0) in vec4 aPos4;
layout(location=1) in float aKind;
uniform vec2 uOrbit;
uniform vec3 uAng3, uAng4;
uniform float uWDist, uSlice, uAspect, uPtSize, uAudio;
out float vW, vSliceGlow, vKind;

vec4 rot4(vec4 p, float xy, float xz, float yz, float xw, float yw, float zw) {
  float c, s;
  c = cos(xw); s = sin(xw); p = vec4(c*p.x - s*p.w, p.y, p.z, s*p.x + c*p.w);
  c = cos(yw); s = sin(yw); p = vec4(p.x, c*p.y - s*p.w, p.z, s*p.y + c*p.w);
  c = cos(zw); s = sin(zw); p = vec4(p.x, p.y, c*p.z - s*p.w, s*p.z + c*p.w);
  c = cos(xy); s = sin(xy); p = vec4(c*p.x - s*p.y, s*p.x + c*p.y, p.z, p.w);
  c = cos(xz); s = sin(xz); p = vec4(c*p.x - s*p.z, p.y, s*p.x + c*p.z, p.w);
  c = cos(yz); s = sin(yz); p = vec4(p.x, c*p.y - s*p.z, s*p.y + c*p.z, p.w);
  return p;
}

void main() {
  vec4 p = rot4(aPos4, uAng3.x, uAng3.y + uOrbit.x, uAng3.z + uOrbit.y, uAng4.x, uAng4.y, uAng4.z);
  p *= (1.0 + uAudio * 0.22);
  vW = p.w;
  vSliceGlow = exp(-pow((p.w - uSlice) * 3.8, 2.0));
  vKind = aKind;
  float wScale = 1.0 / max(0.35, uWDist - p.w);
  vec3 p3 = p.xyz * wScale;
  float z = p3.z + 4.2;
  float fov = 1.65;
  gl_Position = vec4((p3.x * fov) / uAspect, p3.y * fov, (z - 0.1) / 20.0, z);
  gl_PointSize = clamp(uPtSize * wScale * (3.2 / max(0.6, z)) * (1.0 + 0.9 * vSliceGlow + uAudio * 1.1), 1.2, 13.0);
}\`;

const FS = \`#version 300 es
precision highp float;
in float vW, vSliceGlow, vKind;
uniform float uAudio;
out vec4 o;
void main() {
  float alpha = 0.88;
  if (vKind > 0.5) {
    vec2 d = gl_PointCoord - 0.5;
    float r2 = dot(d, d);
    if (r2 > 0.25) discard;
    alpha = exp(-r2 * 10.0) * (0.45 + 0.55 * vSliceGlow);
  }
  float t = clamp(vW * 0.55 + 0.5, 0.0, 1.0);
  vec3 cLow = vec3(0.45, 0.16, 0.06);
  vec3 cMid = vec3(0.95, 0.50, 0.12);
  vec3 cHi  = vec3(0.91, 0.73, 0.35);
  vec3 col = t < 0.5 ? mix(cLow, cMid, t * 2.0) : mix(cMid, cHi, (t - 0.5) * 2.0);
  col = mix(col, vec3(1.0, 0.95, 0.82), clamp(vSliceGlow * 0.65 + uAudio * 0.45, 0.0, 1.0));
  o = vec4(col, alpha);
}\`;

// --- Program 2: Raymarched 4D Quaternion Julia Set (q -> q^2 + c in H = R^4) ---
const VS_JULIA = \`#version 300 es
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}\`;

const FS_JULIA = \`#version 300 es
precision highp float;
uniform vec2 uRes, uOrbit;
uniform vec3 uAng4;
uniform float uSlice, uWDist, uAudio;
out vec4 o;

vec4 qMul(vec4 a, vec4 b) {
  return vec4(
    a.x*b.x - dot(a.yzw, b.yzw),
    a.x*b.yzw + b.x*a.yzw + cross(a.yzw, b.yzw)
  );
}

vec4 juliaC() {
  float a = uAng4.x * 0.65, b = uAng4.y * 0.65, g = uAng4.z * 0.65;
  float boost = uAudio * 0.18;
  return vec4(
    -0.24 + 0.24 * cos(a) + boost,
     0.58 + 0.20 * sin(b),
     0.18 * sin(g + a * 0.5),
     0.22 * cos(b - g)
  );
}

float mapJulia(vec3 p3, out float trap) {
  vec4 z = vec4(p3, uSlice * 0.72 + uAudio * 0.16);
  vec4 dz = vec4(1.0, 0.0, 0.0, 0.0);
  vec4 c = juliaC();
  trap = 1e6;
  float r2 = 0.0;
  for (int i = 0; i < 9; i++) {
    dz = 2.0 * qMul(z, dz);
    z = qMul(z, z) + c;
    r2 = dot(z, z);
    trap = min(trap, abs(z.w) + length(z.xz) * 0.35);
    if (r2 > 16.0) break;
  }
  float r = sqrt(r2);
  return 0.5 * r * log(max(r, 1e-4)) / max(length(dz), 1e-4);
}

vec3 calcNormal(vec3 p) {
  float e = 0.0008, t;
  return normalize(vec3(
    mapJulia(p + vec3(e,0,0), t) - mapJulia(p - vec3(e,0,0), t),
    mapJulia(p + vec3(0,e,0), t) - mapJulia(p - vec3(0,e,0), t),
    mapJulia(p + vec3(0,0,e), t) - mapJulia(p - vec3(0,0,e), t)
  ));
}

mat2 rot2(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }

void main() {
  vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / min(uRes.x, uRes.y);
  float portraitBoost = uRes.x < uRes.y ? 1.38 : 1.0;
  vec3 ro = vec3(0.0, 0.0, uWDist * 1.18 * portraitBoost);
  vec3 rd = normalize(vec3(uv, -1.65));

  mat2 ry = rot2(uOrbit.x + uAng4.x * 0.22);
  mat2 rx = rot2(clamp(uOrbit.y, -1.2, 1.2));
  ro.yz *= rx; rd.yz *= rx;
  ro.xz *= ry; rd.xz *= ry;

  float t = 0.0, trap = 0.0;
  bool hit = false;
  for (int i = 0; i < 96; i++) {
    vec3 p = ro + rd * t;
    if (dot(p, p) > 12.0 && t > 2.0) break;
    float d = mapJulia(p, trap);
    if (d < 0.00075) { hit = true; break; }
    t += min(d * 0.85, 0.22);
    if (t > 8.5) break;
  }

  // Deep obsidian backdrop with subtle ember halo
  vec3 bg = vec3(0.078, 0.075, 0.071) + vec3(0.16, 0.06, 0.015) * exp(-dot(uv, uv) * 2.8) * (0.6 + uAudio);
  if (!hit) {
    o = vec4(bg, 1.0);
    return;
  }

  vec3 p = ro + rd * t;
  vec3 n = calcNormal(p);
  vec3 l1 = normalize(vec3(0.8, 0.9, 0.6));
  vec3 l2 = normalize(vec3(-0.7, -0.4, 0.5));
  float diff1 = max(dot(n, l1), 0.0);
  float diff2 = max(dot(n, l2), 0.0);
  float fres = pow(1.0 - max(dot(n, -rd), 0.0), 3.0);
  float spec = pow(max(dot(reflect(-l1, n), -rd), 0.0), 28.0);
  float glow = exp(-trap * 2.4);

  vec3 obsidian = vec3(0.11, 0.095, 0.088);
  vec3 amber = vec3(0.95, 0.50, 0.12);
  vec3 gold = vec3(0.95, 0.78, 0.42);
  vec3 col = obsidian * (0.35 + 0.85 * diff1)
           + amber * (glow * 0.85 + diff2 * 0.35 + fres * (0.75 + uAudio * 0.7))
           + gold * (spec * 0.85 + pow(glow, 3.0) * (0.55 + uAudio * 0.6));
  col = mix(bg, col, exp(-0.08 * t * t));
  col = col / (1.0 + col * 0.55); // soft filmic roll-off
  o = vec4(pow(max(col, 0.0), vec3(1.0 / 2.2)), 1.0);
}\`;

function compile(type, src) {
  const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
  return s;
}
function link(vs, fs) {
  const p = gl.createProgram();
  gl.attachShader(p, compile(gl.VERTEX_SHADER, vs));
  gl.attachShader(p, compile(gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(p);
  return p;
}
const prog = link(VS, FS);
const progJulia = link(VS_JULIA, FS_JULIA);
const emptyVao = gl.createVertexArray();

function buildTesseract() {
  const edges = [], pts = [];
  for (const sc of [1.0, 0.52]) {
    const verts = [];
    for (let i = 0; i < 16; i++) verts.push([(i&1?1:-1)*sc, (i&2?1:-1)*sc, (i&4?1:-1)*sc, (i&8?1:-1)*sc]);
    for (let i = 0; i < 16; i++) {
      for (let b = 0; b < 4; b++) {
        const j = i ^ (1 << b);
        if (j > i) {
          edges.push(...verts[i], 0, ...verts[j], 0);
          for (let k = 0; k < 220; k++) {
            const u = k / 219;
            pts.push(verts[i][0]+(verts[j][0]-verts[i][0])*u, verts[i][1]+(verts[j][1]-verts[i][1])*u, verts[i][2]+(verts[j][2]-verts[i][2])*u, verts[i][3]+(verts[j][3]-verts[i][3])*u, 1);
          }
        }
      }
    }
  }
  for (let i = 0; i < 16; i++) {
    const x = i&1?1:-1, y = i&2?1:-1, z = i&4?1:-1, w = i&8?1:-1;
    edges.push(x, y, z, w, 0, x*0.52, y*0.52, z*0.52, w*0.52, 0);
  }
  return { edges: new Float32Array(edges), pts: new Float32Array(pts) };
}

function buildCliffordTorus() {
  const N = 24000, pts = new Float32Array(N * 5), edges = [], R = 1.38;
  for (let i = 0; i < N; i++) {
    const u = (i / N) * Math.PI * 2 * 37.0, v = (i / N) * Math.PI * 2, o = i * 5;
    pts[o] = Math.cos(u)*R*0.7071; pts[o+1] = Math.sin(u)*R*0.7071;
    pts[o+2] = Math.cos(v)*R*0.7071; pts[o+3] = Math.sin(v)*R*0.7071; pts[o+4] = 1;
  }
  for (let r = 0; r < 16; r++) {
    const v = (r / 16) * Math.PI * 2;
    for (let s = 0; s < 48; s++) {
      const u0 = (s / 48) * Math.PI * 2, u1 = ((s + 1) / 48) * Math.PI * 2;
      edges.push(Math.cos(u0)*R*0.7071, Math.sin(u0)*R*0.7071, Math.cos(v)*R*0.7071, Math.sin(v)*R*0.7071, 0,
                 Math.cos(u1)*R*0.7071, Math.sin(u1)*R*0.7071, Math.cos(v)*R*0.7071, Math.sin(v)*R*0.7071, 0);
    }
  }
  return { edges: new Float32Array(edges), pts };
}

function buildHopf() {
  const fibers = 36, segs = 96, edges = [], pts = [], R = 1.42;
  for (let f = 0; f < fibers; f++) {
    const eta = 0.28 + (f % 4) * 0.28, phi = (f / fibers) * Math.PI * 2;
    for (let s = 0; s < segs; s++) {
      const xi0 = (s / segs) * Math.PI * 2, xi1 = ((s + 1) / segs) * Math.PI * 2;
      const p0 = [Math.cos(xi0+phi)*Math.sin(eta)*R, Math.sin(xi0+phi)*Math.sin(eta)*R, Math.cos(xi0)*Math.cos(eta)*R, Math.sin(xi0)*Math.cos(eta)*R];
      const p1 = [Math.cos(xi1+phi)*Math.sin(eta)*R, Math.sin(xi1+phi)*Math.sin(eta)*R, Math.cos(xi1)*Math.cos(eta)*R, Math.sin(xi1)*Math.cos(eta)*R];
      edges.push(...p0, 0, ...p1, 0); pts.push(...p0, 1);
    }
  }
  return { edges: new Float32Array(edges), pts: new Float32Array(pts) };
}

function makeVao(data) {
  const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 20, 0);
  gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 1, gl.FLOAT, false, 20, 16);
  return { vao, count: data.length / 5 };
}
const gpuManifolds = [buildTesseract(), buildCliffordTorus(), buildHopf()].map((m) => ({ edges: makeVao(m.edges), pts: makeVao(m.pts) }));

const names = ['tesseract', 'clifford', 'hopf', 'julia4d'];
const labels = ['Tesseract (8-cell)', 'Clifford Torus (S³)', 'Hopf Fibration (S³→S²)', 'Quaternion Julia 4D (ℍ)'];
const st = { mode: 3, xw: 0.55, yw: 0.30, zw: 0.20, wDist: 2.35, slice: 0.0, auto: true, ox: 0.35, oy: 0.22, audio: 0, micMode: 'off' };

// Voice / Mic FFT + synthetic pulse fallback
let audioCtx = null, analyser = null, freqData = null, micStream = null;
async function toggleMic() {
  const btn = document.getElementById('btn-mic');
  if (st.micMode !== 'off') {
    if (micStream) { micStream.getTracks().forEach((t) => t.stop()); micStream = null; }
    analyser = null; st.micMode = 'off'; st.audio = 0;
    btn.textContent = 'Mic: Off'; btn.classList.remove('live');
    updateCosmSpec(); return;
  }
  try {
    micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const src = audioCtx.createMediaStreamSource(micStream);
    analyser = audioCtx.createAnalyser(); analyser.fftSize = 128;
    src.connect(analyser);
    freqData = new Uint8Array(analyser.frequencyBinCount);
    st.micMode = 'live';
    btn.textContent = 'Mic: Live'; btn.classList.add('live');
  } catch {
    // Graceful synthetic voice-cadence pulse when mic is unavailable/blocked in iframe
    st.micMode = 'sim';
    btn.textContent = 'Mic: Pulse'; btn.classList.add('live');
  }
  updateCosmSpec();
}
document.getElementById('btn-mic').onclick = toggleMic;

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
  if (st.mode === 3) {
    document.getElementById('st-pts').textContent = 'raymarched 4D SDF';
  } else {
    const gm = gpuManifolds[st.mode];
    document.getElementById('st-pts').textContent = (gm.edges.count / 2) + ' edges · ' + gm.pts.count.toLocaleString() + ' pts';
  }
  document.getElementById('cosm-out').textContent =
\`col pad=0
  scene4d #hyper mode=\${names[st.mode]} xw=\${st.xw.toFixed(2)} yw=\${st.yw.toFixed(2)} zw=\${st.zw.toFixed(2)} w=\${st.wDist.toFixed(2)} slice=\${st.slice.toFixed(2)} voice=\${st.micMode}\`;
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
document.getElementById('btn-auto').onclick = (e) => { st.auto = !st.auto; e.target.textContent = 'Auto: ' + (st.auto ? 'On' : 'Off'); };
for (const [id, key, fmt] of [['in-xw', 'xw', (v) => v.toFixed(2) + ' rad/s'], ['in-yw', 'yw', (v) => v.toFixed(2) + ' rad/s'], ['in-zw', 'zw', (v) => v.toFixed(2) + ' rad/s'], ['in-w', 'wDist', (v) => v.toFixed(2)], ['in-slice', 'slice', (v) => v.toFixed(2)]]) {
  document.getElementById(id).oninput = (e) => {
    st[key] = +e.target.value;
    document.getElementById(id.replace('in-', 'v-')).textContent = fmt(st[key]);
    updateCosmSpec();
  };
}
updateCosmSpec();

const U1 = (n) => gl.getUniformLocation(prog, n);
const U2 = (n) => gl.getUniformLocation(progJulia, n);
let t4x = 0, t4y = 0, t4z = 0, t3 = 0, last = 0, frames = 0, fpsAt = 0;

function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
  last = now;
  frames++;
  if (now - fpsAt > 500) {
    document.getElementById('st-fps').textContent = Math.round(frames * 1000 / (now - fpsAt)) + ' FPS';
    frames = 0; fpsAt = now;
  }

  // Sample voice/audio amplitude
  let targetAudio = 0;
  if (st.micMode === 'live' && analyser && freqData) {
    analyser.getByteFrequencyData(freqData);
    let sum = 0;
    for (let i = 0; i < 24; i++) sum += freqData[i];
    targetAudio = Math.min(1, (sum / (24 * 170)));
  } else if (st.micMode === 'sim') {
    const s = now * 0.001;
    targetAudio = Math.max(0, 0.35 + 0.45 * Math.sin(s * 2.8) * Math.sin(s * 0.9) + 0.2 * Math.sin(s * 6.3));
  }
  st.audio += (targetAudio - st.audio) * Math.min(1, dt * 12);
  document.getElementById('vu-bar').style.width = Math.round(st.audio * 100) + '%';
  document.getElementById('v-audio').textContent = Math.round(st.audio * 100) + '%';

  const dpr = Math.min(devicePixelRatio || 1, st.mode === 3 ? 2.5 : 3);
  const W = Math.round(innerWidth * dpr), H = Math.round(innerHeight * dpr);
  if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
  gl.viewport(0, 0, W, H);

  if (st.auto) {
    const boost = 1 + st.audio * 2.2;
    t4x += st.xw * dt * boost;
    t4y += st.yw * dt * boost;
    t4z += st.zw * dt * boost;
    t3 += 0.22 * dt;
  }

  if (st.mode === 3) {
    gl.disable(gl.BLEND);
    gl.useProgram(progJulia);
    gl.bindVertexArray(emptyVao);
    gl.uniform2f(U2('uRes'), W, H);
    gl.uniform2f(U2('uOrbit'), st.ox, st.oy);
    gl.uniform3f(U2('uAng4'), t4x, t4y, t4z);
    gl.uniform1f(U2('uSlice'), st.slice);
    gl.uniform1f(U2('uWDist'), st.wDist);
    gl.uniform1f(U2('uAudio'), st.audio);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  } else {
    gl.clearColor(0.078, 0.075, 0.071, 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
    gl.useProgram(prog);
    gl.uniform3f(U1('uAng3'), t3 * 0.4, t3, t3 * 0.25);
    gl.uniform3f(U1('uAng4'), t4x, t4y, t4z);
    gl.uniform2f(U1('uOrbit'), st.ox, st.oy);
    gl.uniform1f(U1('uWDist'), st.wDist);
    gl.uniform1f(U1('uSlice'), st.slice + st.audio * 0.35);
    gl.uniform1f(U1('uAspect'), W / Math.max(1, H));
    gl.uniform1f(U1('uPtSize'), (st.mode === 1 ? 2.4 : 3.2) * dpr);
    gl.uniform1f(U1('uAudio'), st.audio);
    const gm = gpuManifolds[st.mode];
    gl.bindVertexArray(gm.edges.vao);
    gl.drawArrays(gl.LINES, 0, gm.edges.count);
    gl.bindVertexArray(gm.pts.vao);
    gl.drawArrays(gl.POINTS, 0, gm.pts.count);
  }

  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
</script>
</body>
</html>`;
}
