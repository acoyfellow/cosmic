import { page } from '../shell.js';

// Runs in the browser. It uses only what /world3d.js exports, the same as any other page could.
export const WORLD3D_DEMO = String.raw`
import { createWorld3D, Frame } from '/world3d.js';

const $ = (id) => document.getElementById(id);
const canvas = $('w3-canvas'), slider = $('w3-time'), play = $('w3-play');
const { sin, cos, max, min, abs, hypot, atan2, PI } = Math;
const phone = matchMedia('(pointer: coarse)').matches, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ----- land: a hilly island with a flat walk around it -----
const WALK = 21;
const smooth = (a, b, v) => { const t = max(0, min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
function height(x, z) {
  const r = hypot(x, z), bumps = sin(x * .17 + 1) * cos(z * .14) * 1.4 + sin(x * .06 - z * .08) * 1.8;
  const land = 4 + bumps + 5 * (1 - smooth(0, 15, r));
  const flat = 1 - smooth(2, 5, abs(r - WALK));
  return (land * (1 - flat) + 3.6 * flat) * (1 - smooth(27, 46, r)) - 6 * smooth(27, 52, r);
}
const onPath = (x, z) => 1 - smooth(1.1, 2, abs(hypot(x, z) - WALK));

let world;
try {
  world = createWorld3D(canvas, {
    terrain: { heightFn: height, radius: 60, colorFn: (x, z) => [.3, .21, .12, onPath(x, z) * .9] },
    sea: true,
    grass: { count: phone ? 7000 : 14000, filter: (x, z) => onPath(x, z) < .1 && hypot(x, z) > 3.4 },
    shadow: { size: phone ? 1024 : 2048 },
    msaa: phone ? 2 : 4,
    webgl1: new URLSearchParams(location.search).has('webgl1'),
  });
} catch (e) {
  $('w3-fail').hidden = false;
  $('w3-fail').textContent = 'This browser cannot draw the scene. ' + e.message;
  throw e;
}

// ----- things that never move are uploaded once -----
let seed = 7;
const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
const at = (r, a) => [cos(a) * r, height(cos(a) * r, sin(a) * r), sin(a) * r];
for (let i = 0; i < 46; i++) {
  const [x, y, z] = at(5 + rnd() * 34, rnd() * 6.28), s = .4 + rnd() * 1.3, g = .8 + rnd() * .4;
  if (onPath(x, z) < .1 && y > -1) world.staticBox([x, y + s * .2, z], [s * 1.3, s, s], [.23 * g, .205 * g, .18 * g], { yaw: rnd() * 6, taper: .65 });
}
for (let i = 0; i < 26; i++) {
  const [x, y, z] = at(i % 2 ? 7 + rnd() * 9 : 25.5 + rnd() * 5, i * 2.4 + rnd()), s = .8 + rnd() * .5, yaw = rnd() * 6;
  world.staticLimb([x, y - .3, z], [x, y + 2.6 * s, z], .17 * s, [.16, .09, .05], { taper: .6 });
  for (let k = 0; k < 3; k++) world.staticBox([x, y + (2 + k * 1.05) * s, z], [(2.5 - k * .65) * s, 1.5 * s, (2.5 - k * .65) * s], [.05 + k * .015, .13 + k * .03, .05], { yaw: yaw + k, taper: .3, sway: .02, base: y, gloss: .1 });
}
const lamps = [0, 1, 2, 3, 4].map((i) => at(WALK + 2.1, i * 1.2566 + .5));
for (const [x, y, z] of lamps) {
  world.staticBox([x, y + .1, z], [.6, .4, .6], '#4a4038').staticLimb([x, y, z], [x, y + 2.7, z], .07, '#2a2522');
  world.staticBox([x, y + 3.3, z], [.62, .12, .62], '#2a2522');
}
// A windmill tower on the hill. Its blades turn, so they are drawn each frame.
const hill = height(0, 0);
world.staticBox([0, hill + 2.6, 0], [3, 6, 3], '#d9cbb0', { taper: .68 }).staticBox([0, hill + 6.1, 0], [2.5, 1.5, 2.5], '#9a4310', { taper: .25 });
world.staticBox([1.35, hill + .9, 0], [.3, 2, 1], '#5a3417').staticOval([1.15, hill + 4.2, 0], [.3, .7, .7], '#3b4a55');

// ----- the robot: one frame for the body, limbs drawn between points in it -----
const ORANGE = '#e07b2c', CREAM = '#efe4cf', DARK = '#2b2623';
const body = new Frame();
const bot = { angle: .9, stride: 0, wave: 0 };

// Where the knee or elbow goes, given both ends and two equal bones. bend picks the side.
function joint(a, b, bone, bend) {
  const dx = b[0] - a[0], dy = b[1] - a[1], d = max(.001, hypot(dx, dy)), out = Math.sqrt(max(0, bone * bone - d * d / 4)) * bend;
  return [(a[0] + b[0]) / 2 - dy / d * out, (a[1] + b[1]) / 2 + dx / d * out, (a[2] + b[2]) / 2];
}

function drawRobot(t, dt, night) {
  const speed = 1.7;
  bot.angle += speed / WALK * dt;
  bot.stride += speed * 2.5 * dt;
  bot.wave = max(0, bot.wave - dt);
  const x = cos(bot.angle) * WALK, z = sin(bot.angle) * WALK, ground = height(x, z), step = bot.stride;
  body.set(x, ground, z, bot.angle + PI / 2, 1, 0, sin(step) * .035);
  const f = { frame: body }, bob = abs(cos(step)) * .07, hip = 1.02 + bob;

  for (const side of [-1, 1]) {
    const k = step + (side > 0 ? 0 : PI), reach = sin(k) * .42, lift = max(0, cos(k)) * .24;
    const top = [0, hip, side * .24], ankle = [reach, .16 + lift, side * .26], knee = joint(top, ankle, .5, 1);
    world.limb(top, knee, .12, DARK, f).limb(knee, ankle, .15, ORANGE, { frame: body, taper: .8 });
    world.oval(knee, [.27, .27, .27], CREAM, f).box([reach + .09, .1 + lift, side * .26], [.52, .2, .28], CREAM, { frame: body, pitch: lift * .9 });
    if (lift < .02 && reach > .3 && !calm) dust.push({ p: body.p(reach, .1, side * .26), v: [rnd() - .5, .5 + rnd() * .5, rnd() - .5], life: .7 });
  }

  world.box([0, hip + .06, 0], [.5, .3, .62], DARK, f);
  world.box([.02, hip + .62, 0], [.72, .86, .92], ORANGE, { frame: body, taper: 1.12, gloss: .7 });
  world.box([.37, hip + .68, 0], [.1, .42, .56], CREAM, f);
  world.oval([.43, hip + .7, 0], [.09, .2, .2], [1, .55, .12], { frame: body, glow: .5 + .3 * sin(t * 3) });
  world.box([-.45, hip + .64, 0], [.3, .6, .62], CREAM, f);

  const waving = min(1, bot.wave * 2, (3 - bot.wave) * 2);
  for (const side of [-1, 1]) {
    const swing = -sin(step + (side > 0 ? 0 : PI)) * .4, up = side > 0 && bot.wave > 0 ? waving : 0;
    const shoulder = [.02, hip + .92, side * .56], rest = [swing + .12, hip + .1 + abs(swing) * .2, side * .68];
    const high = [.15, hip + 1.85, .85 + sin(t * 11) * .22], hand = rest.map((v, i) => v + (high[i] - v) * up);
    const elbow = joint(shoulder, hand, .46, -1);
    world.oval(shoulder, [.36, .36, .36], CREAM, f).limb(shoulder, elbow, .1, DARK, f).limb(elbow, hand, .13, ORANGE, f).oval(hand, [.27, .27, .27], CREAM, f);
  }

  const look = sin(t * .7) * .35, head = new Frame(...body.p(.02, hip + 1.42, 0), bot.angle + PI / 2 + look, 1, sin(t * 1.1) * .07), h = { frame: head };
  world.limb([0, hip + .98, 0], [0, hip + 1.25, 0], .1, DARK, f);
  world.box([0, 0, 0], [.62, .5, .74], CREAM, { frame: head, gloss: .6 }).box([.3, .02, 0], [.08, .28, .6], '#151413', { frame: head, gloss: 1 });
  const open = sin(t * 1.7) > .985 ? .1 : 1;
  for (const side of [-1, 1]) world.oval([.345, .03, side * .15], [.05, .16 * open, .13], [.35, 1.1, 1.3], { frame: head, glow: 1 }).oval([0, 0, side * .4], [.24, .24, .12], ORANGE, h);
  world.limb([-.1, .22, 0], [-.18, .56, 0], .025, DARK, h).oval([-.18, .6, 0], [.13, .13, .13], [1, .3, .08], { frame: head, glow: .7 + .6 * sin(t * 4) });
  if (night > .05) world.light(...head.p(1.1, .1, 0), 5 * night, [.5, 1, 1.15]);
  return body.p(0, 1.3, 0);
}

// ----- moving things around it -----
const dust = [];
const flies = Array.from({ length: 70 }, () => { const a = rnd() * 6.28, r = 9 + rnd() * 20; return { x: cos(a) * r, z: sin(a) * r, s: rnd() * 40 }; });
const fire = at(WALK - 4.2, 1.9);
for (let i = 0; i < 8; i++) world.staticBox([fire[0] + cos(i * .785) * .75, fire[1] + .1, fire[2] + sin(i * .785) * .75], [.42, .36, .42], '#6b655f', { yaw: i });
for (let i = 0; i < 4; i++) world.staticLimb([fire[0] + cos(i * 1.57) * .5, fire[1] + .1, fire[2] + sin(i * 1.57) * .5], [fire[0], fire[1] + .55, fire[2]], .09, [.12, .06, .03]);

function drawAround(t, dt, night) {
  const turn = t * .7;
  world.limb([1, hill + 5.3, 0], [2, hill + 5.3, 0], .13, DARK);
  for (let i = 0; i < 4; i++) {
    const hub = new Frame(1.9, hill + 5.3, 0, PI / 2, 1, turn + i * PI / 2);
    world.limb([0, 0, 0], [3.3, 0, 0], .07, DARK, { frame: hub }).box([2, .28, 0], [2.4, .6, .05], CREAM, { frame: hub });
  }
  for (const [x, y, z] of lamps) {
    world.box([x, y + 3, z], [.42, .5, .42], [1, .62, .22], { glow: .08 + night * 1.1 });
    if (night > .05) world.light(x, y + 2.9, z, 13 * night, [1, .55, .2]);
  }
  const flicker = 1 + sin(t * 13) * .12 + sin(t * 23) * .08;
  world.light(fire[0], fire[1] + 1, fire[2], 10 * flicker, [1, .42, .1]);
  for (let i = 0; i < 26; i++) {
    const k = (t * .8 + i * .383) % 1, w = (1 - k) * .3;
    world.particle(fire[0] + sin(i * 9 + t * 2) * w, fire[1] + .3 + k * 1.5, fire[2] + cos(i * 7 + t * 2) * w, .3 * (1 - k * .7), [2.4, .8 - k * .5, .12], (1 - k) * .55);
  }
  if (night > .2) for (const f of flies) {
    const x = f.x + sin(t * .5 + f.s) * 1.5, z = f.z + cos(t * .4 + f.s * 2) * 1.5;
    world.particle(x, height(x, z) + .7 + sin(t * .9 + f.s) * .4, z, .1, [.9, 1.3, .3], night * max(0, sin(t * 1.6 + f.s * 3)));
  }
  for (let i = dust.length - 1; i >= 0; i--) {
    const d = dust[i];
    if ((d.life -= dt) <= 0) { dust.splice(i, 1); continue; }
    for (let k = 0; k < 3; k++) d.p[k] += d.v[k] * dt;
    world.particle(d.p[0], d.p[1], d.p[2], .2, [.2, .15, .1], d.life);
  }
}

// ----- camera: follows the robot; drag, pinch, wheel or keys move it -----
const view = { yaw: 2.3, pitch: .3, distance: 9.5, target: null };
const pointers = new Map();
const orbit = (dx, dy) => { view.yaw += dx; view.pitch = max(-.05, min(1.4, view.pitch + dy)); };
const zoom = (k) => { view.distance = max(4, min(70, view.distance * k)); };
canvas.addEventListener('pointerdown', (e) => { canvas.setPointerCapture(e.pointerId); pointers.set(e.pointerId, [e.clientX, e.clientY]); });
canvas.addEventListener('pointermove', (e) => {
  const last = pointers.get(e.pointerId);
  if (!last) return;
  const spread = () => { const [a, b] = [...pointers.values()]; return hypot(a[0] - b[0], a[1] - b[1]); };
  const before = pointers.size === 2 ? spread() : 0;
  pointers.set(e.pointerId, [e.clientX, e.clientY]);
  if (before) zoom(before / max(1, spread())); else orbit((e.clientX - last[0]) * .006, (e.clientY - last[1]) * .005);
});
for (const type of ['pointerup', 'pointercancel']) canvas.addEventListener(type, (e) => pointers.delete(e.pointerId));
// The wheel zooms once the scene has focus. Until then it scrolls the page.
canvas.addEventListener('wheel', (e) => { if (document.activeElement === canvas || e.ctrlKey) { e.preventDefault(); zoom(Math.exp(e.deltaY * .0012)); } }, { passive: false });
canvas.addEventListener('keydown', (e) => {
  const move = { ArrowLeft: () => orbit(-.12, 0), ArrowRight: () => orbit(.12, 0), ArrowUp: () => orbit(0, .1), ArrowDown: () => orbit(0, -.1), '+': () => zoom(.88), '=': () => zoom(.88), '-': () => zoom(1.14) }[e.key];
  if (move) { e.preventDefault(); move(); }
});

// ----- time of day -----
let time = .36, running = false;
const setPlay = (on) => { running = on; play.textContent = on ? 'Pause day' : 'Play day'; };
const showTime = () => {
  slider.value = time;
  const m = Math.round(time * 1440) % 1440, text = String(m / 60 | 0).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
  $('w3-clock').textContent = text;
  slider.setAttribute('aria-valuetext', text);
};
slider.addEventListener('input', () => { time = +slider.value; setPlay(false); showTime(); });
play.addEventListener('click', () => setPlay(!running));
$('w3-wave').addEventListener('click', () => { if (bot.wave <= 0) bot.wave = 3; });
showTime();
setPlay(!calm);

// ----- frame loop: resolution drops if frames are slow, and nothing runs off screen -----
let last = 0, clock = 0, frameMs = 16, scale = 1, slow = 0, shown = 0, visible = true, queued = 0;
function fit() {
  const w = canvas.clientWidth, h = canvas.clientHeight, dpr = min(devicePixelRatio || 1, 2) * scale;
  world.resize(w * dpr, h * dpr);
}
function step(dt) {
  clock += dt;
  if (running) { time = (time + dt / 90) % 1; showTime(); }
  world.setSun({ time }).begin();
  const night = world.sun.night, focus = drawRobot(clock, dt, night);
  drawAround(clock, dt, night);
  const k = view.target ? 1 - Math.exp(-6 * dt) : 1, t = view.target = (view.target || focus).map((v, i) => v + (focus[i] - v) * k);
  const flat = cos(view.pitch) * view.distance, eye = [t[0] + cos(view.yaw) * flat, t[1] + sin(view.pitch) * view.distance, t[2] + sin(view.yaw) * flat];
  eye[1] = max(eye[1], height(eye[0], eye[2]) + .6, .6);
  world.setCamera(eye, t, .8);
  return world.render(dt);
}
function frame(now) {
  queued = 0;
  if (!visible || document.hidden) { last = 0; return; }
  const ms = last ? min(250, now - last) : 16;
  last = now;
  frameMs += (ms - frameMs) * .06;
  slow = frameMs > 24 ? slow + ms : 0;
  if (slow > 2000 && scale > .5) { scale *= .85; slow = 0; }
  fit();
  step(min(.05, ms / 1000));
  if (now - shown > 500) {
    shown = now;
    const s = world.stats;
    $('w3-fps').textContent = Math.round(1000 / frameMs);
    $('w3-parts').textContent = s.instances.toLocaleString('en-US');
    $('w3-tris').textContent = Math.round(s.triangles / 1000) + 'k';
    $('w3-calls').textContent = s.drawCalls;
    $('w3-gl').textContent = world.webgl2 ? 'WebGL2' : 'WebGL1';
  }
  queue();
}
const queue = () => { if (!queued) queued = requestAnimationFrame(frame); };
new IntersectionObserver((e) => { visible = e[e.length - 1].isIntersecting; if (visible) queue(); }).observe(canvas);
document.addEventListener('visibilitychange', queue);
queue();
window.__world3d = { world, view, step, setTime: (t) => { time = t; setPlay(false); showTime(); } };
`;

const EXAMPLE = `import { createWorld3D, Frame } from '/world3d.js';

const world = createWorld3D(canvas, {
  terrain: { heightFn: (x, z) => 4 - (x * x + z * z) / 300, radius: 60 },
  sea: true,
});
world.setSun({ time: 0.35 }).setCamera([9, 8, 9], [0, 5, 0]);

const body = new Frame();
let t = 0;
requestAnimationFrame(function draw() {
  t += 1 / 60;
  body.set(0, 4, 0, t);                      // x, y, z, heading
  world.begin();
  world.box([0, 1.5, 0], [1, 1.2, 1], '#e07b2c', { frame: body });
  for (const side of [-1, 1]) {
    const foot = [Math.sin(t * 5) * side * 0.5, 0, side * 0.3];
    world.limb([0, 1, side * 0.3], foot, 0.15, '#efe4cf', { frame: body });
  }
  world.render(1 / 60);
  requestAnimationFrame(draw);
});`;

const CSS = `
.w3-stage{position:relative;border:1px solid var(--line);border-radius:14px;overflow:hidden;background:#141312}
#w3-canvas{display:block;width:100%;height:min(68vh,640px);min-height:340px;touch-action:none;cursor:grab}
#w3-canvas:active{cursor:grabbing}
.w3-stage:has(#w3-canvas:focus-visible){outline:2px solid var(--brand);outline-offset:2px}
#w3-canvas:focus{outline:none}
#w3-fail{position:absolute;inset:0;margin:0;padding:24px;display:grid;place-items:center;text-align:center;color:#faf9f7}
#w3-fail[hidden]{display:none}
.w3-bar{display:flex;flex-wrap:wrap;align-items:center;gap:10px 14px;margin:14px 0 0}
.w3-bar button{min-height:44px;padding:8px 16px;font:500 14px/1.2 var(--font-sans);color:var(--fg);background:var(--card);border:1px solid var(--line);border-radius:10px;cursor:pointer}
.w3-bar button:hover{border-color:var(--mut)}
.w3-bar :is(button,input):focus-visible{outline:2px solid var(--brand);outline-offset:2px}
.w3-bar label{display:flex;align-items:center;gap:10px;flex:1 1 240px;min-width:0;color:var(--mut)}
.w3-bar input{flex:1;min-width:0;height:44px;accent-color:var(--brand)}
[data-mode=light] .w3-bar input{color-scheme:light}
[data-mode=dark] .w3-bar input{color-scheme:dark}
#w3-clock{font:500 14px/1 var(--font-mono);color:var(--fg);font-variant-numeric:tabular-nums}
.w3-stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(110px,1fr));gap:14px;margin:18px 0 32px;padding-top:16px;border-top:1px solid var(--line)}
.w3-stats dt{color:var(--mut);font-size:13px}
.w3-stats dd{margin:0;font:500 18px/1.35 var(--font-mono);font-variant-numeric:tabular-nums}
.w3-code{margin-top:12px;font-size:13px}
`;

export function renderWorld3DPage({ version } = {}) {
  const body = `<main class="lab-wrap">
<h1 class="lab-h1">World3D</h1>
<p class="lab-sub">A 3D engine in one file, with no dependencies. This island and its robot are built with the public functions in <a href="/world3d.js">/world3d.js</a>.</p>
<div class="w3-stage">
<canvas id="w3-canvas" width="960" height="540" tabindex="0" role="img" aria-label="A robot walking around a small island. Drag or use the arrow keys to look around, plus and minus to zoom."></canvas>
<p id="w3-fail" role="alert" hidden></p>
</div>
<div class="w3-bar">
<label for="w3-time">Time <input id="w3-time" type="range" min="0" max="0.999" step="0.001" value="0.36"><output id="w3-clock" for="w3-time">08:38</output></label>
<button id="w3-play" type="button">Pause day</button>
<button id="w3-wave" type="button">Wave</button>
</div>
<dl class="w3-stats">
<div><dt>Frames per second</dt><dd id="w3-fps">–</dd></div>
<div><dt>Boxes and ovals</dt><dd id="w3-parts">–</dd></div>
<div><dt>Triangles</dt><dd id="w3-tris">–</dd></div>
<div><dt>Draw calls</dt><dd id="w3-calls">–</dd></div>
<div><dt>Drawn with</dt><dd id="w3-gl">–</dd></div>
</dl>
<h2 class="lab-h2">Make your own</h2>
<pre class="lab-pre w3-code" role="region" tabindex="0" aria-label="Example code"><code>${EXAMPLE.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</code></pre>
</main>
<script type="module">${WORLD3D_DEMO}</script>`;
  return page({ title: 'World3D · cosmic', path: '/world3d', body, css: CSS, version });
}
