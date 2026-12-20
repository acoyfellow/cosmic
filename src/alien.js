// Zero-dep WebGL2 raymarched alien world + exact matching 3D->2D beacon projection.
// Every function in ALIEN_LIB is self-contained (inlined into client.js like E3D_LIB).

export const ALIEN_LANDMARKS = [
  { id: 'hybrid', href: '/hybrid', tag: 'CANVAS + KUMO', title: 'Hybrid Portal', body: '60 FPS canvas & WebGL2 with real Kumo controls pinned to solveLayout() rects.', pos: [0.0, 1.95, -0.35], color: '#f6821f' },
  { id: 'kumo', href: '/kumo', tag: '@cloudflare/kumo', title: 'Kumo DOM', body: 'Real Kumo CSS and components compiled from the same compact JSON spec.', pos: [2.35, 1.35, 0.75], color: '#38bdf8' },
  { id: 'intent', href: '/intent', tag: 'LAZY CACHE', title: 'Intent UI', body: 'Declared live edge sources with click-to-generate views that replay in 0ms.', pos: [-2.30, 1.28, -0.75], color: '#a78bfa' },
];

export function alienCam(yaw, pitch, dist) {
  const cp = Math.cos(pitch), sp = Math.sin(pitch);
  const ro = [Math.sin(yaw) * cp * dist, 1.48 + sp * dist * 0.70, Math.cos(yaw) * cp * dist];
  const ta = [0, 0.92, 0];
  return { ro, ta };
}

export function alienProject(pos, ro, ta, w, h) {
  let fx = ta[0] - ro[0], fy = ta[1] - ro[1], fz = ta[2] - ro[2];
  const fl = Math.hypot(fx, fy, fz) || 1;
  fx /= fl; fy /= fl; fz /= fl;
  let rx = -fz, ry = 0, rz = fx;
  const rl = Math.hypot(rx, ry, rz) || 1;
  rx /= rl; rz /= rl;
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
  uniform vec4 uEnv;     // x=sunElev(0..1), y=fog(0..1), z=hills(0.5..1.6), w=sunAzim
  uniform vec4 uAnomaly; // x=strength(0..1), y=kind(0=flare,1=gravity,2=biosurge,3=eclipse), z=tripPulse, w=0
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
  float heightAt(vec2 p) {
    float hillScale = uEnv.z;
    float gravWave = (uAnomaly.y > 0.5 && uAnomaly.y < 1.5)
      ? uAnomaly.x * 0.42 * sin(length(p) * 1.6 - uTime * 3.8)
      : 0.0;
    float n = fbm(p * 0.34);
    float ridge = 1.0 - abs(fbm(p * 0.22 + vec2(2.4, -1.7)) * 2.0 - 1.0);
    ridge = ridge * ridge;
    float base = (n * 0.85 + ridge * 1.25) * 1.15 * hillScale - 0.35 + gravWave;
    float steps = 4.2;
    float terraced = (floor(base * steps) + smoothstep(0.18, 0.86, fract(base * steps))) / steps;
    float h = mix(base, terraced, 0.64);
    float rad = length(p);
    h += smoothstep(4.0, 13.0, rad) * (1.45 + 1.45 * ridge) * hillScale;
    float s0 = 1.72 * exp(-dot(p - vec2(0.0, -0.35), p - vec2(0.0, -0.35)) * 0.72);
    float s1 = 1.24 * exp(-dot(p - vec2(2.35, 0.75), p - vec2(2.35, 0.75)) * 0.85);
    float s2 = 1.18 * exp(-dot(p - vec2(-2.30, -0.75), p - vec2(-2.30, -0.75)) * 0.85);
    h = max(h, max(s0, max(s1, s2)) - 0.14 + gravWave * 0.5);
    return h;
  }
  float sdTorus(vec3 p, vec2 t) {
    vec2 q = vec2(length(p.xz) - t.x, p.y);
    return length(q) - t.y;
  }
  vec2 mapWorld(vec3 p) {
    float h = heightAt(p.xz);
    float dTerr = (p.y - h) * 0.62;
    float gravLift = (uAnomaly.y > 0.5 && uAnomaly.y < 1.5) ? uAnomaly.x * 0.75 : 0.0;
    vec3 rp = p - vec3(0.0, 2.52 + gravLift + 0.14 * sin(uTime * 0.95), -0.35);
    float tilt = 0.32 + gravLift * 0.9;
    float ca = cos(tilt), sa = sin(tilt);
    rp.xy = mat2(ca, -sa, sa, ca) * rp.xy;
    float spin = uTime * (0.22 + gravLift * 1.4);
    float c2 = cos(spin), s2 = sin(spin);
    rp.xz = mat2(c2, -s2, s2, c2) * rp.xz;
    float dRing = sdTorus(rp, vec2(1.05, 0.055));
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
  vec3 skyColor(vec3 rd, vec3 sun1, vec3 sun2) {
    float y = clamp(rd.y, 0.0, 1.0);
    float elev = uEnv.x;
    float flare = (uAnomaly.y < 0.5) ? uAnomaly.x : 0.0;
    float eclipse = (uAnomaly.y > 2.5) ? uAnomaly.x : 0.0;
    float bio = (uAnomaly.y > 1.5 && uAnomaly.y < 2.5) ? uAnomaly.x : 0.0;

    vec3 zenDay = vec3(0.06, 0.11, 0.24);
    vec3 zenDusk = vec3(0.03, 0.04, 0.11);
    vec3 zen = mix(zenDusk, zenDay, elev);
    zen = mix(zen, vec3(0.02, 0.01, 0.06), eclipse * 0.85);

    vec3 horWarm = vec3(0.66, 0.31, 0.17);
    vec3 horCool = vec3(0.24, 0.36, 0.48);
    vec3 hor = mix(horWarm, horCool, elev * 0.55);
    hor = mix(hor, vec3(0.95, 0.52, 0.22), flare * 0.65);
    hor = mix(hor, vec3(0.18, 0.11, 0.30), eclipse * 0.80);
    hor = mix(hor, vec3(0.10, 0.38, 0.42), bio * 0.55);

    vec3 col = mix(hor, zen, pow(y, 0.52));

    // Primary sun (sweeps smoothly across the sky)
    float s1 = max(dot(rd, sun1), 0.0);
    vec3 s1Col = mix(vec3(1.0, 0.56, 0.22), vec3(1.0, 0.84, 0.58), elev * 0.5 + flare * 0.5);
    col += s1Col * pow(s1, 12.0 - flare * 5.0) * (0.58 + flare * 0.75);
    if (eclipse > 0.15) {
      float d = acos(clamp(s1, -1.0, 1.0));
      float corona = exp(-abs(d - 0.072) * 90.0) * 2.1 * eclipse;
      col += vec3(1.0, 0.48, 0.32) * corona;
      col *= mix(1.0, smoothstep(0.052, 0.070, d), eclipse);
    } else {
      col += s1Col * smoothstep(0.996, 0.9992, s1) * (2.2 + flare * 1.4);
    }

    // Secondary binary sun
    float s2 = max(dot(rd, sun2), 0.0);
    vec3 s2Col = vec3(0.42, 0.80, 1.0);
    col += s2Col * pow(s2, 22.0) * 0.42 + s2Col * smoothstep(0.9982, 0.9997, s2) * 1.6;

    // Aurora ribbons during bio surge or eclipse
    float aur = max(bio * 0.85, eclipse * 0.55);
    if (aur > 0.05) {
      float rib = sin(rd.x * 8.0 + uTime * 0.8 + sin(rd.z * 5.0)) * 0.5 + 0.5;
      float band = exp(-abs(rd.y - 0.30 - 0.08 * sin(rd.x * 3.2 + uTime * 0.4)) * 8.5);
      col += mix(vec3(0.10, 0.95, 0.78), vec3(0.75, 0.25, 0.98), rib) * band * aur * 0.55;
    }

    // Stars emerge at low sun / eclipse
    vec2 sp = floor(rd.xz / (rd.y + 0.35) * 90.0);
    float st = step(0.9955, hash21(sp)) * smoothstep(0.14, 0.60, y) * (1.0 - elev * 0.65 + eclipse * 0.8);
    col += vec3(0.85, 0.92, 1.0) * st * 0.7;
    return col;
  }
  void main() {
    vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / (0.5 * min(uRes.x, uRes.y));
    vec3 ww = normalize(uTa - uRo);
    vec3 uu = normalize(cross(ww, vec3(0.0, 1.0, 0.0)));
    vec3 vv = cross(uu, ww);
    vec3 rd = normalize(uv.x * uu + uv.y * vv + 1.65 * ww);

    float elev = mix(0.09, 0.46, uEnv.x);
    float az = uEnv.w;
    vec3 sun1 = normalize(vec3(cos(az) * cos(elev), sin(elev), sin(az) * cos(elev)));
    vec3 sun2 = normalize(vec3(-cos(az + 0.9) * 0.82, 0.42 + 0.12 * sin(uTime * 0.15), -sin(az + 0.9) * 0.82));
    vec3 sky = skyColor(rd, sun1, sun2);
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

    float flare = (uAnomaly.y < 0.5) ? uAnomaly.x : 0.0;
    float bio = (uAnomaly.y > 1.5 && uAnomaly.y < 2.5) ? uAnomaly.x : 0.0;
    float eclipse = (uAnomaly.y > 2.5) ? uAnomaly.x : 0.0;

    vec3 bioCol = mix(vec3(0.18, 0.85, 0.98), vec3(0.18, 1.0, 0.68), bio);
    vec3 sun1Col = mix(vec3(1.0, 0.58, 0.26), vec3(1.0, 0.86, 0.58), uEnv.x * 0.5 + flare * 0.5);
    sun1Col *= (1.0 - eclipse * 0.65 + flare * 0.55);

    if (mat >= 0.0) {
      vec3 p = uRo + rd * t;
      vec3 n = mat > 1.5 ? vec3(0.0, 1.0, 0.0) : calcNormal(p);
      float diff1 = max(dot(n, sun1), 0.0);
      float diff2 = max(dot(n, sun2), 0.0);
      float fres = pow(1.0 - max(dot(n, -rd), 0.0), 4.0);

      if (mat > 1.5) {
        float rip = sin(p.x * 5.0 + uTime * 1.4) * cos(p.z * 4.5 - uTime * 1.1) * 0.015;
        vec3 rn = normalize(vec3(rip, 1.0, rip * 0.8));
        vec3 refl = skyColor(reflect(rd, rn), sun1, sun2);
        col = mix(vec3(0.02, 0.04, 0.07), refl, 0.58 + 0.38 * fres);
        float shore = exp(-abs(heightAt(p.xz) - 0.02) * 8.0);
        col += bioCol * shore * (0.45 + 0.35 * bio + 0.25 * sin(uTime * (2.0 + bio * 4.0) + length(p.xz) * 2.0));
      } else if (mat > 0.5) {
        col = vec3(0.09, 0.10, 0.13) * (0.35 + diff1 * sun1Col + diff2 * vec3(0.35, 0.6, 0.9));
        col += mix(vec3(0.96, 0.52, 0.14), bioCol, bio) * (0.38 + 0.68 * fres);
      } else {
        vec3 rock = mix(vec3(0.05, 0.055, 0.075), vec3(0.13, 0.12, 0.15), smoothstep(0.2, 1.8, p.y));
        col = rock * (0.26 + 1.2 * diff1 * sun1Col + 0.45 * diff2 * vec3(0.38, 0.65, 0.95));
        float seam = exp(-abs(fract(p.y * 4.2) - 0.12) * 24.0) * smoothstep(0.08, 0.65, p.y);
        float pulse = 0.65 + 0.35 * sin(uTime * (1.6 + bio * 5.0) + p.x * 0.9 - p.z * 0.7);
        col += bioCol * seam * pulse * (0.50 + bio * 1.25);
        float r0 = exp(-abs(length(p.xz - vec2(0.0, -0.35)) - (0.55 + 0.08 * sin(uTime * 2.4))) * 14.0);
        float r1 = exp(-abs(length(p.xz - vec2(2.35, 0.75)) - (0.48 + 0.07 * sin(uTime * 2.1 + 1.5))) * 14.0);
        float r2 = exp(-abs(length(p.xz - vec2(-2.30, -0.75)) - (0.48 + 0.07 * sin(uTime * 2.2 + 3.0))) * 14.0);
        col += vec3(0.96, 0.51, 0.12) * r0 * 0.85;
        col += vec3(0.22, 0.74, 0.97) * r1 * 0.85;
        col += vec3(0.65, 0.55, 0.98) * r2 * 0.85;
        col += sun1Col * fres * 0.28;
      }
      // Animated volumetric fog density driven by uEnv.y
      float fogK = mix(0.0018, 0.0115, uEnv.y) * (1.0 + eclipse * 0.45 + flare * 0.35);
      float fog = 1.0 - exp(-t * t * fogK);
      col = mix(col, sky, clamp(fog, 0.0, 0.94));
    }

    // Subtle electrical arc scanline flash right when the circuit breaker trips
    if (uAnomaly.z > 0.01) {
      float scan = sin(gl_FragCoord.y * 0.45 + uTime * 42.0) * 0.5 + 0.5;
      col += vec3(0.96, 0.51, 0.12) * uAnomaly.z * scan * 0.28;
    }

    if (uMorph < 0.98) {
      vec2 g = abs(fract(gl_FragCoord.xy / 36.0 - 0.5) - 0.5) / fwidth(gl_FragCoord.xy / 36.0);
      float line = 1.0 - min(min(g.x, g.y), 1.0);
      vec3 flatBg = vec3(0.06, 0.062, 0.075) + vec3(0.08, 0.10, 0.14) * line * 0.45;
      col = mix(flatBg, col, smoothstep(0.0, 0.85, uMorph));
    }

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
  const uEnv = gl.getUniformLocation(prog, 'uEnv');
  const uAnomaly = gl.getUniformLocation(prog, 'uAnomaly');
  const uRo = gl.getUniformLocation(prog, 'uRo');
  const uTa = gl.getUniformLocation(prog, 'uTa');

  return {
    ok: true,
    render(w, h, t, morph, env, anomaly, ro, ta) {
      const pw = Math.max(160, Math.min(1280, Math.round(w)));
      const ph = Math.max(120, Math.min(720, Math.round(h)));
      if (canvas.width !== pw || canvas.height !== ph) { canvas.width = pw; canvas.height = ph; }
      gl.viewport(0, 0, pw, ph);
      gl.useProgram(prog);
      gl.uniform2f(uRes, pw, ph);
      gl.uniform1f(uTime, t);
      gl.uniform1f(uMorph, morph);
      gl.uniform4f(uEnv, env[0], env[1], env[2], env[3]);
      gl.uniform4f(uAnomaly, anomaly[0], anomaly[1], anomaly[2], anomaly[3]);
      gl.uniform3f(uRo, ro[0], ro[1], ro[2]);
      gl.uniform3f(uTa, ta[0], ta[1], ta[2]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      return true;
    },
  };
}

export const ALIEN_LIB = { alienCam, alienProject, alienCreate };
