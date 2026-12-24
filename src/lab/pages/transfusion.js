import { FLEX_CSS, FLEX_INIT, FLEX_JS, flexNav } from '../../flex-nav.js';
import { createTransfusion } from '../transfusion-runtime.js';

/* global document, window, requestAnimationFrame */
// Browser client. Inlined into the page with toString(), so it must stay self-contained.
function transfusionClient(createTransfusion) {
  const $ = (id) => document.getElementById(id);
  const rt = createTransfusion();
  let syncWs = null;
  const syncId = 'web-' + Math.random().toString(36).slice(2, 7);
  function connectSync() {
    try {
      const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
      syncWs = new WebSocket(proto + '//' + location.host + '/transfusion/ws');
      syncWs.onmessage = (ev) => {
        try {
          const m = JSON.parse(ev.data);
          if (m && m.type === 'sync' && m.cosm && m.sender !== syncId && typeof window.__transfusionReceive === 'function') {
            window.__transfusionReceive(m.cosm, m.rev);
          }
        } catch {}
      };
      syncWs.onclose = () => { setTimeout(connectSync, 2500); };
    } catch {}
  }
  function pushSync(cosm, parity, gzipBytes) {
    if (syncWs && syncWs.readyState === 1) {
      try { syncWs.send(JSON.stringify({ type: 'push', cosm, parity, gzipBytes, sender: syncId })); } catch {}
    }
  }
  connectSync();
  const cv = $('gl');
  const gl = cv.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
  if (!gl) { $('status').textContent = 'This browser has no WebGL2, so the scene cannot be drawn.'; return; }

  // ---- fixed renderer: it reads the draw list and never changes when a patch lands ----
  const VS_GEO = `#version 300 es
precision highp float;
layout(location=0) in vec4 aPos;
layout(location=1) in float aKind;
uniform vec3 uAng;
uniform vec2 uCenter;
uniform float uTurn, uSlice, uAspect, uPt, uBreath, uFit;
out float vW, vGlow, vKind;
void main() {
  vec4 p = aPos; float c, s;
  c = cos(uAng.x); s = sin(uAng.x); p = vec4(c*p.x - s*p.w, p.y, p.z, s*p.x + c*p.w);
  c = cos(uAng.y); s = sin(uAng.y); p = vec4(p.x, c*p.y - s*p.w, p.z, s*p.y + c*p.w);
  c = cos(uAng.z); s = sin(uAng.z); p = vec4(p.x, p.y, c*p.z - s*p.w, s*p.z + c*p.w);
  c = cos(uTurn); s = sin(uTurn); p = vec4(c*p.x - s*p.z, p.y, s*p.x + c*p.z, p.w);
  c = cos(0.35); s = sin(0.35); p = vec4(p.x, c*p.y - s*p.z, s*p.y + c*p.z, p.w);
  p *= 1.0 + uBreath * 0.24;
  vW = p.w; vKind = aKind;
  vGlow = exp(-pow((p.w - uSlice) * 3.8, 2.0));
  float k = 1.0 / max(0.4, 2.6 - p.w);
  vec3 q = p.xyz * k * uFit;
  float z = q.z + 4.2;
  gl_Position = vec4(q.x * 1.65 / uAspect + uCenter.x * z, q.y * 1.65 + uCenter.y * z, (z - 0.1) / 20.0 * z, z);
  gl_PointSize = clamp(uPt * k * (3.2 / max(0.6, z)) * (1.0 + 0.9 * vGlow + uBreath * 0.7), 1.5, 40.0);
}`;
  const FS_GEO = `#version 300 es
precision highp float;
in float vW, vGlow, vKind;
uniform vec3 uCol;
out vec4 o;
void main() {
  float a = 0.8;
  if (vKind > 0.5) {
    vec2 d = gl_PointCoord - 0.5; float r2 = dot(d, d);
    if (r2 > 0.25) discard;
    a = exp(-r2 * 10.0) * (0.4 + 0.6 * vGlow);
  }
  float t = clamp(vW * 0.45 + 0.5, 0.0, 1.0);
  vec3 hi = mix(uCol, vec3(1.0, 0.94, 0.84), 0.45);
  vec3 c = mix(uCol * 0.35, uCol, smoothstep(0.0, 0.5, t));
  c = mix(c, hi, smoothstep(0.5, 1.0, t));
  o = vec4(mix(c, vec3(1.0, 0.95, 0.86), vGlow * 0.4), a);
}`;
  const VS_TRI = `#version 300 es
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;
  const FS_JULIA = `#version 300 es
precision highp float;
uniform vec2 uRes, uCenter;
uniform vec3 uAng, uCol;
uniform float uSlice, uBreath, uTurn, uFit;
out vec4 o;
vec4 C;
vec4 qm(vec4 a, vec4 b) { return vec4(a.x*b.x - dot(a.yzw, b.yzw), a.x*b.yzw + b.x*a.yzw + cross(a.yzw, b.yzw)); }
float map(vec3 p, out float trap) {
  vec4 z = vec4(p, uSlice * 0.72), d = vec4(1.0, 0.0, 0.0, 0.0);
  float r2 = 0.0; trap = 1e6;
  for (int i = 0; i < 9; i++) {
    d = 2.0 * qm(z, d); z = qm(z, z) + C; r2 = dot(z, z);
    trap = min(trap, abs(z.w) + length(z.xz) * 0.35);
    if (r2 > 16.0) break;
  }
  float r = sqrt(r2);
  return 0.5 * r * log(max(r, 1e-4)) / max(length(d), 1e-4);
}
void main() {
  vec3 a = uAng * 0.65;
  C = vec4(-0.24 + 0.24 * cos(a.x) + uBreath * 0.13, 0.58 + 0.20 * sin(a.y), 0.18 * sin(a.z + a.x * 0.5), 0.22 * cos(a.y - a.z));
  vec2 uv = (gl_FragCoord.xy - 0.5 * uRes - uCenter * 0.5 * uRes) / min(uRes.x, uRes.y);
  vec3 bg = vec3(0.078, 0.075, 0.071) + uCol * exp(-dot(uv, uv) * 3.2) * (0.10 + 0.09 * uBreath);
  float dist = 5.8 / (uFit * (1.0 + uBreath * 0.12));
  vec3 ro = vec3(0.0, 0.0, dist), rd = normalize(vec3(uv, -1.65));
  float t = 0.0, trap = 0.0; bool hit = false;
  // everything lives inside a radius-1.7 ball: skip rays that miss it, start marching at its edge
  float b = dot(ro, rd), disc = b * b - dot(ro, ro) + 2.89;
  if (disc > 0.0) {
    float sq = sqrt(disc), end = -b + sq; t = max(0.0, -b - sq);
    float cy = cos(uTurn), sy = sin(uTurn), cx = cos(0.22), sx = sin(0.22);
    mat3 m = mat3(cy, 0.0, -sy, 0.0, 1.0, 0.0, sy, 0.0, cy) * mat3(1.0, 0.0, 0.0, 0.0, cx, sx, 0.0, -sx, cx);
    ro = m * ro; rd = m * rd;
    for (int i = 0; i < 96; i++) {
      float d = map(ro + rd * t, trap);
      if (d < 0.0009) { hit = true; break; }
      t += min(d * 0.85, 0.22);
      if (t > end) break;
    }
  }
  if (!hit) { o = vec4(bg, 1.0); return; }
  vec3 p = ro + rd * t, n; float tt; vec2 e = vec2(0.0009, -0.0009);
  n = normalize(e.xyy * map(p + e.xyy, tt) + e.yyx * map(p + e.yyx, tt) + e.yxy * map(p + e.yxy, tt) + e.xxx * map(p + e.xxx, tt));
  vec3 l = normalize(vec3(0.8, 0.9, 0.6)), l2 = normalize(vec3(-0.7, -0.4, 0.5));
  float fres = pow(1.0 - max(dot(n, -rd), 0.0), 3.0), glow = exp(-trap * 2.4);
  float spec = pow(max(dot(reflect(-l, n), -rd), 0.0), 28.0);
  vec3 hi = mix(uCol, vec3(1.0, 0.92, 0.78), 0.45);
  vec3 c = vec3(0.11, 0.095, 0.088) * (0.35 + 0.85 * max(dot(n, l), 0.0))
         + uCol * (glow * 0.85 + max(dot(n, l2), 0.0) * 0.35 + fres * (0.75 + uBreath * 0.5))
         + hi * (spec * 0.85 + pow(glow, 3.0) * 0.55);
  c = c / (1.0 + c * 0.55);
  o = vec4(pow(max(c, 0.0), vec3(1.0 / 2.2)), 1.0);
}`;
  const shader = (type, src) => {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  };
  const program = (vs, fs, names) => {
    const p = gl.createProgram();
    gl.attachShader(p, shader(gl.VERTEX_SHADER, vs)); gl.attachShader(p, shader(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const loc = { p };
    for (const n of names) loc[n] = gl.getUniformLocation(p, n);
    return loc;
  };
  const geo = program(VS_GEO, FS_GEO, ['uAng', 'uCenter', 'uTurn', 'uSlice', 'uAspect', 'uPt', 'uBreath', 'uFit', 'uCol']);
  const jul = program(VS_TRI, FS_JULIA, ['uRes', 'uCenter', 'uAng', 'uCol', 'uSlice', 'uBreath', 'uTurn', 'uFit']);

  const TAU = Math.PI * 2;
  function tesseract() {
    const lines = [], pts = [];
    const v = (n, s) => [n & 1 ? s : -s, n & 2 ? s : -s, n & 4 ? s : -s, n & 8 ? s : -s];
    for (const s of [1, 0.52]) for (let n = 0; n < 16; n++) for (let b = 0; b < 4; b++) {
      const m = n ^ (1 << b);
      if (m < n) continue;
      const p = v(n, s), q = v(m, s);
      lines.push(...p, 0, ...q, 0);
      for (let k = 0; k < 160; k++) pts.push(...p.map((x, c) => x + (q[c] - x) * k / 159), 1);
    }
    for (let n = 0; n < 16; n++) lines.push(...v(n, 1), 0, ...v(n, 0.52), 0);
    return [lines, pts];
  }
  function clifford() {
    const lines = [], pts = [], R = 0.98, N = 20000;
    const at = (a, b) => [Math.cos(a) * R, Math.sin(a) * R, Math.cos(b) * R, Math.sin(b) * R];
    for (let n = 0; n < N; n++) pts.push(...at(n / N * TAU * 37, n / N * TAU), 1);
    for (let r = 0; r < 16; r++) for (let s = 0; s < 48; s++) lines.push(...at(s / 48 * TAU, r / 16 * TAU), 0, ...at((s + 1) / 48 * TAU, r / 16 * TAU), 0);
    return [lines, pts];
  }
  function hopf() {
    const lines = [], pts = [], R = 1.42;
    for (let f = 0; f < 36; f++) {
      const eta = 0.28 + (f % 4) * 0.28, phi = f / 36 * TAU, se = Math.sin(eta) * R, ce = Math.cos(eta) * R;
      const at = (x) => [Math.cos(x + phi) * se, Math.sin(x + phi) * se, Math.cos(x) * ce, Math.sin(x) * ce];
      for (let s = 0; s < 96; s++) { lines.push(...at(s / 96 * TAU), 0, ...at((s + 1) / 96 * TAU), 0); pts.push(...at(s / 96 * TAU), 1); }
    }
    return [lines, pts];
  }
  const upload = (arr) => {
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(arr), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 20, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 1, gl.FLOAT, false, 20, 16);
    return { vao, count: arr.length / 5 };
  };
  const shapes = [tesseract(), clifford(), hopf()].map((s) => s.map(upload));
  const empty = gl.createVertexArray();

  // ---- frame loop ----
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let moving = !calm.matches;
  let scale = 1, slowRun = 0, turn = 0.35, acc = 0, lastT = 0, warm = 0, W = 0, H = 0, view = { x: 0, y: 0, fit: 1 };
  const frames = { total: 0, over167: 0, dropped: 0, work: 0, maxWork: 0, longWork: 0, refresh: 16.7, log: null };
  const recent = [];
  const waiting = [];

  function measure() {
    const wide = innerWidth >= 980;
    const cap = Math.min(devicePixelRatio || 1, 2.5) * scale;
    W = Math.round(innerWidth * cap); H = Math.round(innerHeight * cap);
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    if (wide) view = { x: Math.min(0.3, 400 / innerWidth), y: 0.06, fit: 1 };
    else {
      const top = $('head').getBoundingClientRect().bottom, bottom = $('dock').getBoundingClientRect().top;
      const mid = (top + bottom) / 2 - cv.getBoundingClientRect().top, room = Math.max(120, bottom - top);
      view = { x: 0, y: 1 - 2 * mid / innerHeight, fit: Math.min(0.95, room / innerWidth * 1.05) };
    }
  }
  addEventListener('resize', measure);

  function paint(ops) {
    const mode = ops[2], breath = moving ? ops[18] : 0;
    gl.viewport(0, 0, W, H);
    const P = mode === 3 ? jul : geo;
    gl.useProgram(P.p);
    gl.uniform3f(P.uAng, ops[6], ops[7], ops[8]);
    gl.uniform3f(P.uCol, ops[14], ops[15], ops[16]);
    gl.uniform2f(P.uCenter, view.x, view.y);
    gl.uniform1f(P.uSlice, ops[3]);
    gl.uniform1f(P.uBreath, breath);
    gl.uniform1f(P.uTurn, turn);
    gl.uniform1f(P.uFit, mode === 3 ? view.fit : view.fit * 1.9 * Math.min(1, W / H * 0.95));
    if (mode === 3) {
      gl.disable(gl.BLEND); gl.bindVertexArray(empty);
      gl.uniform2f(P.uRes, W, H);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    } else {
      gl.clearColor(0.078, 0.075, 0.071, 1); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
      gl.uniform1f(P.uAspect, W / H);
      gl.uniform1f(P.uPt, (mode === 1 ? 4 : 9) * W / innerWidth);
      const [lines, pts] = shapes[mode];
      gl.bindVertexArray(lines.vao); gl.drawArrays(gl.LINES, 0, lines.count);
      gl.bindVertexArray(pts.vao); gl.drawArrays(gl.POINTS, 0, pts.count);
    }
  }

  function frame(t) {
    const t0 = performance.now();
    const gap = lastT ? t - lastT : 0;
    lastT = t;
    if (gap > 0 && gap < 500) {
      recent.push(gap); if (recent.length > 60) recent.shift();
      if (++warm === 60) { frames.refresh = [...recent].sort((a, b) => a - b)[12]; document.body.dataset.ready = '1'; }
      if (warm > 60) {
        frames.total++;
        // one frame at 60 Hz, plus 1 ms for timestamp jitter
        if (gap > 16.7) frames.over167++;
        if (gap > Math.max(16.7, frames.refresh) + 1) frames.dropped++;
        if (frames.log) frames.log.push(gap);
      }
      // give up resolution before giving up frames
      slowRun = gap > 21 ? slowRun + 1 : Math.max(0, slowRun - 0.25);
      if (slowRun >= 4 && scale > 0.4) { scale *= 0.82; slowRun = 0; measure(); }
    }
    acc = Math.min(acc + gap / 1000 * rt.TICK_HZ, 6);
    // half a tick of slack, so timestamp jitter at 60 Hz does not alternate between 0 and 2 ticks
    while (acc >= 0.5) { rt.tick(moving); if (moving) turn += 0.0035; acc -= 1; }

    // frame boundary: at most one patch goes live here, before anything is drawn
    const job = waiting.shift();
    let landed;
    if (job) landed = rt.commit(job.staged);
    paint(rt.draw());
    $('counter').textContent = rt.counter.toLocaleString('en-US');
    const spent = performance.now() - t0;
    frames.work = spent; frames.maxWork = Math.max(frames.maxWork, warm > 60 ? spent : 0);
    if (warm > 60 && spent > 16.7) frames.longWork++;
    if (job) job.done({ ...landed, workMs: spent });
    requestAnimationFrame(frame);
  }

  // ---- patch log ----
  const log = [];           // accepted patches, in order: { bytes, spec, source }
  let at = -1, rewrites = 0, rejects = 0, busy = 0;
  const land = (staged) => new Promise((done) => waiting.push({ staged, done }));
  async function gzipSize(bytes) {
    if (typeof CompressionStream === 'undefined') return null;
    return (await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer()).byteLength;
  }
  // Every live change goes through here: compile, verify, wait for the frame boundary, swap.
  async function rewrite(spec, { fault, append = true, bytes, quiet } = {}) {
    busy++;
    try {
      const staged = await rt.stage(bytes || spec, fault);
      const r = await land(staged);
      if (append) { log.push({ bytes: staged.bytes, spec: { ...spec }, source: rt.formatCosm(spec) }); at = log.length - 1; }
      rewrites++;
      const out = { ok: true, ...r, bytes: staged.bytes.length, compileMs: staged.compileMs, verifyMs: staged.verifyMs, parity: staged.parity };
      if (!quiet) { out.gzip = await gzipSize(staged.bytes); show(out); }
      return out;
    } catch (e) {
      if (!(e instanceof rt.Rejected)) throw e;
      rejects++;
      return { ok: false, stage: e.stage, reason: e.message };
    } finally { busy--; }
  }

  // ---- interface ----
  const say = (text, bad) => { $('status').textContent = text; $('status').classList.toggle('bad', !!bad); };
  const current = () => log[at].spec;
  function showSource(source, before) {
    const old = new Set((before || source).split(' '));
    $('source').replaceChildren(...source.split(' ').flatMap((t, n) => {
      const el = document.createElement(old.has(t) ? 'span' : 'mark'); el.textContent = t;
      return n ? [' ', el] : [el];
    }));
  }
  function showCounts() {
    $('n').textContent = rewrites.toLocaleString('en-US') + (rewrites === 1 ? ' time' : ' times');
    $('t-drop').textContent = frames.dropped.toLocaleString('en-US');
    $('t-drop').classList.toggle('bad', frames.dropped > 0);
    $('t-reject').textContent = rejects;
    if (log.length) {
      const s = $('scrub');
      if (+s.max !== log.length - 1) s.max = log.length - 1;
      if (document.activeElement !== s || !scrubbing) s.value = at;
      s.disabled = log.length < 2;
      $('where').textContent = at === 0 ? 'Original' : 'Patch ' + at.toLocaleString('en-US') + ' of ' + (log.length - 1).toLocaleString('en-US');
      s.setAttribute('aria-valuetext', $('where').textContent);
    }
  }
  function show(r) {
    $('t-size').textContent = r.bytes + ' B';
    $('t-gzip').textContent = r.gzip == null ? 'n/a' : r.gzip + ' B';
    $('t-swap').textContent = r.latencyMs.toFixed(1) + ' ms';
    $('t-parity').textContent = r.parity.slice(0, 12);
    $('t-parity').title = r.parity;
    showCounts();
  }
  setInterval(showCounts, 250);

  function stamp(reason) {
    const el = $('stamp');
    $('why').textContent = reason;
    el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
  }

  window.__transfusionReceive = (cosm) => { apply(cosm, true); };
  async function apply(text, fromSync = false) {
    let edit;
    const before = log[at].source;
    try { edit = rt.interpret(text, current()); }
    catch (e) { rejects++; showCounts(); stamp(e.message); say('Rejected before compiling: ' + e.message + '.', true); return; }
    const next = rt.formatCosm(edit.spec);
    if (next === before && edit.spec.layoutHash === undefined) {
      say(edit.unknown.length ? 'Nothing here matches a known edit. Try a color, a shape, breathe, slice, faster or slower.' : 'The app already does that.', true);
      return;
    }
    const r = await rewrite(edit.spec);
    if (!r.ok) { rejected(r); return; }
    showSource(next, before);
    if (!fromSync) pushSync(next, r.parity || "", r.gzip || 315);
    say('Live in ' + r.latencyMs.toFixed(1) + ' ms at counter ' + r.counter.toLocaleString('en-US') + '.' + (edit.unknown.length ? ' Skipped: ' + edit.unknown.join(', ') + '.' : ''));
  }
  function rejected(r) {
    showCounts(); stamp(r.reason);
    say('Rejected: ' + r.reason + '. ' + (at === 0 ? 'The original' : 'Patch ' + at) + ' is still running.', true);
  }
  let faultAt = 0;
  async function sendBroken() {
    rejected(await rewrite(current(), { fault: rt.FAULTS[faultAt++ % rt.FAULTS.length] }));
  }

  // Scrubbing replays stored patch bytes through the same gate. Only the newest position is worth staging.
  let scrubbing = false, wanted = null;
  async function scrubTo(n) {
    wanted = n;
    if (scrubbing) return;
    scrubbing = true;
    try {
      while (wanted !== null && wanted !== at) {
        const to = wanted; wanted = null;
        const before = log[at].source;
        const r = await rewrite(log[to].spec, { bytes: log[to].bytes, append: false });
        if (!r.ok) { rejected(r); break; }
        at = to; showSource(log[at].source, before); showCounts();
      }
      say((at === 0 ? 'Running the original again' : 'Running ' + $('where').textContent.toLowerCase()) + '. The counter kept going: ' + rt.counter.toLocaleString('en-US') + '.');
    } finally { scrubbing = false; }
  }

  // One small, smooth change per patch: 1,000 programs that add up to one continuous motion.
  const hsl = (h, s, l) => '#' + [0, 8, 4].map((n) => {
    const k = (n + h / 30) % 12;
    return Math.round(255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0');
  }).join('');
  let storming = false;
  async function storm(count = 1000) {
    if (storming) { storming = false; return; }
    storming = true;
    const btn = $('storm'); btn.textContent = 'Stop';
    const base = { ...current() }, first = log[at].source, d0 = frames.dropped;
    const h0 = 25 + Math.random() * 40;
    const at1 = (n) => {
      const p = n / count, w = Math.sin(p * Math.PI);
      return { ...base, layoutHash: undefined, color: hsl((h0 + p * 360) % 360, 0.82, 0.6), slice: +(base.slice * (1 - w) + 0.45 * Math.sin(p * TAU) * w).toFixed(3), breath: +(base.breath + (0.8 - base.breath) * w).toFixed(3), xw: +(base.xw + 0.5 * w).toFixed(3) };
    };
    let done = 0;
    const ms = [];
    while (storming && done < count) {
      // two in flight: one waiting for the next frame while the following one verifies
      const pair = await Promise.all([rewrite(at1(done + 1), { quiet: true }), done + 1 < count ? rewrite(at1(done + 2), { quiet: true }) : null]);
      for (const r of pair) if (r) { done++; ms.push(r.latencyMs); }
      if (done % 50 === 0) say(done.toLocaleString('en-US') + ' of ' + count.toLocaleString('en-US') + ' patches swapped in.');
    }
    ms.sort((a, b) => a - b);
    storming = false; btn.textContent = 'Swap 1,000 patches';
    showSource(log[at].source, first);
    const last = log[at];
    show({ bytes: last.bytes.length, gzip: await gzipSize(last.bytes), latencyMs: ms[ms.length >> 1], parity: (await rt.verify(last.bytes)).parity });
    const dropped = frames.dropped - d0;
    say(done.toLocaleString('en-US') + ' patches swapped in, median ' + ms[ms.length >> 1].toFixed(1) + ' ms, ' + (dropped === 0 ? 'no frames dropped.' : dropped + (dropped === 1 ? ' frame' : ' frames') + ' dropped.'));
    return { done, dropped };
  }

  let playing = false;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  async function demo() {
    if (playing) return;
    playing = true; $('play').disabled = true;
    try {
      const box = $('edit');
      const type = async (text) => { box.value = ''; for (const c of text) { box.value += c; await sleep(32); } await sleep(250); await apply(text); box.value = ''; };
      await type('make it breathe, turn it red');
      await sleep(3000);
      await sendBroken();
      await sleep(2300);
      await type('fold it into a tesseract, blue');
      await sleep(2300);
      const end = log.length - 1;
      for (let n = end - 1; n >= Math.max(0, end - 2); n--) { await scrubTo(n); await sleep(850); }
      await scrubTo(end);
      say('Rewritten while running. The counter is at ' + rt.counter.toLocaleString('en-US') + ' and never went back.');
    } finally { playing = false; $('play').disabled = false; }
  }

  $('form').onsubmit = (e) => { e.preventDefault(); const v = $('edit').value.trim(); if (v) { apply(v); $('edit').select(); } };
  document.querySelectorAll('[data-say]').forEach((b) => { b.onclick = () => { $('edit').value = b.dataset.say; apply(b.dataset.say); }; });
  $('broken').onclick = sendBroken;
  $('storm').onclick = () => storm();
  $('play').onclick = demo;
  $('scrub').oninput = (e) => scrubTo(+e.target.value);
  const motion = () => { $('motion').textContent = moving ? 'Pause motion' : 'Play motion'; };
  $('motion').onclick = () => { moving = !moving; motion(); };
  motion();

  let drag = null;
  cv.onpointerdown = (e) => { drag = [e.clientX, e.clientY]; cv.setPointerCapture(e.pointerId); };
  cv.onpointermove = (e) => { if (!drag) return; rt.nudge((e.clientX - drag[0]) * 0.007, (e.clientY - drag[1]) * 0.007); drag = [e.clientX, e.clientY]; };
  cv.onpointerup = cv.onpointercancel = () => { drag = null; };
  document.addEventListener('visibilitychange', () => { lastT = 0; });

  rt.stage(rt.BOOT).then((staged) => {
    rt.commit(staged); rt.draw();
    log.push({ bytes: staged.bytes, spec: { ...rt.BOOT }, source: rt.formatCosm(rt.BOOT) }); at = 0;
    showSource(log[0].source); showCounts(); measure();
    gzipSize(staged.bytes).then((g) => { $('t-size').textContent = staged.bytes.length + ' B'; $('t-gzip').textContent = g + ' B'; $('t-parity').textContent = staged.parity.slice(0, 12); });
    document.fonts?.ready.then(measure);
    requestAnimationFrame(frame);
  }).catch((e) => say('Could not start: ' + e.message, true));

  // test and bench hook
  window.__transfusion = { rt, frames, rewrite, apply, scrubTo, storm, sendBroken, log, get rewrites() { return rewrites; }, get rejects() { return rejects; }, get at() { return at; }, get scale() { return scale; }, get busy() { return busy; } };
}

export function renderTransfusionPage() {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<title>Transfusion: an app rewritten while it runs</title>
<meta name="description" content="Edit a running 4D scene. Each edit compiles to a small WebAssembly patch, is verified, and swaps in between two frames without a restart.">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Google+Sans+Code:wght@400;500&family=Google+Sans+Flex:wght@400;500;600&display=swap" rel="stylesheet">
<style>
:root{color-scheme:dark;--bg:#141312;--fg:#faf9f7;--mut:#b3aca4;--line:rgba(255,244,230,.2);--field:rgba(20,19,18,.72);--brand:#f38020;--bad:#ff8a80;--mono:'Google Sans Code',ui-monospace,monospace}
*{box-sizing:border-box}
html,body{margin:0;height:100%;overflow:hidden;background:var(--bg);color:var(--fg);font:400 15px/1.45 'Google Sans Flex',system-ui,sans-serif;-webkit-font-smoothing:antialiased}
canvas{position:fixed;left:var(--fx-l);top:var(--fx-t);width:calc(100% - var(--fx-l));height:calc(100lvh - var(--fx-t));display:block;cursor:grab;touch-action:none}
canvas:active{cursor:grabbing}
main{position:fixed;inset:var(--fx-t) 0 auto var(--fx-l);height:calc(100dvh - var(--fx-t));pointer-events:none;display:grid;grid-template:auto 1fr auto / 380px 1fr;padding:32px 36px 28px;gap:24px 48px}
main :is(button,input,form,.source){pointer-events:auto}
h1{margin:0;font-size:clamp(30px,3vw,44px);line-height:1.08;font-weight:500;letter-spacing:-.025em;text-wrap:balance}
h1 b{font-weight:500;color:var(--brand);font-variant-numeric:tabular-nums}
.count{margin:16px 0 0;color:var(--mut)}
.count output{color:var(--fg);font-family:var(--mono);font-variant-numeric:tabular-nums}
#head{grid-area:1/1}
#dock{grid-area:3/1;display:grid;gap:14px}
#data{grid-area:1/2;justify-self:end;margin:0;display:grid;grid-template-columns:auto auto;gap:5px 20px;font-size:13.5px;align-content:start}
#data div{display:contents}
#data,#head,#status,.source,#time{text-shadow:0 0 10px var(--bg),0 0 3px var(--bg)}
#data dt{color:var(--mut)}
#data dd{margin:0;text-align:right;font-family:var(--mono);font-variant-numeric:tabular-nums;min-width:12ch}
.bad{color:var(--bad)!important}
.source{margin:0;font:400 12.5px/1.6 var(--mono);color:var(--mut);overflow-wrap:anywhere;user-select:text}
mark{background:none;color:var(--fg);text-decoration:underline;text-decoration-color:var(--brand);text-underline-offset:4px;text-decoration-thickness:2px}
form{display:flex;gap:8px}
input[type=text]{flex:1;min-width:0;height:44px;padding:0 14px;font:inherit;font-size:16px;color:var(--fg);background:var(--field);border:1px solid var(--line);border-radius:8px}
input::placeholder{color:var(--mut)}
button{height:36px;padding:0 13px;font:inherit;font-size:14px;color:var(--fg);background:var(--field);border:1px solid var(--line);border-radius:8px;cursor:pointer;white-space:nowrap}
button:hover{border-color:var(--fg)}
button:disabled{opacity:.5;cursor:default}
form button{height:44px;padding:0 18px;background:var(--brand);border-color:var(--brand);color:#141312;font-weight:600}
form button:hover{background:#ff9640;border-color:#ff9640}
:focus-visible{outline:2px solid var(--fg);outline-offset:2px}
.row{display:flex;flex-wrap:wrap;gap:8px}
#status{margin:0;min-height:2.9em;font-size:14px;color:var(--fg)}
#time{grid-area:3/2;align-self:end;display:grid;grid-template-columns:1fr auto;gap:8px 16px;align-items:center;max-width:720px;width:100%;justify-self:end}
#time label{font-size:14px}
#time output{font-size:14px;color:var(--mut);font-variant-numeric:tabular-nums}
#scrub{grid-column:1/-1;width:100%;height:28px;margin:0;accent-color:var(--brand);cursor:pointer}
#scrub:disabled{opacity:.45;cursor:default}
#time .row{grid-column:1/-1;justify-content:flex-end}
#stamp{position:fixed;left:calc(50% + var(--fx-l) / 2 + min(15vw,200px));top:47%;transform:translate(-50%,-50%);max-width:min(440px,calc(100vw - 32px));padding:14px 24px;text-align:center;pointer-events:none;visibility:hidden;background:rgba(20,19,18,.88);border:2px solid var(--bad);border-radius:8px}
#stamp strong{display:block;font-size:clamp(34px,4vw,56px);line-height:1.1;font-weight:600;color:var(--bad)}
#stamp span{font-size:14px}
#stamp.on{animation:stamp 1.9s cubic-bezier(.2,.8,.2,1) both}
@keyframes stamp{0%{visibility:visible;opacity:0;scale:1.12}8%,78%{visibility:visible;opacity:1;scale:1}100%{visibility:hidden;opacity:0;scale:1}}
@media (prefers-reduced-motion:reduce){#stamp.on{animation-name:hold}@keyframes hold{0%,99%{visibility:visible}100%{visibility:hidden}}}
@media (min-width:980px) and (max-height:720px){main{padding:20px 28px;gap:12px 40px}h1{font-size:28px}.count{margin-top:8px}#dock{gap:10px}}
@media (max-width:979px){
main{display:flex;flex-direction:column;gap:0;padding:14px 16px max(12px,env(safe-area-inset-bottom))}
h1{font-size:25px}.count{margin-top:6px;font-size:14px}
#dock{margin-top:auto;gap:9px}
#data{order:2;justify-self:stretch;grid-template-columns:repeat(3,1fr);gap:7px 12px;font-size:12.5px;margin-top:9px}
#data div{display:block}#data dd{text-align:left;min-width:0}
#time{order:3;margin-top:9px;gap:0 12px;max-width:none}
.source{font-size:11.5px;line-height:1.5}
#status{font-size:13.5px}
#dock .row,#time .row{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;margin:0 -16px;padding:2px 16px;justify-content:flex-start}
#dock .row>*,#time .row>*{flex:none}
#stamp{left:calc(50% + var(--fx-l) / 2);top:34%}
}
${FLEX_CSS}</style>
<script>${FLEX_INIT}</script>
</head>
<body>
${flexNav({ path: '/transfusion' })}
<canvas id="gl" aria-label="A four-dimensional shape, rotating. Drag to turn it through the fourth dimension."></canvas>
<main>
  <header id="head">
    <h1>This app was rewritten <b id="n">0 times</b>. It never restarted.</h1>
    <p class="count">Running counter <output id="counter">0</output></p>
  </header>
  <dl id="data">
    <div><dt>Patch size</dt><dd id="t-size">…</dd></div>
    <div><dt>Gzipped</dt><dd id="t-gzip">…</dd></div>
    <div><dt>Edit to live</dt><dd id="t-swap">no edits yet</dd></div>
    <div><dt>Dropped frames</dt><dd id="t-drop">0</dd></div>
    <div><dt>Rejected</dt><dd id="t-reject">0</dd></div>
    <div><dt>Parity hash</dt><dd id="t-parity">…</dd></div>
  </dl>
  <section id="dock" aria-label="Edit the running app">
    <p class="source" id="source"></p>
    <form id="form">
      <input id="edit" type="text" aria-label="Describe an edit, or paste .cosm source" placeholder="make it breathe, turn it red" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="go">
      <button>Apply</button>
    </form>
    <div class="row">
      <button type="button" data-say="make it breathe, turn it red">Breathe, red</button>
      <button type="button" data-say="tesseract, blue">Tesseract, blue</button>
      <button type="button" data-say="hopf fibration, gold">Hopf, gold</button>
      <button type="button" data-say="julia, green, slice deeper">Julia, slice deeper</button>
      <button type="button" id="broken">Send broken patch</button>
    </div>
    <p id="status" role="status"></p>
  </section>
  <section id="time" aria-label="Patch history">
    <label for="scrub">Patch history</label><output id="where" for="scrub">Original</output>
    <input id="scrub" type="range" min="0" max="0" value="0" disabled>
    <div class="row">
      <button type="button" id="play">Play the demo</button>
      <button type="button" id="storm">Swap 1,000 patches</button>
      <button type="button" id="motion">Pause motion</button>
    </div>
  </section>
</main>
<div id="stamp" aria-hidden="true"><strong>REJECTED</strong><span id="why"></span></div>
<script>
var __name = (f) => f;
${FLEX_JS}
(${transfusionClient.toString()})(${createTransfusion.toString()});
</script>
</body>
</html>`;
}
