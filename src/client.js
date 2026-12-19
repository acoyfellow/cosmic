// Browser entry for the cosmic site. Serialized by the Worker via Function.prototype.toString(),
// so it must only reference its argument, browser globals, and the cosmic library functions
// (row, col, solveLayout, drawTextWrap, createCosmic) plus the SoA sink engine
// (createSink, sinkLayout, sinkStep, sinkDraw, sinkGuides), all inlined ahead of it.
/* global row, col, solveLayout, drawTextWrap, createCosmic, createSink, sinkLayout, sinkStep, sinkDraw, sinkGuides */
export function clientMain(C) {
  const canvas = document.getElementById('c');
  const spacer = document.getElementById('spacer');
  const proxy = document.getElementById('proxy');
  const probe = document.getElementById('safe');
  const $ = (id) => document.getElementById(id);
  const SECTIONS = ['hero', 'demo', 'docs', 'brand', 'sink', 'board'];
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
  // Shapes write into caller-owned buffers so the orbit hot loop allocates nothing per frame.
  const ngon = (n) => Array.from({ length: n }, (_, i) => { const a = -Math.PI / 2 + (i / n) * Math.PI * 2; return [Math.cos(a), Math.sin(a)]; });
  function polyInto(verts, k, out) {
    const n = verts.length; const seg = k * n; const i = Math.floor(seg) % n; const f = seg - Math.floor(seg);
    const a = verts[i], b = verts[(i + 1) % n];
    out[0] = lerp(a[0], b[0], f); out[1] = lerp(a[1], b[1], f);
  }
  const polyShape = (v) => (k, out) => polyInto(v, k, out);
  const SHAPES = [
    (k, out) => { const a = -Math.PI / 2 + k * Math.PI * 2; out[0] = Math.cos(a); out[1] = Math.sin(a); },
    polyShape(ngon(4).map(([x, y]) => [x * 0.9, y * 0.9])),
    polyShape(ngon(3)),
    polyShape(ngon(6)),
  ];
  const SHAPE_NAMES = ['orbit', 'tile', 'swath', 'cell'];
  const ORB_N = 120;
  const ORB = new Float32Array(ORB_N * 2), SA = new Float32Array(2), SB = new Float32Array(2), SAT = new Float32Array(2);
  function orbitAt(cx, cy, R, a) {
    const rot = -0.32; const ex = Math.cos(a) * R * 1.45, ey = Math.sin(a) * R * 0.55;
    SAT[0] = cx + ex * Math.cos(rot) - ey * Math.sin(rot); SAT[1] = cy + ex * Math.sin(rot) + ey * Math.cos(rot);
  }
  function drawSat(p, t, a, sx, sy) {
    // dashed trajectory lines to three ground targets: one batched stroke + one batched fill
    const off = Math.floor(t * 12);
    ctx.setLineDash([4, 5]); ctx.lineDashOffset = -t * 24; ctx.lineWidth = 1.25; ctx.strokeStyle = p.brand;
    ctx.globalAlpha = 0.45 + 0.3 * Math.sin(t * 2) ** 2;
    ctx.beginPath();
    for (let j = 0; j < 3; j++) { const g = ((Math.floor((j * ORB_N) / 3) + off) % ORB_N) * 2; ctx.moveTo(sx, sy); ctx.lineTo(ORB[g], ORB[g + 1]); }
    ctx.stroke();
    ctx.globalAlpha = 1; ctx.setLineDash([]); ctx.beginPath();
    for (let j = 0; j < 3; j++) { const g = ((Math.floor((j * ORB_N) / 3) + off) % ORB_N) * 2; ctx.moveTo(ORB[g] + 3, ORB[g + 1]); ctx.arc(ORB[g], ORB[g + 1], 3, 0, Math.PI * 2); }
    ctx.fillStyle = p.brand; ctx.fill();
    ctx.save(); ctx.translate(sx, sy); ctx.rotate(a + Math.PI / 2);
    ctx.fillStyle = p.fg; ctx.fillRect(-5, -4, 10, 8);
    ctx.fillStyle = p.brand; ctx.fillRect(-19, -2.5, 12, 5); ctx.fillRect(7, -2.5, 12, 5);
    ctx.restore();
  }
  function drawOrbit(r, st) {
    const p = P(); const t = st.t;
    card(r);
    ctx.save();
    rr(r.x, r.y, r.w, r.h, 16); ctx.clip();
    const cx = r.x + r.w / 2, cy = r.y + r.h / 2 + 8;
    const R = Math.min(r.w * 0.5, r.h) * 0.36;
    // latitude grid — one batched path
    ctx.setLineDash([2, 6]); ctx.strokeStyle = p.line; ctx.lineWidth = 1; ctx.beginPath();
    for (let i = 1; i <= 3; i++) { const rx = R * (0.6 + i * 0.45), ry = R * (0.22 + i * 0.16); ctx.moveTo(cx + rx, cy); ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); }
    ctx.stroke();
    // choreography: hold 60% of each beat, morph for 40%
    const beat = 2.6; const ph = t / beat; const i0 = Math.floor(ph) % SHAPES.length; const fr = ph - Math.floor(ph);
    const m = ease(clamp01((fr - 0.6) / 0.4)); const i1 = (i0 + 1) % SHAPES.length;
    const s0 = SHAPES[i0], s1 = SHAPES[i1], k1 = R * 0.62;
    for (let k = 0; k < ORB_N; k++) { s0(k / ORB_N, SA); s1(k / ORB_N, SB); ORB[k * 2] = cx + lerp(SA[0], SB[0], m) * k1; ORB[k * 2 + 1] = cy + lerp(SA[1], SB[1], m) * k1; }
    const a = t * 0.8; orbitAt(cx, cy, R, a); const satX = SAT[0], satY = SAT[1]; const front = Math.sin(a) > -0.15;
    // orbit path (dashed, flowing)
    ctx.setLineDash([6, 7]); ctx.lineDashOffset = -t * 18; ctx.strokeStyle = p.mut; ctx.globalAlpha = 0.6; ctx.lineWidth = 1;
    ctx.beginPath(); for (let k = 0; k <= 96; k++) { orbitAt(cx, cy, R, (k / 96) * Math.PI * 2); k ? ctx.lineTo(SAT[0], SAT[1]) : ctx.moveTo(SAT[0], SAT[1]); } ctx.stroke();
    ctx.globalAlpha = 1; ctx.setLineDash([]);
    if (!front) drawSat(p, t, a, satX, satY);
    // morphing ground footprint
    ctx.beginPath(); ctx.moveTo(ORB[0], ORB[1]); for (let k = 1; k < ORB_N; k++) ctx.lineTo(ORB[k * 2], ORB[k * 2 + 1]); ctx.closePath();
    ctx.fillStyle = p.soft; ctx.fill(); ctx.strokeStyle = p.brand; ctx.lineWidth = 2; ctx.stroke();
    if (front) drawSat(p, t, a, satX, satY);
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
    // ticks — one batched stroke
    const len = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1; const nx = -(B[1] - A[1]) / len, ny = (B[0] - A[0]) / len;
    ctx.strokeStyle = p.line; ctx.lineWidth = 1; ctx.beginPath();
    for (let i = 0; i <= 10; i++) { const qx = lerp(A[0], B[0], i / 10), qy = lerp(A[1], B[1], i / 10); const s = i % 5 ? 5 : 10; ctx.moveTo(qx - nx * s - nx * 14, qy - ny * s - ny * 14); ctx.lineTo(qx - nx * 14, qy - ny * 14); }
    ctx.stroke();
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
  // Optically centred: textBaseline 'middle' on the box (or line) centre, symmetric 12px padding,
  // clipped to the box, and a 16px caret centred on the same line.
  const FIELD_PAD = 12, FIELD_LH = 22, CARET_H = 16;
  function field(key, label, h, multi) {
    return {
      id: 'field-' + key, h,
      onTap: () => focusField(key),
      draw(r, st) {
        const p = P(); const focused = S.focus === key;
        const bw = focused ? 2 : 1; const inset = bw / 2;
        rr(r.x + inset, r.y + inset, r.w - bw, r.h - bw, 12 - inset);
        ctx.fillStyle = p.bg; ctx.fill();
        ctx.strokeStyle = focused ? p.brand : p.line; ctx.lineWidth = bw; ctx.stroke();
        const val = S.form[key];
        const innerW = Math.max(0, r.w - FIELD_PAD * 2);
        const blink = focused && Math.floor(st.t * 2) % 2 === 0;
        ctx.save();
        rr(r.x + bw, r.y + bw, r.w - bw * 2, r.h - bw * 2, 12 - bw); ctx.clip();
        ctx.font = font(16, 400); ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
        ctx.fillStyle = val ? p.fg : p.mut;
        if (!multi) {
          const cy = r.y + r.h * 0.5;
          const tw = val ? ctx.measureText(val).width : 0;
          const shift = Math.max(0, tw + 3 - innerW); // scroll long values so the caret stays visible
          ctx.fillText(val || label, r.x + FIELD_PAD - shift, cy);
          if (blink) { ctx.fillStyle = p.brand; ctx.fillRect(Math.round(r.x + FIELD_PAD + tw - shift + 1), Math.round(cy - CARET_H * 0.5), 2, CARET_H); }
        } else {
          const maxLines = Math.max(1, Math.floor((r.h - FIELD_PAD * 2) / FIELD_LH));
          const all = drawTextWrap(ctx, val || label, 0, 0, innerW, FIELD_LH, { draw: false }).lines;
          const lines = all.length > maxLines ? all.slice(all.length - maxLines) : all;
          for (let i = 0; i < lines.length; i++) ctx.fillText(lines[i], r.x + FIELD_PAD, r.y + FIELD_PAD + FIELD_LH * (i + 0.5));
          if (blink) {
            const li = val ? Math.max(0, lines.length - 1) : 0;
            const lastW = val ? ctx.measureText(lines[li] || '').width : 0;
            const cy = r.y + FIELD_PAD + FIELD_LH * (li + 0.5);
            ctx.fillStyle = p.brand; ctx.fillRect(Math.round(r.x + FIELD_PAD + lastW + 1), Math.round(cy - CARET_H * 0.5), 2, CARET_H);
          }
        }
        ctx.restore();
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
    document.querySelectorAll('[data-sink]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.sink === eng.mode)));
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
  document.querySelectorAll('[data-sink]').forEach((b) => b.addEventListener('click', () => setSinkMode(b.dataset.sink)));
  function toggleMorph() { S.limitForce = S.limitMorph > 0.5 ? 0 : 1; return S.limitForce ? 'vertical' : 'horizontal'; }

  // ---------- SINK: Sentinel-2-density instrument wall over a 2,400-node Float32Array SoA engine ----------
  const SINK_MODES = ['snap', 'grid', 'ring', 'wave'];
  const SINK_N = C.sink.nodes;
  const eng = createSink(SINK_N, { w: 1200, h: 720 });
  sinkLayout(eng, 'snap');
  const VIEW = { ox: 0, oy: 0, s: 1, x0: 0, y0: 0, x1: 0, y1: 0 };
  const CAM = { zoom: 1, px: 0, py: 0, cx: 0, cy: 0, fit: 1 };
  const FIELD_G = { x: 0, y: 0, w: 0, h: 0, on: false };
  const STEP_G = { x: 0, y: 0, w: 0, h: 0 };
  const PERF = { fps: 0, ms: 0, step: 0, vis: 0, frames: 0, win: 0, count: 0, hud: '— FPS · — ms · 0/' + fmtN(SINK_N) + ' nodes' };
  const KNOB = new Float32Array([0.62, 0.38, 0.5, 0.5]);
  const KNOB_NAMES = ['GAIN', 'FREQ', 'SPRING', 'DAMP'];
  const FFT_N = 48, WF_R = 28;
  const FFT = new Float32Array(FFT_N), PEAK = new Float32Array(FFT_N), WF = new Float32Array(WF_R * FFT_N);
  let wfHead = 0, wfTick = 0;
  const STEPS = new Uint8Array(16 * 8);
  for (let i = 0; i < STEPS.length; i++) STEPS[i] = hash(i * 7.31 + 1) > 0.72 ? 1 : 0;
  const HEAT = new Float32Array(12 * 8), HIST = new Float32Array(24);
  const LIMM = new Float32Array([1, 0]), LIMF = new Int8Array([-1, -1]);
  const BUS = [];
  for (let j = 0; j < 6; j++) {
    const ya = 0.12 + j * 0.15, yb = 0.12 + ((j * 4 + 3) % 6) * 0.15, xa = 0.16 + j * 0.13;
    BUS.push(new Float32Array([0, ya, xa, ya, xa, yb, 1, yb]));
  }
  const LOG = [];
  function hash(n) { const s = Math.sin(n * 12.9898) * 43758.5453; return s - Math.floor(s); }
  function fmtN(n) { return Math.round(n).toLocaleString('en-US'); }
  function logEvent(s) { LOG.unshift('T+' + (performance.now() / 1000).toFixed(1).padStart(6, '0') + '  ' + s); if (LOG.length > 6) LOG.length = 6; }
  function applyKnobs() { eng.k = 40 + KNOB[2] * 240; eng.c = 4 + KNOB[3] * 26; }
  applyKnobs();
  logEvent('BOOT ' + SINK_N + ' NODES · 9×F32 SoA');
  function setSinkMode(mode) {
    const m = SINK_MODES.includes(mode) ? mode : 'snap';
    sinkLayout(eng, m); logEvent('LAYOUT → ' + m.toUpperCase()); syncMirror();
    return m;
  }
  function resetCam() { CAM.zoom = 1; CAM.px = 0; CAM.py = 0; logEvent('CAMERA FIT'); }
  function panBy(dx, dy) { CAM.px -= dx / VIEW.s; CAM.py -= dy / VIEW.s; VIEW.ox += dx; VIEW.oy += dy; }
  function zoomAt(x, y, z) {
    const nz = Math.max(0.5, Math.min(8, z)); const py = y + S.scrollY;
    const wx = (x - VIEW.ox) / VIEW.s, wy = (py - VIEW.oy) / VIEW.s; const s2 = CAM.fit * nz;
    CAM.zoom = nz; CAM.px = (CAM.cx - x) / s2 + wx - eng.w / 2; CAM.py = (CAM.cy - py) / s2 + wy - eng.h / 2;
    VIEW.s = s2; VIEW.ox = x - wx * s2; VIEW.oy = py - wy * s2;
  }
  // per-frame signal + telemetry update; everything writes into preallocated typed arrays
  function sinkTick(st) {
    const g = 0.35 + KNOB[0] * 0.9, t = st.t, tb = Math.floor(t * 10);
    for (let i = 0; i < FFT_N; i++) {
      const v = g * Math.exp(-i / 22) * (0.55 + 0.45 * Math.sin(t * (1.3 + i * 0.07) + i * 0.6)) * (0.7 + 0.3 * hash(i + tb));
      FFT[i] += (v - FFT[i]) * 0.3;
      PEAK[i] = Math.max(PEAK[i] - st.dt * 0.4, FFT[i]);
    }
    if (++wfTick % 3 === 0) { wfHead = (wfHead + 1) % WF_R; WF.set(FFT, wfHead * FFT_N); }
    HEAT.fill(0); HIST.fill(0);
    const x = eng.x, y = eng.y, vx = eng.vx, vy = eng.vy, n = eng.n, sx = 12 / eng.w, sy = 8 / eng.h;
    for (let i = 0; i < n; i++) {
      const cx = Math.min(11, Math.max(0, (x[i] * sx) | 0)), cy = Math.min(7, Math.max(0, (y[i] * sy) | 0));
      HEAT[cy * 12 + cx] += 1;
      HIST[Math.min(23, (Math.sqrt(vx[i] * vx[i] + vy[i] * vy[i]) / 20) | 0)] += 1;
    }
  }

  // module shell: inset panel + mono title + live LED; body draws into IN (a reused rect, no allocation)
  const IN = { x: 0, y: 0, w: 0, h: 0 };
  function mod(id, title, opts, body) {
    const o = opts || {};
    return {
      id: 'm-' + id, w: o.w, h: o.h, grow: o.grow, onTap: o.onTap,
      draw(r, st) {
        const p = P();
        rr(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1, 12); ctx.fillStyle = p.bg; ctx.fill(); ctx.strokeStyle = p.line; ctx.lineWidth = 1; ctx.stroke();
        ctx.font = font(10, 500, true); ctx.textBaseline = 'middle'; ctx.textAlign = 'left'; ctx.fillStyle = p.mut; ctx.letterSpacing = '0.08em';
        ctx.fillText(typeof title === 'function' ? title() : title, r.x + 12, r.y + 16); ctx.letterSpacing = '0px';
        ctx.beginPath(); ctx.arc(r.x + r.w - 14, r.y + 16, 2.5, 0, Math.PI * 2);
        ctx.fillStyle = p.brand; ctx.globalAlpha = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(st.t * 4 + r.x * 0.05)); ctx.fill(); ctx.globalAlpha = 1;
        IN.x = r.x + 12; IN.y = r.y + 30; IN.w = r.w - 24; IN.h = r.h - 42;
        if (IN.w > 4 && IN.h > 4) body(IN, st, r, p);
      },
    };
  }
  function grat(b, p, nx, ny) {
    ctx.beginPath();
    for (let i = 1; i < nx; i++) { const x = Math.round(b.x + (b.w * i) / nx) + 0.5; ctx.moveTo(x, b.y); ctx.lineTo(x, b.y + b.h); }
    for (let j = 1; j < ny; j++) { const y = Math.round(b.y + (b.h * j) / ny) + 0.5; ctx.moveTo(b.x, y); ctx.lineTo(b.x + b.w, y); }
    ctx.strokeStyle = p.line; ctx.lineWidth = 1; ctx.stroke();
  }
  function bodyField(b, st, r, p) {
    const W = eng.w, H = eng.h;
    CAM.fit = Math.min(b.w / W, b.h / H); const s = CAM.fit * CAM.zoom;
    CAM.cx = b.x + b.w / 2; CAM.cy = b.y + b.h / 2;
    VIEW.s = s; VIEW.ox = CAM.cx - (W / 2 + CAM.px) * s; VIEW.oy = CAM.cy - (H / 2 + CAM.py) * s;
    // frustum: field box ∩ visible viewport (page coordinates)
    VIEW.x0 = Math.max(b.x, 0); VIEW.x1 = Math.min(b.x + b.w, S.viewW);
    VIEW.y0 = Math.max(b.y, S.scrollY); VIEW.y1 = Math.min(b.y + b.h, S.scrollY + S.viewH);
    FIELD_G.x = b.x; FIELD_G.y = b.y - S.scrollY; FIELD_G.w = b.w; FIELD_G.h = b.h; FIELD_G.on = true;
    if (VIEW.y1 <= VIEW.y0 || VIEW.x1 <= VIEW.x0) return;
    ctx.save(); rr(b.x, b.y, b.w, b.h, 8); ctx.clip();
    // world grid: one batched stroke, culled to the frustum
    const gy0 = Math.max(VIEW.y0, VIEW.oy), gy1 = Math.min(VIEW.y1, VIEW.oy + H * s);
    const gx0 = Math.max(VIEW.x0, VIEW.ox), gx1 = Math.min(VIEW.x1, VIEW.ox + W * s);
    ctx.beginPath();
    for (let gx = 0; gx <= W; gx += 50) { const sx = Math.round(VIEW.ox + gx * s) + 0.5; if (sx >= VIEW.x0 && sx <= VIEW.x1) { ctx.moveTo(sx, gy0); ctx.lineTo(sx, gy1); } }
    for (let gy = 0; gy <= H; gy += 50) { const sy = Math.round(VIEW.oy + gy * s) + 0.5; if (sy >= VIEW.y0 && sy <= VIEW.y1) { ctx.moveTo(gx0, sy); ctx.lineTo(gx1, sy); } }
    ctx.strokeStyle = p.line; ctx.lineWidth = 1; ctx.globalAlpha = 0.7; ctx.stroke(); ctx.globalAlpha = 1;
    // dashed trajectory guides while morphing: one batched stroke
    if (eng.age < 1.8) {
      ctx.beginPath(); sinkGuides(eng, ctx, VIEW, 6);
      ctx.setLineDash([3, 5]); ctx.lineDashOffset = -st.t * 30; ctx.strokeStyle = p.brand; ctx.lineWidth = 1;
      ctx.globalAlpha = 0.55 * (1 - eng.age / 1.8); ctx.stroke(); ctx.globalAlpha = 1; ctx.setLineDash([]);
    }
    // nodes: two batched fills (settled, in-flight), off-screen nodes culled inside sinkDraw
    const size = Math.max(1.5, Math.min(7, 4.2 * s));
    ctx.beginPath(); let vis = sinkDraw(eng, ctx, VIEW, size, 0, 60); ctx.fillStyle = p.mut; ctx.fill();
    ctx.beginPath(); vis += sinkDraw(eng, ctx, VIEW, size, 1, 60); ctx.fillStyle = p.brand; ctx.fill();
    PERF.vis = vis;
    // scan line
    const sx = VIEW.ox + ((st.t * 160) % W) * s;
    ctx.fillStyle = p.soft; ctx.fillRect(sx - 24, b.y, 24, b.h); ctx.fillStyle = p.brand; ctx.fillRect(sx, b.y, 1, b.h);
    ctx.restore();
    ctx.font = font(10, 500, true); ctx.textBaseline = 'bottom'; ctx.textAlign = 'right'; ctx.fillStyle = p.mut;
    ctx.fillText(Math.round(CAM.zoom * 100) + '% · DRAG / PINCH · DBL-CLICK FIT', b.x + b.w - 8, b.y + b.h - 6);
    ctx.textAlign = 'left';
  }
  function bodyFFT(b, st, r, p) {
    const bw = b.w / FFT_N, w = Math.max(1, bw - 1.5);
    ctx.beginPath();
    for (let i = 0; i < FFT_N; i++) { const h = Math.min(1, FFT[i]) * b.h; ctx.rect(b.x + i * bw, b.y + b.h - h, w, h); }
    ctx.fillStyle = p.brand; ctx.fill();
    ctx.beginPath();
    for (let i = 0; i < FFT_N; i++) ctx.rect(b.x + i * bw, b.y + b.h - Math.min(1, PEAK[i]) * b.h - 2, w, 1.5);
    ctx.fillStyle = p.fg; ctx.fill();
  }
  function bodyMirror(b, st, r, p) {
    const n = 32, bw = b.w / n, mid = b.y + b.h / 2;
    ctx.beginPath();
    for (let i = 0; i < n; i++) { const h = Math.min(1, FFT[i]) * b.h * 0.5; ctx.rect(b.x + i * bw, mid - h, Math.max(1, bw - 2), h * 2); }
    ctx.fillStyle = p.mut; ctx.globalAlpha = 0.55; ctx.fill(); ctx.globalAlpha = 1;
    ctx.fillStyle = p.brand; ctx.fillRect(b.x, Math.round(mid), b.w, 1);
  }
  function bodyScope(b, st, r, p) {
    grat(b, p, 8, 4);
    const f = 1 + KNOB[1] * 5, A = (0.18 + KNOB[0] * 0.24) * b.h, mid = b.y + b.h / 2;
    ctx.beginPath();
    for (let k = 0; k <= 96; k++) {
      const u = k / 96; const yv = mid + Math.sin(u * Math.PI * 2 * f - st.t * 6) * A + Math.sin(u * 37 + st.t * 11) * A * 0.12;
      if (k) ctx.lineTo(b.x + u * b.w, yv); else ctx.moveTo(b.x, yv);
    }
    ctx.strokeStyle = p.brand; ctx.lineWidth = 1.5; ctx.stroke();
  }
  function bodyXY(b, st, r, p) {
    grat(b, p, 4, 4);
    const cx = b.x + b.w / 2, cy = b.y + b.h / 2, rx = b.w * 0.42, ry = b.h * 0.42, t = st.t;
    ctx.beginPath();
    for (let k = 0; k <= 160; k++) {
      const u = (k / 160) * Math.PI * 2; const px = cx + Math.sin(3 * u + t * 0.9) * rx, py = cy + Math.sin(2 * u) * ry;
      if (k) ctx.lineTo(px, py); else ctx.moveTo(px, py);
    }
    ctx.strokeStyle = p.fg; ctx.globalAlpha = 0.8; ctx.lineWidth = 1.25; ctx.stroke(); ctx.globalAlpha = 1;
  }
  function bodyWaterfall(b, st, r, p) {
    const cw = b.w / FFT_N, ch = b.h / WF_R;
    for (let q = 0; q < 3; q++) {
      const lo = 0.2 + q * 0.22; ctx.beginPath();
      for (let row = 0; row < WF_R; row++) {
        const src = ((wfHead - row + WF_R) % WF_R) * FFT_N; const yy = b.y + row * ch;
        for (let i = 0; i < FFT_N; i++) { const v = WF[src + i]; if (v >= lo && (q === 2 || v < lo + 0.22)) ctx.rect(b.x + i * cw, yy, cw + 0.5, ch + 0.5); }
      }
      ctx.globalAlpha = 0.25 + q * 0.37; ctx.fillStyle = p.brand; ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  function bodyStep(b, st, r, p) {
    const cols = 16, rows = 8, gw = b.w / cols, gh = b.h / rows, s = Math.max(2, Math.min(gw, gh) - 3), head = Math.floor(st.t * 6) % cols;
    STEP_G.x = b.x; STEP_G.y = b.y; STEP_G.w = b.w; STEP_G.h = b.h;
    ctx.fillStyle = p.soft; ctx.fillRect(b.x + head * gw, b.y, gw, b.h);
    for (let pass = 0; pass < 3; pass++) {
      ctx.beginPath();
      for (let c = 0; c < cols; c++) for (let q = 0; q < rows; q++) {
        const on = STEPS[q * cols + c] === 1;
        if ((pass === 0 && on) || (pass === 1 && (!on || c === head)) || (pass === 2 && (!on || c !== head))) continue;
        ctx.rect(b.x + c * gw + (gw - s) / 2, b.y + q * gh + (gh - s) / 2, s, s);
      }
      if (pass === 0) { ctx.strokeStyle = p.line; ctx.lineWidth = 1; ctx.stroke(); } else { ctx.fillStyle = pass === 1 ? p.mut : p.brand; ctx.fill(); }
    }
  }
  function tapStep(pt) {
    const g = STEP_G; const px = pt.x, py = pt.y + S.scrollY;
    if (px < g.x || px > g.x + g.w || py < g.y || py > g.y + g.h) return;
    const c = Math.min(15, Math.floor(((px - g.x) / g.w) * 16)), q = Math.min(7, Math.floor(((py - g.y) / g.h) * 8));
    STEPS[q * 16 + c] ^= 1; logEvent('STEP ' + c + ':' + q + ' ' + (STEPS[q * 16 + c] ? 'ON' : 'OFF'));
  }
  function bodyHeat(b, st, r, p) {
    const cw = b.w / 12, ch = b.h / 8, peak = (SINK_N / 96) * 2.2;
    for (let q = 0; q < 4; q++) {
      ctx.beginPath();
      for (let i = 0; i < 96; i++) { const v = Math.min(0.999, HEAT[i] / peak); if (Math.floor(v * 4) !== q) continue; ctx.rect(b.x + (i % 12) * cw + 1, b.y + Math.floor(i / 12) * ch + 1, cw - 2, ch - 2); }
      ctx.fillStyle = q ? p.brand : p.line; ctx.globalAlpha = q ? 0.2 + q * 0.27 : 1; ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  function bodyHist(b, st, r, p) {
    let mx = 1; for (let i = 0; i < 24; i++) if (HIST[i] > mx) mx = HIST[i];
    const bw = b.w / 24;
    ctx.beginPath();
    for (let i = 0; i < 24; i++) { const h = Math.max(1, (Math.sqrt(HIST[i]) / Math.sqrt(mx)) * b.h); ctx.rect(b.x + i * bw, b.y + b.h - h, Math.max(1, bw - 2), h); }
    ctx.fillStyle = eng.settled ? p.mut : p.brand; ctx.fill();
  }
  function bodyRadar(b, st, r, p) {
    const cx = b.x + b.w / 2, cy = b.y + b.h / 2, R = Math.max(4, Math.min(b.w, b.h) / 2 - 2);
    ctx.beginPath();
    for (let i = 1; i <= 3; i++) { ctx.moveTo(cx + (R * i) / 3, cy); ctx.arc(cx, cy, (R * i) / 3, 0, Math.PI * 2); }
    ctx.moveTo(cx - R, cy); ctx.lineTo(cx + R, cy); ctx.moveTo(cx, cy - R); ctx.lineTo(cx, cy + R);
    ctx.strokeStyle = p.line; ctx.lineWidth = 1; ctx.stroke();
    const a = st.t * 1.6;
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, R, a - 0.6, a); ctx.closePath(); ctx.fillStyle = p.soft; ctx.fill();
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R); ctx.strokeStyle = p.brand; ctx.stroke();
    ctx.beginPath();
    for (let i = 0; i < SINK_N; i += 100) {
      const dx = eng.x[i] - eng.w / 2, dy = eng.y[i] - eng.h / 2; const d = Math.min(1, Math.sqrt(dx * dx + dy * dy) / (eng.h * 0.85)); const ang = Math.atan2(dy, dx);
      ctx.rect(cx + Math.cos(ang) * d * R - 1.5, cy + Math.sin(ang) * d * R - 1.5, 3, 3);
    }
    ctx.fillStyle = p.brand; ctx.fill();
  }
  function kv(b, i, lh, label, value, p) {
    const y = b.y + i * lh + lh / 2;
    ctx.fillStyle = p.mut; ctx.textAlign = 'left'; ctx.fillText(label, b.x, y);
    ctx.fillStyle = p.fg; ctx.textAlign = 'right'; ctx.fillText(value, b.x + b.w, y);
  }
  function bodyTable(b, st, r, p) {
    const lh = Math.min(15, b.h / 7);
    ctx.font = font(10.5, 500, true); ctx.textBaseline = 'middle';
    kv(b, 0, lh, 'NODES', fmtN(SINK_N), p);
    kv(b, 1, lh, 'MODE', eng.mode.toUpperCase(), p);
    kv(b, 2, lh, 'ENERGY', eng.energy.toFixed(1), p);
    kv(b, 3, lh, 'STEP', PERF.step.toFixed(3) + ' ms', p);
    kv(b, 4, lh, 'VISIBLE', fmtN(PERF.vis), p);
    kv(b, 5, lh, 'SPRING', 'k' + Math.round(eng.k) + ' c' + Math.round(eng.c), p);
    kv(b, 6, lh, 'ZOOM', CAM.zoom.toFixed(2) + '×', p);
    ctx.textAlign = 'left';
  }
  function knobMod(i) {
    return mod('knob-' + i, KNOB_NAMES[i], {
      grow: 1,
      onTap: () => { KNOB[i] = KNOB[i] >= 0.999 ? 0 : Math.min(1, KNOB[i] + 0.125); applyKnobs(); logEvent(KNOB_NAMES[i] + ' ' + Math.round(KNOB[i] * 100)); },
    }, (b, st, r, p) => {
      const R = Math.max(6, Math.min(b.w, b.h - 16) / 2 - 3);
      const cx = b.x + b.w / 2, cy = b.y + R + 2;
      const a0 = Math.PI * 0.75, a1 = Math.PI * 2.25, av = a0 + (a1 - a0) * KNOB[i];
      ctx.beginPath();
      for (let k = 0; k <= 10; k++) { const a = a0 + ((a1 - a0) * k) / 10; ctx.moveTo(cx + Math.cos(a) * (R + 1), cy + Math.sin(a) * (R + 1)); ctx.lineTo(cx + Math.cos(a) * (R - 2), cy + Math.sin(a) * (R - 2)); }
      ctx.strokeStyle = p.line; ctx.lineWidth = 1; ctx.stroke();
      ctx.lineCap = 'round'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(cx, cy, R - 6, a0, a1); ctx.strokeStyle = p.line; ctx.stroke();
      ctx.beginPath(); ctx.arc(cx, cy, R - 6, a0, av); ctx.strokeStyle = p.brand; ctx.stroke();
      ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(av) * (R - 11), cy + Math.sin(av) * (R - 11)); ctx.strokeStyle = p.fg; ctx.stroke();
      ctx.lineCap = 'butt';
      ctx.font = font(10.5, 500, true); ctx.textBaseline = 'middle'; ctx.textAlign = 'center'; ctx.fillStyle = p.fg;
      ctx.fillText(String(Math.round(KNOB[i] * 100)), cx, b.y + b.h - 5); ctx.textAlign = 'left';
    });
  }
  function limMod(idx, opts) {
    return mod('lim-' + idx, () => 'LIMIT · ' + (LIMM[idx] > 0.5 ? 'V' : 'H'), {
      w: opts.w, h: opts.h, grow: opts.grow,
      onTap: () => { LIMF[idx] = LIMM[idx] > 0.5 ? 0 : 1; logEvent('LIMIT ' + idx + ' → ' + (LIMF[idx] ? 'VERTICAL' : 'HORIZONTAL')); },
    }, (b, st, r, p) => {
      const target = LIMF[idx] >= 0 ? LIMF[idx] : (b.h > b.w ? 1 : 0);
      LIMM[idx] += (target - LIMM[idx]) * Math.min(1, st.dt * 6);
      const m = ease(clamp01(LIMM[idx]));
      const ax = lerp(b.x + 6, b.x + b.w / 2, m), ay = lerp(b.y + b.h - 10, b.y + b.h - 6, m);
      const bx = lerp(b.x + b.w - 6, b.x + b.w / 2, m), by = lerp(b.y + b.h - 10, b.y + 26, m);
      const v = S.limit / 100, tr = clamp01(S.traffic / 100);
      const len = Math.hypot(bx - ax, by - ay) || 1, nx = -(by - ay) / len, ny = (bx - ax) / len;
      ctx.beginPath();
      for (let k = 0; k <= 10; k++) { const qx = lerp(ax, bx, k / 10), qy = lerp(ay, by, k / 10), s = k % 5 ? 3 : 6; ctx.moveTo(qx - nx * 9, qy - ny * 9); ctx.lineTo(qx - nx * (9 + s), qy - ny * (9 + s)); }
      ctx.strokeStyle = p.line; ctx.lineWidth = 1; ctx.stroke();
      ctx.lineCap = 'round'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.strokeStyle = p.line; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(lerp(ax, bx, v), lerp(ay, by, v)); ctx.strokeStyle = p.brand; ctx.stroke();
      ctx.lineCap = 'butt';
      ctx.beginPath(); ctx.arc(lerp(ax, bx, tr), lerp(ay, by, tr), 2.5, 0, Math.PI * 2); ctx.fillStyle = tr > v ? '#e5484d' : p.fg; ctx.fill();
      ctx.beginPath(); ctx.arc(lerp(ax, bx, v), lerp(ay, by, v), 7, 0, Math.PI * 2); ctx.fillStyle = p.fg; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = p.brand; ctx.stroke();
      ctx.font = font(m > 0.5 ? 18 : 22, 600); ctx.textBaseline = 'top'; ctx.fillStyle = p.fg; ctx.textAlign = m > 0.5 ? 'center' : 'left';
      ctx.fillText(String(S.limit), m > 0.5 ? b.x + b.w / 2 : b.x, b.y); ctx.textAlign = 'left';
    });
  }
  function busPoint(q, b, d) {
    // walk the orthogonal route to distance d (px); writes into SA
    for (let k = 0; k + 3 < q.length; k += 2) {
      const x0 = b.x + q[k] * b.w, y0 = b.y + q[k + 1] * b.h, x1 = b.x + q[k + 2] * b.w, y1 = b.y + q[k + 3] * b.h;
      const L = Math.abs(x1 - x0) + Math.abs(y1 - y0);
      if (d <= L || k + 4 >= q.length) { const f = L ? Math.min(1, d / L) : 0; SA[0] = lerp(x0, x1, f); SA[1] = lerp(y0, y1, f); SB[0] = x0 === x1 ? 1 : 0; return; }
      d -= L;
    }
  }
  function bodyBus(b, st, r, p) {
    const top = S.scrollY, bot = S.scrollY + S.viewH;
    let lens = 0;
    // wires: one batched stroke; wires whose bbox is off-screen are culled
    ctx.beginPath();
    for (let j = 0; j < BUS.length; j++) {
      const q = BUS[j]; let y0 = 1e9, y1 = -1e9;
      for (let k = 1; k < q.length; k += 2) { const yy = b.y + q[k] * b.h; if (yy < y0) y0 = yy; if (yy > y1) y1 = yy; }
      if (y1 < top || y0 > bot) continue;
      ctx.moveTo(b.x + q[0] * b.w, b.y + q[1] * b.h);
      for (let k = 2; k < q.length; k += 2) ctx.lineTo(b.x + q[k] * b.w, b.y + q[k + 1] * b.h);
    }
    ctx.strokeStyle = p.mut; ctx.globalAlpha = 0.45; ctx.lineWidth = 1.25; ctx.stroke(); ctx.globalAlpha = 1;
    // traveling data pulses: one batched fill
    ctx.beginPath();
    for (let j = 0; j < BUS.length; j++) {
      const q = BUS[j]; let L = 0;
      for (let k = 0; k + 3 < q.length; k += 2) L += Math.abs(q[k + 2] - q[k]) * b.w + Math.abs(q[k + 3] - q[k + 1]) * b.h;
      lens += L;
      for (let u = 0; u < 3; u++) {
        busPoint(q, b, (st.t * (90 + j * 14) + (u * L) / 3 + j * 37) % L);
        if (SB[0]) ctx.rect(SA[0] - 2, SA[1] - 5, 4, 10); else ctx.rect(SA[0] - 5, SA[1] - 2, 10, 4);
      }
    }
    ctx.fillStyle = p.brand; ctx.fill();
    ctx.beginPath();
    for (let j = 0; j < BUS.length; j++) { const q = BUS[j], n = q.length; ctx.rect(b.x + q[0] * b.w - 3, b.y + q[1] * b.h - 3, 6, 6); ctx.rect(b.x + q[n - 2] * b.w - 3, b.y + q[n - 1] * b.h - 3, 6, 6); }
    ctx.fillStyle = p.fg; ctx.fill();
  }
  function bodyVU(b, st, r, p) {
    let l = 0, rr2 = 0; for (let i = 0; i < 8; i++) { l += FFT[i]; rr2 += FFT[i + 8]; }
    const lv = Math.min(1, l / 8), rv = Math.min(1, (rr2 / 8) * 1.15), segs = 14, gh = b.h / segs, cw = (b.w - 6) / 2;
    for (let pass = 0; pass < 2; pass++) {
      ctx.beginPath();
      for (let c = 0; c < 2; c++) { const v = c ? rv : lv; for (let k = 0; k < segs; k++) { const lit = (k + 1) / segs <= v + 0.001; if (lit !== (pass === 1)) continue; ctx.rect(b.x + c * (cw + 6), b.y + b.h - (k + 1) * gh + 1, cw, gh - 2); } }
      ctx.fillStyle = pass ? p.brand : p.line; ctx.fill();
    }
  }
  function bodyFaders(b, st, r, p) {
    const n = 8, gw = b.w / n;
    ctx.beginPath(); for (let i = 0; i < n; i++) { const x = Math.round(b.x + gw * (i + 0.5)) + 0.5; ctx.moveTo(x, b.y); ctx.lineTo(x, b.y + b.h); } ctx.strokeStyle = p.line; ctx.lineWidth = 3; ctx.stroke();
    ctx.beginPath(); for (let i = 0; i < n; i++) { const v = 0.5 + 0.38 * Math.sin(st.t * 0.6 + i * 0.8); const x = Math.round(b.x + gw * (i + 0.5)) + 0.5, y = b.y + b.h * (1 - v); ctx.moveTo(x, b.y + b.h); ctx.lineTo(x, y); } ctx.strokeStyle = p.brand; ctx.stroke();
    ctx.beginPath(); for (let i = 0; i < n; i++) { const v = 0.5 + 0.38 * Math.sin(st.t * 0.6 + i * 0.8); const x = b.x + gw * (i + 0.5), y = b.y + b.h * (1 - v); ctx.rect(x - Math.min(9, gw * 0.35), y - 3, Math.min(18, gw * 0.7), 6); } ctx.fillStyle = p.fg; ctx.fill();
    ctx.lineWidth = 1;
  }
  function bodyLeds(b, st, r, p) {
    const cols = 8, rows = 4, gw = b.w / cols, gh = b.h / rows, rad = Math.max(1.5, Math.min(gw, gh) * 0.28);
    for (let pass = 0; pass < 2; pass++) {
      ctx.beginPath();
      for (let i = 0; i < cols * rows; i++) {
        const on = hash(i * 3.1 + Math.floor(st.t * 5 + i * 0.37)) > 0.55; if (on !== (pass === 1)) continue;
        const x = b.x + gw * ((i % cols) + 0.5), y = b.y + gh * (Math.floor(i / cols) + 0.5); ctx.moveTo(x + rad, y); ctx.arc(x, y, rad, 0, Math.PI * 2);
      }
      ctx.fillStyle = pass ? p.brand : p.line; ctx.fill();
    }
  }
  function bodyClock(b, st, r, p) {
    ctx.textBaseline = 'top'; ctx.fillStyle = p.fg; ctx.font = font(Math.min(26, b.h * 0.42), 500, true);
    ctx.fillText('T+' + st.t.toFixed(1).padStart(7, '0'), b.x, b.y);
    ctx.font = font(10.5, 500, true); ctx.fillStyle = p.mut;
    ctx.fillText('ORBIT ' + Math.floor(st.t / 6.4) + ' · FRAME ' + PERF.count, b.x, b.y + b.h - 28);
    ctx.fillStyle = p.brand; ctx.fillText(eng.settled ? 'NOMINAL · SETTLED' : 'MORPH IN FLIGHT', b.x, b.y + b.h - 13);
  }
  function bodyLog(b, st, r, p) {
    ctx.font = font(10.5, 500, true); ctx.textBaseline = 'top';
    const lh = 14, n = Math.min(LOG.length, Math.floor(b.h / lh));
    for (let i = 0; i < n; i++) { ctx.fillStyle = i ? p.mut : p.brand; ctx.fillText(LOG[i], b.x, b.y + i * lh); }
  }
  function segBtn(mode, small) {
    return {
      id: 'sink-' + mode, w: small ? undefined : (mode === 'fit' ? 56 : 72), grow: small ? 1 : undefined, h: 36,
      onTap: () => (mode === 'fit' ? resetCam() : setSinkMode(mode)),
      draw(r) {
        const p = P(); const on = eng.mode === mode;
        rr(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1, 10);
        ctx.fillStyle = on ? p.brand : 'transparent'; ctx.fill(); ctx.strokeStyle = on ? p.brand : p.line; ctx.lineWidth = 1; ctx.stroke();
        ctx.font = font(12, 500, true); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.letterSpacing = '0.1em';
        ctx.fillStyle = on ? '#141312' : p.fg; ctx.fillText(mode.toUpperCase(), r.x + r.w / 2 + 1, r.y + r.h / 2);
        ctx.letterSpacing = '0px'; ctx.textAlign = 'left';
      },
    };
  }
  function drawSinkReadout(r) {
    const p = P();
    ctx.font = font(11, 500, true); ctx.textBaseline = 'middle'; ctx.textAlign = 'right'; ctx.fillStyle = p.mut;
    ctx.fillText(fmtN(SINK_N) + ' NODES · ' + eng.mode.toUpperCase() + ' · ' + (eng.settled ? 'SETTLED' : 'MORPHING') + ' · STEP ' + PERF.step.toFixed(3) + ' MS', r.x + r.w, r.y + r.h / 2);
    ctx.textAlign = 'left';
  }
  function buildSink(W, small) {
    const field = mod('field', () => 'NODE FIELD · ' + fmtN(SINK_N) + ' × F32 SoA · ' + eng.mode.toUpperCase(), { grow: 3, h: small ? 340 : 468 }, bodyField);
    const right = col({ grow: 2, gap: 12 },
      row({ h: 112, gap: 12 }, mod('fft', 'FFT · 48 BINS', { grow: 1 }, bodyFFT), mod('mirror', 'SPECTRUM · MIRROR', { grow: 1 }, bodyMirror)),
      row({ h: 112, gap: 12 }, mod('scope', 'OSCILLOSCOPE', { grow: 1 }, bodyScope), mod('xy', 'LISSAJOUS · XY', { grow: 1 }, bodyXY)),
      row({ h: 220, gap: 12 }, limMod(0, { w: 84 }), col({ grow: 1, gap: 12 }, limMod(1, { h: 104 }), mod('waterfall', 'WATERFALL', { h: 104 }, bodyWaterfall))));
    return col({ id: 'sink', gap: 24 },
      heading('05', 'sink', C.sink.title, C.sink.body),
      col({ id: 'sink-wall', gap: 12, pad: small ? 10 : 16, draw: (r) => card(r) },
        row({ h: 36, gap: 8 }, ...SINK_MODES.map((m) => segBtn(m, small)), segBtn('fit', small), small ? null : { id: 'sink-readout', grow: 1, h: 36, draw: drawSinkReadout }),
        row({ stackBelow: 900, gap: 12, align: 'start' }, field, right),
        mod('bus', 'SIGNAL BUS · 6 LANES · ORTHOGONAL', { h: 120 }, bodyBus),
        row({ stackBelow: 900, gap: 12, align: 'start' },
          row({ grow: 1, h: 132, gap: 12 }, knobMod(0), knobMod(1), knobMod(2), knobMod(3)),
          mod('step', 'STEP MATRIX · 16×8', { grow: 1, h: 132, onTap: tapStep }, bodyStep)),
        row({ stackBelow: 900, gap: 12, align: 'start' },
          row({ grow: 1, h: 150, gap: 12 }, mod('heat', 'DENSITY · 12×8', { grow: 1 }, bodyHeat), mod('hist', 'SPEED HISTOGRAM', { grow: 1 }, bodyHist)),
          row({ grow: 1, h: 150, gap: 12 }, mod('radar', 'RADAR · 24 BLIPS', { grow: 1 }, bodyRadar), mod('table', 'VECTOR TABLE', { grow: 1.3 }, bodyTable))),
        row({ stackBelow: 900, gap: 12, align: 'start' },
          row({ grow: 1, h: 120, gap: 12 }, mod('vu', 'VU', { w: 64 }, bodyVU), mod('faders', 'FADER BANK · 8', { grow: 1 }, bodyFaders), mod('leds', 'STATUS', { grow: 1 }, bodyLeds)),
          row({ grow: 1, h: 120, gap: 12 }, mod('clock', 'MISSION CLOCK', { grow: 1 }, bodyClock), mod('log', 'EVENT LOG', { grow: 1.4 }, bodyLog)))));
  }
  function drawHUD(st) {
    const p = P();
    ctx.font = font(11, 500, true); ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
    const s = PERF.hud; const w = Math.ceil(ctx.measureText(s).width) + 30, h = 26;
    const x = st.w - S.safe.r - 12 - w, y = st.h - S.safe.b - 12 - h;
    rr(x + 0.5, y + 0.5, w, h, 13); ctx.fillStyle = S.theme === 'dark' ? 'rgba(20,19,18,0.88)' : 'rgba(250,249,247,0.92)'; ctx.fill();
    ctx.strokeStyle = p.line; ctx.lineWidth = 1; ctx.stroke();
    ctx.beginPath(); ctx.arc(x + 13, y + h / 2 + 0.5, 3, 0, Math.PI * 2); ctx.fillStyle = PERF.fps >= 55 || !PERF.fps ? p.brand : '#e5484d'; ctx.fill();
    ctx.fillStyle = p.fg; ctx.fillText(s, x + 22, y + h / 2 + 1);
  }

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
      : row({ id: 'nav', h: 44, gap: 4 }, logo, { grow: 1, h: 44 }, row({ w: 552, h: 44, pad: [4, 0, 4, 0] }, ...tabs), { ...themeBtn, h: 44 });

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

    const sink = buildSink(W, small);

    // form card: 24px inner padding, 8px label→input, 20px between field groups
    const board = col({ id: 'board', gap: 24 },
      heading('06', 'board', C.board.title, C.board.body),
      row({ stackBelow: 820, gap: 24, align: 'start' },
        col({ id: 'board-form', grow: 1, gap: 20, pad: small ? 20 : 24, draw: (r) => card(r) },
          col({ gap: 8 },
            text('lbl-name', 'NAME', 11, 500, 'mut', { mono: true, track: '0.12em' }),
            field('name', 'your name (optional)', 48)),
          col({ gap: 8 },
            text('lbl-msg', 'MESSAGE', 11, 500, 'mut', { mono: true, track: '0.12em' }),
            field('message', 'say something to the board…', 112, true)),
          row({ h: 44, gap: 12 },
            button('submit', 'post note', { w: 140, primary: true, onTap: submit }),
            { id: 'msg-count', grow: 1, h: 44, draw(r) { ctx.font = font(11, 500, true); ctx.textBaseline = 'middle'; ctx.textAlign = 'right'; ctx.fillStyle = P().mut; ctx.fillText(S.form.message.length + ' / 280', r.x + r.w, r.y + r.h / 2); ctx.textAlign = 'left'; } }),
          text('status', () => S.status || ' ', 13, 500, 'brand', { mono: true })),
        col({ grow: 1, gap: 10 }, ...S.notes.slice(0, 6).map(noteCard))));

    const footer = row({ id: 'footer', stackBelow: 640, gap: 8, align: 'start' },
      text('foot-l', C.footer, 12, 500, 'mut', { mono: true }),
      { id: 'foot-r', grow: 1, h: 18, onTap: () => window.open(C.repo, '_blank', 'noopener'),
        draw(r) { ctx.font = font(12, 500, true); ctx.fillStyle = P().brand; ctx.textBaseline = 'top'; ctx.textAlign = small ? 'left' : 'right'; ctx.fillText('github.com/acoyfellow/cosmic ↗', small ? r.x : r.x + r.w, r.y + 2); ctx.textAlign = 'left'; } });

    const pad = small ? 18 : 28;
    return col({ gap: small ? 64 : 96, pad: [S.safe.t + 12, pad + S.safe.r, S.safe.b + 48, pad + S.safe.l] }, nav, hero, demo, docs, brand, sink, board, footer);
  }
  function relayout(W) {
    const cs = getComputedStyle(probe);
    S.safe = { t: parseFloat(cs.paddingTop) || 0, r: parseFloat(cs.paddingRight) || 0, b: parseFloat(cs.paddingBottom) || 0, l: parseFloat(cs.paddingLeft) || 0 };
    const maxW = 1200; const w = Math.min(W, maxW); const x = (W - w) / 2;
    S.layout = solveLayout(build(W), { x, y: 0, w });
    for (const r of S.layout.rects) if (r.node.onTap) r.region = { x: r.x, y: r.y, w: r.w, h: r.h, onTap: r.node.onTap, id: r.id };
    S.layoutW = W; S.dirty = false;
    spacer.style.height = Math.ceil(S.layout.height) + 'px';
  }

  // ---------- render loop ----------
  const app = createCosmic(canvas, {
    onResize: () => { S.dirty = true; },
    render(c, st, api) {
      const t0 = performance.now();
      ctx = c; S.pointer = st.pointer;
      S.scrollY = window.scrollY; S.viewW = st.w; S.viewH = st.h;
      if (S.dirty || S.layoutW !== st.w) relayout(st.w);
      // SoA spring step for every node (timed for the HUD), then derived telemetry
      const s0 = performance.now();
      sinkStep(eng, st.dt, st.t);
      PERF.step = PERF.step ? PERF.step * 0.9 + (performance.now() - s0) * 0.1 : performance.now() - s0;
      sinkTick(st);
      PERF.vis = 0; FIELD_G.on = false;
      const p = P();
      c.fillStyle = p.bg; c.fillRect(0, 0, st.w, st.h);
      c.save(); c.translate(0, -S.scrollY);
      const rects = S.layout.rects, top = S.scrollY - 40, bot = S.scrollY + st.h + 40;
      for (let i = 0; i < rects.length; i++) {
        const r = rects[i];
        if (r.y + r.h < top || r.y > bot) continue; // viewport culling
        const n = r.node;
        const d = n.draw || (n.props && n.props.draw);
        if (d) d(r, st);
        if (r.region) { r.region.y = r.y - S.scrollY; api.region(r.region); }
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
      // live perf HUD: FPS · frame ms · visible/total nodes
      drawHUD(st);
      const ms = performance.now() - t0;
      PERF.ms = PERF.ms ? PERF.ms * 0.9 + ms * 0.1 : ms;
      PERF.frames++; PERF.count++; PERF.win += st.dt;
      if (PERF.win >= 0.5) {
        PERF.fps = PERF.frames / PERF.win; PERF.frames = 0; PERF.win = 0;
        PERF.hud = Math.round(PERF.fps) + ' FPS · ' + PERF.ms.toFixed(1) + ' ms · ' + fmtN(PERF.vis) + '/' + fmtN(SINK_N) + ' nodes';
      }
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
  // sink field: mouse drag pans, one finger pans horizontally (page keeps vertical scroll),
  // two fingers pinch-zoom + pan, ctrl/⌘ + wheel (trackpad pinch) zooms, double-click fits.
  const inField = (x, y) => FIELD_G.on && x >= FIELD_G.x && x <= FIELD_G.x + FIELD_G.w && y >= FIELD_G.y && y <= FIELD_G.y + FIELD_G.h;
  const TOUCH = new Map(); let pan = null, pinch = null;
  function pinchStart() {
    const it = TOUCH.values(); const a = it.next().value, b = it.next().value;
    pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, z: CAM.zoom, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 };
  }
  canvas.addEventListener('pointerdown', (e) => {
    const [x, y] = local(e); if (!inField(x, y)) return;
    if (e.pointerType === 'touch') { TOUCH.set(e.pointerId, { x, y }); if (TOUCH.size === 2) pinchStart(); }
    else { pan = { x, y }; canvas.setPointerCapture(e.pointerId); }
  });
  canvas.addEventListener('pointermove', (e) => {
    const [x, y] = local(e);
    if (pan) { panBy(x - pan.x, y - pan.y); pan.x = x; pan.y = y; return; }
    const tp = TOUCH.get(e.pointerId); if (!tp) return;
    const dx = x - tp.x; tp.x = x; tp.y = y;
    if (pinch && TOUCH.size >= 2) {
      const it = TOUCH.values(); const a = it.next().value, b = it.next().value;
      const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      panBy(mx - pinch.mx, my - pinch.my); pinch.mx = mx; pinch.my = my;
      zoomAt(mx, my, pinch.z * (Math.hypot(a.x - b.x, a.y - b.y) / pinch.d));
    } else if (TOUCH.size === 1) panBy(dx, 0);
  });
  const endPtr = (e) => { TOUCH.delete(e.pointerId); if (TOUCH.size < 2) pinch = null; pan = null; };
  canvas.addEventListener('pointerup', endPtr); canvas.addEventListener('pointercancel', endPtr);
  canvas.addEventListener('touchstart', (e) => { if (e.touches.length >= 2) { const [x, y] = local(e.touches[0]); if (inField(x, y)) e.preventDefault(); } }, { passive: false });
  canvas.addEventListener('touchmove', (e) => { if (pinch) e.preventDefault(); }, { passive: false });
  canvas.addEventListener('wheel', (e) => {
    const [x, y] = local(e); if (!inField(x, y) || !(e.ctrlKey || e.metaKey)) return;
    e.preventDefault(); zoomAt(x, y, CAM.zoom * Math.exp(-e.deltaY * 0.005));
  }, { passive: false });
  canvas.addEventListener('dblclick', (e) => { const [x, y] = local(e); if (inField(x, y)) resetCam(); });
  addEventListener('keydown', (e) => {
    if (document.activeElement && /INPUT|TEXTAREA|BUTTON/.test(document.activeElement.tagName)) return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') { if (S.section === 'demo') { setLimit(S.limit + 5); e.preventDefault(); } }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') { if (S.section === 'demo') { setLimit(S.limit - 5); e.preventDefault(); } }
    if (S.section === 'sink' && e.key >= '1' && e.key <= '4') setSinkMode(SINK_MODES[Number(e.key) - 1]);
    if (S.section === 'sink' && e.key === '0') resetCam();
  });
  if (document.fonts) {
    Promise.all([document.fonts.load(font(84, 600)), document.fonts.load(font(13, 400, true))]).catch(() => {}).then(() => document.fonts.ready).then(() => { S.dirty = true; });
  }
  setTheme(S.theme);
  syncMirror();

  // ---------- agent surfaces ----------
  const api = {
    version: C.version,
    get state() { return { section: S.section, theme: S.theme, limit: S.limit, orientation: (S.limitForce != null ? S.limitForce : S.limitMorph >= 0 ? S.limitMorph : (S.w < 860 ? 1 : 0)) > 0.5 ? 'vertical' : 'horizontal', form: { ...S.form }, notes: S.notes.slice(), sink: { mode: eng.mode, nodes: SINK_N, settled: eng.settled, zoom: CAM.zoom } }; },
    get perf() { return { fps: PERF.fps, frameMs: PERF.ms, stepMs: PERF.step, visible: PERF.vis, total: SINK_N }; },
    sinkLayout: setSinkMode, resetCamera: resetCam, engine: eng,
    layout: () => (S.layout ? S.layout.rects.filter((r) => r.id).map((r) => ({ id: r.id, x: r.x, y: r.y, w: r.w, h: r.h, dir: r.dir })) : []),
    navigate, setLimit, setTheme, postNote, toggleMorph,
    fill(key, value) { if (!(key in S.form)) return false; S.form[key] = String(value); syncMirror(); return true; },
    submit() { submit(); return api.state.notes[0] || null; },
    lib: { row, col, solveLayout, drawTextWrap, createCosmic, createSink, sinkLayout, sinkStep, sinkDraw, sinkGuides },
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
          tool('cosmic_sink_layout', 'Spring-morph all ' + SINK_N + ' kitchen-sink nodes into a sub-layout.', { mode: { type: 'string', enum: SINK_MODES } }, ['mode'], (a) => ({ mode: setSinkMode(a.mode) })),
          tool('cosmic_perf', 'Read the live render HUD: FPS, frame ms, SoA step ms, visible/total nodes.', {}, [], () => api.perf),
          tool('cosmic_post_note', 'Post a note to the local board.', { name: { type: 'string' }, message: { type: 'string' } }, ['message'], (a) => ({ note: postNote(a.name, a.message) })),
        ],
      });
    } catch (e) { /* WebMCP unavailable */ }
  }
  if ('serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
}
