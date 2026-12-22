// Cosmic Lock Layer — Living Breathing Aura (zero-dependency Canvas2D, pointer-events: none)
// Contract for my-ax: mountLockAura(canvas, initialState) -> { setState, destroy, getState }

export const LOCK_AURA_MOODS = Object.freeze([
  'idle', 'thinking', 'streaming', 'tool', 'voice', 'approval', 'error', 'synced',
  'dvd', 'sleep', 'fireworks', 'warp', 'coffee',
]);

export const LOCK_AURA_PALETTE = Object.freeze({
  darkBg: '#151413',
  lightBg: '#f3f1ed',
  amber: '#C85A17',
  ochre: '#D49A29',
  orange: '#F6821F',
  safety: '#E65100',
  olive: '#555A3A',
  deployed: '#6E7F47',
  crimson: '#B3261E',
  walnut: '#4A2B18',
  concrete: '#8A847C',
  parchment: '#E2D7C3',
});

export function clamp01(v) {
  const n = Number(v);
  return Number.isFinite(n) ? (n < 0 ? 0 : n > 1 ? 1 : n) : 0;
}

export function hexToRgb(hex) {
  const h = String(hex || '').replace('#', '');
  if (h.length !== 6) return [200, 90, 23];
  const n = parseInt(h, 16);
  if (Number.isNaN(n)) return [200, 90, 23];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function rgba(hex, a) {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r},${g},${b},${clamp01(a).toFixed(3)})`;
}

export function roundedRectPath(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  ctx.lineTo(x + rr, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
  ctx.lineTo(x, y + rr);
  ctx.quadraticCurveTo(x, y, x + rr, y);
  ctx.closePath();
}

// Map normalized perimeter t in [0,1) onto a rounded rectangle point
export function perimPoint(x, y, w, h, t) {
  const u = ((t % 1) + 1) % 1;
  const P = 2 * (w + h);
  let d = u * P;
  if (d <= w) return [x + d, y];
  d -= w;
  if (d <= h) return [x + w, y + d];
  d -= h;
  if (d <= w) return [x + w - d, y + h];
  d -= w;
  return [x, y + h - d];
}

export function strokePerimArc(ctx, x, y, w, h, startT, lenT, color, lw) {
  const steps = Math.max(12, Math.round(lenT * 96));
  ctx.beginPath();
  for (let i = 0; i <= steps; i++) {
    const [px, py] = perimPoint(x, y, w, h, startT + (lenT * i) / steps);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  ctx.lineCap = 'round';
  ctx.stroke();
}

export function normalizeLockAuraState(input = {}) {
  const mood = LOCK_AURA_MOODS.includes(input.mood) ? input.mood : 'idle';
  return {
    mood,
    intensity: input.intensity == null ? 0.5 : clamp01(input.intensity),
    accent: typeof input.accent === 'string' && /^#[0-9a-fA-F]{6}$/.test(input.accent) ? input.accent : undefined,
    theme: input.theme === 'light' ? 'light' : 'dark',
    reducedMotion: Boolean(input.reducedMotion),
    radius: Number.isFinite(input.radius) ? Math.max(0, input.radius) : 16,
  };
}

export function mountLockAura(canvas, initialState = {}, opts = {}) {
  if (!canvas || typeof canvas.getContext !== 'function') {
    throw new Error('mountLockAura requires a <canvas> element');
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas context unavailable');

  if (canvas.style) {
    canvas.style.pointerEvents = 'none';
  }

  let state = normalizeLockAuraState(initialState);
  let destroyed = false;
  let rafId = 0;
  let lastT = 0;
  let elapsed = 0;
  let moodAge = 0;

  // Easter egg state
  const dvd = { x: 0.32, y: 0.44, vx: 0.23, vy: 0.19, hits: 0, flare: 0 };
  const embers = Array.from({ length: 14 }, (_, i) => ({
    x: (i * 0.6180339) % 1,
    y: (i * 0.381966) % 1,
    vy: 0.015 + (i % 5) * 0.006,
    ph: i * 1.1,
  }));
  const sparks = Array.from({ length: 18 }, (_, i) => ({
    x: 0.15 + ((i * 0.37) % 0.7),
    vx: ((i % 7) - 3) * 0.04,
    vy: 0.12 + (i % 5) * 0.045,
    ph: (i % 6) * 0.14,
  }));

  const isReduced = () => {
    if (state.reducedMotion) return true;
    if (typeof matchMedia === 'function') {
      try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch {}
    }
    return false;
  };

  const isHidden = () => typeof document !== 'undefined' && document.hidden === true;

  function resize() {
    const dpr = Math.min(2, (typeof devicePixelRatio === 'number' && devicePixelRatio) || 1);
    const w = Math.max(1, Math.round(canvas.clientWidth || canvas.width || 300));
    const h = Math.max(1, Math.round(canvas.clientHeight || canvas.height || 64));
    const pw = Math.round(w * dpr);
    const ph = Math.round(h * dpr);
    if (canvas.width !== pw || canvas.height !== ph) {
      canvas.width = pw;
      canvas.height = ph;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { w, h };
  }

  function primaryColor() {
    if (state.accent) return state.accent;
    switch (state.mood) {
      case 'thinking': return LOCK_AURA_PALETTE.amber;
      case 'streaming': return LOCK_AURA_PALETTE.orange;
      case 'tool': return LOCK_AURA_PALETTE.olive;
      case 'voice': return LOCK_AURA_PALETTE.orange;
      case 'approval': return LOCK_AURA_PALETTE.ochre;
      case 'error': return LOCK_AURA_PALETTE.crimson;
      case 'synced': return LOCK_AURA_PALETTE.deployed;
      case 'warp': return LOCK_AURA_PALETTE.ochre;
      default: return LOCK_AURA_PALETTE.amber;
    }
  }

  function paintStaticHairline(w, h) {
    const pad = 1.5;
    roundedRectPath(ctx, pad, pad, w - pad * 2, h - pad * 2, state.radius);
    ctx.strokeStyle = rgba(primaryColor(), state.theme === 'light' ? 0.55 : 0.42);
    ctx.lineWidth = 1.25;
    ctx.stroke();
  }

  function paint(dt) {
    const { w, h } = resize();
    ctx.clearRect(0, 0, w, h);

    if (isReduced()) {
      paintStaticHairline(w, h);
      return;
    }

    const pad = 2;
    const rw = Math.max(4, w - pad * 2);
    const rh = Math.max(4, h - pad * 2);
    const baseHair = state.theme === 'light' ? LOCK_AURA_PALETTE.concrete : LOCK_AURA_PALETTE.walnut;
    const pri = primaryColor();
    const k = state.intensity;

    // Subtle baseline walnut/concrete hairline
    roundedRectPath(ctx, pad, pad, rw, rh, state.radius);
    ctx.strokeStyle = rgba(baseHair, state.theme === 'light' ? 0.35 : 0.45);
    ctx.lineWidth = 1;
    ctx.stroke();

    switch (state.mood) {
      case 'idle': {
        const b = 0.5 - 0.5 * Math.cos((elapsed / 5.5) * Math.PI * 2);
        roundedRectPath(ctx, pad, pad, rw, rh, state.radius);
        ctx.strokeStyle = rgba(pri, 0.14 + 0.22 * b);
        ctx.lineWidth = 1.25 + 0.5 * b;
        ctx.stroke();
        break;
      }
      case 'thinking': {
        const t1 = (elapsed * 0.16) % 1;
        const t2 = (1 - (elapsed * 0.11) % 1) % 1;
        strokePerimArc(ctx, pad, pad, rw, rh, t1, 0.14, rgba(LOCK_AURA_PALETTE.amber, 0.78), 2);
        strokePerimArc(ctx, pad, pad, rw, rh, t2, 0.10, rgba(LOCK_AURA_PALETTE.ochre, 0.65), 1.6);
        break;
      }
      case 'streaming': {
        const speed = 0.28 + 0.22 * k;
        const t0 = (elapsed * speed) % 1;
        strokePerimArc(ctx, pad, pad, rw, rh, t0, 0.22, rgba(pri, 0.85), 2.2);
        strokePerimArc(ctx, pad, pad, rw, rh, (t0 + 0.5) % 1, 0.10, rgba(LOCK_AURA_PALETTE.ochre, 0.48), 1.4);
        break;
      }
      case 'tool': {
        const ticks = 8;
        const active = Math.floor(elapsed * 4.5) % ticks;
        for (let i = 0; i < ticks; i++) {
          const dist = (active - i + ticks) % ticks;
          const a = dist === 0 ? 0.9 : dist === 1 ? 0.48 : dist === 2 ? 0.22 : 0.08;
          const col = i % 2 === 0 ? LOCK_AURA_PALETTE.olive : LOCK_AURA_PALETTE.ochre;
          strokePerimArc(ctx, pad, pad, rw, rh, i / ticks, 0.035, rgba(col, a), 2.2);
        }
        break;
      }
      case 'voice': {
        const amp = 1.2 + 4.0 * k;
        ctx.beginPath();
        const segs = 72;
        for (let i = 0; i <= segs; i++) {
          const u = i / segs;
          const [px, py] = perimPoint(pad, pad, rw, rh, u);
          const wave = Math.sin(u * Math.PI * 10 + elapsed * 5.2) * amp * 0.45;
          const nx = px < w / 2 ? -1 : 1;
          const ny = py < h / 2 ? -1 : 1;
          const ox = (py <= pad + 1 || py >= h - pad - 1) ? 0 : nx * wave;
          const oy = (px <= pad + 1 || px >= w - pad - 1) ? 0 : ny * wave;
          if (i === 0) ctx.moveTo(px + ox, py + oy);
          else ctx.lineTo(px + ox, py + oy);
        }
        ctx.strokeStyle = rgba(pri, 0.45 + 0.45 * k);
        ctx.lineWidth = 1.6 + 1.4 * k;
        ctx.stroke();
        break;
      }
      case 'approval': {
        const pulse = 0.45 + 0.45 * Math.sin(elapsed * 2.1);
        const len = Math.min(18, rw * 0.14, rh * 0.35);
        ctx.strokeStyle = rgba(LOCK_AURA_PALETTE.ochre, pulse);
        ctx.lineWidth = 2.2;
        ctx.lineCap = 'round';
        // Top-left & bottom-right calm brackets
        ctx.beginPath();
        ctx.moveTo(pad, pad + len); ctx.lineTo(pad, pad); ctx.lineTo(pad + len, pad);
        ctx.moveTo(w - pad - len, h - pad); ctx.lineTo(w - pad, h - pad); ctx.lineTo(w - pad, h - pad - len);
        ctx.stroke();
        break;
      }
      case 'error': {
        // Restrained double-thump (never a harsh strobe; max ~1.2 Hz envelope)
        const cyc = elapsed % 1.8;
        const p1 = Math.exp(-Math.pow((cyc - 0.25) / 0.11, 2));
        const p2 = Math.exp(-Math.pow((cyc - 0.58) / 0.13, 2)) * 0.72;
        const a = 0.22 + 0.62 * Math.max(p1, p2);
        roundedRectPath(ctx, pad, pad, rw, rh, state.radius);
        ctx.strokeStyle = rgba(LOCK_AURA_PALETTE.crimson, a);
        ctx.lineWidth = 1.8 + 0.9 * Math.max(p1, p2);
        ctx.stroke();
        break;
      }
      case 'synced': {
        const p = Math.min(1, moodAge / 1.4);
        const fade = Math.sin(p * Math.PI);
        if (fade > 0.01) {
          strokePerimArc(ctx, pad, pad, rw, rh, p * 0.85, 0.24, rgba(LOCK_AURA_PALETTE.deployed, 0.82 * fade), 2.2);
        }
        break;
      }
      case 'dvd': {
        dvd.x += dvd.vx * dt;
        dvd.y += dvd.vy * dt;
        let hitX = false, hitY = false;
        if (dvd.x <= 0.02 || dvd.x >= 0.98) { dvd.vx *= -1; dvd.x = Math.max(0.02, Math.min(0.98, dvd.x)); hitX = true; }
        if (dvd.y <= 0.06 || dvd.y >= 0.94) { dvd.vy *= -1; dvd.y = Math.max(0.06, Math.min(0.94, dvd.y)); hitY = true; }
        if (hitX && hitY) { dvd.hits++; dvd.flare = 1; if (typeof opts.onCornerHit === 'function') opts.onCornerHit(dvd.hits); }
        dvd.flare = Math.max(0, dvd.flare - dt * 1.4);
        const sx = pad + dvd.x * rw, sy = pad + dvd.y * rh;
        ctx.fillStyle = rgba(LOCK_AURA_PALETTE.orange, 0.92);
        ctx.beginPath(); ctx.arc(sx, sy, 3.2 + dvd.flare * 5, 0, Math.PI * 2); ctx.fill();
        if (dvd.flare > 0.02) {
          roundedRectPath(ctx, pad, pad, rw, rh, state.radius);
          ctx.strokeStyle = rgba(LOCK_AURA_PALETTE.ochre, 0.65 * dvd.flare);
          ctx.lineWidth = 2; ctx.stroke();
        }
        break;
      }
      case 'sleep': {
        for (const e of embers) {
          const y = 1 - ((e.y + elapsed * e.vy) % 1);
          const x = e.x + Math.sin(elapsed * 0.6 + e.ph) * 0.02;
          const a = Math.sin(y * Math.PI) * 0.42;
          ctx.fillStyle = rgba(LOCK_AURA_PALETTE.amber, a);
          ctx.beginPath(); ctx.arc(pad + x * rw, pad + y * rh, 1.8, 0, Math.PI * 2); ctx.fill();
        }
        break;
      }
      case 'fireworks': {
        for (const sp of sparks) {
          const age = (elapsed * 0.55 + sp.ph) % 1;
          const sx = pad + (sp.x + sp.vx * age) * rw;
          const sy = pad + (0.08 + sp.vy * age + 0.14 * age * age) * rh;
          const a = (1 - age) * 0.78;
          ctx.fillStyle = rgba(age < 0.4 ? LOCK_AURA_PALETTE.ochre : LOCK_AURA_PALETTE.amber, a);
          ctx.beginPath(); ctx.arc(sx, sy, 2.2 * (1 - age * 0.5), 0, Math.PI * 2); ctx.fill();
        }
        break;
      }
      case 'warp': {
        const split = Math.sin(Math.min(1, moodAge / 1.2) * Math.PI) * 3.5;
        roundedRectPath(ctx, pad + split, pad, Math.max(2, rw - split * 2), rh, state.radius);
        ctx.strokeStyle = rgba(LOCK_AURA_PALETTE.ochre, 0.68);
        ctx.lineWidth = 1.5; ctx.stroke();
        roundedRectPath(ctx, pad, pad + split * 0.6, rw, Math.max(2, rh - split * 1.2), state.radius);
        ctx.strokeStyle = rgba(LOCK_AURA_PALETTE.amber, 0.52);
        ctx.lineWidth = 1.5; ctx.stroke();
        break;
      }
      case 'coffee': {
        ctx.strokeStyle = rgba(LOCK_AURA_PALETTE.parchment, 0.24);
        ctx.lineWidth = 1.2;
        for (let i = 0; i < 3; i++) {
          const bx = pad + rw * (0.28 + i * 0.22);
          ctx.beginPath();
          for (let s = 0; s <= 12; s++) {
            const u = s / 12;
            const wx = bx + Math.sin(u * 4.5 + elapsed * 1.3 + i * 1.7) * 5;
            const wy = h - pad - u * (rh * 0.75);
            if (s === 0) ctx.moveTo(wx, wy); else ctx.lineTo(wx, wy);
          }
          ctx.stroke();
        }
        break;
      }
    }
  }

  function tick(now) {
    if (destroyed) return;
    if (isHidden()) { rafId = 0; return; }
    const dt = lastT ? Math.min(0.05, Math.max(0, (now - lastT) / 1000)) : 0.016;
    lastT = now;
    elapsed += dt;
    moodAge += dt;
    paint(dt);
    if (!isReduced() && typeof requestAnimationFrame === 'function') {
      rafId = requestAnimationFrame(tick);
    } else {
      rafId = 0;
    }
  }

  function schedule() {
    if (destroyed || isHidden()) return;
    if (isReduced()) {
      paint(0);
      return;
    }
    if (!rafId && typeof requestAnimationFrame === 'function') {
      lastT = 0;
      rafId = requestAnimationFrame(tick);
    }
  }

  const onVis = () => {
    if (isHidden()) {
      if (rafId && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(rafId);
      rafId = 0;
    } else {
      schedule();
    }
  };
  if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('visibilitychange', onVis);
  }

  schedule();

  return {
    setState(patch = {}) {
      const prevMood = state.mood;
      state = normalizeLockAuraState({ ...state, ...patch });
      if (state.mood !== prevMood) moodAge = 0;
      if (isReduced()) {
        if (rafId && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(rafId);
        rafId = 0;
        paint(0);
      } else {
        schedule();
      }
    },
    getState() {
      return { ...state, cornerHits: dvd.hits };
    },
    destroy() {
      destroyed = true;
      if (rafId && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(rafId);
      rafId = 0;
      if (typeof document !== 'undefined' && typeof document.removeEventListener === 'function') {
        document.removeEventListener('visibilitychange', onVis);
      }
    },
  };
}
