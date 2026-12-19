// Browser entry for the cosmic site. Serialized by the Worker via Function.prototype.toString(),
// so it must only reference its argument, browser globals, and the cosmic library functions
// (row, col, solveLayout, drawTextWrap, createCosmic) which are inlined ahead of it.
/* global row, col, solveLayout, drawTextWrap, createCosmic */
export function clientMain(C) {
  const canvas = document.getElementById('c');
  const spacer = document.getElementById('spacer');
  const proxy = document.getElementById('proxy');
  const probe = document.getElementById('safe');
  const $ = (id) => document.getElementById(id);
  const SECTIONS = ['hero', 'demo', 'docs', 'brand', 'board'];
  const PAL = {
    dark: { bg: '#141312', fg: '#faf9f7', mut: '#a29d97', line: '#2c2a27', card: '#1b1a18', brand: '#f38020', soft: 'rgba(243,128,32,0.14)' },
    light: { bg: '#faf9f7', fg: '#141312', mut: '#6b655f', line: '#e6e1db', card: '#ffffff', brand: '#f38020', soft: 'rgba(243,128,32,0.12)' },
  };
  const SANS = '"Google Sans Flex","Google Sans",system-ui,-apple-system,"Segoe UI",sans-serif';
  const MONO = '"Google Sans Mono","Google Sans Code",ui-monospace,SFMono-Regular,Menlo,monospace';
  let stored = null;
  try { stored = localStorage.getItem('cosmic-theme'); } catch (e) { /* private mode */ }
  const S = {
    theme: stored || (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark'),
    section: 'hero', limit: 64, limitMorph: -1, limitForce: null, dragging: false,
    form: { name: '', message: '' }, focus: null, status: '',
    notes: loadNotes(), scrollY: 0, layout: null, layoutW: 0, dirty: true,
    safe: { t: 0, r: 0, b: 0, l: 0 }, traffic: 0,
  };
  const P = () => PAL[S.theme];
  let ctx = canvas.getContext('2d');

  function loadNotes() {
    try { const n = JSON.parse(localStorage.getItem('cosmic-notes') || 'null'); if (Array.isArray(n)) return n; } catch (e) { /* ignore */ }
    return C.seedNotes.slice();
  }
  function saveNotes() { try { localStorage.setItem('cosmic-notes', JSON.stringify(S.notes)); } catch (e) { /* ignore */ } }
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp01 = (v) => Math.max(0, Math.min(1, v));

  // ---------- primitives ----------
  function rr(x, y, w, h, r) {
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h);
  }
  function card(r, fill) {
    rr(r.x, r.y, r.w, r.h, 16);
    ctx.fillStyle = fill || P().card; ctx.fill();
    ctx.strokeStyle = P().line; ctx.lineWidth = 1; ctx.stroke();
  }
  function font(size, weight, mono) { return weight + ' ' + size + 'px ' + (mono ? MONO : SANS); }
  function text(id, str, size, weight, color, opts) {
    const o = opts || {};
    const f = font(size, weight, o.mono);
    const lh = Math.round(size * (o.lh || 1.4));
    const get = () => (typeof str === 'function' ? str() : str);
    return {
      id,
      h: (w) => { ctx.font = f; return drawTextWrap(ctx, get(), 0, 0, w, lh, { draw: false }).height; },
      draw(r) {
        ctx.font = f; ctx.fillStyle = P()[color] || color; ctx.textBaseline = 'top';
        if (o.track) ctx.letterSpacing = o.track;
        drawTextWrap(ctx, get(), r.x, r.y + (lh - size) / 2, r.w, lh);
        if (o.track) ctx.letterSpacing = '0px';
      },
    };
  }
  function button(id, label, opts) {
    const o = opts || {};
    return {
      id, w: o.w, h: o.h || 44, grow: o.grow, onTap: o.onTap,
      draw(r) {
        const p = P();
        const hot = S.pointer && S.pointer.x >= r.x && S.pointer.x <= r.x + r.w && S.pointer.y + S.scrollY >= r.y && S.pointer.y + S.scrollY <= r.y + r.h;
        rr(r.x, r.y, r.w, r.h, r.h / 2);
        if (o.primary) { ctx.fillStyle = hot ? '#ff8f33' : p.brand; ctx.fill(); }
        else { ctx.fillStyle = hot ? p.soft : 'transparent'; ctx.fill(); ctx.strokeStyle = p.line; ctx.lineWidth = 1; ctx.stroke(); }
        ctx.font = font(15, 600); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillStyle = o.primary ? '#141312' : p.fg;
        ctx.fillText(typeof label === 'function' ? label() : label, r.x + r.w / 2, r.y + r.h / 2 + 1);
        ctx.textAlign = 'left';
      },
    };
  }
  function heading(n, key, title, body) {
    return col({ gap: 12 },
      text(key + '-eyebrow', n + ' / ' + key.toUpperCase(), 12, 500, 'brand', { mono: true, track: '0.12em' }),
      text(key + '-title', title, S.w < 640 ? 30 : 40, 600, 'fg', { lh: 1.15 }),
      body ? text(key + '-body', body, 17, 400, 'mut', { lh: 1.55 }) : null);
  }

  // ---------- Sentinel-2 orbit: choreographed morph + dashed trajectories ----------
  function polyPoint(verts, k) {
    const n = verts.length; const seg = k * n; const i = Math.floor(seg) % n; const f = seg - Math.floor(seg);
    const a = verts[i], b = verts[(i + 1) % n];
    return [lerp(a[0], b[0], f), lerp(a[1], b[1], f)];
  }
  const ngon = (n) => Array.from({ length: n }, (_, i) => { const a = -Math.PI / 2 + (i / n) * Math.PI * 2; return [Math.cos(a), Math.sin(a)]; });
  const SHAPES = [
    (k) => { const a = -Math.PI / 2 + k * Math.PI * 2; return [Math.cos(a), Math.sin(a)]; },
    ((v) => (k) => polyPoint(v, k))(ngon(4).map(([x, y]) => [x * 0.9, y * 0.9])),
    ((v) => (k) => polyPoint(v, k))(ngon(3)),
    ((v) => (k) => polyPoint(v, k))(ngon(6)),
  ];
  const SHAPE_NAMES = ['orbit', 'tile', 'swath', 'cell'];
  function drawOrbit(r, st) {
    const p = P(); const t = st.t;
    card(r);
    ctx.save();
    rr(r.x, r.y, r.w, r.h, 16); ctx.clip();
    const cx = r.x + r.w / 2, cy = r.y + r.h / 2 + 8;
    const R = Math.min(r.w * 0.5, r.h) * 0.36;
    // latitude grid
    ctx.setLineDash([2, 6]); ctx.strokeStyle = p.line; ctx.lineWidth = 1;
    for (let i = 1; i <= 3; i++) { ctx.beginPath(); ctx.ellipse(cx, cy, R * (0.6 + i * 0.45), R * (0.22 + i * 0.16), 0, 0, Math.PI * 2); ctx.stroke(); }
    // choreography: hold 60% of each beat, morph for 40%
    const beat = 2.6; const ph = t / beat; const i0 = Math.floor(ph) % SHAPES.length; const fr = ph - Math.floor(ph);
    const m = ease(clamp01((fr - 0.6) / 0.4)); const i1 = (i0 + 1) % SHAPES.length;
    const N = 120; const pts = [];
    for (let k = 0; k < N; k++) { const a = SHAPES[i0](k / N), b = SHAPES[i1](k / N); pts.push([cx + lerp(a[0], b[0], m) * R * 0.62, cy + lerp(a[1], b[1], m) * R * 0.62]); }
    const orbit = (a) => { const rot = -0.32; const ex = Math.cos(a) * R * 1.45, ey = Math.sin(a) * R * 0.55; return [cx + ex * Math.cos(rot) - ey * Math.sin(rot), cy + ex * Math.sin(rot) + ey * Math.cos(rot)]; };
    const a = t * 0.8; const sat = orbit(a); const front = Math.sin(a) > -0.15;
    const drawSat = () => {
      // dashed trajectory lines from the satellite to three ground targets on the morphing shape
      ctx.setLineDash([4, 5]); ctx.lineDashOffset = -t * 24; ctx.lineWidth = 1.25;
      [0, Math.floor(N / 3), Math.floor((2 * N) / 3)].forEach((idx, j) => {
        const g = pts[(idx + Math.floor(t * 12)) % N];
        ctx.globalAlpha = 0.35 + 0.35 * Math.sin(t * 2 + j * 2.1) ** 2;
        ctx.strokeStyle = p.brand; ctx.beginPath(); ctx.moveTo(sat[0], sat[1]); ctx.lineTo(g[0], g[1]); ctx.stroke();
        ctx.setLineDash([]); ctx.beginPath(); ctx.arc(g[0], g[1], 3, 0, Math.PI * 2); ctx.fillStyle = p.brand; ctx.fill(); ctx.setLineDash([4, 5]);
      });
      ctx.globalAlpha = 1; ctx.setLineDash([]);
      ctx.save(); ctx.translate(sat[0], sat[1]); ctx.rotate(a + Math.PI / 2);
      ctx.fillStyle = p.fg; ctx.fillRect(-5, -4, 10, 8);
      ctx.fillStyle = p.brand; ctx.fillRect(-19, -2.5, 12, 5); ctx.fillRect(7, -2.5, 12, 5);
      ctx.restore();
    };
    // orbit path (dashed, flowing)
    ctx.setLineDash([6, 7]); ctx.lineDashOffset = -t * 18; ctx.strokeStyle = p.mut; ctx.globalAlpha = 0.6; ctx.lineWidth = 1;
    ctx.beginPath(); for (let k = 0; k <= 96; k++) { const q = orbit((k / 96) * Math.PI * 2); k ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); } ctx.stroke();
    ctx.globalAlpha = 1; ctx.setLineDash([]);
    if (!front) drawSat();
    // morphing ground footprint
    ctx.beginPath(); pts.forEach((q, k) => (k ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]))); ctx.closePath();
    ctx.fillStyle = p.soft; ctx.fill(); ctx.strokeStyle = p.brand; ctx.lineWidth = 2; ctx.stroke();
    if (front) drawSat();
    // telemetry labels
    ctx.font = font(11, 500, true); ctx.fillStyle = p.mut; ctx.textBaseline = 'top';
    ctx.fillText('SENTINEL-2 · 786 KM · SUN-SYNC', r.x + 16, r.y + 16);
    ctx.fillStyle = p.brand; ctx.fillText('MODE ' + (m > 0 ? SHAPE_NAMES[i0] + ' → ' + SHAPE_NAMES[i1] : SHAPE_NAMES[i0]).toUpperCase(), r.x + 16, r.y + 32);
    ctx.fillStyle = p.mut; ctx.textBaseline = 'bottom';
    ctx.fillText('T+' + t.toFixed(1).padStart(7, '0') + 'S', r.x + 16, r.y + r.h - 14);
    ctx.restore();
  }

  // ---------- Limiter: vertical ↔ horizontal morph ----------
  function drawLimiter(r, st) {
    const p = P();
    card(r);
    const target = S.limitForce != null ? S.limitForce : (r.w < 520 ? 1 : 0);
    if (S.limitMorph < 0) S.limitMorph = target;
    S.limitMorph += (target - S.limitMorph) * Math.min(1, st.dt * 5);
    const m = ease(clamp01(S.limitMorph));
    const hA = [r.x + 32, r.y + r.h - 70], hB = [r.x + r.w - 32, r.y + r.h - 70];
    const vA = [r.x + 52, r.y + r.h - 32], vB = [r.x + 52, r.y + 32];
    const A = [lerp(hA[0], vA[0], m), lerp(hA[1], vA[1], m)];
    const B = [lerp(hB[0], vB[0], m), lerp(hB[1], vB[1], m)];
    const v = S.limit / 100;
    const K = [lerp(A[0], B[0], v), lerp(A[1], B[1], v)];
    S.limGeom = { A: [A[0], A[1] - S.scrollY], B: [B[0], B[1] - S.scrollY], r: { x: r.x, y: r.y - S.scrollY, w: r.w, h: r.h } };
    // ticks
    const len = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1; const nx = -(B[1] - A[1]) / len, ny = (B[0] - A[0]) / len;
    ctx.strokeStyle = p.line; ctx.lineWidth = 1;
    for (let i = 0; i <= 10; i++) { const q = [lerp(A[0], B[0], i / 10), lerp(A[1], B[1], i / 10)]; const s = i % 5 ? 5 : 10; ctx.beginPath(); ctx.moveTo(q[0] - nx * s - nx * 14, q[1] - ny * s - ny * 14); ctx.lineTo(q[0] - nx * 14, q[1] - ny * 14); ctx.stroke(); }
    ctx.lineCap = 'round';
    ctx.lineWidth = 6; ctx.strokeStyle = p.line; ctx.beginPath(); ctx.moveTo(A[0], A[1]); ctx.lineTo(B[0], B[1]); ctx.stroke();
    ctx.strokeStyle = p.brand; ctx.beginPath(); ctx.moveTo(A[0], A[1]); ctx.lineTo(K[0], K[1]); ctx.stroke();
    ctx.lineCap = 'butt';
    ctx.beginPath(); ctx.arc(K[0], K[1], S.dragging ? 15 : 12, 0, Math.PI * 2); ctx.fillStyle = p.fg; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = p.brand; ctx.stroke();
    // simulated traffic against the limit
    S.traffic = 55 + 35 * Math.sin(st.t * 0.7) + 8 * Math.sin(st.t * 3.1);
    const inc = Math.round(S.traffic); const ok = Math.min(inc, S.limit); const drop = inc - ok;
    const tx = lerp(r.x + 32, r.x + 110, m), ty = lerp(r.y + 28, r.y + r.h / 2 - 54, m);
    ctx.textBaseline = 'top'; ctx.fillStyle = p.fg; ctx.font = font(52, 600);
    ctx.fillText(String(S.limit), tx, ty);
    const nw = ctx.measureText(String(S.limit)).width;
    ctx.font = font(14, 500, true); ctx.fillStyle = p.mut; ctx.fillText('req/s', tx + nw + 8, ty + 32);
    ctx.font = font(12, 500, true);
    ctx.fillStyle = p.mut; ctx.fillText('IN ' + inc + '   ', tx, ty + 70);
    ctx.fillStyle = p.brand; ctx.fillText('OK ' + ok, tx + 60, ty + 70);
    ctx.fillStyle = drop ? '#e5484d' : p.mut; ctx.fillText('DROP ' + drop, tx + 120, ty + 70);
    ctx.fillStyle = p.mut; ctx.fillText(m > 0.5 ? 'VERTICAL' : 'HORIZONTAL', tx, ty + 90);
  }
  function setLimitFromPointer(px, py) {
    const g = S.limGeom; if (!g) return;
    const dx = g.B[0] - g.A[0], dy = g.B[1] - g.A[1];
    const t = clamp01(((px - g.A[0]) * dx + (py - g.A[1]) * dy) / (dx * dx + dy * dy || 1));
    setLimit(Math.round(t * 100));
  }

  // ---------- form fields with an iOS-safe 16px keyboard proxy ----------
  function field(key, label, h) {
    return {
      id: 'field-' + key, h,
      onTap: (pt) => focusField(key),
      draw(r, st) {
        const p = P(); const focused = S.focus === key;
        rr(r.x, r.y, r.w, r.h, 12); ctx.fillStyle = p.card; ctx.fill();
        ctx.strokeStyle = focused ? p.brand : p.line; ctx.lineWidth = focused ? 2 : 1; ctx.stroke();
        const val = S.form[key];
        ctx.font = font(16, 400); ctx.textBaseline = 'top';
        ctx.fillStyle = val ? p.fg : p.mut;
        const res = drawTextWrap(ctx, val || label, r.x + 14, r.y + 14, r.w - 28, 22, { maxLines: Math.max(1, Math.floor((r.h - 20) / 22)) });
        if (focused && Math.floor(st.t * 2) % 2 === 0) {
          const last = val ? res.lines[res.lines.length - 1] || '' : '';
          const cx = r.x + 14 + (val ? ctx.measureText(last).width + 1 : 0);
          const cy = r.y + 14 + (val ? (res.lines.length - 1) * 22 : 0);
          ctx.fillStyle = p.brand; ctx.fillRect(cx, cy, 2, 20);
        }
        S.fieldRects = S.fieldRects || {}; S.fieldRects[key] = r;
      },
    };
  }
  function focusField(key) {
    S.focus = key;
    proxy.value = S.form[key];
    proxy.setAttribute('enterkeyhint', key === 'name' ? 'next' : 'send');
    placeProxy();
    proxy.focus({ preventScroll: true });
  }
  function placeProxy() {
    const r = S.focus && S.fieldRects && S.fieldRects[S.focus];
    if (!r) return;
    Object.assign(proxy.style, { left: r.x + 'px', top: (r.y - S.scrollY) + 'px', width: r.w + 'px', height: r.h + 'px' });
  }
  proxy.addEventListener('input', () => { if (S.focus) { S.form[S.focus] = proxy.value.slice(0, S.focus === 'name' ? 40 : 280); syncMirror(); } });
  proxy.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    if (S.focus === 'name') focusField('message'); else submit();
  });
  proxy.addEventListener('blur', () => { S.focus = null; });

  // ---------- actions (shared by canvas, ARIA mirror, window.__cosmic and WebMCP) ----------
  function navigate(id) {
    if (!SECTIONS.includes(id)) return false;
    const r = S.layout && S.layout.byId[id];
    window.scrollTo({ top: r ? Math.max(0, r.y - 16) : 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    S.section = id; syncMirror();
    return true;
  }
  function setLimit(n) { S.limit = Math.max(0, Math.min(100, Math.round(Number(n) || 0))); syncMirror(); return S.limit; }
  function setTheme(t) {
    S.theme = t === 'light' ? 'light' : 'dark';
    try { localStorage.setItem('cosmic-theme', S.theme); } catch (e) { /* ignore */ }
    document.documentElement.style.background = P().bg;
    document.querySelector('meta[name="theme-color"]').setAttribute('content', P().bg);
    return S.theme;
  }
  function postNote(name, message) {
    const msg = String(message || '').trim().slice(0, 280);
    if (!msg) { S.status = 'write a message first'; syncMirror(); return null; }
    const note = { name: String(name || '').trim().slice(0, 40) || 'anon', message: msg, at: Date.now() };
    S.notes.unshift(note); S.notes = S.notes.slice(0, 24); saveNotes();
    S.status = 'posted to the board'; S.dirty = true; syncMirror();
    return note;
  }
  function submit() {
    const n = postNote(S.form.name, S.form.message);
    if (n) { S.form.message = ''; proxy.value = ''; syncMirror(); }
  }

  // ---------- 2-way sr-only ARIA mirror ----------
  const mName = $('m-name'), mMsg = $('m-message'), mLimit = $('m-limit'), mStatus = $('m-status'), mNotes = $('m-notes');
  function syncMirror() {
    if (document.activeElement !== mName && mName.value !== S.form.name) mName.value = S.form.name;
    if (document.activeElement !== mMsg && mMsg.value !== S.form.message) mMsg.value = S.form.message;
    if (String(mLimit.value) !== String(S.limit)) mLimit.value = S.limit;
    mLimit.setAttribute('aria-valuetext', S.limit + ' requests per second');
    $('m-limit-out').textContent = S.limit + ' req/s';
    if (mStatus.textContent !== S.status) mStatus.textContent = S.status;
    document.querySelectorAll('[data-nav]').forEach((b) => { if (b.dataset.nav === S.section) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
    if (mNotes.childElementCount !== S.notes.length || (S.notes[0] && mNotes.firstElementChild && mNotes.firstElementChild.dataset.at !== String(S.notes[0].at))) {
      mNotes.replaceChildren(...S.notes.map((n) => { const li = document.createElement('li'); li.dataset.at = String(n.at); li.textContent = n.name + ': ' + n.message; return li; }));
    }
  }
  mName.addEventListener('input', () => { S.form.name = mName.value.slice(0, 40); });
  mMsg.addEventListener('input', () => { S.form.message = mMsg.value.slice(0, 280); });
  mLimit.addEventListener('input', () => setLimit(mLimit.value));
  $('m-form').addEventListener('submit', (e) => { e.preventDefault(); submit(); });
  document.querySelectorAll('[data-nav]').forEach((b) => b.addEventListener('click', () => navigate(b.dataset.nav)));
  $('m-theme').addEventListener('click', () => setTheme(S.theme === 'dark' ? 'light' : 'dark'));
  $('m-morph').addEventListener('click', () => toggleMorph());
  function toggleMorph() { S.limitForce = S.limitMorph > 0.5 ? 0 : 1; return S.limitForce ? 'vertical' : 'horizontal'; }

  // ---------- layout tree ----------
  function codeCard(id, title, code) {
    const lh = 20; const lines = code.split('\n');
    return {
      id, h: lines.length * lh + 64,
      draw(r) {
        const p = P(); card(r);
        ctx.font = font(11, 500, true); ctx.fillStyle = p.brand; ctx.textBaseline = 'top';
        ctx.fillText(title.toUpperCase(), r.x + 18, r.y + 18);
        ctx.save(); rr(r.x, r.y, r.w, r.h, 16); ctx.clip();
        ctx.font = font(S.w < 640 ? 11.5 : 13, 400, true);
        lines.forEach((ln, i) => { ctx.fillStyle = /^\s*\/\//.test(ln) ? p.mut : p.fg; ctx.fillText(ln, r.x + 18, r.y + 44 + i * lh); });
        ctx.restore();
      },
    };
  }
  function swatch(name, hex, ink) {
    return {
      id: 'swatch-' + name, h: 128, grow: 1,
      draw(r) {
        rr(r.x, r.y, r.w, r.h, 16); ctx.fillStyle = hex; ctx.fill(); ctx.strokeStyle = P().line; ctx.lineWidth = 1; ctx.stroke();
        ctx.fillStyle = ink; ctx.textBaseline = 'top';
        ctx.font = font(15, 600); ctx.fillText(name, r.x + 16, r.y + r.h - 50);
        ctx.font = font(12, 500, true); ctx.fillText(hex.toUpperCase(), r.x + 16, r.y + r.h - 28);
      },
    };
  }
  function noteCard(n, i) {
    const f = font(15, 400);
    return {
      id: 'note-' + i,
      h: (w) => { ctx.font = f; return drawTextWrap(ctx, n.message, 0, 0, w - 32, 21, { draw: false }).height + 56; },
      draw(r) {
        const p = P(); card(r);
        ctx.textBaseline = 'top'; ctx.font = font(12, 500, true); ctx.fillStyle = p.brand;
        ctx.fillText('@' + n.name, r.x + 16, r.y + 16);
        ctx.fillStyle = p.mut; ctx.textAlign = 'right'; ctx.fillText(ago(n.at), r.x + r.w - 16, r.y + 16); ctx.textAlign = 'left';
        ctx.font = f; ctx.fillStyle = p.fg; drawTextWrap(ctx, n.message, r.x + 16, r.y + 40, r.w - 32, 21);
      },
    };
  }
  function ago(at) {
    const s = Math.max(0, (Date.now() - at) / 1000);
    if (s < 60) return 'now'; if (s < 3600) return Math.floor(s / 60) + 'm'; if (s < 86400) return Math.floor(s / 3600) + 'h'; return Math.floor(s / 86400) + 'd';
  }
  function build(W) {
    S.w = W;
    const small = W < 640;
    const logo = {
      id: 'logo', w: 132, h: 44,
      onTap: () => navigate('hero'),
      draw(r, st) {
        const p = P(); const cx = r.x + 16, cy = r.y + r.h / 2;
        ctx.beginPath(); ctx.arc(cx, cy, 11, 0, Math.PI * 2); ctx.strokeStyle = p.mut; ctx.lineWidth = 1.5; ctx.stroke();
        ctx.beginPath(); ctx.arc(cx, cy, 4.5, 0, Math.PI * 2); ctx.fillStyle = p.brand; ctx.fill();
        const a = st.t * 1.4; ctx.beginPath(); ctx.arc(cx + Math.cos(a) * 11, cy + Math.sin(a) * 11, 2.5, 0, Math.PI * 2); ctx.fillStyle = p.fg; ctx.fill();
        ctx.font = font(20, 600); ctx.textBaseline = 'middle'; ctx.fillStyle = p.fg; ctx.fillText('cosmic', cx + 22, cy + 1);
      },
    };
    const tabs = SECTIONS.map((s) => ({
      id: 'tab-' + s, grow: 1, h: 36, onTap: () => navigate(s),
      draw(r) {
        const p = P(); const on = S.section === s;
        ctx.font = font(12, 500, true); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.letterSpacing = '0.1em'; ctx.fillStyle = on ? p.fg : p.mut;
        ctx.fillText(s.toUpperCase(), r.x + r.w / 2, r.y + r.h / 2); ctx.letterSpacing = '0px'; ctx.textAlign = 'left';
        if (on) { ctx.fillStyle = p.brand; ctx.fillRect(r.x + r.w / 2 - 10, r.y + r.h - 4, 20, 2); }
      },
    }));
    const themeBtn = {
      id: 'theme', w: 36, h: 36, onTap: () => setTheme(S.theme === 'dark' ? 'light' : 'dark'),
      draw(r) {
        const p = P(); const cx = r.x + r.w / 2, cy = r.y + r.h / 2;
        ctx.beginPath(); ctx.arc(cx, cy, 8, 0, Math.PI * 2); ctx.strokeStyle = p.fg; ctx.lineWidth = 1.5; ctx.stroke();
        ctx.beginPath(); ctx.arc(cx, cy, 8, -Math.PI / 2, Math.PI / 2); ctx.closePath(); ctx.fillStyle = p.fg; ctx.fill();
      },
    };
    const nav = small
      ? col({ id: 'nav', gap: 4 }, row({ h: 44 }, logo, { grow: 1, h: 44 }, { ...themeBtn, h: 44 }), row({ h: 36 }, ...tabs))
      : row({ id: 'nav', h: 44, gap: 4 }, logo, { grow: 1, h: 44 }, row({ w: 460, h: 44, pad: [4, 0, 4, 0] }, ...tabs), { ...themeBtn, h: 44 });

    const hero = row({ id: 'hero', stackBelow: 820, gap: 32, align: 'start' },
      col({ grow: 1, gap: 18, pad: [small ? 8 : 40, 0, 0, 0] },
        text('hero-eyebrow', C.hero.eyebrow, 12, 500, 'brand', { mono: true, track: '0.12em' }),
        text('hero-title', C.hero.title, small ? 56 : 84, 600, 'fg', { lh: 1.0 }),
        text('hero-tagline', C.hero.tagline, small ? 19 : 22, 400, 'mut', { lh: 1.45 }),
        row({ h: 44, gap: 12 },
          button('cta-demo', 'try the demo', { w: 148, primary: true, onTap: () => navigate('demo') }),
          button('cta-github', 'github', { w: 104, onTap: () => window.open(C.repo, '_blank', 'noopener') }),
          { grow: 1, h: 44 })),
      { id: 'orbit', grow: 1, h: small ? 300 : 380, draw: drawOrbit });

    const demo = col({ id: 'demo', gap: 24 },
      heading('02', 'demo', C.demo.title, C.demo.body),
      row({ stackBelow: 820, gap: 24, align: 'start' },
        { id: 'limiter', grow: 3, h: W < 820 ? 380 : 260, draw: drawLimiter },
        col({ grow: 2, gap: 14 },
          ...C.demo.points.map((pt, i) => text('demo-pt-' + i, '→ ' + pt, 15, 400, 'fg', { lh: 1.5 })),
          row({ h: 40, gap: 12 }, button('morph', () => (S.limitMorph > 0.5 ? 'morph horizontal' : 'morph vertical'), { w: 170, h: 40, onTap: toggleMorph }), { grow: 1, h: 40 }))));

    const docs = col({ id: 'docs', gap: 24 },
      heading('03', 'docs', C.docs.title, C.docs.body),
      row({ stackBelow: 820, gap: 16, align: 'start' }, ...C.docs.code.slice(0, 2).map((c, i) => ({ ...codeCard('code-' + i, c.title, c.code), grow: 1 }))),
      row({ stackBelow: 820, gap: 16, align: 'start' }, ...C.docs.code.slice(2, 4).map((c, i) => ({ ...codeCard('code-' + (i + 2), c.title, c.code), grow: 1 }))));

    const brand = col({ id: 'brand', gap: 24 },
      heading('04', 'brand', C.brand.title, C.brand.body),
      row({ stackBelow: 640, gap: 12 }, swatch('obsidian', '#141312', '#faf9f7'), swatch('paper', '#faf9f7', '#141312'), swatch('signal', '#f38020', '#141312'), swatch('ash', '#a29d97', '#141312')),
      row({ stackBelow: 640, gap: 16, align: 'start' },
        col({ grow: 1, gap: 6 }, text('type-sans-l', 'GOOGLE SANS FLEX', 11, 500, 'brand', { mono: true, track: '0.12em' }), text('type-sans', 'Aa — calm, warm, legible.', small ? 30 : 40, 600, 'fg', { lh: 1.15 })),
        col({ grow: 1, gap: 6 }, text('type-mono-l', 'GOOGLE SANS MONO', 11, 500, 'brand', { mono: true, track: '0.12em' }), text('type-mono', 'row(col(), col())', small ? 22 : 28, 500, 'fg', { mono: true, lh: 1.3 }))));

    const board = col({ id: 'board', gap: 24 },
      heading('05', 'board', C.board.title, C.board.body),
      row({ stackBelow: 820, gap: 24, align: 'start' },
        col({ grow: 1, gap: 12 },
          text('lbl-name', 'NAME', 11, 500, 'mut', { mono: true, track: '0.12em' }),
          field('name', 'your name (optional)', 50),
          text('lbl-msg', 'MESSAGE', 11, 500, 'mut', { mono: true, track: '0.12em' }),
          field('message', 'say something to the board…', 112),
          row({ h: 44, gap: 12 }, button('submit', 'post note', { w: 140, primary: true, onTap: submit }), { grow: 1, h: 44 }),
          text('status', () => S.status || ' ', 13, 500, 'brand', { mono: true })),
        col({ grow: 1, gap: 10 }, ...S.notes.slice(0, 6).map(noteCard))));

    const footer = row({ id: 'footer', stackBelow: 640, gap: 8, align: 'start' },
      text('foot-l', C.footer, 12, 500, 'mut', { mono: true }),
      { id: 'foot-r', grow: 1, h: 18, onTap: () => window.open(C.repo, '_blank', 'noopener'),
        draw(r) { ctx.font = font(12, 500, true); ctx.fillStyle = P().brand; ctx.textBaseline = 'top'; ctx.textAlign = small ? 'left' : 'right'; ctx.fillText('github.com/acoyfellow/cosmic ↗', small ? r.x : r.x + r.w, r.y + 2); ctx.textAlign = 'left'; } });

    const pad = small ? 18 : 28;
    return col({ gap: small ? 64 : 96, pad: [S.safe.t + 12, pad + S.safe.r, S.safe.b + 48, pad + S.safe.l] }, nav, hero, demo, docs, brand, board, footer);
  }
  function relayout(W) {
    const cs = getComputedStyle(probe);
    S.safe = { t: parseFloat(cs.paddingTop) || 0, r: parseFloat(cs.paddingRight) || 0, b: parseFloat(cs.paddingBottom) || 0, l: parseFloat(cs.paddingLeft) || 0 };
    const maxW = 1200; const w = Math.min(W, maxW); const x = (W - w) / 2;
    S.layout = solveLayout(build(W), { x, y: 0, w });
    S.layoutW = W; S.dirty = false;
    spacer.style.height = Math.ceil(S.layout.height) + 'px';
  }

  // ---------- render loop ----------
  const app = createCosmic(canvas, {
    onResize: () => { S.dirty = true; },
    render(c, st, api) {
      ctx = c; S.pointer = st.pointer;
      S.scrollY = window.scrollY;
      if (S.dirty || S.layoutW !== st.w) relayout(st.w);
      const p = P();
      c.fillStyle = p.bg; c.fillRect(0, 0, st.w, st.h);
      c.save(); c.translate(0, -S.scrollY);
      for (const r of S.layout.rects) {
        const n = r.node;
        if (r.y + r.h < S.scrollY - 40 || r.y > S.scrollY + st.h + 40) continue;
        if (n.draw) n.draw(r, st);
        if (n.onTap) api.region({ x: r.x, y: r.y - S.scrollY, w: r.w, h: r.h, onTap: n.onTap, id: r.id });
      }
      c.restore();
      // scroll progress hairline
      const max = Math.max(1, document.documentElement.scrollHeight - st.h);
      c.fillStyle = p.brand; c.fillRect(0, 0, st.w * clamp01(S.scrollY / max), 2);
      // section tracking
      let cur = 'hero';
      for (const s of SECTIONS) { const r = S.layout.byId[s]; if (r && r.y <= S.scrollY + st.h * 0.35) cur = s; }
      if (cur !== S.section) { S.section = cur; syncMirror(); }
      if (S.focus) placeProxy();
      const t = $('m-status'); if (t && S.status && !S._statusTimer) { S._statusTimer = setTimeout(() => { S.status = ''; S._statusTimer = null; syncMirror(); }, 3000); }
    },
  });

  // limiter drag: pointer + non-passive touch so vertical drags don't scroll the page
  const inLimiter = (x, y) => { const g = S.limGeom; return g && x >= g.r.x && x <= g.r.x + g.r.w && y >= g.r.y && y <= g.r.y + g.r.h; };
  const local = (e) => { const b = canvas.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  canvas.addEventListener('touchstart', (e) => { const [x, y] = local(e.touches[0]); if (inLimiter(x, y)) e.preventDefault(); }, { passive: false });
  canvas.addEventListener('pointerdown', (e) => { const [x, y] = local(e); if (inLimiter(x, y)) { S.dragging = true; canvas.setPointerCapture(e.pointerId); setLimitFromPointer(x, y); } });
  canvas.addEventListener('pointermove', (e) => { if (S.dragging) { const [x, y] = local(e); setLimitFromPointer(x, y); } });
  const end = () => { S.dragging = false; };
  canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);
  addEventListener('keydown', (e) => {
    if (document.activeElement && /INPUT|TEXTAREA|BUTTON/.test(document.activeElement.tagName)) return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') { if (S.section === 'demo') { setLimit(S.limit + 5); e.preventDefault(); } }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') { if (S.section === 'demo') { setLimit(S.limit - 5); e.preventDefault(); } }
  });
  if (document.fonts) {
    Promise.all([document.fonts.load(font(84, 600)), document.fonts.load(font(13, 400, true))]).catch(() => {}).then(() => document.fonts.ready).then(() => { S.dirty = true; });
  }
  setTheme(S.theme);
  syncMirror();

  // ---------- agent surfaces ----------
  const api = {
    version: C.version,
    get state() { return { section: S.section, theme: S.theme, limit: S.limit, orientation: (S.limitForce != null ? S.limitForce : S.limitMorph >= 0 ? S.limitMorph : (S.w < 860 ? 1 : 0)) > 0.5 ? 'vertical' : 'horizontal', form: { ...S.form }, notes: S.notes.slice() }; },
    layout: () => (S.layout ? S.layout.rects.filter((r) => r.id).map((r) => ({ id: r.id, x: r.x, y: r.y, w: r.w, h: r.h, dir: r.dir })) : []),
    navigate, setLimit, setTheme, postNote, toggleMorph,
    fill(key, value) { if (!(key in S.form)) return false; S.form[key] = String(value); syncMirror(); return true; },
    submit() { submit(); return api.state.notes[0] || null; },
    lib: { row, col, solveLayout, drawTextWrap, createCosmic },
    app,
  };
  window.__cosmic = api;
  const mc = navigator.modelContext;
  if (mc && typeof mc.provideContext === 'function') {
    const tool = (name, description, properties, required, run) => ({
      name, description, inputSchema: { type: 'object', properties, required },
      async execute(args) { const out = await run(args || {}); return { content: [{ type: 'text', text: JSON.stringify(out) }] }; },
    });
    try {
      mc.provideContext({
        tools: [
          tool('cosmic_get_state', 'Read the current cosmic page state (section, theme, limiter, form, board notes).', {}, [], () => api.state),
          tool('cosmic_navigate', 'Scroll to a section of the cosmic site.', { section: { type: 'string', enum: SECTIONS } }, ['section'], (a) => ({ ok: navigate(a.section) })),
          tool('cosmic_set_limit', 'Set the demo rate limiter (0-100 req/s).', { value: { type: 'number', minimum: 0, maximum: 100 } }, ['value'], (a) => ({ limit: setLimit(a.value) })),
          tool('cosmic_toggle_morph', 'Morph the limiter between vertical and horizontal.', {}, [], () => ({ orientation: toggleMorph() })),
          tool('cosmic_set_theme', 'Switch between dark (obsidian) and light (paper) themes.', { theme: { type: 'string', enum: ['dark', 'light'] } }, ['theme'], (a) => ({ theme: setTheme(a.theme) })),
          tool('cosmic_post_note', 'Post a note to the local board.', { name: { type: 'string' }, message: { type: 'string' } }, ['message'], (a) => ({ note: postNote(a.name, a.message) })),
        ],
      });
    } catch (e) { /* WebMCP unavailable */ }
  }
  if ('serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
}
