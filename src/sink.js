// cosmic sink — a flat Float32Array (struct-of-arrays) engine for thousands of spring-morphing nodes.
// Zero per-frame allocations: every buffer is allocated once in createSink and mutated in place.
// Each export is self-contained (no cross references) so the Worker can inline it via toString().

/** Allocate an engine with n nodes living in a w×h world. State is SoA: x/y/vx/vy/tx/ty/ox/oy/ph Float32Arrays. */
export function createSink(n, opts) {
  const o = opts || {};
  const N = Math.max(0, n | 0);
  const W = o.w || 1200;
  const H = o.h || 720;
  const e = {
    n: N, w: W, h: H,
    x: new Float32Array(N), y: new Float32Array(N),
    vx: new Float32Array(N), vy: new Float32Array(N),
    tx: new Float32Array(N), ty: new Float32Array(N),
    ox: new Float32Array(N), oy: new Float32Array(N),
    ph: new Float32Array(N),
    mode: 'snap', age: 0, energy: 0, settled: false,
    k: o.k || 140, c: o.c || 17, stagger: o.stagger == null ? 0.45 : o.stagger,
  };
  let s = (o.seed >>> 0) || 0x2400;
  for (let i = 0; i < N; i++) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    const a = s / 4294967296;
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    const b = s / 4294967296;
    e.ph[i] = a;
    const ang = a * Math.PI * 2;
    const rad = Math.sqrt(b) * Math.min(W, H) * 0.08;
    e.x[i] = e.ox[i] = e.tx[i] = W * 0.5 + Math.cos(ang) * rad;
    e.y[i] = e.oy[i] = e.ty[i] = H * 0.5 + Math.sin(ang) * rad;
  }
  return e;
}

/** Retarget every node to a sub-layout: 'snap' (24 instrument matrices), 'grid', 'ring' or 'wave'. Returns the mode. */
export function sinkLayout(e, mode) {
  const N = e.n, W = e.w, H = e.h;
  const x = e.x, y = e.y, tx = e.tx, ty = e.ty, ox = e.ox, oy = e.oy;
  const m = mode === 'grid' || mode === 'ring' || mode === 'wave' ? mode : 'snap';
  for (let i = 0; i < N; i++) { ox[i] = x[i]; oy[i] = y[i]; }
  if (m === 'snap') {
    const bc = 6, br = 4;
    const per = Math.max(1, Math.ceil(N / (bc * br)));
    const side = Math.ceil(Math.sqrt(per));
    const cw = W / bc, ch = H / br;
    const sp = (Math.min(cw, ch) * 0.74) / side;
    const mid = (side - 1) / 2;
    for (let i = 0; i < N; i++) {
      const b = Math.floor(i / per), k = i - b * per;
      const bx = b % bc, by = Math.floor(b / bc) % br;
      tx[i] = bx * cw + cw * 0.5 + ((k % side) - mid) * sp;
      ty[i] = by * ch + ch * 0.5 + (Math.floor(k / side) - mid) * sp;
    }
  } else if (m === 'grid' || m === 'wave') {
    const cols = Math.max(1, Math.ceil(Math.sqrt((N * W) / H)));
    const rows = Math.max(1, Math.ceil(N / cols));
    const sx = W / (cols + 1);
    const sy = m === 'wave' ? (H * 0.62) / (rows + 1) : H / (rows + 1);
    const y0 = m === 'wave' ? H * 0.19 : 0;
    for (let i = 0; i < N; i++) {
      const c = i % cols, r = Math.floor(i / cols);
      tx[i] = (c + 1) * sx;
      ty[i] = y0 + (r + 1) * sy + (m === 'wave' ? Math.sin(c * 0.21 + r * 0.35) * H * 0.1 : 0);
    }
  } else {
    const K = 24;
    const R = Math.min(W / 1.5, H) * 0.46;
    const tri = (K * (K + 1)) / 2;
    let i = 0;
    for (let j = 0; j < K && i < N; j++) {
      const cnt = j === K - 1 ? N - i : Math.min(N - i, Math.round((N * (j + 1)) / tri));
      const r = (R * (j + 1)) / K;
      for (let q = 0; q < cnt; q++, i++) {
        const a = (q / cnt) * Math.PI * 2 + j * 0.37;
        tx[i] = W * 0.5 + Math.cos(a) * r * 1.5;
        ty[i] = H * 0.5 + Math.sin(a) * r;
      }
    }
  }
  e.mode = m; e.age = 0; e.settled = false;
  return m;
}

/** Advance the spring simulation by dt seconds (clamped to 50ms). Staggered launch, damped springs. Returns mean kinetic energy. */
export function sinkStep(e, dt, t) {
  const h = Math.min(0.05, Math.max(0, dt || 0));
  e.age += h;
  const N = e.n, x = e.x, y = e.y, vx = e.vx, vy = e.vy, tx = e.tx, ty = e.ty, ph = e.ph;
  const k = e.k, c = e.c, age = e.age, st = e.stagger, wave = e.mode === 'wave', tt = t || 0;
  let energy = 0;
  for (let i = 0; i < N; i++) {
    if (age < ph[i] * st) continue;
    const gx = tx[i];
    const gy = wave ? ty[i] + Math.sin(tt * 1.8 + gx * 0.011 + ph[i] * 0.6) * 10 : ty[i];
    let u = vx[i] + ((gx - x[i]) * k - vx[i] * c) * h;
    let v = vy[i] + ((gy - y[i]) * k - vy[i] * c) * h;
    vx[i] = u; vy[i] = v;
    x[i] += u * h; y[i] += v * h;
    energy += u * u + v * v;
  }
  e.energy = N ? energy / N : 0;
  e.settled = age > st && e.energy < 0.05;
  return e.energy;
}

/**
 * Add one rect per visible node to the current path (caller does a single fill()).
 * view: { ox, oy, s, x0, y0, x1, y1 } maps world → screen (ox + x*s) and gives the cull box.
 * pass: -1 all nodes, 0 slow nodes, 1 fast nodes (speed² > thr²). Off-screen nodes are skipped. Returns the drawn count.
 */
export function sinkDraw(e, ctx, view, size, pass, thr) {
  const N = e.n, x = e.x, y = e.y, vx = e.vx, vy = e.vy;
  const s = view.s, ox = view.ox, oy = view.oy, half = size * 0.5;
  const x0 = view.x0 - half, x1 = view.x1 + half, y0 = view.y0 - half, y1 = view.y1 + half;
  const t2 = (thr || 40) * (thr || 40);
  const p = pass == null ? -1 : pass;
  let drawn = 0;
  for (let i = 0; i < N; i++) {
    const px = ox + x[i] * s;
    if (px < x0 || px > x1) continue;
    const py = oy + y[i] * s;
    if (py < y0 || py > y1) continue;
    if (p !== -1) {
      const fast = vx[i] * vx[i] + vy[i] * vy[i] > t2;
      if ((p === 1) !== fast) continue;
    }
    ctx.rect(px - half, py - half, size, size);
    drawn++;
  }
  return drawn;
}

/** Add dashed-guide segments (origin → target) for every stride-th node to the current path; culls segments outside the view. Returns the count. */
export function sinkGuides(e, ctx, view, stride) {
  const N = e.n, ox0 = e.ox, oy0 = e.oy, tx = e.tx, ty = e.ty;
  const s = view.s, ox = view.ox, oy = view.oy;
  const st = Math.max(1, stride | 0);
  let drawn = 0;
  for (let i = 0; i < N; i += st) {
    const ax = ox + ox0[i] * s, ay = oy + oy0[i] * s, bx = ox + tx[i] * s, by = oy + ty[i] * s;
    if ((ax < view.x0 && bx < view.x0) || (ax > view.x1 && bx > view.x1) || (ay < view.y0 && by < view.y0) || (ay > view.y1 && by > view.y1)) continue;
    ctx.moveTo(ax, ay); ctx.lineTo(bx, by);
    drawn++;
  }
  return drawn;
}
