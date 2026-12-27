// The 3D Studio viewport: three solids drawn with Canvas 2D. get(id) reads the controls on the page it sits in.
// The canvas backing store always equals its CSS box times devicePixelRatio, and is redrawn in the same frame it changes.
export function scene(canvas, note, get) {
  const g = canvas.getContext('2d'), WHITE = [250, 249, 247], ORANGE = [243, 128, 32], GOLD = [232, 185, 89], STONE = [120, 111, 102];
  let tris = [], built = '', yaw = -0.5, pitch = 0.35, raf = 0, last = 0, drag = null, text = '', near = true;

  const quad = (a, b, c, d, out, hue) => {
    for (const t of [[a, b, c], [a, c, d]]) {
      const [p, q, r] = t, u = q.map((v, i) => v - p[i]), w = r.map((v, i) => v - p[i]);
      const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
      const flip = n[0] * out[0] + n[1] * out[1] + n[2] * out[2] < 0 ? -1 : 1, len = Math.hypot(...n) || 1;
      tris.push({ p: t, n: n.map((v) => (v * flip) / len), hue });
    }
  };
  const half = (cx, cy, from, hue, Z) => {
    const N = 24, at = (r, a, z) => [cx + r * Math.cos(a), cy + r * Math.sin(a), z];
    for (let i = 0; i < N; i++) {
      const a = from + (Math.PI * i) / N, b = from + (Math.PI * (i + 1)) / N, m = (a + b) / 2, o = [Math.cos(m), Math.sin(m), 0];
      quad(at(9, a, Z), at(22, a, Z), at(22, b, Z), at(9, b, Z), [0, 0, 1], hue);
      quad(at(9, a, -Z), at(22, a, -Z), at(22, b, -Z), at(9, b, -Z), [0, 0, -1], hue);
      quad(at(22, a, Z), at(22, b, Z), at(22, b, -Z), at(22, a, -Z), o, hue);
      quad(at(9, a, Z), at(9, b, Z), at(9, b, -Z), at(9, a, -Z), o.map((v) => -v), hue);
    }
    for (const [a, s] of [[from, -1], [from + Math.PI, 1]]) quad(at(9, a, Z), at(22, a, Z), at(22, a, -Z), at(9, a, -Z), [-Math.sin(a) * s, Math.cos(a) * s, 0], hue);
  };
  const SHAPES = {
    'Shift mark': (d) => { half(-4, -2, Math.PI, WHITE, 5 * d); half(4, 2, 0, ORANGE, 5 * d); },
    Torus: (d) => {
      const N = 32, M = 14, at = (i, j) => { const a = (i / N) * 2 * Math.PI, b = (j / M) * 2 * Math.PI, r = 16 + 6 * Math.cos(b); return [r * Math.cos(a), r * Math.sin(a), 6 * d * Math.sin(b)]; };
      for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = ((i + 0.5) / N) * 2 * Math.PI, b = ((j + 0.5) / M) * 2 * Math.PI; quad(at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1), [Math.cos(a) * Math.cos(b), Math.sin(a) * Math.cos(b), Math.sin(b)], i < N / 2 ? ORANGE : WHITE); }
    },
    Terrain: (d) => {
      const N = 10, S = 3.6, tall = (i, j) => (1.5 + Math.round(3 + 2.2 * Math.sin(i * 0.9) + 2.2 * Math.cos(j * 0.8 + i * 0.3))) * 1.6 * d;
      for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
        const h = tall(i, j), x = (i - N / 2) * S, z = (j - N / 2) * S, X = x + S, Z = z + S, y = 8 - h, hue = h / d > 9 ? WHITE : h / d > 6 ? GOLD : h / d > 3.5 ? ORANGE : STONE;
        quad([x, y, z], [X, y, z], [X, y, Z], [x, y, Z], [0, -1, 0], hue);
        for (const [a, b, o, k, l] of [[[x, z], [X, z], [0, 0, -1], i, j - 1], [[x, Z], [X, Z], [0, 0, 1], i, j + 1], [[x, z], [x, Z], [-1, 0, 0], i - 1, j], [[X, z], [X, Z], [1, 0, 0], i + 1, j]]) {
          const low = k < 0 || l < 0 || k >= N || l >= N ? 8 : 8 - tall(k, l);
          if (low > y) quad([a[0], y, a[1]], [b[0], y, b[1]], [b[0], low, b[1]], [a[0], low, a[1]], o, hue);
        }
      }
    },
  };

  function sync() {
    const r = canvas.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
    if (!r.width || !r.height) return false;
    const w = Math.round(r.width * dpr), h = Math.round(r.height * dpr);
    if (canvas.width !== w) canvas.width = w;
    if (canvas.height !== h) canvas.height = h;
    const shape = Object.hasOwn(SHAPES, get('shape')) ? get('shape') : 'Shift mark', deep = +get('depth') || 1;
    if (built !== shape + deep) { built = shape + deep; tris = []; SHAPES[shape](deep); }
    const next = w + ' × ' + h + ' device pixels at ' + +dpr.toFixed(2) + '×';
    if (next !== text) note.textContent = text = next;
    return true;
  }

  function draw() {
    if (!sync()) return;
    const W = canvas.width, H = canvas.height, k = Math.min(W / 62, H / 50) * (+get('zoom') || 1), wire = get('wire');
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cx = Math.cos(pitch), sx = Math.sin(pitch);
    const turn = ([x, y, z]) => { const a = x * cy + z * sy, b = z * cy - x * sy; return [a, y * cx - b * sx, y * sx + b * cx]; };
    g.clearRect(0, 0, W, H);
    g.lineJoin = 'round';
    g.lineWidth = Math.max(1, k * 0.06);
    const list = [];
    for (const t of tris) {
      const p = t.p.map(turn), s = p.map(([x, y, z]) => { const f = 130 / (130 - z); return [W / 2 + x * f * k, H / 2 + y * f * k]; });
      const n = turn(t.n), front = n[0] * -p[0][0] + n[1] * -p[0][1] + n[2] * (130 - p[0][2]) > 0;
      if (front || wire) list.push({ s, z: p[0][2] + p[1][2] + p[2][2], n, hue: t.hue });
    }
    list.sort((a, b) => a.z - b.z);
    for (const t of list) {
      const light = 0.34 + 0.66 * Math.max(0, t.n[0] * -0.35 + t.n[1] * -0.5 + t.n[2] * 0.79);
      const ink = 'rgb(' + t.hue.map((v) => Math.round(v * (wire ? 0.8 : light))).join(',') + ')';
      g.beginPath();
      t.s.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.closePath();
      g.strokeStyle = ink;
      if (!wire) { g.fillStyle = ink; g.fill(); }
      g.stroke();
    }
  }

  const seen = () => near && canvas.isConnected && canvas.offsetParent !== null;
  function frame(now) {
    raf = 0;
    if (!seen()) return;
    if (get('spin') && !drag) yaw += Math.min(50, now - last) * 0.0006 * (get('speed') === undefined ? 1 : +get('speed'));
    last = now;
    draw();
    if (get('spin')) raf = requestAnimationFrame(frame);
  }
  const kick = () => { draw(); if (!raf && seen() && get('spin')) { last = performance.now(); raf = requestAnimationFrame(frame); } };

  canvas.addEventListener('pointerdown', (e) => { drag = [e.clientX, e.clientY]; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag) return;
    yaw += (e.clientX - drag[0]) * 0.01;
    pitch = Math.max(-1.4, Math.min(1.4, pitch - (e.clientY - drag[1]) * 0.01));
    drag = [e.clientX, e.clientY];
    draw();
  });
  for (const t of ['pointerup', 'pointercancel']) canvas.addEventListener(t, () => { drag = null; });
  canvas.addEventListener('keydown', (e) => {
    const d = { ArrowLeft: [-0.12, 0], ArrowRight: [0.12, 0], ArrowUp: [0, 0.12], ArrowDown: [0, -0.12] }[e.key];
    if (!d || e.altKey) return;
    e.preventDefault();
    yaw += d[0];
    pitch = Math.max(-1.4, Math.min(1.4, pitch + d[1]));
    draw();
  });
  // Off-screen viewports stop spinning, so several can share a page.
  const box = new ResizeObserver(kick), eye = new IntersectionObserver((e) => { near = e[e.length - 1].isIntersecting; if (near) kick(); });
  box.observe(canvas);
  eye.observe(canvas);
  window.addEventListener('resize', kick);
  return { changed: kick, dispose() { box.disconnect(); eye.disconnect(); window.removeEventListener('resize', kick); cancelAnimationFrame(raf); } };
}
