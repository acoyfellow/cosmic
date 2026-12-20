// Zero-dep WebGL2 raymarched alien world + exact matching 3D->2D beacon projection.
// Every function in ALIEN_LIB is self-contained (inlined into client.js like E3D_LIB).

export const ALIEN_LANDMARKS = [
  { id: 'hybrid', href: '/hybrid', tag: 'CANVAS + KUMO', title: 'Hybrid Portal', body: '60 FPS canvas & WebGL2 with real Kumo controls pinned to solveLayout() rects.', pos: [0.0, 1.95, -0.35], color: '#f6821f' },
  { id: 'kumo', href: '/kumo', tag: '@cloudflare/kumo', title: 'Kumo DOM', body: 'Real Kumo CSS and components compiled from the same compact JSON spec.', pos: [2.35, 1.35, 0.75], color: '#38bdf8' },
  { id: 'intent', href: '/intent', tag: 'LAZY CACHE', title: 'Intent UI', body: 'Declared live edge sources with click-to-generate views that replay in 0ms.', pos: [-2.30, 1.28, -0.75], color: '#a78bfa' },
];

export function alienCam(yaw, pitch, dist) {
  const cp = Math.cos(pitch), sp = Math.sin(pitch);
  const cy = Math.cos(yaw), sy = Math.sin(yaw);
  const ro = [Math.sin(yaw) * cp * dist, 1.55 + sp * dist * 0.72, Math.cos(yaw) * cp * dist];
  const ta = [0, 0.95, 0];
  return { ro, ta, cy, sy };
}

export function alienProject(pos, ro, ta, w, h) {
  let fx = ta[0] - ro[0], fy = ta[1] - ro[1], fz = ta[2] - ro[2];
  const fl = Math.hypot(fx, fy, fz) || 1;
  fx /= fl; fy /= fl; fz /= fl;
  // uu = normalize(cross(ww, up(0,1,0))) = normalize([-fz, 0, fx])
  let rx = -fz, ry = 0, rz = fx;
  const rl = Math.hypot(rx, ry, rz) || 1;
  rx /= rl; rz /= rl;
  // vv = cross(uu, ww)
  const ux = ry * fz - rz * fy;
  const uy = rz * fx - rx * fz;
  const uz = rx * fy - ry * fx;
  const dx = pos[0] - ro[0], dy = pos[1] - ro[1], dz = pos[2] - ro[2];
  const cz = dx * fx + dy * fy + dz * fz;
  if (cz <= 0.15) return { x: w * 0.5, y: h * 0.5, depth: cz, visible: false, scale: 0.6 };
  const cx = dx * rx + dy * ry + dz * rz;
  const cy = dx * ux + dy * uy + dz * uz;
  const fov = 1.65;
  const minDim = Math.min(w, h);
  const sx = w * 0.5 + (cx / cz) * fov * (minDim * 0.5);
  const sy = h * 0.5 - (cy / cz) * fov * (minDim * 0.5);
  const scale = Math.max(0.76, Math.min(1.12, 7.6 / cz));
  return { x: sx, y: sy, depth: cz, visible: true, scale };
}

export function alienCreate(canvas) {
  if (!canvas || typeof canvas.getContext !== 'function') return { ok: false, reason: 'no canvas', render: () => false };
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
  if (!gl) return { ok: false, reason: 'no webgl2', render: () => false };

  const vsSrc = `#version 300 es
  const vec2 P[3] = vec2[3](vec2(-1.0, -1.0), vec2(3.0, -1.0), vec2(-1.0, 3.0));
  void main() { gl_Position = vec4(P[gl_VertexID], 0.0, 1.0); }`;

  const fsSrc = `#version 300 es
  precision highp float;
  uniform vec2 uRes;
  uniform float uTime;
  uniform float uMorph;
  uniform float uPreset;
  uniform vec3 uRo;
  uniform vec3 uTa;
  out vec4 o;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash21(i), b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0)), d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }
  float fbm(vec2 p) {
    float v = 0.0, a = 0.52;
    mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p = rot * p * 2.07 + vec2(13.1, 7.7);
      a *= 0.48;
    }
    return v;
  }
  // Alien basalt terrace + landmark spires
  float heightAt(vec2 p) {
    float n = fbm(p * 0.34);
    float ridge = 1.0 - abs(fbm(p * 0.22 + vec2(2.4, -1.7)) * 2.0 - 1.0);
    ridge = ridge * ridge;
    float base = (n * 0.85 + ridge * 1.15) * 1.15 - 0.35;
    // Stepped basalt terracing
    float steps = 4.2;
    float terraced = (floor(base * steps) + smoothstep(0.18, 0.86, fract(base * steps))) / steps;
    float h = mix(base, terraced, 0.68);
    // Distant rim canyon walls
    float rad = length(p);
    h += smoothstep(4.2, 13.0, rad) * (1.5 + 1.4 * ridge);
    // Three distinct alien spires for our 3 beacons
    float s0 = 1.75 * exp(-dot(p - vec2(0.0, -0.35), p - vec2(0.0, -0.35)) * 0.72);
    float s1 = 1.25 * exp(-dot(p - vec2(2.35, 0.75), p - vec2(2.35, 0.75)) * 0.85);
    float s2 = 1.18 * exp(-dot(p - vec2(-2.30, -0.75), p - vec2(-2.30, -0.75)) * 0.85);
    h = max(h, max(s0, max(s1, s2)) - 0.15);
    return h;
  }
  float sdTorus(vec3 p, vec2 t) {
    vec2 q = vec2(length(p.xz) - t.x, p.y);
    return length(q) - t.y;
  }
  // Returns vec2(dist, matId: 0=basalt, 1=floating ring, 2=methane sea)
  vec2 mapWorld(vec3 p) {
    float h = heightAt(p.xz);
    float dTerr = (p.y - h) * 0.62;
    // Floating fractured alien ring hovering over central citadel
    vec3 rp = p - vec3(0.0, 2.55 + 0.12 * sin(uTime * 0.9), -0.35);
    float ca = cos(0.32), sa = sin(0.32);
    rp.xy = mat2(ca, -sa, sa, ca) * rp.xy;
    float c2 = cos(uTime * 0.18), s2 = sin(uTime * 0.18);
    rp.xz = mat2(c2, -s2, s2, c2) * rp.xz;
    float dRing = sdTorus(rp, vec2(1.05, 0.055));
    // Carve gaps in ring
    float ang = atan(rp.z, rp.x);
    dRing = max(dRing, -(abs(sin(ang * 3.0)) - 0.14) * 0.25);

    vec2 res = vec2(dTerr, 0.0);
    if (dRing < res.x) res = vec2(dRing, 1.0);
    float dSea = p.y - 0.02;
    if (dSea < res.x) res = vec2(dSea, 2.0);
    return res;
  }
  vec3 calcNormal(vec3 p) {
    vec2 e = vec2(0.015, 0.0);
    return normalize(vec3(
      mapWorld(p + e.xyy).x - mapWorld(p - e.xyy).x,
      mapWorld(p + e.yxy).x - mapWorld(p - e.yxy).x,
      mapWorld(p + e.yyx).x - mapWorld(p - e.yyx).x
    ));
  }
  vec3 skyColor(vec3 rd, vec3 sun1, vec3 sun2, float preset) {
    float y = clamp(rd.y, 0.0, 1.0);
    vec3 zen = preset < 0.5 ? vec3(0.04, 0.06, 0.14) : (preset < 1.5 ? vec3(0.03, 0.02, 0.08) : vec3(0.02, 0.09, 0.13));
    vec3 hor = preset < 0.5 ? vec3(0.55, 0.26, 0.16) : (preset < 1.5 ? vec3(0.18, 0.12, 0.28) : vec3(0.14, 0.36, 0.38));
    vec3 col = mix(hor, zen, pow(y, 0.55));
    // Primary low sun
    float s1 = max(dot(rd, sun1), 0.0);
    vec3 s1Col = preset < 0.5 ? vec3(1.0, 0.56, 0.22) : (preset < 1.5 ? vec3(0.95, 0.35, 0.55) : vec3(0.95, 0.72, 0.32));
    col += s1Col * pow(s1, 14.0) * 0.55;
    if (preset > 0.5 && preset < 1.5) {
      // Eclipse corona ring
      float d = acos(clamp(s1, -1.0, 1.0));
      col += vec3(1.0, 0.55, 0.35) * exp(-abs(d - 0.075) * 95.0) * 1.8;
      col *= smoothstep(0.055, 0.072, d);
    } else {
      col += s1Col * smoothstep(0.9965, 0.9992, s1) * 2.2;
    }
    // Secondary binary sun
    float s2 = max(dot(rd, sun2), 0.0);
    vec3 s2Col = preset < 0.5 ? vec3(0.45, 0.78, 1.0) : (preset < 1.5 ? vec3(0.28, 0.92, 0.78) : vec3(0.68, 0.45, 1.0));
    col += s2Col * pow(s2, 24.0) * 0.42 + s2Col * smoothstep(0.9985, 0.9997, s2) * 1.6;
    // Aurora ribbons for preset 2
    if (preset > 1.5) {
      float rib = sin(rd.x * 7.0 + uTime * 0.45 + sin(rd.z * 5.0)) * 0.5 + 0.5;
      float band = exp(-abs(rd.y - 0.32 - 0.08 * sin(rd.x * 3.0 + uTime * 0.2)) * 9.0);
      col += mix(vec3(0.1, 0.9, 0.7), vec3(0.75, 0.25, 0.95), rib) * band * 0.48;
    }
    // Subtle stars near zenith
    vec2 sp = floor(rd.xz / (rd.y + 0.35) * 90.0);
    float st = step(0.996, hash21(sp)) * smoothstep(0.18, 0.65, y);
    col += vec3(0.85, 0.92, 1.0) * st * 0.65;
    return col;
  }
  void main() {
    vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / (0.5 * min(uRes.x, uRes.y));
    vec3 ww = normalize(uTa - uRo);
    vec3 uu = normalize(cross(ww, vec3(0.0, 1.0, 0.0)));
    vec3 vv = cross(uu, ww);
    vec3 rd = normalize(uv.x * uu + uv.y * vv + 1.65 * ww);

    vec3 sun1 = normalize(uPreset < 0.5 ? vec3(0.68, 0.16, -0.71) : (uPreset < 1.5 ? vec3(0.35, 0.26, -0.90) : vec3(-0.62, 0.18, -0.76)));
    vec3 sun2 = normalize(vec3(-0.52, 0.44, -0.73));
    vec3 sky = skyColor(rd, sun1, sun2, uPreset);
    vec3 col = sky;

    float t = 0.0;
    float mat = -1.0;
    for (int i = 0; i < 64; i++) {
      vec3 p = uRo + rd * t;
      vec2 h = mapWorld(p);
      if (h.x < 0.004 * (1.0 + t * 0.12)) { mat = h.y; break; }
      t += max(h.x, 0.02);
      if (t > 26.0) break;
    }

    vec3 bioCol = uPreset < 0.5 ? vec3(0.18, 0.85, 0.98) : (uPreset < 1.5 ? vec3(0.15, 0.98, 0.72) : vec3(0.98, 0.58, 0.18));
    vec3 sun1Col = uPreset < 0.5 ? vec3(1.0, 0.58, 0.26) : (uPreset < 1.5 ? vec3(0.85, 0.35, 0.55) : vec3(0.98, 0.75, 0.38));

    if (mat >= 0.0) {
      vec3 p = uRo + rd * t;
      vec3 n = mat > 1.5 ? vec3(0.0, 1.0, 0.0) : calcNormal(p);
      float diff1 = max(dot(n, sun1), 0.0);
      float diff2 = max(dot(n, sun2), 0.0);
      float fres = pow(1.0 - max(dot(n, -rd), 0.0), 4.0);

      if (mat > 1.5) {
        // Liquid methane mirror sea
        float rip = sin(p.x * 5.0 + uTime * 1.4) * cos(p.z * 4.5 - uTime * 1.1) * 0.015;
        vec3 rn = normalize(vec3(rip, 1.0, rip * 0.8));
        vec3 rrd = reflect(rd, rn);
        vec3 refl = skyColor(rrd, sun1, sun2, uPreset);
        col = mix(vec3(0.02, 0.04, 0.07), refl, 0.58 + 0.38 * fres);
        // Subtle glowing shoreline ring
        float shore = exp(-abs(heightAt(p.xz) - 0.02) * 8.0);
        col += bioCol * shore * (0.45 + 0.25 * sin(uTime * 2.0 + length(p.xz) * 2.0));
      } else if (mat > 0.5) {
        // Floating alien monolith ring
        col = vec3(0.09, 0.10, 0.13) * (0.35 + diff1 * sun1Col + diff2 * vec3(0.35, 0.6, 0.9));
        col += vec3(0.96, 0.52, 0.14) * (0.35 + 0.65 * fres);
      } else {
        // Obsidian terraced basalt + bioluminescent veins
        vec3 rock = mix(vec3(0.05, 0.055, 0.075), vec3(0.12, 0.11, 0.14), smoothstep(0.2, 1.8, p.y));
        col = rock * (0.28 + 1.15 * diff1 * sun1Col + 0.45 * diff2 * vec3(0.38, 0.65, 0.95));
        // Bioluminescent seams along terrace ledges
        float seam = exp(-abs(fract(p.y * 4.2) - 0.12) * 24.0) * smoothstep(0.08, 0.65, p.y);
        float pulse = 0.65 + 0.35 * sin(uTime * 1.6 + p.x * 0.9 - p.z * 0.7);
        col += bioCol * seam * pulse * 0.52;
        // Beacon ground rings at the 3 landmark bases
        float r0 = exp(-abs(length(p.xz - vec2(0.0, -0.35)) - (0.55 + 0.08 * sin(uTime * 2.4))) * 14.0);
        float r1 = exp(-abs(length(p.xz - vec2(2.35, 0.75)) - (0.48 + 0.07 * sin(uTime * 2.1 + 1.5))) * 14.0);
        float r2 = exp(-abs(length(p.xz - vec2(-2.30, -0.75)) - (0.48 + 0.07 * sin(uTime * 2.2 + 3.0))) * 14.0);
        col += vec3(0.96, 0.51, 0.12) * r0 * 0.85;
        col += vec3(0.22, 0.74, 0.97) * r1 * 0.85;
        col += vec3(0.65, 0.55, 0.98) * r2 * 0.85;
        // Grazing atmospheric rim
        col += sun1Col * fres * 0.28;
      }
      // Aerial perspective haze
      float fog = 1.0 - exp(-t * t * 0.0042);
      col = mix(col, sky, clamp(fog, 0.0, 0.92));
    }

    // Subtle 2D blueprint grid overlay when morph < 0.95
    if (uMorph < 0.98) {
      vec2 g = abs(fract(gl_FragCoord.xy / 36.0 - 0.5) - 0.5) / fwidth(gl_FragCoord.xy / 36.0);
      float line = 1.0 - min(min(g.x, g.y), 1.0);
      vec3 flatBg = vec3(0.06, 0.062, 0.075) + vec3(0.08, 0.10, 0.14) * line * 0.45;
      col = mix(flatBg, col, smoothstep(0.0, 0.85, uMorph));
    }

    // Filmic tone-map + gamma
    col = col / (col + vec3(0.85));
    col = pow(max(col, 0.0), vec3(0.4545));
    o = vec4(col, 1.0);
  }`;

  const compile = (type, src) => {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) return null;
    return sh;
  };
  const vs = compile(gl.VERTEX_SHADER, vsSrc);
  const fs = compile(gl.FRAGMENT_SHADER, fsSrc);
  if (!vs || !fs) return { ok: false, reason: 'shader compile failed', render: () => false };
  const prog = gl.createProgram();
  gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return { ok: false, reason: 'program link failed', render: () => false };

  const uRes = gl.getUniformLocation(prog, 'uRes');
  const uTime = gl.getUniformLocation(prog, 'uTime');
  const uMorph = gl.getUniformLocation(prog, 'uMorph');
  const uPreset = gl.getUniformLocation(prog, 'uPreset');
  const uRo = gl.getUniformLocation(prog, 'uRo');
  const uTa = gl.getUniformLocation(prog, 'uTa');

  return {
    ok: true,
    render(w, h, t, morph, preset, ro, ta) {
      const pw = Math.max(160, Math.min(1280, Math.round(w)));
      const ph = Math.max(120, Math.min(720, Math.round(h)));
      if (canvas.width !== pw || canvas.height !== ph) { canvas.width = pw; canvas.height = ph; }
      gl.viewport(0, 0, pw, ph);
      gl.useProgram(prog);
      gl.uniform2f(uRes, pw, ph);
      gl.uniform1f(uTime, t);
      gl.uniform1f(uMorph, morph);
      gl.uniform1f(uPreset, preset);
      gl.uniform3f(uRo, ro[0], ro[1], ro[2]);
      gl.uniform3f(uTa, ta[0], ta[1], ta[2]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      return true;
    },
  };
}

export const ALIEN_LIB = { alienCam, alienProject, alienCreate };
