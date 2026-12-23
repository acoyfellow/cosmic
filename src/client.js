// Browser entry for the cosmic site. Serialized by the Worker via Function.prototype.toString(),
// so it must only reference its argument, browser globals, and the cosmic library functions
// (row, col, solveLayout, drawTextWrap, parseInline, layoutRich, drawRich, createCosmic, defineModule, compileScene,
// ariaHTML, ariaMount, ariaSync, createTileCache, projectRect, createPromoter), the syntax
// highlighter (tokenize, drawCode, syntaxTheme), the SoA sink engine (createSink, sinkLayout, sinkStep, sinkDraw,
// sinkGuides) and the zero-dep WebGL2 engine from src/engine3d.js (createField, fieldStep, mat4Persp, mat4LookAt,
// mat4Mul, projectPoint, e3dView, gl3dCreate), all inlined ahead of it.
// 100% dogfood: every visible section of / (START → 3D) is a row()/col() tree solved by solveLayout() and painted by
// createCosmic() on <canvas id="c">. The only DOM overlays are portals that track solveLayout() rects: the focused
// native field (.promo), the <iframe> (#portal-clip) and the WebGL2 viewport (#gl3d-portal).
/* global row, col, solveLayout, drawTextWrap, parseInline, layoutRich, drawRich, createCosmic, defineModule, compileScene, ariaHTML, ariaMount, ariaSync, createTileCache, projectRect, createPromoter, tokenize, drawCode, syntaxTheme, createSink, sinkLayout, sinkStep, sinkDraw, sinkGuides, createField, fieldStep, mat4Persp, mat4LookAt, mat4Mul, projectPoint, e3dView, gl3dCreate, alienCam, alienProject, alienCreate */
export function clientMain(C) {
  const canvas = document.getElementById('c');
  const spacer = document.getElementById('spacer');
  const probe = document.getElementById('safe');
  const $ = (id) => document.getElementById(id);
  const SECTIONS = ['start', 'demo', 'docs', 'sink', 'board', 'eval', 'slides', '3d', 'cost', 'lab'];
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
    section: 'start', limit: 64, limitMorph: -1, limitForce: null, dragging: false,
    form: { name: '', message: '' }, focus: null, status: '',
    notes: loadNotes(), scrollY: 0, layout: null, layoutW: 0, dirty: true,
    safe: { t: 0, r: 0, b: 0, l: 0 }, traffic: 0,
    sleepMode: /[?&]sleep=0/.test(location.search) ? 'off' : 'auto', liveRects: [], tilesOff: /[?&]tiles=0/.test(location.search),
  };
  // render-loop handle + compiled scene; assigned once the loop / modules exist
  let APP = null, SCENE = null;
  const wake = (why) => { if (APP) APP.wake(why || 'state'); };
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
      id, cache: typeof str === 'function' ? undefined : true,
      // static prose gets a 1:1 transparent-ink DOM twin in the selection layer (same font, lh, tracking, wrap)
      sel: typeof str === 'function' ? null : { kind: 'prose', f, lh, track: o.track || '', get },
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
        const str = typeof label === 'function' ? label() : label;
        let fs = o.fs || 15; ctx.font = font(fs, o.mono ? 500 : 600, o.mono);
        while (fs > 8 && ctx.measureText(str).width > r.w - 14) { fs -= 0.5; ctx.font = font(fs, o.mono ? 500 : 600, o.mono); }
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillStyle = o.primary ? '#141312' : p.fg;
        ctx.fillText(str, r.x + r.w / 2, r.y + r.h / 2 + 1);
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

  // ---------- form fields: canvas while idle / morphing, instant DOM promotion on focus ----------
  // Optically centred: textBaseline 'middle' on the box (or line) centre, symmetric 12px padding,
  // clipped to the box. Tapping a field promotes a real native <input>/<textarea> (16px, so iOS never
  // zooms) aligned with translate3d over the field's projected rect: native dictation, selection,
  // autofill and keyboard. Blur, pan, pinch, wheel or a view morph syncs the value back and demotes.
  const FIELD_PAD = 12, FIELD_LH = 22;
  const PROMO_EL = { name: $('f-name'), message: $('f-message') };
  function styleOverlay(el) { const p = P(); el.style.background = p.bg; el.style.color = p.fg; el.style.borderColor = p.brand; el.style.caretColor = p.brand; }
  const PROMO = createPromoter({
    elements: PROMO_EL,
    read: (k) => S.form[k],
    write: (k, v) => { S.form[k] = String(v).slice(0, k === 'name' ? 40 : 280); },
    onPromote: (k, el) => { styleOverlay(el); S.focus = k; logEvent('PROMOTE ' + k.toUpperCase() + ' → NATIVE DOM'); wake('promote'); },
    onDemote: (k, why) => { S.focus = null; logEvent('DEMOTE ' + k.toUpperCase() + ' → CANVAS · ' + why.toUpperCase()); syncMirror(); wake('demote'); },
  });
  function field(key, label, h, multi) {
    return {
      id: 'field-' + key, h,
      onTap: () => focusField(key),
      draw(r) {
        const p = P(); const focused = PROMO.active === key;
        S.fieldRects = S.fieldRects || {}; S.fieldRects[key] = r;
        const bw = focused ? 2 : 1; const inset = bw / 2;
        rr(r.x + inset, r.y + inset, r.w - bw, r.h - bw, 12 - inset);
        ctx.fillStyle = p.bg; ctx.fill();
        ctx.strokeStyle = focused ? p.brand : p.line; ctx.lineWidth = bw; ctx.stroke();
        if (focused) return; // the promoted native element owns text, caret and selection
        const val = S.form[key];
        const innerW = Math.max(0, r.w - FIELD_PAD * 2);
        ctx.save();
        rr(r.x + bw, r.y + bw, r.w - bw * 2, r.h - bw * 2, 12 - bw); ctx.clip();
        ctx.font = font(16, 400); ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
        ctx.fillStyle = val ? p.fg : p.mut;
        if (!multi) {
          const cy = r.y + r.h * 0.5;
          const tw = val ? ctx.measureText(val).width : 0;
          const shift = Math.max(0, tw + 3 - innerW);
          ctx.fillText(val || label, r.x + FIELD_PAD - shift, cy);
        } else {
          const maxLines = Math.max(1, Math.floor((r.h - FIELD_PAD * 2) / FIELD_LH));
          const all = drawTextWrap(ctx, val || label, 0, 0, innerW, FIELD_LH, { draw: false }).lines;
          const lines = all.length > maxLines ? all.slice(all.length - maxLines) : all;
          for (let i = 0; i < lines.length; i++) ctx.fillText(lines[i], r.x + FIELD_PAD, r.y + FIELD_PAD + FIELD_LH * (i + 0.5));
        }
        ctx.restore();
      },
    };
  }
  function focusField(key) {
    const r = S.fieldRects && S.fieldRects[key];
    if (!r) return null;
    PROMO_EL[key].setAttribute('placeholder', key === 'name' ? 'your name (optional)' : 'say something to the board…');
    return PROMO.promote(key, r, S.scrollY);
  }
  function demoteField(why) { if (PROMO.active) PROMO.demote(why); }
  for (const k of Object.keys(PROMO_EL)) {
    const el = PROMO_EL[k];
    el.addEventListener('input', () => { if (PROMO.active === k) { PROMO.sync(); syncMirror(); } });
    el.addEventListener('blur', () => { if (PROMO.active === k) PROMO.demote('blur'); });
    el.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' || e.isComposing || (k === 'message' && e.shiftKey)) return;
      e.preventDefault(); PROMO.sync();
      if (k === 'name') focusField('message'); else submit();
    });
  }

  // ---------- actions (shared by canvas, ARIA mirror, window.__cosmic and WebMCP) ----------
  function navigate(id) {
    if (id === 'hero') id = 'start'; // legacy alias: the first tab used to be labelled HERO
    if (!SECTIONS.includes(id)) return false;
    demoteField('navigate');
    const r = S.layout && S.layout.byId[id];
    window.scrollTo({ top: r ? Math.max(0, r.y - 16) : 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    S.section = id; syncMirror();
    try { const h = id === 'start' ? '' : '#' + id; if (location.pathname !== '/' || location.hash !== h) history.replaceState(null, '', '/' + location.search + h); } catch (e) { /* ignore */ }
    return true;
  }
  function setLimit(n) { S.limit = Math.max(0, Math.min(100, Math.round(Number(n) || 0))); syncMirror(); return S.limit; }
  function setTheme(t) {
    S.theme = t === 'light' ? 'light' : 'dark';
    try { localStorage.setItem('cosmic-theme', S.theme); } catch (e) { /* ignore */ }
    document.documentElement.style.background = P().bg;
    document.documentElement.dataset.theme = S.theme;
    try { dispatchEvent(new Event('cosmic-theme')); } catch (e) { /* ignore */ }
    document.querySelector('meta[name="theme-color"]').setAttribute('content', P().bg);
    postTheme();
    if (PROMO.active) styleOverlay(PROMO_EL[PROMO.active]);
    syncMirror();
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
    if (n) { S.form.message = ''; PROMO_EL.message.value = ''; syncMirror(); }
  }

  // ---------- SLIDES: zero-text 3-movement weird benchmark slideshow, painted straight onto <canvas id="c"> ----------
  // No text inside the stage: three movements of pure geometry + three clickable progress pips. Seeded Float32Array
  // buffers are allocated once; each movement batches its shards into a handful of paths. The stage leaf is `live`,
  // so it only animates (and only keeps the loop awake) while its solveLayout() rect is inside the viewport.
  const SL_N = { monolith: 4500, velvet: 2400, subway: 6000 };
  const SL = { i: 0, k: 0, t: 0, period: C.slides.period, boost: 0, hold: false, prev: -1, fade: 1, frames: 0, box: { x: 0, y: 0, w: 0, h: 0, on: false }, pips: [{ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 0 }] };
  let slSeed = 0x9e3779b9;
  const srnd = () => { slSeed = (Math.imul(slSeed, 1664525) + 1013904223) >>> 0; return slSeed / 4294967296; };
  // movement 1: orbital shard swarm (radius, phase, angular speed, lane, size) + per-frame scratch (x, y, size, depth)
  const MO = { r: new Float32Array(4500), a: new Float32Array(4500), w: new Float32Array(4500), z: new Float32Array(4500), s: new Float32Array(4500), X: new Float32Array(4500), Y: new Float32Array(4500), S: new Float32Array(4500), F: new Uint8Array(4500) };
  for (let i = 0; i < 4500; i++) { MO.r[i] = 0.3 + Math.pow(srnd(), 0.7) * 0.7; MO.a[i] = srnd() * Math.PI * 2; MO.w[i] = (0.18 + srnd() * 0.5) / MO.r[i]; MO.z[i] = srnd() * 2 - 1; MO.s[i] = 0.8 + srnd() * 1.8; }
  // movement 2: golden-ember 3D dust motes
  const VM = { x: new Float32Array(2400), y: new Float32Array(2400), z: new Float32Array(2400) };
  for (let i = 0; i < 2400; i++) { VM.x[i] = srnd() * 2 - 1; VM.y[i] = srnd() * 2 - 1; VM.z[i] = srnd(); }
  // movement 3: ceramic mosaic shards, sorted into 5 glaze buckets: perimeter param u, band depth v, scatter origin, delay
  const SM = { u: new Float32Array(6000), v: new Float32Array(6000), sx: new Float32Array(6000), sy: new Float32Array(6000), d: new Float32Array(6000), cut: [0, 0, 0, 0, 0, 0] };
  const SM_GLAZE = ['#1E3A5F', '#2B5283', '#F6F2EB', '#C25338', '#DDA126'];
  {
    const tmp = [];
    for (let i = 0; i < 6000; i++) {
      const u = (i + srnd() * 0.6) / 6000, v = srnd();
      const band = Math.floor(v * 3), cell = Math.floor(u * 96);
      const g = srnd() < 0.06 ? 3 + (i & 1) : band === 1 ? ((cell & 1) ? 0 : 2) : (cell % 6 === 0 ? 3 : band === 0 ? 1 : 0);
      tmp.push([g, u, v, srnd() * 2 - 1, srnd() * 2 - 1, srnd() * 0.9]);
    }
    tmp.sort((a, b) => a[0] - b[0]);
    for (let i = 0; i < 6000; i++) { const q = tmp[i]; SM.u[i] = q[1]; SM.v[i] = q[2]; SM.sx[i] = q[3]; SM.sy[i] = q[4]; SM.d[i] = q[5]; SM.cut[q[0] + 1] = i + 1; }
    for (let g = 1; g < 6; g++) SM.cut[g] = Math.max(SM.cut[g], SM.cut[g - 1]);
  }
  const SUB = { cream: '#F6F2EB', grout: '#E3DACB', walnut: '#784D2D', walnutDk: '#5A3820', cobalt: '#1E3A5F', lines: ['#C25338', '#DDA126', '#4E6347', '#4C7285'] };
  function slMonolith(r, t, b) {
    const A0 = ctx.globalAlpha, cx = r.x + r.w / 2, cy = r.y + r.h * 0.47, m = Math.min(r.w, r.h * 1.35);
    let g = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(r.w, r.h) * 0.75);
    g.addColorStop(0, '#22191a'); g.addColorStop(1, '#09080a');
    ctx.fillStyle = g; ctx.fillRect(r.x, r.y, r.w, r.h);
    const spin = 1 + 2.2 * b;
    for (let i = 0; i < 4500; i++) {
      const a = MO.a[i] + t * MO.w[i] * spin, R = MO.r[i] * m * 0.62, sa = Math.sin(a);
      MO.X[i] = cx + Math.cos(a) * R * 1.12; MO.Y[i] = cy + sa * R * 0.3 + MO.z[i] * m * 0.035 - R * 0.06;
      MO.S[i] = MO.s[i] * (1.05 + 0.55 * sa); MO.F[i] = sa > 0 ? 1 : 0;
    }
    const COL = ['#f38020', '#ffb36b', '#7a5a48'];
    const shards = (front) => {
      for (let c = 0; c < 3; c++) {
        ctx.beginPath();
        for (let i = c; i < 4500; i += 3) if (MO.F[i] === front) { const s = MO.S[i]; ctx.rect(MO.X[i] - s / 2, MO.Y[i] - s / 2, s, s); }
        ctx.fillStyle = COL[c]; ctx.globalAlpha = A0 * (front ? 0.95 : 0.45); ctx.fill();
      }
      ctx.globalAlpha = A0;
    };
    shards(0);
    // three concentric segmented ember rings, counter-rotating
    for (let k = 0; k < 3; k++) {
      const R = m * (0.2 + k * 0.075), n = 12 + k * 6, rot = t * (0.35 - k * 0.12) * (k % 2 ? -1 : 1) * spin, gap = 0.28;
      ctx.beginPath();
      for (let j = 0; j < n; j++) { const a0 = rot + (j / n) * Math.PI * 2, a1 = a0 + (Math.PI * 2 / n) * (1 - gap); ctx.moveTo(cx + Math.cos(a0) * R, cy + Math.sin(a0) * R * 0.32); ctx.ellipse(cx, cy, R, R * 0.32, 0, a0, a1); }
      ctx.strokeStyle = k === 1 ? '#ffb36b' : '#f38020'; ctx.lineWidth = 3 - k * 0.7; ctx.globalAlpha = A0 * (0.85 - k * 0.2); ctx.stroke();
    }
    ctx.globalAlpha = A0;
    // breathing diamond monolith
    const br = 1 + 0.05 * Math.sin(t * 1.9), hw = m * 0.085 * br, hh = m * 0.27 * br;
    g = ctx.createLinearGradient(cx - hw, cy - hh, cx + hw, cy + hh);
    g.addColorStop(0, '#2c2326'); g.addColorStop(0.5, '#100d0f'); g.addColorStop(1, '#3a2a24');
    ctx.beginPath(); ctx.moveTo(cx, cy - hh); ctx.lineTo(cx + hw, cy); ctx.lineTo(cx, cy + hh); ctx.lineTo(cx - hw, cy); ctx.closePath();
    ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = '#f38020'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx, cy - hh); ctx.lineTo(cx, cy + hh); ctx.moveTo(cx - hw, cy); ctx.lineTo(cx + hw, cy);
    ctx.strokeStyle = '#ffb36b'; ctx.globalAlpha = A0 * (0.25 + 0.2 * Math.sin(t * 1.9)); ctx.lineWidth = 1; ctx.stroke(); ctx.globalAlpha = A0;
    // 8-point crown above the apex
    const kx = cx, ky = cy - hh - m * 0.075, R1 = m * 0.06 * br, R2 = R1 * 0.42, cr = t * 0.6 * spin;
    ctx.beginPath();
    for (let j = 0; j < 16; j++) { const a = cr + (j / 16) * Math.PI * 2, rr2 = j % 2 ? R2 : R1; if (j) ctx.lineTo(kx + Math.cos(a) * rr2, ky + Math.sin(a) * rr2); else ctx.moveTo(kx + Math.cos(a) * rr2, ky + Math.sin(a) * rr2); }
    ctx.closePath(); ctx.fillStyle = '#f38020'; ctx.globalAlpha = A0 * 0.9; ctx.fill(); ctx.globalAlpha = A0;
    ctx.beginPath(); ctx.arc(kx, ky, R2 * 0.55, 0, Math.PI * 2); ctx.fillStyle = '#09080a'; ctx.fill();
    shards(1);
  }
  function slVelvet(r, t, b) {
    const A0 = ctx.globalAlpha, cx = r.x + r.w / 2, cy = r.y + r.h * 0.46, m = Math.min(r.w, r.h * 1.4);
    let g = ctx.createLinearGradient(r.x, r.y, r.x, r.y + r.h);
    g.addColorStop(0, '#2a0d24'); g.addColorStop(1, '#12060f');
    ctx.fillStyle = g; ctx.fillRect(r.x, r.y, r.w, r.h);
    // 2,400 golden-ember dust motes flying through a drifting 3D parallax camera
    const ox = Math.sin(t * 0.31) * 0.25, oy = Math.cos(t * 0.23) * 0.16, fly = t * 0.06 * (1 + 3 * b);
    const COL = ['#7a4a1c', '#d99a3a', '#ffd88a'];
    for (let c = 0; c < 3; c++) {
      ctx.beginPath();
      for (let i = 0; i < 2400; i++) {
        const z = 0.06 + ((VM.z[i] - fly) % 1 + 1) % 1, band = z > 0.66 ? 0 : z > 0.3 ? 1 : 2;
        if (band !== c) continue;
        const px = cx + (VM.x[i] - ox) / z * m * 0.22, py = cy + (VM.y[i] - oy) / z * m * 0.16;
        if (px < r.x || px > r.x + r.w || py < r.y || py > r.y + r.h) continue;
        const s = Math.min(4.5, 0.9 / z);
        ctx.rect(px - s / 2, py - s / 2, s, s);
      }
      ctx.fillStyle = COL[c]; ctx.globalAlpha = A0 * (0.45 + c * 0.25); ctx.fill();
    }
    ctx.globalAlpha = A0;
    // five iridescent silk ribbons
    const STEPS = 48;
    for (let k = 0; k < 5; k++) {
      const base = cy + (k - 2) * m * 0.06, amp = m * (0.05 + k * 0.012), f = 2.2 + k * 0.45, sp = (0.7 + k * 0.17) * (1 + b);
      ctx.beginPath();
      for (let j = 0; j <= STEPS; j++) { const u = j / STEPS, x = r.x + u * r.w, y = base + Math.sin(u * f * Math.PI + t * sp + k) * amp; if (j) ctx.lineTo(x, y); else ctx.moveTo(x, y); }
      for (let j = STEPS; j >= 0; j--) { const u = j / STEPS, x = r.x + u * r.w, th = 2 + (0.5 + 0.5 * Math.sin(u * 7 + t * 1.3 + k * 1.7)) * m * 0.028; ctx.lineTo(x, base + Math.sin(u * f * Math.PI + t * sp + k) * amp + th); }
      ctx.closePath();
      g = ctx.createLinearGradient(r.x, 0, r.x + r.w, 0);
      const h0 = (t * 30 + k * 47) % 360;
      g.addColorStop(0, 'hsla(' + h0 + ',80%,68%,0.0)'); g.addColorStop(0.3, 'hsla(' + ((h0 + 60) % 360) + ',85%,70%,0.55)');
      g.addColorStop(0.7, 'hsla(' + ((h0 + 140) % 360) + ',80%,72%,0.5)'); g.addColorStop(1, 'hsla(' + ((h0 + 200) % 360) + ',80%,68%,0.0)');
      ctx.fillStyle = g; ctx.fill();
    }
    // four pure geometric level-up bars
    const bw = Math.max(10, m * 0.03), bh = Math.max(56, r.h * 0.26), bx = r.x + 22, by = r.y + r.h - 46 - bh;
    for (let k = 0; k < 4; k++) {
      const x = bx + k * (bw + 10), p = ease(((t * 0.32 * (1 + b) + k * 0.23) % 1)), full = p > 0.94;
      rr(x, by, bw, bh, 3); ctx.strokeStyle = 'rgba(255,216,138,0.45)'; ctx.lineWidth = 1; ctx.stroke();
      rr(x + 2, by + 2 + (bh - 4) * (1 - p), bw - 4, (bh - 4) * p, 2); ctx.fillStyle = full ? '#fff1c9' : '#d99a3a'; ctx.fill();
      ctx.beginPath(); ctx.moveTo(x + bw / 2, by - 10); ctx.lineTo(x + bw / 2 + 5, by - 4); ctx.lineTo(x + bw / 2 - 5, by - 4); ctx.closePath();
      ctx.fillStyle = full ? '#fff1c9' : 'rgba(255,216,138,0.35)'; ctx.fill();
    }
  }
  function slSubway(r, t, b, k0) {
    const A0 = ctx.globalAlpha, m = Math.min(r.w, r.h * 1.4);
    // cream ceramic subway-tile wall in running bond
    ctx.fillStyle = SUB.cream; ctx.fillRect(r.x, r.y, r.w, r.h);
    const tw = Math.max(30, Math.round(m * 0.1)), th = tw / 2;
    ctx.beginPath();
    for (let y = r.y, row = 0; y < r.y + r.h; y += th, row++) {
      ctx.moveTo(r.x, y + 0.5); ctx.lineTo(r.x + r.w, y + 0.5);
      for (let x = r.x - (row % 2 ? tw / 2 : 0); x < r.x + r.w; x += tw) { ctx.moveTo(x + 0.5, y); ctx.lineTo(x + 0.5, y + th); }
    }
    ctx.strokeStyle = SUB.grout; ctx.lineWidth = 1; ctx.stroke();
    // warm walnut top rail
    const ry = r.y + th * 0.9;
    ctx.fillStyle = SUB.walnut; ctx.fillRect(r.x, ry, r.w, th * 0.8);
    ctx.fillStyle = SUB.walnutDk; ctx.fillRect(r.x, ry + th * 0.8, r.w, 3);
    ctx.fillStyle = 'rgba(255,255,255,0.16)'; ctx.fillRect(r.x, ry + 2, r.w, 2);
    // four multi-line transit ribbons with travelling light
    const lh = Math.max(6, th * 0.36), ly0 = r.y + r.h * 0.74;
    for (let k = 0; k < 4; k++) {
      const y = ly0 + k * (lh + 4);
      ctx.fillStyle = SUB.lines[k]; ctx.fillRect(r.x, y, r.w, lh);
      const sp = (60 + k * 28) * (1 + 2 * b), dash = 46 + k * 10, off = ((t * sp) % (dash * 3));
      ctx.beginPath();
      for (let x = r.x - dash * 3 + off; x < r.x + r.w; x += dash * 3) ctx.rect(x, y, dash, lh);
      ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.fill();
    }
    // cobalt mosaic center plate + 6,000 ceramic shards assembling into its border
    const pw = Math.min(r.w * 0.7, m * 1.05), ph = Math.min(r.h * 0.3, m * 0.28), px = r.x + (r.w - pw) / 2, py = r.y + r.h * 0.43 - ph / 2;
    const band = Math.max(10, m * 0.03), W = pw + band * 2, H = ph + band * 2, per = 2 * (W + H), sh = Math.max(2, Math.sqrt((per * band) / 6000) * 0.92);
    const asm = S.reduced ? 1 : clamp01(k0 / 2.4 + b * 0.2);
    for (let gI = 0; gI < 5; gI++) {
      ctx.beginPath();
      for (let i = SM.cut[gI]; i < SM.cut[gI + 1]; i++) {
        let d = SM.u[i] * per, hx, hy; const o = SM.v[i] * band;
        if (d < W) { hx = px - band + d; hy = py - band + o; } else if ((d -= W) < H) { hx = px + pw + band - o; hy = py - band + d; } else if ((d -= H) < W) { hx = px + pw + band - d; hy = py + ph + band - o; } else { d -= W; hx = px - band + o; hy = py + ph + band - d; }
        const e = ease(clamp01((asm - SM.d[i] * 0.5) / 0.5));
        const x = e >= 1 ? hx : lerp(r.x + r.w * (0.5 + SM.sx[i] * 0.5), hx, e), y = e >= 1 ? hy : lerp(r.y + r.h * (0.5 + SM.sy[i] * 0.5), hy, e);
        ctx.rect(x, y, sh, sh);
      }
      ctx.fillStyle = SM_GLAZE[gI]; ctx.fill();
    }
    rr(px, py, pw, ph, 6); ctx.fillStyle = SUB.cobalt; ctx.fill();
    rr(px + 5, py + 5, pw - 10, ph - 10, 4); ctx.strokeStyle = 'rgba(246,242,235,0.55)'; ctx.lineWidth = 1.5; ctx.stroke();
    // six pulsing blank MTA route circles
    const RC = [SUB.lines[0], SUB.lines[1], SUB.lines[2], SUB.lines[3], SUB.lines[0], SUB.lines[1]], cr = Math.min(ph * 0.3, (pw - 40) / 16);
    for (let k = 0; k < 6; k++) {
      const x = px + pw * ((k + 0.5) / 6), y = py + ph / 2, rad = cr * (1 + 0.1 * Math.sin(t * 3 * (1 + b) + k * 1.1));
      ctx.beginPath(); ctx.arc(x, y, rad + 3, 0, Math.PI * 2); ctx.fillStyle = SUB.cream; ctx.fill();
      ctx.beginPath(); ctx.arc(x, y, rad, 0, Math.PI * 2); ctx.fillStyle = RC[k]; ctx.fill();
    }
    ctx.globalAlpha = A0;
  }
  const SL_MOV = [slMonolith, slVelvet, slSubway];
  function slideGo(mv) {
    const n = C.slides.movements.length;
    let i = typeof mv === 'number' ? mv : C.slides.movements.indexOf(String(mv));
    if (!(i >= 0 && i < n)) i = 0;
    if (i !== SL.i) { SL.prev = SL.i; SL.fade = 0; }
    SL.i = i; SL.k = 0; wake('slides');
    if (SCENE) syncMirror();
    return C.slides.movements[i];
  }
  function drawPips(r) {
    const dark = SL.i !== 2, cx = r.x + r.w / 2, y = r.y + r.h - 22;
    for (let i = 0; i < 3; i++) {
      const x = cx + (i - 1) * 30, on = i === SL.i;
      SL.pips[i].x = x; SL.pips[i].y = y;
      ctx.beginPath(); ctx.arc(x, y, on ? 6 : 5, 0, Math.PI * 2);
      if (on) { ctx.fillStyle = dark ? '#faf9f7' : SUB.cobalt; ctx.fill(); }
      else { ctx.strokeStyle = dark ? 'rgba(250,249,247,0.6)' : 'rgba(30,58,95,0.6)'; ctx.lineWidth = 1.5; ctx.stroke(); }
      if (on) { ctx.beginPath(); ctx.arc(x, y, 10, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * clamp01(SL.k / SL.period)); ctx.strokeStyle = '#f38020'; ctx.lineWidth = 2; ctx.stroke(); }
    }
  }
  function drawSlides(r, st) {
    const dt = S.reduced ? 0 : Math.min(0.05, st.dt);
    SL.box.x = r.x; SL.box.y = r.y; SL.box.w = r.w; SL.box.h = r.h; SL.box.on = true;
    SL.boost = Math.max(0, SL.boost - dt * 1.2);
    const b = Math.max(SL.hold ? 1 : 0, SL.boost);
    SL.t += dt * (1 + 2.5 * b);
    if (!S.reduced) { SL.k += dt; if (SL.k >= SL.period) slideGo((SL.i + 1) % 3); }
    if (SL.fade < 1) SL.fade = S.reduced ? 1 : Math.min(1, SL.fade + dt / 0.6);
    const t = S.reduced ? 2.4 : SL.t;
    ctx.save(); rr(r.x, r.y, r.w, r.h, 12); ctx.clip();
    if (SL.fade < 1 && SL.prev >= 0) { SL_MOV[SL.prev](r, t, b, 9); ctx.globalAlpha = ease(SL.fade); }
    SL_MOV[SL.i](r, t, b, SL.k);
    ctx.globalAlpha = 1;
    drawPips(r);
    ctx.restore();
    SL.frames++;
  }
  function tapSlides(pt) {
    const px = pt.x, py = pt.y + S.scrollY;
    for (let i = 0; i < 3; i++) { const q = SL.pips[i]; if (Math.hypot(px - q.x, py - q.y) < 16) { slideGo(i); logEvent('SLIDES → ' + C.slides.movements[i].toUpperCase()); return; } }
    SL.boost = 1; wake('slides');
  }
  const inSlides = (x, y) => { const b = SL.box, py = y + S.scrollY; return b.on && x >= b.x && x <= b.x + b.w && py >= b.y && py <= b.y + b.h; };

  // ---------- 3D: 50,000-instance zero-dep WebGL2 engine + SDF raymarcher ----------
  // cosmic lays out and paints the heading, mode tabs, AGENT ORBIT and the profiler; the only DOM node is the hardware
  // viewport <canvas id="gl3d-portal">, translate3d'd over the stage's exact solveLayout() rect after every canvas paint
  // (like #portal-clip for the iframe) and hidden when the stage scrolls away. gl3dCreate() comes from src/engine3d.js.
  const E3C = C.e3d, E3_MODES = E3C.modes, glPortal = $('gl3d-portal');
  const E3L = { createField, fieldStep, mat4Persp, mat4LookAt, mat4Mul, projectPoint, e3dView };
  const E3 = {
    mode: 'grid', orbit: false, yaw: E3C.cams.grid[0], pitch: E3C.cams.grid[1], dist: E3C.cams.grid[2], t: 0, eng: null, fb: null,
    box: { x: 0, y: 0, w: 0, h: 0, on: false }, drew: false, vis: false, tf: '', size: '', drag: null, ptrs: new Map(), pinch0: 0,
    fps: 0, fpsAcc: 0, fpsN: 0, fpsT: 0, last: 0, ring: new Float32Array(E3C.sparkline), ringI: 0, frames: 0,
  };
  function e3Init() {
    if (E3.eng) return E3.eng;
    E3.eng = /[?&]webgl=0/.test(location.search) || !glPortal
      ? { ok: false, reason: glPortal ? 'disabled by ?webgl=0' : 'no #gl3d-portal', gpu: '', drawCalls: 0, instances: 0, tris: 0, stepMs: 0, frames: 0, errors: 0, frame: () => false }
      : gl3dCreate(glPortal, E3L, E3C);
    logEvent(E3.eng.ok ? '3D → WEBGL2 · ' + fmtN(E3C.instances) + ' INSTANCES' : '3D → CANVAS2D FALLBACK');
    return E3.eng;
  }
  function e3Mode(m) {
    if (!E3_MODES.includes(m)) return E3.mode;
    const c = E3C.cams[m]; E3.mode = m; E3.yaw = c[0]; E3.pitch = c[1]; E3.dist = c[2];
    logEvent('3D → ' + E3C.labels[m]); wake('e3d');
    if (SCENE) syncMirror();
    return m;
  }
  function e3Orbit(on) { E3.orbit = on == null ? !E3.orbit : !!on; logEvent('AGENT ORBIT ' + (E3.orbit ? 'ON' : 'OFF')); wake('e3d'); return E3.orbit; }
  function e3Stats() {
    const e = E3.eng || { ok: false, reason: 'boots when scrolled near', gpu: '', drawCalls: 0, instances: 0, tris: 0, stepMs: 0, errors: 0 };
    const gl = e.ok && E3.drew !== 'fallback';
    return { supported: !!e.ok, renderer: e.ok ? 'webgl2' : 'canvas2d', reason: e.reason, mode: E3.mode, label: E3C.labels[E3.mode], orbit: E3.orbit,
      drawCalls: gl ? e.drawCalls : 0, instances: gl ? e.instances : (E3.fb ? E3.fb.n : 0), tris: gl ? e.tris : 0, stepMs: +(gl ? e.stepMs : E3.fbStep || 0).toFixed(3),
      fps: +E3.fps.toFixed(1), frames: E3.frames, gpu: e.gpu, errors: e.errors, viewport: { visible: E3.vis, transform: E3.tf, size: E3.size } };
  }
  // Canvas2D fallback: a 4,000-point SoA cloud through the identical e3dView() MVP
  function e3Fallback(r, dt) {
    if (!E3.fb) E3.fb = createField(4000);
    const f = E3.fb, p = P(), V = e3dView(E3.mode, E3, E3.t, r.w / Math.max(1, r.h), E3L), m = V.mvp;
    ctx.save(); rr(r.x, r.y, r.w, r.h, 10); ctx.clip();
    if (E3.mode === 'sdf') {
      const cx = r.x + r.w / 2, cy = r.y + r.h * 0.55, s = Math.min(r.w, r.h) * 0.16;
      ctx.beginPath(); ctx.ellipse(cx, cy + s * 1.4, s * 3, s * 0.5, 0, 0, Math.PI * 2); ctx.fillStyle = '#1f1c1a'; ctx.fill();
      rr(cx - s, cy - s, s * 2, s * 2, s * 0.25); ctx.fillStyle = '#dcd4ca'; ctx.fill();
      for (let k = 0; k < 2; k++) { const a = E3.t * (0.9 - k * 0.2) + k * 2; ctx.beginPath(); ctx.arc(cx + Math.cos(a) * s * 2.1, cy - s * 0.4 + Math.sin(a * 1.7) * s * 0.4, s * (0.6 - k * 0.12), 0, Math.PI * 2); ctx.fillStyle = p.brand; ctx.fill(); }
      E3.fbStep = 0;
    } else {
      const t0 = performance.now();
      fieldStep(f, E3.mode, E3.t, dt || 1 / 60);
      E3.fbStep = performance.now() - t0;
      const COL = ['#3d3834', '#f38020', '#ffe3c4'];
      for (let c = 0; c < 3; c++) {
        ctx.beginPath();
        for (let i = 0; i < f.n; i++) {
          const h = f.hue[i], band = h < 0.35 ? 0 : h < 0.85 ? 1 : 2; if (band !== c) continue;
          const x = f.x[i], y = f.y[i], z = f.z[i];
          const w = m[3] * x + m[7] * y + m[11] * z + m[15]; if (w <= 0.5) continue;
          const sx = r.x + ((m[0] * x + m[4] * y + m[8] * z + m[12]) / w * 0.5 + 0.5) * r.w, sy = r.y + (0.5 - (m[1] * x + m[5] * y + m[9] * z + m[13]) / w * 0.5) * r.h;
          if (sx < r.x || sx > r.x + r.w || sy < r.y || sy > r.y + r.h) continue;
          const s = Math.max(1, Math.min(6, (f.s[i] * r.h * 1.6) / w));
          ctx.rect(sx - s / 2, sy - s / 2, s, s);
        }
        ctx.fillStyle = COL[c]; ctx.fill();
      }
    }
    ctx.restore();
  }
  function drawE3Stage(r, st) {
    E3.box.x = r.x; E3.box.y = r.y; E3.box.w = r.w; E3.box.h = r.h; E3.box.on = true;
    const e = e3Init(), dt = S.reduced ? 0 : Math.min(0.05, st.dt), now = performance.now();
    const fm = E3.last ? now - E3.last : 16.67; E3.last = now;
    E3.ring[E3.ringI] = fm; E3.ringI = (E3.ringI + 1) % E3.ring.length;
    E3.fpsAcc += fm; E3.fpsN++; if (now - E3.fpsT > 500) { E3.fps = (E3.fpsN * 1000) / Math.max(1, E3.fpsAcc); E3.fpsAcc = 0; E3.fpsN = 0; E3.fpsT = now; }
    E3.t += dt; E3.frames++;
    if (E3.orbit && !E3.drag) E3.yaw += dt * 0.35;
    rr(r.x, r.y, r.w, r.h, 10); ctx.fillStyle = '#141312'; ctx.fill();
    const ok = e.ok && e.frame({ mode: E3.mode, yaw: E3.yaw, pitch: E3.pitch, dist: E3.dist, t: E3.t, dt: dt || 1 / 60, w: r.w, h: r.h, dpr: st.dpr });
    E3.drew = ok ? 'gl' : 'fallback';
    if (!ok) e3Fallback(r, dt);
    rr(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1, 10); ctx.strokeStyle = P().line; ctx.lineWidth = 1; ctx.stroke();
  }
  // after every canvas paint: the WebGL2 viewport follows the stage rect (document → viewport via scrollY) in lockstep
  function e3Sync() {
    if (!glPortal) return;
    const b = E3.box, by = b.y - S.scrollY;
    const vis = b.on && E3.drew === 'gl' && by + b.h > 0 && by < S.viewH;
    if (!vis) { if (E3.vis) { glPortal.style.visibility = 'hidden'; E3.vis = false; } return; }
    if (!E3.vis) { glPortal.style.visibility = 'visible'; E3.vis = true; }
    const tf = 'translate3d(' + b.x.toFixed(2) + 'px,' + by.toFixed(2) + 'px,0)';
    if (tf !== E3.tf) { glPortal.style.transform = tf; E3.tf = tf; }
    const size = Math.round(b.w) + 'x' + Math.round(b.h);
    if (size !== E3.size) { glPortal.style.width = b.w + 'px'; glPortal.style.height = b.h + 'px'; E3.size = size; }
  }
  const E3_STATS = [
    ['DRAW CALLS', () => { const s = e3Stats(); return s.renderer === 'webgl2' ? String(s.drawCalls) : '2D'; }],
    ['INSTANCES', () => fmtN(e3Stats().instances)],
    ['TRIS', () => fmtN(e3Stats().tris)],
    ['STEP ms', () => e3Stats().stepMs.toFixed(2)],
    ['FPS', () => (E3.fps ? E3.fps.toFixed(0) : '—')],
  ];
  function e3Stat(i) {
    return { id: 'e3-stat-' + i, grow: 1, h: 54, draw(r) {
      const p = P();
      rr(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1, 10); ctx.fillStyle = p.bg; ctx.fill(); ctx.strokeStyle = p.line; ctx.lineWidth = 1; ctx.stroke();
      ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      ctx.font = font(10, 500, true); ctx.letterSpacing = '0.1em'; ctx.fillStyle = p.mut; ctx.fillText(E3_STATS[i][0], r.x + 12, r.y + 10); ctx.letterSpacing = '0px';
      ctx.font = font(18, 500, true); ctx.fillStyle = i === 0 ? p.brand : p.fg; ctx.fillText(E3_STATS[i][1](), r.x + 12, r.y + 27);
    } };
  }
  const e3Spark = { id: 'e3-spark', grow: 1, h: 54, draw(r) {
    const p = P(), n = E3.ring.length;
    rr(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1, 10); ctx.fillStyle = p.bg; ctx.fill(); ctx.strokeStyle = p.line; ctx.lineWidth = 1; ctx.stroke();
    const x0 = r.x + 10, w = r.w - 20, y0 = r.y + 8, h = r.h - 16, y16 = y0 + h - (16.67 / 40) * h;
    ctx.beginPath(); ctx.moveTo(x0, y16); ctx.lineTo(x0 + w, y16); ctx.strokeStyle = p.line; ctx.stroke();
    ctx.beginPath();
    for (let k = 0; k < n; k++) { const v = E3.ring[(E3.ringI + k) % n], px = x0 + (k / (n - 1)) * w, py = y0 + h - Math.min(1, v / 40) * h; if (k) ctx.lineTo(px, py); else ctx.moveTo(px, py); }
    ctx.strokeStyle = p.brand; ctx.lineWidth = 1.5; ctx.stroke();
  } };
  function buildSlides(W, small) {
    return col({ id: 'slides', gap: 24 },
      heading('07', 'slides', C.slides.title, C.slides.body),
      M.slides.tag(col({ id: 'slides-card', pad: small ? 8 : 12, draw: (r) => card(r) },
        { id: 'slides-stage', h: small ? 300 : 460, live: true, onTap: tapSlides, draw: drawSlides })));
  }
  function build3D(W, small) {
    const tab = (m) => button('e3-mode-' + m, E3C.labels[m], { grow: 1, h: 38, fs: small ? 11 : 12, mono: true, get primary() { return E3.mode === m; }, onTap: () => e3Mode(m) });
    const orbitBtn = button('e3-orbit', 'AGENT ORBIT', { w: small ? undefined : 150, grow: small ? 1 : undefined, h: 38, fs: small ? 11 : 12, mono: true, get primary() { return E3.orbit; }, onTap: () => e3Orbit() });
    const tabs = small
      ? col({ id: 'e3-tabs', gap: 8 }, row({ h: 38, gap: 8 }, ...E3_MODES.slice(0, 3).map(tab)), row({ h: 38, gap: 8 }, ...E3_MODES.slice(3).map(tab)), row({ h: 38 }, orbitBtn))
      : row({ id: 'e3-tabs', h: 38, gap: 8 }, ...E3_MODES.map(tab), orbitBtn);
    const prof = small
      ? col({ id: 'e3-prof', gap: 8 }, row({ h: 54, gap: 8 }, e3Stat(0), e3Stat(1), e3Stat(2)), row({ h: 54, gap: 8 }, e3Stat(3), e3Stat(4), e3Spark))
      : row({ id: 'e3-prof', h: 54, gap: 8 }, e3Stat(0), e3Stat(1), e3Stat(2), e3Stat(3), e3Stat(4), e3Spark);
    return col({ id: '3d', gap: 24 },
      heading('08', '3d', C.e3d.title, C.e3d.body),
      M.e3d.tag(col({ id: 'e3-wall', gap: 12, pad: small ? 10 : 16, draw: (r) => card(r) },
        tabs,
        { id: 'e3-stage', h: small ? 340 : 520, live: true, draw: drawE3Stage },
        prof)));
  }
  // WebGL2 viewport gestures (the only DOM-hit surface in the section): drag orbits, two fingers / ctrl+wheel zoom,
  // double-click resets; touch keeps native vertical page scroll (touch-action: pan-y) and orbits on horizontal drags.
  if (glPortal) {
    const end = (e) => { E3.ptrs.delete(e.pointerId); if (E3.ptrs.size < 2) E3.pinch0 = 0; if (!E3.ptrs.size) E3.drag = null; };
    glPortal.addEventListener('pointerdown', (e) => {
      E3.ptrs.set(e.pointerId, [e.clientX, e.clientY]); E3.drag = { touch: e.pointerType === 'touch' }; demoteField('pan'); wake('e3d');
      if (e.pointerType !== 'touch') { try { glPortal.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ } }
      if (E3.ptrs.size === 2) { const [a, b] = [...E3.ptrs.values()]; E3.pinch0 = Math.hypot(a[0] - b[0], a[1] - b[1]); }
    });
    glPortal.addEventListener('pointermove', (e) => {
      const prev = E3.ptrs.get(e.pointerId); if (!prev) return;
      const dx = e.clientX - prev[0], dy = e.clientY - prev[1]; E3.ptrs.set(e.pointerId, [e.clientX, e.clientY]);
      const base = E3C.cams[E3.mode][2] || 1;
      if (E3.ptrs.size === 2) { const [a, b] = [...E3.ptrs.values()]; const d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (E3.pinch0 > 0) E3.dist = Math.max(base * 0.25, Math.min(base * 3, (E3.dist * E3.pinch0) / Math.max(1, d))); E3.pinch0 = d; return; }
      E3.yaw -= dx * 0.006;
      if (e.pointerType !== 'touch') E3.pitch = Math.max(-1.45, Math.min(1.45, E3.pitch + dy * 0.006));
    });
    glPortal.addEventListener('pointerup', end); glPortal.addEventListener('pointercancel', end);
    glPortal.addEventListener('wheel', (e) => {
      if (!(e.ctrlKey || e.metaKey)) return; // plain wheel scrolls the page straight through the viewport
      e.preventDefault(); const base = E3C.cams[E3.mode][2] || 1;
      E3.dist = Math.max(base * 0.25, Math.min(base * 3, E3.dist * Math.exp(e.deltaY * 0.001))); wake('e3d');
    }, { passive: false });
    glPortal.addEventListener('dblclick', () => e3Mode(E3.mode));
  }

  // ---------- single-source modules: canvas leaf + hit regions, ARIA mirror and agent tools ----------
  // Specs (id, role, label, actions + params) come from the Worker; this table binds behaviour. bind()
  // throws if a spec action has no implementation or an implementation has no spec, so the canvas,
  // the sr-only DOM and the WebMCP tool list are compiled from the same object and cannot drift.
  const MIRROR = $('mirror');
  const IMPL = {
    nav: { run: { navigate: (a) => ({ ok: navigate(a.section) }) }, current: { navigate: () => S.section } },
    theme: { run: { set_theme: (a) => ({ theme: setTheme(a.theme) }) }, current: { set_theme: () => S.theme } },
    hero: { render: drawOrbit, run: { get_state: () => api.state } },
    limiter: { render: drawLimiter, value: () => S.limit, run: { set_limit: (a) => ({ limit: setLimit(a.value) }), toggle_morph: () => ({ orientation: toggleMorph() }) }, current: { set_limit: () => S.limit } },
    docs: { run: { get_docs: () => C.docs.code.map((c) => ({ title: c.title, lang: c.lang || 'js', code: c.code })) } },
    sink: { run: { sink_layout: (a) => ({ mode: setSinkMode(a.mode) }), reset_camera: () => { resetCam(); return { zoom: CAM.zoom }; } }, current: { sink_layout: () => eng.mode } },
    board: { run: { post_note: (a) => { const note = postNote(a.name, a.message); if (note && String(a.message || '').trim() === S.form.message.trim()) { S.form.message = ''; PROMO_EL.message.value = ''; syncMirror(); } return { note }; } } },
    eval: {
      run: { eval_lang: (a) => ({ lang: setLang(a.lang) }), copy_sample: () => { copyText(C.eval.samples[EVS.lang]); S.status = 'copied ' + EVS.lang + ' sample'; syncMirror(); return { lang: EVS.lang, chars: C.eval.samples[EVS.lang].length }; }, eval: () => evalReport() },
      current: { eval_lang: () => EVS.lang },
    },
    slides: { run: { slide_go: (a) => ({ movement: slideGo(a.movement) }) }, current: { slide_go: () => C.slides.movements[SL.i] } },
    e3d: { run: { e3d_mode: (a) => ({ mode: e3Mode(a.mode) }), e3d_orbit: () => ({ orbit: e3Orbit() }), e3d_stats: () => e3Stats() }, current: { e3d_mode: () => E3.mode } },
    cost: { run: { cost_replay: () => raceReplay(), cost_speed: (a) => raceSpeed(a && a.speed ? Number(a.speed) : undefined), copy_mcp_url: () => copyMcp(), cost: () => costReport() }, current: { cost_speed: () => String(RACE.speed) } },
    hud: { run: { perf: () => api.perf, set_sleep: (a) => ({ mode: setSleep(a.mode) }) }, current: { set_sleep: () => S.sleepMode } },
  };
  function bind(spec) {
    const impl = IMPL[spec.id];
    if (!impl) throw new Error('cosmic: module ' + spec.id + ' has no implementation');
    const run = impl.run || {}, cur = impl.current || {}, names = Object.keys(spec.actions || {});
    for (const k of Object.keys(run)) if (!names.includes(k)) throw new Error('cosmic: ' + spec.id + '.' + k + ' is implemented but not declared');
    const actions = {};
    for (const k of names) {
      if (typeof run[k] !== 'function') throw new Error('cosmic: ' + spec.id + '.' + k + ' is declared but not implemented');
      actions[k] = { ...spec.actions[k], run: run[k], current: cur[k] };
    }
    return defineModule({ ...spec, actions, render: impl.render, value: impl.value });
  }
  SCENE = compileScene(C.modules.map(bind));
  const M = SCENE.byId;
  // remount every module's ARIA node from the client-compiled scene (same markup the Worker prerendered)
  for (const m of SCENE.modules) {
    const el = ariaMount(m.aria, document), old = MIRROR.querySelector('[data-module="' + m.id + '"]');
    if (old) old.replaceWith(el); else MIRROR.appendChild(el);
  }
  function act(name, args) {
    wake('act');
    const out = SCENE.act(name, args || {});
    syncMirror();
    return out;
  }
  const argsOf = (el) => { const a = {}; if (el.dataset.param) a[el.dataset.param] = el.type === 'range' ? Number(el.value) : el.dataset.arg; return a; };
  MIRROR.addEventListener('click', (e) => {
    const b = e.target && e.target.closest && e.target.closest('button[data-module-action]');
    if (b) { e.preventDefault(); act(b.dataset.moduleAction, argsOf(b)); }
  });
  MIRROR.addEventListener('input', (e) => { const el = e.target; if (el && el.type === 'range' && el.dataset.moduleAction) act(el.dataset.moduleAction, argsOf(el)); });
  MIRROR.addEventListener('submit', (e) => {
    const f = e.target && e.target.closest && e.target.closest('form[data-module-action]'); if (!f) return;
    e.preventDefault(); const args = {}; new FormData(f).forEach((v, k) => { args[k] = String(v); });
    act(f.dataset.moduleAction, args);
  });

  // ---------- 2-way sr-only ARIA mirror ----------
  const mName = $('m-name'), mMsg = $('m-message'), mLimit = $('m-limit'), mStatus = $('m-status'), mNotes = $('m-notes');
  function syncMirror() {
    if (document.activeElement !== mName && mName.value !== S.form.name) mName.value = S.form.name;
    if (document.activeElement !== mMsg && mMsg.value !== S.form.message) mMsg.value = S.form.message;
    if (String(mLimit.value) !== String(S.limit)) mLimit.value = S.limit;
    mLimit.setAttribute('aria-valuetext', S.limit + ' requests per second');
    $('m-limit-out').textContent = S.limit + ' req/s';
    if (mStatus.textContent !== S.status) mStatus.textContent = S.status;
    if (SCENE) for (const m of SCENE.modules) ariaSync(m, MIRROR);
    if (mNotes.childElementCount !== S.notes.length || (S.notes[0] && mNotes.firstElementChild && mNotes.firstElementChild.dataset.at !== String(S.notes[0].at))) {
      mNotes.replaceChildren(...S.notes.map((n) => { const li = document.createElement('li'); li.dataset.at = String(n.at); li.textContent = n.name + ': ' + n.message; return li; }));
    }
    wake('mirror');
  }
  mName.addEventListener('input', () => { S.form.name = mName.value.slice(0, 40); });
  mMsg.addEventListener('input', () => { S.form.message = mMsg.value.slice(0, 280); });
  function toggleMorph() { demoteField('morph'); S.limitForce = S.limitMorph > 0.5 ? 0 : 1; wake('morph'); return S.limitForce ? 'vertical' : 'horizontal'; }
  function setSleep(mode) {
    S.sleepMode = mode === 'off' ? 'off' : 'auto';
    if (APP) APP.setAutoSleep(S.sleepMode === 'auto');
    logEvent('IDLE SLEEP ' + S.sleepMode.toUpperCase());
    return S.sleepMode;
  }

  // ---------- SINK: Sentinel-2-density instrument wall over a 2,400-node Float32Array SoA engine ----------
  const SINK_MODES = ['snap', 'grid', 'ring', 'wave'];
  const SINK_N = C.sink.nodes;
  const eng = createSink(SINK_N, { w: 1200, h: 720 });
  sinkLayout(eng, 'snap');
  const VIEW = { ox: 0, oy: 0, s: 1, x0: 0, y0: 0, x1: 0, y1: 0 };
  const CAM = { zoom: 1, px: 0, py: 0, cx: 0, cy: 0, fit: 1 };
  const FIELD_G = { x: 0, y: 0, w: 0, h: 0, on: false };
  const STEP_G = { x: 0, y: 0, w: 0, h: 0 };
  const PERF = { fps: 0, ms: 0, step: 0, vis: 0, frames: 0, win: 0, count: 0, hud: 'ACTIVE · — FPS · — ms', tilesWin: { h: 0, m: 0 }, tileAcc: { h: 0, m: 0 }, tileText: 0, tileSaved: 0 };
  // offscreen bitmap tiles for static / heavy cards (hero + headings, docs + eval code, notes)
  const TILES = createTileCache({ max: 64 });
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
    demoteField('morph'); sinkLayout(eng, m); logEvent('LAYOUT → ' + m.toUpperCase()); syncMirror();
    return m;
  }
  function resetCam() { CAM.zoom = 1; CAM.px = 0; CAM.py = 0; logEvent('CAMERA FIT'); wake('camera'); }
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
      heading('04', 'sink', C.sink.title, C.sink.body),
      M.sink.tag(col({ id: 'sink-wall', gap: 12, pad: small ? 10 : 16, live: true, draw: (r) => card(r) },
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
          row({ grow: 1, h: 120, gap: 12 }, mod('clock', 'MISSION CLOCK', { grow: 1 }, bodyClock), mod('log', 'EVENT LOG', { grow: 1.4 }, bodyLog))))));
  }
  // perf HUD: ACTIVE/IDLE · FPS · frame ms · visible nodes · tile-cache hit rate · fillText calls (saved).
  // Tap it to toggle idle sleep (auto ↔ off).
  function hudText(st) {
    const tl = PERF.tilesWin, n = tl.h + tl.m, rate = n ? tl.h / n : TILES.hitRate();
    const head = st.sleeping ? 'IDLE · 0 FPS' : 'ACTIVE · ' + (PERF.fps ? Math.round(PERF.fps) : '—') + ' FPS';
    const sleep = S.sleepMode === 'off' ? ' · SLEEP OFF' : '';
    const nodes = S.w < 640 ? '' : ' · ' + fmtN(PERF.vis) + '/' + fmtN(SINK_N) + ' nodes';
    return head + ' · ' + PERF.ms.toFixed(1) + ' ms' + nodes + ' · TILES ' + Math.round(rate * 100) + '% · TXT ' + PERF.tileText + ' −' + fmtN(PERF.tileSaved) + sleep;
  }
  function drawHUD(st, api) {
    const p = P();
    ctx.font = font(11, 500, true); ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
    const s = PERF.hud; const w = Math.ceil(ctx.measureText(s).width) + 30, h = 26;
    const x = Math.max(4, st.w - S.safe.r - 12 - w), y = st.h - S.safe.b - 12 - h;
    rr(x + 0.5, y + 0.5, w, h, 13); ctx.fillStyle = S.theme === 'dark' ? 'rgba(20,19,18,0.88)' : 'rgba(250,249,247,0.92)'; ctx.fill();
    ctx.strokeStyle = st.sleeping ? p.mut : p.line; ctx.lineWidth = 1; ctx.stroke();
    ctx.beginPath(); ctx.arc(x + 13, y + h / 2 + 0.5, 3, 0, Math.PI * 2);
    ctx.fillStyle = st.sleeping ? p.mut : PERF.fps >= 55 || !PERF.fps ? p.brand : '#e5484d'; ctx.fill();
    ctx.fillStyle = p.fg; ctx.fillText(s, x + 22, y + h / 2 + 1);
    if (api) api.region({ x, y, w, h, id: 'hud', module: 'hud', role: 'group', label: 'Render HUD', onTap: () => act('hud.set_sleep', { mode: S.sleepMode === 'auto' ? 'off' : 'auto' }) });
  }

  // ---------- EVAL: syntax highlighter, reflow stress, nested WebGL, camera-synced <iframe> portal ----------
  const RM = matchMedia('(prefers-reduced-motion: reduce)');
  S.reduced = RM.matches;
  if (RM.addEventListener) RM.addEventListener('change', (e) => { S.reduced = e.matches; });
  S.lastScrollAt = 0;
  addEventListener('scroll', () => { S.lastScrollAt = performance.now(); S.scrollY = window.scrollY; }, { passive: true });
  const EVAL_KEYS = ['SYNTAX', 'REFLOW', 'WEBGL', 'IFRAME', 'ARIA', '2400-SOA'];
  const EV = {};
  for (const k of EVAL_KEYS) EV[k] = { ok: null, note: 'pending' };
  function setBadge(k, ok, note) {
    const b = EV[k]; if (b.ok === ok && b.note === note) return;
    b.ok = ok; b.note = note;
    const li = document.querySelector('[data-eval-badge="' + k + '"]');
    if (li) li.textContent = k + ': ' + (ok == null ? 'pending' : ok ? 'pass' : 'fail') + ' — ' + note;
  }
  const SYN = { dark: syntaxTheme('dark'), light: syntaxTheme('light') };
  const LANGS = ['js', 'ts', 'json', 'rust'];
  const EVS = { lang: 'js', ms: 0, lines: 0, ok: null };
  function setLang(l) {
    if (!LANGS.includes(l)) return EVS.lang;
    EVS.lang = l; S.dirty = true; logEvent('SYNTAX → ' + l.toUpperCase());
    syncMirror();
    const pre = $('m-eval-code'); if (pre) pre.textContent = C.eval.samples[l];
    return l;
  }
  // 60-line mixed-language benchmark: tokenize must round-trip exactly and stay under 1 ms
  function syntaxBench() {
    const all = LANGS.map((l) => C.eval.samples[l]).join('\n').split('\n').slice(0, 60).join('\n');
    for (let i = 0; i < 8; i++) tokenize(all, 'ts');
    const N = 40; let out = null;
    const t0 = performance.now();
    for (let i = 0; i < N; i++) out = tokenize(all, 'ts');
    EVS.ms = (performance.now() - t0) / N; EVS.lines = out.length;
    EVS.ok = EVS.lines === 60 && out.map((l) => l.map((t) => t.s).join('')).join('\n') === all && EVS.ms < 1;
  }

  // code view: highlighted tokens, line-number gutter, inner scroll, 1-tap COPY (+ optional language tabs)
  const CV = {};
  function cvState(id) {
    return CV[id] || (CV[id] = { id, src: null, lang: null, lines: null, sy: 0, sx: 0, maxY: 0, maxX: 0, box: { x: 0, y: 0, w: 0, h: 0 }, copy: { x: 0, y: 0, w: 0, h: 0 }, tabs: [], copiedAt: -10, moved: false, on: false });
  }
  function codeView(id, title, getSrc, getLang, opts) {
    const o = opts || {}; const lh = 20;
    const bodyH = () => Math.min(o.maxBody || 1e9, getSrc().split('\n').length * lh + 14);
    return {
      id, grow: o.grow, h: () => bodyH() + 46,
      onTap: (pt) => tapCode(id, pt),
      sel: { kind: 'code', id, lh, getSrc },
      // bitmap-cached: repaint only when language, scroll offset, copy flash or theme/size change
      cache: () => { const cv = cvState(id); return getLang() + ':' + Math.round(cv.sy) + ':' + Math.round(cv.sx) + ':' + (performance.now() / 1000 - cv.copiedAt < 1.4 ? 'c' : '-'); },
      pre(r) {
        const cv = cvState(id); cv.r = r; cv.on = true;
        const b = cv.box; b.x = r.x + 1; b.y = r.y + 42; b.w = r.w - 2; b.h = r.h - 43;
        cv.copy.x = r.x + r.w - 12 - 64; cv.copy.y = r.y + 11; cv.copy.w = 64; cv.copy.h = 22;
      },
      draw(r, st) {
        const p = P(); const cv = cvState(id); const src = getSrc(); const lang = getLang();
        if (cv.src !== src || cv.lang !== lang) { cv.lines = tokenize(src, lang); cv.src = src; cv.lang = lang; cv.sy = 0; cv.sx = 0; }
        card(r);
        ctx.font = font(11, 500, true); ctx.textBaseline = 'middle'; ctx.textAlign = 'left'; ctx.letterSpacing = '0.08em';
        const copied = st.t - cv.copiedAt < 1.4, cw = 64, cx = r.x + r.w - 12 - cw, hy = r.y + 11;
        cv.tabs.length = 0;
        let tx = r.x + 16;
        if (o.tabs) {
          let need = 0; for (const L of LANGS) need += ctx.measureText(L.toUpperCase()).width + 22;
          const T = title.toUpperCase(); const tw = ctx.measureText(T).width + 14;
          if (tx + tw + need < cx - 8) { ctx.fillStyle = p.brand; ctx.fillText(T, tx, hy + 11.5); tx += tw; }
          for (const L of LANGS) {
            const lw = ctx.measureText(L.toUpperCase()).width + 16; if (tx + lw > cx - 6) break;
            const on = L === lang;
            rr(tx + 0.5, hy + 0.5, lw - 1, 21, 10.5); ctx.fillStyle = on ? p.brand : 'transparent'; ctx.fill(); ctx.strokeStyle = on ? p.brand : p.line; ctx.lineWidth = 1; ctx.stroke();
            ctx.fillStyle = on ? '#141312' : p.mut; ctx.fillText(L.toUpperCase(), tx + 8, hy + 11.5);
            cv.tabs.push({ L, dx: tx - r.x, dy: hy - r.y, w: lw, h: 22 }); tx += lw + 6;
          }
        } else { ctx.fillStyle = p.brand; ctx.fillText(title.toUpperCase(), tx, hy + 11.5); }
        rr(cx + 0.5, hy + 0.5, cw - 1, 21, 10.5); ctx.fillStyle = copied ? p.brand : 'transparent'; ctx.fill(); ctx.strokeStyle = copied ? p.brand : p.line; ctx.lineWidth = 1; ctx.stroke();
        ctx.textAlign = 'center'; ctx.fillStyle = copied ? '#141312' : p.fg; ctx.fillText(copied ? 'COPIED' : 'COPY', cx + cw / 2 + 1, hy + 11.5);
        ctx.textAlign = 'left'; ctx.letterSpacing = '0px';
        cv.copy.x = cx; cv.copy.y = hy; cv.copy.w = cw; cv.copy.h = 22;
        const b = cv.box; b.x = r.x + 1; b.y = r.y + 42; b.w = r.w - 2; b.h = r.h - 43; cv.on = true;
        ctx.save(); rr(r.x, r.y, r.w, r.h, 16); ctx.clip();
        const res = drawCode(ctx, cv.lines, b, { font: font(S.w < 640 ? 12 : 13, 400, true), lineH: lh, pal: SYN[S.theme], scrollY: cv.sy, scrollX: cv.sx, pad: 10 });
        cv.maxY = Math.max(0, res.contentH + 10 - b.h); cv.maxX = Math.max(0, res.contentW - b.w);
        cv.sy = Math.min(cv.sy, cv.maxY); cv.sx = Math.min(cv.sx, cv.maxX);
        if (cv.maxY > 0) {
          const th = Math.max(24, (b.h * b.h) / (b.h + cv.maxY)), ty = b.y + 4 + (b.h - 8 - th) * (cv.sy / cv.maxY);
          rr(b.x + b.w - 7, ty, 3, th, 1.5); ctx.fillStyle = p.brand; ctx.globalAlpha = 0.55; ctx.fill(); ctx.globalAlpha = 1;
        }
        if (cv.maxX > 0) {
          const tw2 = Math.max(24, (b.w * b.w) / (b.w + cv.maxX)), tx2 = b.x + 4 + (b.w - 8 - tw2) * (cv.sx / cv.maxX);
          rr(tx2, b.y + b.h - 6, tw2, 3, 1.5); ctx.fillStyle = p.mut; ctx.globalAlpha = 0.5; ctx.fill(); ctx.globalAlpha = 1;
        }
        ctx.restore();
      },
    };
  }
  function tapCode(id, pt) {
    const cv = CV[id]; if (!cv || cv.moved) return;
    const px = pt.x, py = pt.y + S.scrollY;
    const hit = (q) => px >= q.x - 4 && px <= q.x + q.w + 4 && py >= q.y - 8 && py <= q.y + q.h + 8;
    if (hit(cv.copy)) { copyText(cv.src); cv.copiedAt = performance.now() / 1000; wake('copy'); logEvent('COPY ' + id.toUpperCase() + ' · ' + cv.src.length + ' CHARS'); return; }
    const o = cv.r || { x: 0, y: 0 };
    for (const t of cv.tabs) if (hit({ x: o.x + t.dx, y: o.y + t.dy, w: t.w, h: t.h })) { setLang(t.L); return; }
  }
  function copyText(s) {
    const fallback = () => {
      const ta = document.createElement('textarea'); ta.value = s; ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;left:-9999px;top:0;font-size:16px'; document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); } catch (e) { /* ignore */ }
      ta.remove();
    };
    try { if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(s).catch(fallback); else fallback(); } catch (e) { fallback(); }
  }
  function cvAt(x, y) {
    const py = y + S.scrollY;
    for (const id in CV) { const cv = CV[id], b = cv.box; if (cv.on && x >= b.x && x <= b.x + b.w && py >= b.y && py <= b.y + b.h) return cv; }
    return null;
  }

  // reflow stress: mixed prose + **bold** + `code` + unbroken SHA-256 / URL, width morphing 220 ↔ 640px
  const RF = { spans: parseInline(C.eval.reflow), cache: new Map(), fonts: { plain: font(14, 400), bold: font(14, 600), code: font(12.5, 500, true) }, minW: 220, maxW: 640, w: 220, ph: 0, step: 1, lay: null, frames: 0, bad: 0, sweepBad: -1, sweepN: 0 };
  const reflowLayout = (w) => layoutRich(ctx, RF.spans, w - 32, { fonts: RF.fonts, lineH: 21, codePad: 5, cache: RF.cache });
  const overflowOf = (lay, w) => { let n = 0; const lim = w - 32 + 0.5; for (const ln of lay.lines) for (const run of ln.runs) if (run.x + run.w > lim) n++; return n; };
  function reflowSweep() { let bad = 0, n = 0; for (let w = 220; w <= 640; w += 5) { bad += overflowOf(reflowLayout(w), w); n++; } RF.sweepBad = bad; RF.sweepN = n; }
  function bodyReflow(b, st, r, p) {
    const lo = Math.min(RF.minW, b.w), hi = Math.max(lo, Math.min(RF.maxW, b.w));
    let u;
    if (S.reduced) u = [0, 0.33, 0.66, 1][RF.step % 4];
    else { if (!RF.hold) RF.ph += st.dt * 0.55; u = 0.5 - 0.5 * Math.cos(RF.ph); }
    const w = lo + (hi - lo) * u; RF.w = w;
    const lay = reflowLayout(w); RF.lay = lay;
    const over = overflowOf(lay, w); RF.frames++; if (over) RF.bad++;
    const h = lay.height + 32, x = b.x, y = b.y + 2;
    rr(x + 0.5, y + 0.5, w - 1, h - 1, 12); ctx.fillStyle = p.card; ctx.fill(); ctx.strokeStyle = over ? '#e5484d' : p.brand; ctx.lineWidth = 1; ctx.stroke();
    ctx.save(); rr(x + 1, y + 1, w - 2, h - 2, 11); ctx.clip();
    drawRich(ctx, lay, x + 16, y + 16, { colors: { plain: p.fg, bold: p.brand, code: p.fg, codeBg: p.soft }, codePad: 5 });
    ctx.restore();
    // clip-rect guide at the wrap edge
    ctx.setLineDash([3, 4]); ctx.strokeStyle = p.mut; ctx.globalAlpha = 0.6; ctx.beginPath();
    ctx.moveTo(Math.round(x + w - 16) + 0.5, y + 8); ctx.lineTo(Math.round(x + w - 16) + 0.5, y + h - 8); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1;
    ctx.font = font(10, 500, true); ctx.textBaseline = 'top'; ctx.fillStyle = p.mut; ctx.textAlign = 'left';
    ctx.fillText('W ' + Math.round(w) + 'PX · ' + lay.lines.length + ' LINES · ' + over + ' OVERFLOW · ' + (S.reduced ? 'REDUCED MOTION · TAP TO STEP' : 'REFLOW EVERY FRAME'), b.x, y + h + 8);
  }
  function reflowMod() {
    return selTag({ kind: 'reflow' }, mod('reflow', () => 'REFLOW STRESS · ' + Math.round(RF.w) + 'PX', {
      grow: 1, h: () => reflowLayout(RF.minW).height + 32 + 28 + 44,
      onTap: () => { RF.step = (RF.step + 1) % 4; if (!S.reduced) RF.ph += Math.PI / 2; },
    }, bodyReflow));
  }
  function selTag(sel, node) { node.sel = sel; return node; }

  // nested WebGL: an SDF orbital reticle shader rendered on a child canvas, composited with drawImage()
  const GL = { c: null, gl: null, u: null, ok: null, mode: 'INIT', frames: 0, err: '' };
  const FRAG = [
    'precision mediump float;',
    'uniform vec2 uRes; uniform float uT; uniform float uLight;',
    'void main(){',
    '  vec2 p = (gl_FragCoord.xy - 0.5 * uRes) / min(uRes.x, uRes.y);',
    '  vec3 bg = mix(vec3(0.078, 0.075, 0.071), vec3(0.98, 0.976, 0.969), uLight);',
    '  vec3 brand = vec3(0.953, 0.502, 0.125);',
    '  vec3 ink = mix(vec3(0.635, 0.616, 0.592), vec3(0.42, 0.396, 0.373), uLight);',
    '  float r = length(p); float a = atan(p.y, p.x);',
    '  vec3 col = bg + brand * 0.05 * smoothstep(0.6, 0.0, r);',
    '  float w = sin(p.x * 14.0 + uT * 1.6) * 0.025 + sin(p.x * 5.0 - uT * 0.9) * 0.04;',
    '  col = mix(col, brand, 0.55 * smoothstep(0.01, 0.0, abs(p.y + 0.36 - w)));',
    '  col = mix(col, brand, 0.25 * smoothstep(0.01, 0.0, abs(p.y + 0.42 - w * 0.6)));',
    '  for (int i = 1; i <= 3; i++) {',
    '    float fi = float(i); float d = abs(r - 0.105 * fi);',
    '    float dash = step(0.5, fract(a * 3.0 * fi / 3.14159 + uT * 0.15 * fi));',
    '    col = mix(col, ink, smoothstep(0.005, 0.0, d) * mix(0.25, 0.85, dash));',
    '  }',
    '  float cr = min(abs(p.x), abs(p.y));',
    '  col = mix(col, ink, 0.35 * smoothstep(0.003, 0.0, cr) * step(r, 0.4) * step(0.05, r));',
    '  float sw = mod(a - uT * 1.2, 6.28318);',
    '  col = mix(col, brand, 0.28 * exp(-sw * 2.5) * step(r, 0.33));',
    '  vec2 sat = vec2(cos(uT * 0.9) * 0.3, sin(uT * 0.9) * 0.165);',
    '  float ds = length(p - sat) - 0.022;',
    '  col = mix(col, brand, smoothstep(0.006, 0.0, ds));',
    '  col += brand * 0.05 / (1.0 + 80.0 * max(ds, 0.0));',
    '  col = mix(col, brand, smoothstep(0.03, 0.025, r));',
    '  gl_FragColor = vec4(col, 1.0);',
    '}',
  ].join('\n');
  function glInit() {
    GL.ok = false; GL.mode = '2D FALLBACK';
    if (/[?&]webgl=0/.test(location.search)) { GL.err = 'disabled by ?webgl=0'; return; }
    try {
      const c = document.createElement('canvas'); c.width = 64; c.height = 64;
      const o = { alpha: false, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: true, powerPreference: 'low-power' };
      const gl = c.getContext('webgl', o) || c.getContext('experimental-webgl', o);
      if (!gl) { GL.err = 'no webgl context'; return; }
      const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || 'shader'); return s; };
      const prog = gl.createProgram();
      gl.attachShader(prog, sh(gl.VERTEX_SHADER, 'attribute vec2 a; void main(){ gl_Position = vec4(a, 0.0, 1.0); }'));
      gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error('link failed');
      gl.useProgram(prog);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      const loc = gl.getAttribLocation(prog, 'a'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      GL.u = { res: gl.getUniformLocation(prog, 'uRes'), t: gl.getUniformLocation(prog, 'uT'), light: gl.getUniformLocation(prog, 'uLight') };
      c.addEventListener('webglcontextlost', (e) => { e.preventDefault(); GL.ok = false; GL.mode = '2D FALLBACK'; GL.err = 'context lost'; });
      GL.c = c; GL.gl = gl; GL.ok = true; GL.mode = 'WEBGL';
    } catch (e) { GL.err = String((e && e.message) || e).slice(0, 120); GL.ok = false; GL.mode = '2D FALLBACK'; }
  }
  function glDraw(x, y, w, h, t, dpr) {
    const gl = GL.gl, c = GL.c;
    if (!gl || gl.isContextLost()) return false;
    const d = Math.min(2, dpr || 1), pw = Math.max(1, Math.round(w * d)), ph = Math.max(1, Math.round(h * d));
    // grow-only backing store: the morphing card renders into a viewport sub-rect, so no per-frame realloc
    if (c.width < pw || c.height < ph) { c.width = Math.max(c.width, Math.ceil(pw / 64) * 64); c.height = Math.max(c.height, Math.ceil(ph / 64) * 64); }
    gl.viewport(0, 0, pw, ph);
    gl.uniform2f(GL.u.res, pw, ph); gl.uniform1f(GL.u.t, t); gl.uniform1f(GL.u.light, S.theme === 'light' ? 1 : 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    ctx.drawImage(c, 0, c.height - ph, pw, ph, x, y, w, h);
    return true;
  }
  function glFallback(x, y, w, h, t, p) {
    ctx.fillStyle = S.theme === 'light' ? '#faf9f7' : '#141312'; ctx.fillRect(x, y, w, h);
    const cx = x + w / 2, cy = y + h / 2, m = Math.min(w, h);
    ctx.beginPath(); for (let i = 1; i <= 3; i++) { const R = m * 0.105 * i; ctx.moveTo(cx + R, cy); ctx.arc(cx, cy, R, 0, Math.PI * 2); }
    ctx.setLineDash([4, 4]); ctx.lineDashOffset = -t * 8; ctx.strokeStyle = p.mut; ctx.lineWidth = 1; ctx.stroke(); ctx.setLineDash([]);
    ctx.beginPath(); ctx.moveTo(cx - m * 0.4, cy); ctx.lineTo(cx + m * 0.4, cy); ctx.moveTo(cx, cy - m * 0.4); ctx.lineTo(cx, cy + m * 0.4);
    ctx.globalAlpha = 0.35; ctx.stroke(); ctx.globalAlpha = 1;
    ctx.beginPath();
    for (let k = 0; k <= 64; k++) { const xx = x + (w * k) / 64, u = (xx - cx) / m; const yy = cy + m * 0.36 - (Math.sin(u * 14 + t * 1.6) * 0.025 + Math.sin(u * 5 - t * 0.9) * 0.04) * m; if (k) ctx.lineTo(xx, yy); else ctx.moveTo(xx, yy); }
    ctx.strokeStyle = p.brand; ctx.globalAlpha = 0.6; ctx.stroke(); ctx.globalAlpha = 1;
    ctx.beginPath(); ctx.arc(cx + Math.cos(t * 0.9) * m * 0.3, cy - Math.sin(t * 0.9) * m * 0.165, m * 0.022, 0, Math.PI * 2);
    ctx.moveTo(cx + m * 0.028, cy); ctx.arc(cx, cy, m * 0.028, 0, Math.PI * 2); ctx.fillStyle = p.brand; ctx.fill();
  }
  function bodyGL(b, st, r, p) {
    if (GL.ok === null) glInit();
    const u = S.reduced ? 0.5 : 0.5 - 0.5 * Math.cos(st.t * 0.7), t = S.reduced ? 2.2 : st.t;
    const H = b.h - 18;
    const cw = lerp(Math.min(b.w, 170), b.w, u), ch = lerp(H, Math.min(H, 150), u);
    const x = b.x + (b.w - cw) / 2, y = b.y + (H - ch) / 2;
    rr(x, y, cw, ch, 14); ctx.fillStyle = p.card; ctx.fill();
    ctx.save(); rr(x + 5, y + 5, cw - 10, ch - 10, 10); ctx.clip();
    let drew = false;
    if (GL.ok) { try { drew = glDraw(x + 5, y + 5, cw - 10, ch - 10, t, st.dpr); } catch (e) { GL.ok = false; GL.mode = '2D FALLBACK'; GL.err = String(e && e.message); } }
    if (!drew) glFallback(x + 5, y + 5, cw - 10, ch - 10, t, p);
    ctx.restore();
    rr(x + 0.5, y + 0.5, cw - 1, ch - 1, 14); ctx.strokeStyle = p.brand; ctx.lineWidth = 1; ctx.stroke();
    GL.frames++;
    ctx.font = font(10, 500, true); ctx.textBaseline = 'bottom'; ctx.textAlign = 'left'; ctx.fillStyle = p.mut;
    ctx.fillText('COSMIC CARD ' + Math.round(cw) + '×' + Math.round(ch) + ' · ' + (drew ? 'GLSL → drawImage()' : 'CANVAS 2D') + (S.reduced ? ' · STILL' : ''), b.x, b.y + b.h);
  }

  // camera-synced <iframe> portal: a DOM overlay that follows the module's projected rect every frame
  const portalClip = $('portal-clip'), portalEl = $('portal'), portalFrame = $('portal-frame');
  const PT = {
    world: { w: 560, h: 320 }, a: { w: 380, h: 230 }, z: { w: 280, h: 270 }, card: { x: 0, y: 0, w: 380, h: 230 },
    m: 0, mt: 0, zoom: 1, px: 0, py: 0, fit: 1, s: 1, ox: 0, oy: 0, box: { x: 0, y: 0, w: 0, h: 0, on: false },
    chips: [{ k: 'morph', x: 0, y: 0, w: 0, h: 0 }, { k: 'fit', x: 0, y: 0, w: 0, h: 0 }],
    drag: null, touches: new Map(), pinch: null, lastMove: 0, pe: '', tf: '', clip: '', size: '', vis: false, src: false, ready: false, pings: 0,
  };
  function bodyPortal(b, st, r, p) {
    const W = PT.world.w, H = PT.world.h, bh = b.h - 18;
    PT.fit = Math.min(b.w / W, bh / H); const s = PT.fit * PT.zoom; PT.s = s;
    PT.ox = b.x + b.w / 2 - (W / 2 + PT.px) * s; PT.oy = b.y + bh / 2 - (H / 2 + PT.py) * s;
    PT.box.x = b.x; PT.box.y = b.y; PT.box.w = b.w; PT.box.h = bh; PT.box.on = true;
    PT.m += (PT.mt - PT.m) * (S.reduced ? 1 : Math.min(1, st.dt * 5)); if (Math.abs(PT.mt - PT.m) < 0.002) PT.m = PT.mt;
    const e = ease(clamp01(PT.m));
    PT.card.w = lerp(PT.a.w, PT.z.w, e); PT.card.h = lerp(PT.a.h, PT.z.h, e); PT.card.x = (W - PT.card.w) / 2; PT.card.y = (H - PT.card.h) / 2;
    ctx.save(); rr(b.x, b.y, b.w, bh, 8); ctx.clip();
    ctx.beginPath();
    for (let gx = 0; gx <= W; gx += 40) { const sx = Math.round(PT.ox + gx * s) + 0.5; ctx.moveTo(sx, PT.oy); ctx.lineTo(sx, PT.oy + H * s); }
    for (let gy = 0; gy <= H; gy += 40) { const sy = Math.round(PT.oy + gy * s) + 0.5; ctx.moveTo(PT.ox, sy); ctx.lineTo(PT.ox + W * s, sy); }
    ctx.strokeStyle = p.line; ctx.lineWidth = 1; ctx.stroke();
    const cx = PT.ox + PT.card.x * s, cy = PT.oy + PT.card.y * s, cw = PT.card.w * s, ch = PT.card.h * s;
    rr(cx - 4, cy - 4, cw + 8, ch + 8, 12); ctx.setLineDash([4, 4]); ctx.lineDashOffset = S.reduced ? 0 : -st.t * 12; ctx.strokeStyle = p.brand; ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = p.card; ctx.fillRect(cx, cy, cw, ch);
    ctx.font = font(11, 500, true); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = p.mut;
    ctx.fillText(PT.ready ? '/embed' : 'loading /embed…', cx + cw / 2, cy + ch / 2); ctx.textAlign = 'left';
    ctx.restore();
    // header chips (MORPH · FIT), drawn in the module title bar
    ctx.font = font(10, 500, true); ctx.textBaseline = 'middle'; ctx.letterSpacing = '0.08em';
    let hx = r.x + r.w - 28;
    for (const c of PT.chips) {
      const label = c.k.toUpperCase(), w = ctx.measureText(label).width + 16; hx -= w;
      c.x = hx; c.y = r.y + 6; c.w = w; c.h = 20;
      rr(c.x + 0.5, c.y + 0.5, w - 1, 19, 9.5); ctx.strokeStyle = p.line; ctx.lineWidth = 1; ctx.stroke();
      ctx.fillStyle = p.fg; ctx.fillText(label, c.x + 8, c.y + 10.5); hx -= 6;
    }
    ctx.letterSpacing = '0px';
    ctx.textBaseline = 'bottom'; ctx.fillStyle = p.mut;
    ctx.fillText('POINTER ' + (PT.pe || 'auto').toUpperCase() + ' · ZOOM ' + PT.zoom.toFixed(2) + '× · PINGS ' + PT.pings + ' · DRAG / PINCH STAGE', b.x, b.y + b.h);
  }
  function tapPortal(pt) {
    if (PT.drag && PT.drag.moved > 4) return;
    const px = pt.x, py = pt.y + S.scrollY;
    for (const c of PT.chips) {
      if (px < c.x - 4 || px > c.x + c.w + 4 || py < c.y - 8 || py > c.y + c.h + 8) continue;
      if (c.k === 'fit') { PT.zoom = 1; PT.px = 0; PT.py = 0; PT.lastMove = performance.now(); logEvent('PORTAL FIT'); }
      else { PT.mt = PT.mt > 0.5 ? 0 : 1; logEvent('PORTAL MORPH → ' + (PT.mt ? 'TALL' : 'WIDE')); }
      return;
    }
  }
  function ptZoomAt(x, y, z) {
    const nz = Math.max(0.5, Math.min(4, z)), py = y + S.scrollY, W = PT.world.w, H = PT.world.h;
    const wx = (x - PT.ox) / PT.s, wy = (py - PT.oy) / PT.s, s2 = PT.fit * nz;
    const cx = PT.box.x + PT.box.w / 2, cy = PT.box.y + PT.box.h / 2;
    PT.zoom = nz; PT.px = (cx - x) / s2 + wx - W / 2; PT.py = (cy - py) / s2 + wy - H / 2;
    PT.s = s2; PT.ox = x - wx * s2; PT.oy = py - wy * s2; PT.lastMove = performance.now();
  }
  function postTheme() {
    if (!PT.ready) return;
    try { portalFrame.contentWindow.postMessage({ type: 'cosmic-theme', theme: S.theme }, location.origin); } catch (e) { /* ignore */ }
  }
  // runs once per frame after the canvas paints, so the DOM portal and the canvas move in lockstep
  function portalSync() {
    if (!portalEl) return;
    const sy = S.scrollY, b = PT.box;
    const by = b.y - sy;
    const vis = b.on && by + b.h > 0 && by < S.viewH;
    const lr = S.layout && S.layout.byId['m-portal'];
    if (!PT.src && lr && lr.y - sy < S.viewH * 3 && lr.y + lr.h - sy > -S.viewH * 3) { PT.src = true; portalFrame.src = '/embed?theme=' + S.theme; }
    if (!vis) { if (PT.vis) { portalClip.style.visibility = 'hidden'; PT.vis = false; } return; }
    if (!PT.src) { PT.src = true; portalFrame.src = '/embed?theme=' + S.theme; }
    if (!PT.vis) { portalClip.style.visibility = 'visible'; PT.vis = true; }
    const clip = 'inset(' + by.toFixed(1) + 'px ' + (S.viewW - b.x - b.w).toFixed(1) + 'px ' + (S.viewH - by - b.h).toFixed(1) + 'px ' + b.x.toFixed(1) + 'px round 8px)';
    if (clip !== PT.clip) { portalClip.style.clipPath = clip; portalClip.style.webkitClipPath = clip; PT.clip = clip; }
    const tf = 'translate3d(' + (PT.ox + PT.card.x * PT.s).toFixed(2) + 'px,' + (PT.oy + PT.card.y * PT.s - sy).toFixed(2) + 'px,0) scale(' + PT.s.toFixed(4) + ')';
    if (tf !== PT.tf) { portalEl.style.transform = tf; PT.tf = tf; }
    const size = Math.round(PT.card.w) + 'x' + Math.round(PT.card.h);
    if (size !== PT.size) { portalEl.style.width = Math.round(PT.card.w) + 'px'; portalEl.style.height = Math.round(PT.card.h) + 'px'; PT.size = size; }
    const now = performance.now();
    const busy = !!(PT.drag || PT.pinch || pan || pinch || cvDrag || S.dragging) || now - S.lastScrollAt < 180 || now - PT.lastMove < 140 || PT.m !== PT.mt;
    const pe = busy ? 'none' : 'auto';
    if (pe !== PT.pe) { portalEl.style.pointerEvents = pe; PT.pe = pe; }
  }

  // ---------- 1:1 native text selection: transparent-ink DOM text aligned over the canvas text ----------
  // Every settled prose / code / reflow block gets a real DOM twin with the exact canvas font, size,
  // line-height, tracking, padding and line breaks, painted with color: transparent. Drag-select,
  // double-click word, triple-click line, Cmd/Ctrl+C and iOS long-press handles + Copy are the browser's
  // own. The layer is absolutely positioned in document coordinates, so it scrolls natively in lockstep;
  // it drops to pointer-events: none while the canvas is panning, pinching, dragging or morphing.
  const SEL = { layer: $('sel-layer'), layout: null, live: null, down: false, blocks: 0, builds: 0, copies: 0, codes: [], rf: null, rfHover: false, codeFont: '' };
  function selBlock(cls, x, y, w, h) {
    const el = document.createElement('div'); el.className = 'sel ' + cls;
    el.style.left = x + 'px'; el.style.top = y + 'px'; el.style.width = Math.max(1, w) + 'px'; if (h != null) el.style.height = Math.max(1, h) + 'px';
    return el;
  }
  // prose: exactly the canvas line breaks (drawTextWrap), one block line per canvas line; the wrap-eaten space
  // stays at the end of each line so Range text / copy rejoins "line one line two" like native prose
  function selProse(r, s) {
    const el = selBlock('sel-prose', r.x, r.y, r.w, r.h);
    el.style.font = s.f; el.style.lineHeight = s.lh + 'px'; if (s.track) el.style.letterSpacing = s.track;
    ctx.font = s.f; if (s.track) ctx.letterSpacing = s.track;
    const lines = drawTextWrap(ctx, s.get(), 0, 0, r.w, s.lh, { draw: false }).lines;
    if (s.track) ctx.letterSpacing = '0px';
    for (let i = 0; i < lines.length; i++) {
      const ln = document.createElement('div'); ln.className = 'ln'; ln.style.height = s.lh + 'px';
      ln.textContent = lines[i] + (i < lines.length - 1 ? ' ' : '');
      el.appendChild(ln);
    }
    return el;
  }
  // code: a native overflow scroller over the code column (right of the gutter) whose scrollTop/Left drive
  // the canvas inner scroll, so touch / wheel / selection-autoscroll all behave like a real <pre>
  function selCode(r, s) {
    const cv = cvState(s.id); const src = s.getSrc(); const pad = 10, lh = s.lh;
    const f = font(S.w < 640 ? 12 : 13, 400, true); ctx.font = f;
    const cw = ctx.measureText('0').width, n = src.split('\n').length;
    const gw = Math.ceil(cw * Math.max(2, String(n).length) + pad * 2);
    const b = { x: r.x + 1, y: r.y + 42, w: r.w - 2, h: r.h - 43 };
    const el = selBlock('sel-code', b.x + gw + 1, b.y, b.w - gw - 1, b.h);
    el.style.font = f; el.style.lineHeight = lh + 'px';
    const pre = document.createElement('pre'); pre.style.padding = '0 ' + pad + 'px ' + pad + 'px ' + (pad - 1) + 'px';
    pre.textContent = src; el.appendChild(pre);
    const ent = { el, cv, src, userAt: 0 };
    el.addEventListener('scroll', () => {
      if (ent.prog) { ent.prog = false; return; }
      ent.userAt = performance.now(); cv.sy = el.scrollTop; cv.sx = el.scrollLeft; cv.moved = true; wake('code-scroll');
    }, { passive: true });
    SEL.codes.push(ent);
    return el;
  }
  // reflow: the card morphs 220-640px every frame; hovering / touching it holds the width so the twin can
  // match it run-for-run (bold + code fonts, code padding, hard-broken SHA-256 / URL pieces)
  function selReflow(r) {
    const b = { x: r.x + 12, y: r.y + 30, w: r.w - 24, h: r.h - 42 };
    const el = selBlock('sel-reflow', b.x, b.y + 2, b.w, b.h - 2);
    SEL.rf = el;
    el.addEventListener('pointerenter', () => { SEL.rfHover = true; rfHold(); });
    el.addEventListener('pointerleave', () => { SEL.rfHover = false; rfMaybeRelease(); });
    // reduced motion: a plain tap (no selection) still steps the width like the canvas card's onTap
    el.addEventListener('click', () => { const sl = getSelection(); if (S.reduced && (!sl || sl.isCollapsed)) { RF.step = (RF.step + 1) % 4; wake('reflow-step'); requestAnimationFrame(() => requestAnimationFrame(rfFill)); } });
    return el;
  }
  function rfFill() {
    const el = SEL.rf, lay = RF.lay; if (!el || !lay) return;
    el.textContent = '';
    const plain = RF.spans.map((q) => q.s).join(''); let cur = 0;
    for (let i = 0; i < lay.lines.length; i++) {
      const ln = document.createElement('div'); ln.className = 'ln'; ln.style.height = '21px';
      for (const run of lay.lines[i].runs) {
        const sp = document.createElement('span'); sp.className = 'run';
        sp.style.font = run.font; sp.style.lineHeight = '21px';
        sp.style.left = (16 + run.x) + 'px'; sp.style.top = (16 + i * 21) + 'px';
        if (run.st === 'code') sp.style.padding = '0 5px';
        const at = plain.indexOf(run.s, cur); if (at >= 0) cur = at + run.s.length;
        sp.textContent = run.s + (at >= 0 && /\s/.test(plain.charAt(cur)) ? ' ' : '');
        ln.appendChild(sp);
      }
      el.appendChild(ln);
    }
  }
  function rfHold() { if (!RF.hold) { RF.hold = true; rfFill(); wake('select'); } }
  function selInside(el) {
    const sl = getSelection && getSelection();
    return !!(el && sl && sl.rangeCount && !sl.isCollapsed && sl.getRangeAt(0).intersectsNode(el));
  }
  function rfMaybeRelease() {
    if (!RF.hold || SEL.rfHover || selInside(SEL.rf)) return;
    RF.hold = false; if (SEL.rf) SEL.rf.textContent = ''; wake('select');
  }
  document.addEventListener('selectionchange', () => { if (RF.hold && !SEL.rfHover) rfMaybeRelease(); });
  function selBuild() {
    const L = SEL.layer; if (!L || !S.layout) return;
    const hadRf = RF.hold;
    L.textContent = ''; SEL.codes = []; SEL.rf = null; SEL.blocks = 0;
    const frag = document.createDocumentFragment();
    for (const r of S.layout.rects) {
      const s = r.node.sel; if (!s || r.w < 2 || r.h < 2) continue;
      const el = s.kind === 'prose' ? selProse(r, s) : s.kind === 'code' ? selCode(r, s) : selReflow(r);
      el.dataset.sel = r.id || s.kind; frag.appendChild(el); SEL.blocks++;
    }
    L.appendChild(frag);
    L.style.height = Math.ceil(S.layout.height) + 'px';
    for (const e of SEL.codes) { e.prog = true; e.el.scrollTop = e.cv.sy; e.el.scrollLeft = e.cv.sx; }
    if (hadRf) rfFill();
    SEL.layout = S.layout; SEL.builds++;
  }
  // Range.toString() concatenates raw text (no layout newlines): lines rejoin with their kept spaces, code
  // keeps its real \n, separate blocks join with \n -- the same text the browser copies from native markup
  document.addEventListener('copy', (e) => {
    const L = SEL.layer, sl = getSelection();
    if (!L || !sl || !sl.rangeCount || sl.isCollapsed) return;
    const rg = sl.getRangeAt(0); if (!L.contains(rg.commonAncestorContainer) && !rg.intersectsNode(L)) return;
    const parts = [];
    for (const blk of L.children) {
      if (!rg.intersectsNode(blk)) continue;
      const sub = document.createRange(); sub.selectNodeContents(blk);
      if (rg.compareBoundaryPoints(Range.START_TO_START, sub) > 0) sub.setStart(rg.startContainer, rg.startOffset);
      if (rg.compareBoundaryPoints(Range.END_TO_END, sub) < 0) sub.setEnd(rg.endContainer, rg.endOffset);
      const t = sub.toString(); if (t) parts.push(t);
    }
    if (!parts.length || !e.clipboardData) return;
    e.clipboardData.setData('text/plain', parts.join('\n')); e.preventDefault(); SEL.copies++;
  });
  if (SEL.layer) {
    SEL.layer.addEventListener('pointerdown', () => { SEL.down = true; wake('select'); });
    addEventListener('pointerup', () => { SEL.down = false; }, { passive: true });
    addEventListener('pointercancel', () => { SEL.down = false; }, { passive: true });
  }
  // runs once per frame after the canvas paints: rebuild on relayout, follow canvas-driven code scroll,
  // and gate hit-testing (pointer-events none while panning / pinching / dragging / morphing)
  function selSync() {
    if (!SEL.layer || !S.layout) return;
    if (SEL.layout !== S.layout && !SEL.down) selBuild();
    const now = performance.now();
    for (const e of SEL.codes) {
      if (e.cv.src != null && e.src !== e.cv.src) { SEL.layout = null; break; }
      if (now - e.userAt > 160 && (Math.abs(e.el.scrollTop - e.cv.sy) > 0.5 || Math.abs(e.el.scrollLeft - e.cv.sx) > 0.5)) { e.prog = true; e.el.scrollTop = e.cv.sy; e.el.scrollLeft = e.cv.sx; }
    }
    const morphing = S.limitForce != null && Math.abs(S.limitMorph - S.limitForce) > 0.01;
    const busy = !SEL.down && !!(pan || pinch || cvDrag || PT.drag || PT.pinch || S.dragging || TOUCH.size > 1 || PT.touches.size > 1 || morphing);
    if (SEL.live !== !busy) { SEL.live = !busy; SEL.layer.classList.toggle('live', SEL.live); }
  }
  addEventListener('message', (e) => {
    if (e.origin !== location.origin || !e.data || e.data.type !== 'cosmic-embed') return;
    const d = e.data;
    if (d.kind === 'ready') { PT.ready = true; logEvent('IFRAME READY · /embed'); postTheme(); }
    else if (d.kind === 'ping') { PT.pings = d.n | 0; logEvent('IFRAME PING ' + PT.pings); }
    else if (d.kind === 'gain') { KNOB[0] = clamp01(Number(d.value) / 100); logEvent('IFRAME → GAIN ' + Math.round(KNOB[0] * 100)); }
    wake('iframe');
  });

  // badge strip + half-second audit (also mirrored into the sr-only list)
  const badgeCols = (w) => (w < 420 ? 2 : w < 820 ? 3 : 6);
  function drawBadges(r) {
    const p = P(), per = badgeCols(r.w), gap = 8, bh = 30, bw = (r.w - gap * (per - 1)) / per;
    ctx.font = font(10.5, 500, true); ctx.textBaseline = 'middle'; ctx.letterSpacing = '0.08em';
    for (let i = 0; i < EVAL_KEYS.length; i++) {
      const k = EVAL_KEYS[i], b = EV[k], x = r.x + (i % per) * (bw + gap), y = r.y + Math.floor(i / per) * (bh + 8);
      const col2 = b.ok === true ? p.brand : b.ok === false ? '#e5484d' : p.mut;
      rr(x + 0.5, y + 0.5, bw - 1, bh - 1, 15); ctx.fillStyle = b.ok === true ? p.soft : 'transparent'; ctx.fill();
      ctx.strokeStyle = b.ok == null ? p.line : col2; ctx.lineWidth = 1; ctx.stroke();
      ctx.beginPath(); ctx.arc(x + 14, y + bh / 2, 3.5, 0, Math.PI * 2); ctx.fillStyle = b.ok === true ? '#8fb573' : col2; ctx.fill();
      ctx.textAlign = 'left'; ctx.fillStyle = p.fg; ctx.fillText(k, x + 24, y + bh / 2 + 0.5);
      ctx.textAlign = 'right'; ctx.fillStyle = col2; ctx.fillText(b.ok === true ? 'PASS' : b.ok === false ? 'FAIL' : '…', x + bw - 12, y + bh / 2 + 0.5);
    }
    ctx.textAlign = 'left'; ctx.letterSpacing = '0px';
  }
  function ariaAudit() {
    const sec = $('s-eval');
    return !!sec && !!sec.querySelector('h2') && document.querySelectorAll('[data-eval-badge]').length === EVAL_KEYS.length &&
      sec.querySelectorAll('[data-eval-module]').length === 4 && canvas.getAttribute('aria-hidden') === 'true' &&
      !!portalFrame && !!portalFrame.getAttribute('title') && document.querySelectorAll('nav [data-module-action="nav.navigate"][data-arg="eval"]').length === 1 &&
      !!SCENE && SCENE.modules.every((m) => !!MIRROR.querySelector('[data-module="' + m.id + '"]') && m.actions.every((a) => !!MIRROR.querySelector('[data-module-action="' + a.key + '"]'))) &&
      $('m-limit').getAttribute('aria-valuetext') != null;
  }
  function evalAudit() {
    setBadge('SYNTAX', EVS.ok, EVS.ms.toFixed(3) + ' ms / ' + EVS.lines + ' lines');
    const live = RF.frames ? ' · ' + RF.frames + ' live reflows' : '';
    setBadge('REFLOW', RF.sweepBad < 0 ? null : RF.sweepBad === 0 && RF.bad === 0, RF.sweepN + ' widths 220–640px · ' + (RF.sweepBad + RF.bad) + ' overflow' + live);
    setBadge('WEBGL', GL.ok === null ? null : GL.mode === 'WEBGL' ? GL.frames > 0 || !PT.box.on : true, GL.mode + (GL.err ? ' (' + GL.err + ')' : ''));
    let same = false; try { same = !!(portalFrame.contentDocument && portalFrame.contentDocument.title === 'cosmic embed'); } catch (e) { same = false; }
    setBadge('IFRAME', PT.ready ? same : null, PT.ready ? 'same-origin /embed · pointer-events ' + (PT.pe || 'auto') : PT.src ? 'loading /embed' : 'mounts when visible');
    setBadge('ARIA', ariaAudit(), 'mirror section, 6 badges, 4 modules, titled iframe, ' + (SCENE ? SCENE.tools.length : 0) + ' module actions ↔ ARIA ↔ tools');
    setBadge('2400-SOA', eng.n >= 2400 && PERF.step > 0 ? PERF.step < 4 : null, fmtN(eng.n) + ' nodes · ' + PERF.step.toFixed(3) + ' ms step');
  }
  function evalReport() {
    const badges = {};
    for (const k of EVAL_KEYS) badges[k] = { ok: EV[k].ok, note: EV[k].note };
    return {
      badges, pass: EVAL_KEYS.every((k) => EV[k].ok === true),
      syntax: { ms: EVS.ms, lines: EVS.lines, lang: EVS.lang },
      reflow: { width: RF.w, lines: RF.lay ? RF.lay.lines.length : 0, liveFrames: RF.frames, liveOverflow: RF.bad, sweepWidths: RF.sweepN, sweepOverflow: RF.sweepBad },
      webgl: { mode: GL.mode, ok: GL.ok, frames: GL.frames, error: GL.err },
      iframe: { ready: PT.ready, src: PT.src, pointerEvents: PT.pe, transform: PT.tf, pings: PT.pings },
      soa: { nodes: eng.n, stepMs: PERF.step },
      reducedMotion: S.reduced,
    };
  }
  function buildEval(W, small) {
    const tall = small ? 300 : 340;
    return col({ id: 'eval', gap: 24 },
      heading('06', 'eval', C.eval.title, C.eval.body),
      M.eval.tag(col({ id: 'eval-wall', gap: 12, pad: small ? 10 : 16, live: true, draw: (r) => card(r) },
        { id: 'eval-badges', h: (w) => Math.ceil(EVAL_KEYS.length / badgeCols(w)) * 38 - 8, draw: drawBadges },
        row({ stackBelow: 900, gap: 12, align: 'start' },
          codeView('eval-code', 'syntax', () => C.eval.samples[EVS.lang], () => EVS.lang, { grow: 1, tabs: true, maxBody: small ? 260 : 300 }),
          reflowMod()),
        row({ stackBelow: 900, gap: 12, align: 'start' },
          mod('webgl', () => 'NESTED WEBGL · ' + GL.mode, { grow: 1, h: tall }, bodyGL),
          mod('portal', 'IFRAME PORTAL', { grow: 1, h: tall, onTap: tapPortal }, bodyPortal)))));
  }

  // ---------- COST: live animated token-streaming race, cosmic_render vs raw HTML+CSS+JS (100% Canvas2D) ----------
  // The real measured claude-opus-5-5 receipts drive a simulation: each lane streams its exact token count over its
  // exact latency (10.9 s vs 41.0 s) in simulated time. Default 3× FAST (≈13.7 s race) or 1× REAL TIME (the full 41 s).
  // Sparks, code lines, swarm and waveform live in preallocated typed arrays: the hot loop allocates no objects.
  const COST = { copiedAt: -10, copies: 0 };
  const RACE_N = 120, RACE_SW = 84, RACE_LINES = 64, RACE_WAVE = 72, RACE_HOLD = 4.5;
  const RACE_RED = '#ef4444';
  const RL = [0, 1].map((i) => {
    const m = C.cost.metrics, k = i ? 'b' : 'a';
    return { name: i ? C.cost.b : C.cost.a, label: i ? 'Raw HTML + CSS + JS' : 'cosmic_render', tok: m[0][k], T: m[1][k], usd: m[2][k], kb: m[3][k],
      sub: (i ? m[3].fb + ' ' + m[3].nb : m[3].fa + ' ' + m[3].na), lines: Math.round((m[3][k] * 1024) / 40) };
  });
  const RACE_TEND = RL[1].T;
  const RACE = {
    t: 0, speed: 3, hold: 0, frames: 0, replays: 0, loops: 0, lastDraw: -10, shockA: -10, shockB: -10, doneA: false, doneB: false,
    box: { x: 0, y: 0, w: 0, h: 0, on: false },
    lanes: [0, 1].map(() => ({ px: new Float32Array(RACE_N), py: new Float32Array(RACE_N), vy: new Float32Array(RACE_N), life: new Float32Array(RACE_N), acc: 0, prevTok: 0, head: 0 })),
    lw: new Float32Array(RACE_LINES * 4), sw: new Float32Array(RACE_SW * 4),
  };
  (function seedRace() {
    let s = 1337; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < RACE_LINES * 4; i++) RACE.lw[i] = 0.06 + rnd() * 0.28;
    for (let i = 0; i < RACE_SW; i++) { RACE.sw[i * 4] = rnd() * 6.2832; RACE.sw[i * 4 + 1] = 0.3 + rnd() * 0.7; RACE.sw[i * 4 + 2] = 0.5 + rnd() * 1.8; RACE.sw[i * 4 + 3] = rnd() * 6.2832; }
  })();
  const fmtTok = (n) => (n >= 1000 ? Math.floor(n / 1000) + ',' + String(n % 1000).padStart(3, '0') : String(n));
  function raceReset(src) {
    RACE.t = 0; RACE.hold = 0; RACE.doneA = false; RACE.doneB = false; RACE.shockA = -10; RACE.shockB = -10;
    for (let i = 0; i < 2; i++) { const L = RACE.lanes[i]; L.life.fill(0); L.acc = 0; L.prevTok = 0; }
    if (src === 'loop') RACE.loops++;
  }
  function raceReplay() {
    raceReset('tap'); RACE.replays++; RACE.lastDraw = performance.now() / 1000;
    S.status = 'race replay · ' + (RACE.speed === 3 ? '3× FAST' : '1× REAL TIME'); logEvent('REPLAY RACE'); syncMirror(); wake('race');
    return raceState();
  }
  function raceSpeed(v) {
    RACE.speed = v === 1 || v === 3 ? v : RACE.speed === 3 ? 1 : 3;
    S.status = 'race speed ' + (RACE.speed === 3 ? '3× FAST' : '1× REAL TIME'); logEvent('RACE ' + (RACE.speed === 3 ? '3× FAST' : '1× REAL TIME')); syncMirror(); wake('race');
    return raceState();
  }
  function raceState() {
    const t = Math.min(RACE.t, RACE_TEND);
    return {
      t: +t.toFixed(2), speed: RACE.speed, mode: RACE.speed === 3 ? '3× FAST' : '1× REAL TIME', durationS: +(RACE_TEND / RACE.speed).toFixed(1),
      frames: RACE.frames, replays: RACE.replays, loops: RACE.loops, wasted: +Math.max(0, t - RL[0].T).toFixed(1),
      lanes: RL.map((l) => { const f = Math.min(1, t / l.T); return { name: l.name, tokens: Math.round(l.tok * f), elapsed: +Math.min(t, l.T).toFixed(1), cost: +(l.usd * f).toFixed(3), progress: +f.toFixed(3), done: f >= 1 }; }),
      rect: RACE.box.on ? { ...RACE.box } : null,
    };
  }
  function copyMcp() {
    copyText(C.cost.mcp); COST.copiedAt = performance.now() / 1000; COST.copies++;
    S.status = 'copied ' + C.cost.mcp; logEvent('COPY MCP URL'); syncMirror(); wake('copy');
    return { copied: C.cost.mcp, tool: C.cost.tool, resource: C.cost.uri };
  }
  function costReport() {
    return { model: C.cost.model, a: C.cost.a, b: C.cost.b, mcp: C.cost.mcp, tool: C.cost.tool, resource: C.cost.uri, copies: COST.copies,
      metrics: C.cost.metrics.map((m) => ({ key: m.key, label: m.label, cosmic: m.fa, raw: m.fb, ratio: +(m.b / m.a).toFixed(2), win: m.win })),
      race: raceState() };
  }
  const COST_GREY = () => (S.theme === 'dark' ? '#57524c' : '#c4bdb5');
  // shrink-to-fit single-line text: never clips, whatever the lane width
  function fitText(str, x, y, maxW, size, weight, mono) {
    let fs = size; ctx.font = font(fs, weight, mono);
    while (fs > 7 && ctx.measureText(str).width > maxW) { fs -= 0.5; ctx.font = font(fs, weight, mono); }
    ctx.fillText(str, x, y);
    return fs;
  }
  function raceTick(st, now) {
    if (now - RACE.lastDraw > 1.5) raceReset(RACE.frames ? 'loop' : 'boot'); // scrolled (back) into view → auto-play from the start
    RACE.lastDraw = now;
    const dt = Math.min(0.05, st.dt);
    if (S.reduced) RACE.t = RACE_TEND;
    else if (RACE.t < RACE_TEND) RACE.t = Math.min(RACE_TEND, RACE.t + dt * RACE.speed);
    else { RACE.hold += dt; if (RACE.hold > RACE_HOLD) raceReset('loop'); }
    if (!RACE.doneA && RACE.t >= RL[0].T) { RACE.doneA = true; RACE.shockA = S.reduced ? -10 : now; }
    if (!RACE.doneB && RACE.t >= RACE_TEND) { RACE.doneB = true; RACE.shockB = S.reduced ? -10 : now; }
    return dt;
  }
  function raceShock(cx, cy, maxR, age, color, rings) {
    if (age < 0 || age > 1.2) return;
    for (let k = 0; k < rings; k++) {
      const e = clamp01((age - k * 0.12) / 0.9); if (e <= 0 || e >= 1) continue;
      ctx.beginPath(); ctx.arc(cx, cy, 6 + ease(e) * maxR, 0, Math.PI * 2);
      ctx.globalAlpha = (1 - e) * 0.9; ctx.strokeStyle = color; ctx.lineWidth = 2 + (1 - e) * 6; ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  function raceCode(i, x, y, w, h, f, l, p) {
    const rowH = w < 180 ? 7 : 9, pos = f * l.lines, n = Math.floor(pos), frac = f >= 1 ? 1 : pos - n, vis = Math.ceil(h / rowH) + 1;
    const c0 = i ? COST_GREY() : p.brand, c1 = i ? RACE_RED : p.fg;
    for (let k = 0; k < vis; k++) {
      const j = n - k; if (j < 0) break;
      const yy = y + 6 + (k + frac - 1) * rowH; if (yy > y + h) break;
      const b = (j % RACE_LINES) * 4;
      let xx = x + 8 + ((j * 7) % 4) * w * 0.05;
      ctx.globalAlpha = (k === 0 ? frac : 1) * (0.85 - Math.min(0.6, k / vis));
      for (let s = 0; s < 3; s++) {
        const sw = RACE.lw[b + s] * (w - 16) * 0.8; if (xx + sw > x + w - 6) break;
        ctx.fillStyle = s === 1 ? c1 : s === 2 ? p.mut : c0;
        if (s === 1 && i) ctx.globalAlpha *= 0.35 + 0.65 * f;
        ctx.fillRect(xx, yy, sw, rowH - 4); xx += sw + 4;
      }
    }
    ctx.globalAlpha = 1;
  }
  function raceLive(x, y, w, h, now, age, p) {
    if (h < 40) return;
    const boot = S.reduced ? 1 : ease(clamp01(age / 0.7));
    ctx.globalAlpha = boot;
    // header: pulsing LIVE dot + label
    ctx.beginPath(); ctx.arc(x + 12, y + 13, 3.5 + Math.sin(now * 6) * 1.2, 0, Math.PI * 2); ctx.fillStyle = p.brand; ctx.fill();
    ctx.fillStyle = p.brand; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
    fitText(w < 180 ? 'LIVE · 60 FPS' : 'LIVE · RATE LIMITER · 60 FPS', x + 22, y + 13.5, w - 30, 10, 600, true);
    // waveform: requests/s vs limit; over-limit spikes paint crimson (429s)
    const wy = y + 26, wh = Math.max(24, h * 0.36), lim = wy + wh * 0.28, step = (w - 16) / (RACE_WAVE - 1);
    ctx.beginPath();
    for (let k = 0; k < RACE_WAVE; k++) {
      const v = 0.5 + 0.24 * Math.sin(k * 0.17 + now * 3.1) + 0.13 * Math.sin(k * 0.41 - now * 5.3) + 0.08 * Math.sin(k * 0.93 + now * 9.7);
      const yy = wy + wh * (1 - v * boot), xx = x + 8 + k * step;
      if (k) ctx.lineTo(xx, yy); else ctx.moveTo(xx, yy);
    }
    ctx.lineTo(x + w - 8, wy + wh); ctx.lineTo(x + 8, wy + wh); ctx.closePath();
    ctx.fillStyle = p.soft; ctx.fill();
    ctx.fillStyle = RACE_RED;
    for (let k = 0; k < RACE_WAVE; k++) {
      const v = 0.5 + 0.24 * Math.sin(k * 0.17 + now * 3.1) + 0.13 * Math.sin(k * 0.41 - now * 5.3) + 0.08 * Math.sin(k * 0.93 + now * 9.7);
      const yy = wy + wh * (1 - v * boot); if (yy < lim) ctx.fillRect(x + 8 + k * step - 1, yy, 2, lim - yy);
    }
    ctx.beginPath();
    for (let k = 0; k < RACE_WAVE; k++) {
      const v = 0.5 + 0.24 * Math.sin(k * 0.17 + now * 3.1) + 0.13 * Math.sin(k * 0.41 - now * 5.3) + 0.08 * Math.sin(k * 0.93 + now * 9.7);
      const yy = wy + wh * (1 - v * boot), xx = x + 8 + k * step;
      if (k) ctx.lineTo(xx, yy); else ctx.moveTo(xx, yy);
    }
    ctx.strokeStyle = p.brand; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.moveTo(x + 8, lim); ctx.lineTo(x + w - 8, lim); ctx.strokeStyle = p.mut; ctx.lineWidth = 1; ctx.stroke(); ctx.setLineDash([]);
    // mini KPIs
    const rps = 840 + Math.round(Math.sin(now * 2.3) * 60 + Math.sin(now * 7.1) * 18);
    ctx.fillStyle = p.mut; ctx.textBaseline = 'top';
    fitText(w < 180 ? rps + ' rps · 429 ' + (1.2 + Math.abs(Math.sin(now * 1.7)) * 1.4).toFixed(1) + '%' : 'LIMIT 1k rps · ' + rps + ' rps · 429s ' + (1.2 + Math.abs(Math.sin(now * 1.7)) * 1.4).toFixed(1) + '%', x + 8, wy + wh + 6, w - 16, 10, 500, true);
    // particle swarm
    const sy = wy + wh + 22, sh = y + h - sy; if (sh > 24) {
      const cx = x + w / 2, cy = sy + sh / 2, R = Math.min(w * 0.42, sh * 0.44) * boot;
      ctx.fillStyle = p.brand;
      for (let k = 0; k < RACE_SW; k++) {
        const b = k * 4, a = RACE.sw[b] + now * RACE.sw[b + 2] * (k & 1 ? 1 : -1), rr0 = R * RACE.sw[b + 1] * (0.82 + 0.18 * Math.sin(now * 2 + RACE.sw[b + 3]));
        ctx.globalAlpha = boot * (0.45 + 0.55 * RACE.sw[b + 1]);
        ctx.fillRect(cx + Math.cos(a) * rr0 - 1.2, cy + Math.sin(a) * rr0 * 0.8 - 1.2, 2.4, 2.4);
      }
      ctx.globalAlpha = boot;
      ctx.beginPath(); ctx.arc(cx, cy, 3 + Math.sin(now * 4) * 1, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  function raceLane(i, x, y, w, h, now, dt, small, p) {
    const l = RL[i], L = RACE.lanes[i], f = Math.min(1, RACE.t / l.T), tok = Math.round(l.tok * f), done = f >= 1;
    const g = S.theme === 'dark' ? [87, 82, 76] : [196, 189, 181];
    const heat = i ? 'rgb(' + Math.round(lerp(g[0], 239, f)) + ',' + Math.round(lerp(g[1], 68, f)) + ',' + Math.round(lerp(g[2], 68, f)) + ')' : p.brand;
    rr(x, y, w, h, 12); ctx.fillStyle = p.card; ctx.fill();
    ctx.strokeStyle = !i && done ? p.brand : i && RACE.doneA && !done ? 'rgba(239,68,68,0.55)' : p.line; ctx.lineWidth = !i && done ? 2 : 1; ctx.stroke();
    const ix = x + 12, iw = w - 24;
    // header
    ctx.textBaseline = 'top'; ctx.textAlign = 'left';
    ctx.fillStyle = i ? p.fg : p.brand; fitText(l.label, ix, y + 12, iw, small ? 13 : 17, 600, true);
    ctx.fillStyle = p.mut; fitText(l.sub + (small ? '' : i ? ' · hand-written' : ' · declarative spec'), ix, y + (small ? 30 : 36), iw, small ? 10 : 11, 500, true);
    // live odometers: TOKENS · ELAPSED (s) · COST
    const oy = y + (small ? 48 : 60), ela = Math.min(RACE.t, l.T), usd = l.usd * f;
    const vTok = fmtTok(tok), vEla = ela.toFixed(1), vUsd = '$' + usd.toFixed(3), vc = done ? (i ? RACE_RED : p.brand) : p.fg;
    let odH;
    if (small) {
      odH = 3 * 17;
      for (let k = 0; k < 3; k++) {
        const yy = oy + k * 17; ctx.textAlign = 'left'; ctx.fillStyle = p.mut; fitText(k === 0 ? 'TOKENS' : k === 1 ? 'ELAPSED (s)' : 'COST', ix, yy + 2, iw * 0.5, 9, 500, true);
        ctx.textAlign = 'right'; ctx.fillStyle = vc; fitText(k === 0 ? vTok : k === 1 ? vEla : vUsd, ix + iw, yy, iw * 0.5, 13, 600, true);
      }
      ctx.textAlign = 'left';
    } else {
      odH = 48; const cw = iw / 3;
      for (let k = 0; k < 3; k++) {
        const cx = ix + k * cw; ctx.fillStyle = p.mut; ctx.letterSpacing = '0.08em'; fitText(k === 0 ? 'TOKENS' : k === 1 ? 'ELAPSED (s)' : 'COST', cx, oy, cw - 8, 10, 500, true); ctx.letterSpacing = '0px';
        ctx.fillStyle = vc; fitText(k === 0 ? vTok : k === 1 ? vEla : vUsd, cx, oy + 16, cw - 8, 26, 600, true);
      }
    }
    // progress bar + checkered finish flag
    const by = oy + odH + (small ? 6 : 10), fw = 10;
    rr(ix, by, iw - fw - 4, 6, 3); ctx.fillStyle = p.line; ctx.fill();
    rr(ix, by, Math.max(6, (iw - fw - 4) * f), 6, 3); ctx.fillStyle = heat; ctx.fill();
    for (let a = 0; a < 2; a++) for (let b = 0; b < 3; b++) { ctx.fillStyle = (a + b) & 1 ? p.fg : p.card; ctx.fillRect(ix + iw - fw + a * 5, by - 3 + b * 4, 5, 4); }
    // arena: code stream (or the booted live app), falling token sparks, token pile on one shared scale
    const ay = by + 16, ah = y + h - 32 - ay, ax = ix, aw = iw;
    ctx.save(); rr(ax, ay, aw, ah, 8); ctx.clip();
    ctx.fillStyle = S.theme === 'dark' ? 'rgba(0,0,0,0.28)' : 'rgba(20,19,18,0.035)'; ctx.fillRect(ax, ay, aw, ah);
    const pileMax = ah * 0.8, ph = pileMax * (tok / RL[1].tok), pt = ay + ah - ph;
    if (!i && done) raceLive(ax, ay, aw, ah - ph - 6, now, now - RACE.shockA, p);
    else raceCode(i, ax, ay, aw, ah - ph, f, l, p);
    // sparks: one per N streamed tokens, gravity-fall into the pile
    const dtok = tok - L.prevTok; L.prevTok = tok;
    if (dtok > 0 && !S.reduced) { L.acc += dtok / (small ? 12 : 8); while (L.acc >= 1) { L.acc -= 1; const k = L.head; L.head = (L.head + 1) % RACE_N; L.px[k] = ax + 6 + Math.random() * (aw - 12); L.py[k] = ay + Math.random() * 16; L.vy[k] = 30 + Math.random() * 70; L.life[k] = 1; } }
    const sdt = dt * (RACE.speed === 3 ? 1.6 : 1);
    for (let k = 0; k < RACE_N; k++) {
      if (L.life[k] <= 0) continue;
      L.vy[k] += 420 * sdt; L.py[k] += L.vy[k] * sdt;
      if (L.py[k] >= pt - 2) { L.life[k] = 0; continue; }
      ctx.globalAlpha = 0.22; ctx.fillStyle = heat; ctx.fillRect(L.px[k] - 3, L.py[k] - 3, 6, 6);
      ctx.globalAlpha = 1; ctx.fillStyle = i ? (f > 0.5 ? RACE_RED : p.fg) : '#ffd2a8'; ctx.fillRect(L.px[k] - 1, L.py[k] - 1, 2, 2 + Math.min(6, L.vy[k] * 0.02));
    }
    ctx.globalAlpha = 1;
    // token pile: brick rows, same tokens-per-pixel in both lanes (so the raw stack ends 4.75× taller)
    if (ph > 0.5) {
      ctx.fillStyle = heat; ctx.fillRect(ax, pt, aw, ph);
      ctx.beginPath();
      for (let yy = ay + ah - 4, row = 0; yy > pt; yy -= 4, row++) { ctx.moveTo(ax, yy); ctx.lineTo(ax + aw, yy); for (let xx = ax + (row & 1 ? 7 : 0); xx < ax + aw; xx += 14) { ctx.moveTo(xx, yy); ctx.lineTo(xx, yy - 4); } }
      ctx.strokeStyle = S.theme === 'dark' ? 'rgba(20,19,18,0.55)' : 'rgba(255,255,255,0.6)'; ctx.lineWidth = 1; ctx.stroke();
      ctx.fillStyle = p.fg; ctx.textAlign = 'right'; ctx.textBaseline = 'bottom';
      if (pt - ay > 16) fitText(vTok + ' tok' + (i && done ? ' · ' + (RL[1].tok / RL[0].tok).toFixed(2) + '× TALLER' : ''), ax + aw - 6, pt - 3, aw - 12, small ? 9 : 11, 600, true);
      ctx.textAlign = 'left';
    }
    // shared-scale target line (where the 5,363-token raw stack will top out)
    ctx.setLineDash([2, 4]); ctx.beginPath(); ctx.moveTo(ax, ay + ah - pileMax); ctx.lineTo(ax + aw, ay + ah - pileMax); ctx.strokeStyle = p.mut; ctx.globalAlpha = 0.5; ctx.lineWidth = 1; ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1;
    ctx.restore();
    // finish-line shockwaves (clipped to the lane)
    ctx.save(); rr(x, y, w, h, 12); ctx.clip();
    const sa = now - (i ? RACE.shockB : RACE.shockA);
    if (sa >= 0 && sa < 1.2) {
      ctx.globalAlpha = 0.28 * (1 - clamp01(sa / 0.5)); ctx.fillStyle = i ? RACE_RED : p.brand; ctx.fillRect(x, y, w, h); ctx.globalAlpha = 1;
      raceShock(ix + iw - fw / 2, by + 3, Math.max(w, h) * (i ? 0.8 : 1.1), sa, i ? RACE_RED : p.brand, i ? 2 : 3);
    }
    ctx.restore();
    // status line
    const sy = y + h - 24; ctx.textBaseline = 'top'; ctx.textAlign = 'left';
    let msg, mc = p.mut;
    if (!i) { if (done) { msg = small ? 'FINISHED · LIVE APP' : 'FINISHED ' + l.T.toFixed(1) + ' s · LIVE APP BOOTED'; mc = p.brand; } else msg = 'STREAMING… ' + Math.floor(f * 100) + '%'; }
    else if (done) { msg = (small ? '+' : 'DONE · +') + (l.T - RL[0].T).toFixed(1) + 's WASTED'; mc = RACE_RED; }
    else if (RACE.doneA) { msg = 'WAITING… +' + (RACE.t - RL[0].T).toFixed(1) + 's WASTED'; mc = RACE_RED; }
    else msg = 'STREAMING… ' + Math.floor(f * 100) + '%';
    ctx.fillStyle = mc; fitText(msg, ix, sy, iw, small ? 10 : 12, 600, true);
  }
  function drawRace(r, st) {
    const p = P(), now = performance.now() / 1000, small = r.w < 640;
    RACE.box.x = r.x; RACE.box.y = r.y; RACE.box.w = r.w; RACE.box.h = r.h; RACE.box.on = true;
    const dt = raceTick(st, now);
    card(r);
    const pad = small ? 10 : 16, gap = small ? 8 : 16, top = r.y + pad;
    // top bar: what is racing + the simulated clock
    ctx.textBaseline = 'middle'; ctx.textAlign = 'left'; ctx.fillStyle = p.mut; ctx.letterSpacing = '0.08em';
    const sim = 'SIM ' + Math.min(RACE.t, RACE_TEND).toFixed(1) + ' s · ' + (RACE.speed === 3 ? '3× FAST' : '1× REAL TIME');
    ctx.font = font(small ? 10 : 11, 600, true); const simW = Math.min(r.w * 0.5, ctx.measureText(sim).width + 4);
    fitText(small ? 'LIVE RACE · SAME PROMPT' : 'LIVE TOKEN RACE · ' + C.cost.model.toUpperCase() + ' · SAME PROMPT', r.x + pad, top + 9, r.w - pad * 2 - simW - 12, small ? 10 : 11, 500, true);
    ctx.textAlign = 'right'; ctx.fillStyle = RACE.speed === 3 ? p.brand : p.fg; fitText(sim, r.x + r.w - pad, top + 9, simW, small ? 10 : 11, 600, true);
    ctx.textAlign = 'left'; ctx.letterSpacing = '0px';
    const ly = top + 26, lh = r.y + r.h - pad - ly, lw = (r.w - pad * 2 - gap) / 2;
    raceLane(0, r.x + pad, ly, lw, lh, now, dt, small, p);
    raceLane(1, r.x + pad + lw + gap, ly, lw, lh, now, dt, small, p);
    RACE.frames++;
  }
  function costSummary(small) {
    const ms = C.cost.metrics.slice(0, 3), unit = { tokens: ' TOKENS', latency: '', cost: '' };
    const cells = ms.map((m) => { const sp = m.win.indexOf(' '); return { m, big: m.win.slice(0, sp), word: (m.win.slice(sp + 1) + unit[m.key]).toUpperCase(), vs: m.fa + ' vs ' + m.fb, frac: m.a / m.b }; });
    return {
      id: 'cost-summary', h: small ? 96 : 104, cache: true,
      draw(r) {
        const p = P(), gap = small ? 8 : 16, cw = (r.w - gap * 2) / 3;
        for (let k = 0; k < 3; k++) {
          const c = cells[k], x = r.x + k * (cw + gap), ix = x + (small ? 8 : 16), iw = cw - (small ? 16 : 32);
          rr(x, r.y, cw, r.h, 12); ctx.fillStyle = p.card; ctx.fill(); ctx.strokeStyle = p.line; ctx.lineWidth = 1; ctx.stroke();
          ctx.textBaseline = 'top'; ctx.textAlign = 'left';
          ctx.fillStyle = p.brand; fitText(c.big, ix, r.y + (small ? 10 : 14), iw, small ? 22 : 30, 700, false);
          ctx.fillStyle = p.fg; fitText(c.word, ix, r.y + (small ? 38 : 50), iw, small ? 10 : 12, 600, true);
          ctx.fillStyle = p.mut; fitText(c.vs, ix, r.y + (small ? 54 : 68), iw, small ? 9 : 11, 500, true);
          const by = r.y + r.h - (small ? 14 : 16);
          rr(ix, by, iw, 5, 2.5); ctx.fillStyle = COST_GREY(); ctx.fill();
          rr(ix, by, Math.max(5, iw * c.frac), 5, 2.5); ctx.fillStyle = p.brand; ctx.fill();
        }
      },
    };
  }
  function buildCost(W, small) {
    const copyLabel = () => (performance.now() / 1000 - COST.copiedAt < 1.4 ? 'COPIED ✓' : 'COPY MCP URL');
    const speedLabel = () => (RACE.speed === 3 ? '3× FAST' : '1× REAL TIME');
    const bo = small ? { grow: 1, h: 40, mono: true, fs: 11 } : { w: 176, h: 44, mono: true, fs: 13 };
    return col({ id: 'cost', gap: 24 },
      heading('09', 'cost', C.cost.title, C.cost.body),
      M.cost.tag(col({ id: 'cost-wall', gap: small ? 12 : 16 },
        { id: 'cost-stage', h: small ? 480 : 560, live: true, onTap: () => raceReplay(), draw: drawRace },
        costSummary(small),
        col({ id: 'cost-mcp', gap: 12, pad: small ? 16 : 24, draw: (r) => { card(r, P().soft); rr(r.x, r.y, 4, r.h, 2); ctx.fillStyle = P().brand; ctx.fill(); } },
          text('cost-mcp-eyebrow', 'LIVE MCP APPS ENDPOINT', 11, 500, 'brand', { mono: true, track: '0.12em' }),
          text('cost-mcp-url', C.cost.mcp, small ? 15 : 22, 600, 'fg', { mono: true, lh: 1.3 }),
          text('cost-mcp-tool', C.cost.tool + ' → ' + C.cost.uri + ' · Streamable HTTP · JSON-RPC 2.0', 13, 500, 'mut', { mono: true, lh: 1.5 }),
          row({ h: bo.h, gap: small ? 8 : 12 },
            button('cost-replay', 'REPLAY RACE', { ...bo, primary: true, onTap: () => raceReplay() }),
            button('cost-speed', speedLabel, { ...bo, onTap: () => raceSpeed() }),
            button('cost-copy', copyLabel, { ...bo, onTap: copyMcp }),
            button('cost-cosm', 'OPEN /COSM →', { ...bo, onTap: () => { location.href = '/cosm'; } }),
            small ? null : { grow: 1, h: bo.h })))));
  }

  // ---------- layout tree ----------
  function noteCard(n, i) {
    const f = font(15, 400);
    return {
      id: 'note-' + i, cache: () => n.at + ':' + ago(n.at),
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
  // Alien World 2D <-> 3D morph stage + Handwire Circuit Breaker anomalies (zero buttons outside stage, zero extra DOM nodes)
  const AW_ANOMALIES = ['SOLAR FLARE', 'GRAVITY INVERSION', 'BIO SURGE', 'BINARY ECLIPSE'];
  const AW = {
    morph: 1, morphTarget: 1,
    yaw: 0.36, pitch: 0.24,
    drag: null, hoverId: null,
    stage: null, hitCards: [],
    breakerBox: null, morphBox: null,
    // Handwire circuit breaker state: closed -> tripped (anomaly active) -> auto-reclose
    tripped: false, anomalyKind: 0, anomalyStr: 0, tripPulse: 0,
    nextTripAt: 4.5, trippedAt: 0,
    off: null, gl: null,
    t0: performance.now() / 1000,
    lastFrame: performance.now() / 1000,
  };
  function awTrip(nowT, manual) {
    if (AW.tripped && manual) {
      AW.tripped = false;
      AW.nextTripAt = nowT + 8.5;
      AW.tripPulse = 0.5;
      wake('aw-reset');
      return;
    }
    AW.tripped = true;
    AW.anomalyKind = (AW.anomalyKind + 1) % AW_ANOMALIES.length;
    AW.trippedAt = nowT;
    AW.tripPulse = 1.0;
    wake('aw-trip');
  }
  function awInit() {
    if (AW.gl) return AW.gl;
    if (typeof document === 'undefined' || /[?&]webgl=0/.test(location.search)) {
      AW.gl = { ok: false, reason: 'fallback', render: () => false };
      return AW.gl;
    }
    AW.off = document.createElement('canvas');
    AW.gl = alienCreate(AW.off);
    return AW.gl;
  }
  function awFallback(r, t, morph, env) {
    const g = ctx.createLinearGradient(r.x, r.y, r.x, r.y + r.h);
    g.addColorStop(0, AW.tripped && AW.anomalyKind === 3 ? '#090614' : '#0f162c');
    g.addColorStop(0.58, AW.tripped && AW.anomalyKind === 2 ? '#124e52' : '#5e2e20');
    g.addColorStop(1, '#0c0e14');
    ctx.fillStyle = g;
    ctx.fillRect(r.x, r.y, r.w, r.h);
    ctx.fillStyle = 'rgba(246,130,31,' + (0.28 * morph) + ')';
    ctx.beginPath(); ctx.arc(r.x + r.w * (0.5 + 0.25 * Math.sin(env[3])), r.y + r.h * (0.48 - 0.22 * env[0]), 42, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#12151e';
    ctx.beginPath();
    ctx.moveTo(r.x, r.y + r.h);
    for (let i = 0; i <= 24; i++) {
      const u = i / 24;
      const py = r.y + r.h * (0.66 - 0.14 * env[2] * Math.sin(u * Math.PI * 3 + AW.yaw) - 0.05 * Math.cos(u * 11));
      ctx.lineTo(r.x + u * r.w, py);
    }
    ctx.lineTo(r.x + r.w, r.y + r.h); ctx.closePath(); ctx.fill();
    if (morph < 0.95) {
      ctx.strokeStyle = 'rgba(255,255,255,' + ((1 - morph) * 0.08) + ')';
      ctx.lineWidth = 1;
      for (let gx = r.x + 36; gx < r.x + r.w; gx += 36) { ctx.beginPath(); ctx.moveTo(gx, r.y); ctx.lineTo(gx, r.y + r.h); ctx.stroke(); }
      for (let gy = r.y + 36; gy < r.y + r.h; gy += 36) { ctx.beginPath(); ctx.moveTo(r.x, gy); ctx.lineTo(r.x + r.w, gy); ctx.stroke(); }
    }
  }
  function drawAlienStage(r, st) {
    AW.stage = r;
    const now = performance.now() / 1000;
    const dt = Math.min(0.05, Math.max(0.001, now - AW.lastFrame));
    AW.lastFrame = now;
    const t = now - AW.t0;

    // Auto-cycle handwire circuit breaker anomalies
    if (!S.reduced) {
      if (!AW.tripped && t >= AW.nextTripAt) awTrip(t, false);
      else if (AW.tripped && t - AW.trippedAt >= 4.4) { AW.tripped = false; AW.nextTripAt = t + 6.5; }
    }
    AW.anomalyStr += ((AW.tripped ? 1 : 0) - AW.anomalyStr) * Math.min(1, dt * 4.2);
    AW.tripPulse = Math.max(0, AW.tripPulse - dt * 2.4);

    // Continuously animated sun, fog, hills, and camera distance
    const sunElev = 0.48 + 0.40 * Math.sin(t * 0.24);
    const fog = 0.42 + 0.34 * Math.sin(t * 0.31 + 1.1);
    const hills = 1.02 + 0.30 * Math.sin(t * 0.27 + 2.2);
    const sunAzim = -0.85 + 0.65 * Math.sin(t * 0.13);
    const dist = 6.75 + 1.15 * Math.sin(t * 0.20);
    const env = [sunElev, fog, hills, sunAzim];
    const anom = [AW.anomalyStr, AW.anomalyKind, AW.tripPulse, 0];

    AW.morph += (AW.morphTarget - AW.morph) * Math.min(1, dt * 6.5);
    if (Math.abs(AW.morph - AW.morphTarget) < 0.002) AW.morph = AW.morphTarget;
    if (!AW.drag && !AW.hoverId && !S.reduced && AW.morph > 0.05) AW.yaw += dt * 0.17;

    const ease = AW.morph * AW.morph * (3 - 2 * AW.morph);
    const cam = alienCam(AW.yaw, AW.pitch, dist);
    const gl = awInit();

    ctx.save();
    rr(r.x, r.y, r.w, r.h, 14);
    ctx.clip();

    if (gl.ok) {
      const sc = Math.min(1.15, Math.max(0.75, (window.devicePixelRatio || 1) * 0.72));
      gl.render(r.w * sc, r.h * sc, t, ease, env, anom, cam.ro, cam.ta);
      ctx.drawImage(AW.off, r.x, r.y, r.w, r.h);
    } else {
      awFallback(r, t, ease, env);
    }

    const vg = ctx.createLinearGradient(r.x, r.y, r.x, r.y + r.h);
    vg.addColorStop(0, 'rgba(10,11,15,0.20)');
    vg.addColorStop(0.62, 'rgba(10,11,15,0.03)');
    vg.addColorStop(1, 'rgba(10,11,15,0.62)');
    ctx.fillStyle = vg;
    ctx.fillRect(r.x, r.y, r.w, r.h);

    const cards = C.lab.cards;
    const narrow = r.w < 680;
    const pad = narrow ? 16 : 26;
    const gap = narrow ? 12 : 16;
    const flatW = narrow ? (r.w - pad * 2) : Math.floor((r.w - pad * 2 - gap * 2) / 3);
    const flatH = narrow ? 104 : 144;
    const flatY0 = narrow ? (r.y + Math.max(20, (r.h - 56 - (flatH * 3 + gap * 2)) * 0.5)) : (r.y + (r.h - 48 - flatH) * 0.5);
    const gravBob = (AW.anomalyKind === 1) ? AW.anomalyStr * 18 * Math.sin(t * 3.4) : 0;

    const items = cards.map((c, i) => {
      const fx = narrow ? (r.x + pad) : (r.x + pad + i * (flatW + gap));
      const fy = narrow ? (flatY0 + i * (flatH + gap)) : flatY0;
      const proj = alienProject(c.pos, cam.ro, cam.ta, r.w, r.h);
      const bw = Math.round((narrow ? 172 : 204) * proj.scale);
      const bh = Math.round((narrow ? 70 : 82) * proj.scale);
      const gx = r.x + Math.max(24, Math.min(r.w - 24, proj.x));
      const gy = r.y + Math.max(36, Math.min(r.h - 54, proj.y));
      const bx = Math.max(r.x + 12, Math.min(r.x + r.w - bw - 12, gx - bw * 0.5));
      const by = Math.max(r.y + 14, Math.min(r.y + r.h - bh - 58, gy - bh - (narrow ? 26 : 40) - gravBob * (i % 2 ? -0.7 : 1)));

      const x = fx + (bx - fx) * ease;
      const y = fy + (by - fy) * ease;
      const w = flatW + (bw - flatW) * ease;
      const h = flatH + (bh - flatH) * ease;
      return { c, x, y, w, h, gx, gy, depth: proj.depth, scale: proj.scale };
    });

    items.sort((a, b) => (ease > 0.35 ? b.depth - a.depth : 0));
    AW.hitCards = items.map((it) => ({ id: it.c.id, href: it.c.href, x: it.x, y: it.y, w: it.w, h: it.h }));
    if (typeof app !== 'undefined' && app && app.region) {
      for (const it of items) {
        app.region({
          x: it.x, y: it.y - S.scrollY, w: it.w, h: it.h,
          id: 'aw-' + it.c.id, module: 'lab', role: 'link', label: it.c.title,
          onTap: () => { if (!AW._suppressTapAt || performance.now() - AW._suppressTapAt >= 250) location.href = it.c.href; },
        });
      }
    }

    for (const it of items) {
      const hov = AW.hoverId === it.c.id;
      if (ease > 0.08) {
        const ax = it.x + it.w * 0.5;
        const ay = it.y + it.h;
        ctx.save();
        ctx.globalAlpha = ease * (hov ? 0.95 : 0.72);
        const lg = ctx.createLinearGradient(ax, ay, it.gx, it.gy);
        lg.addColorStop(0, it.c.color);
        lg.addColorStop(1, 'rgba(255,255,255,0.12)');
        ctx.strokeStyle = lg;
        ctx.lineWidth = hov ? 2 : 1.25;
        ctx.setLineDash([4, 4]);
        ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(it.gx, it.gy); ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = it.c.color;
        ctx.beginPath(); ctx.arc(it.gx, it.gy, hov ? 4.5 : 3.2, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = it.c.color;
        ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.ellipse(it.gx, it.gy, 13, 5, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }

      ctx.save();
      rr(it.x, it.y, it.w, it.h, 11);
      ctx.fillStyle = hov ? 'rgba(24,23,28,0.92)' : ('rgba(17,17,22,' + (0.94 - 0.16 * ease).toFixed(2) + ')');
      ctx.fill();
      ctx.strokeStyle = hov ? it.c.color : ('rgba(255,255,255,' + (0.14 + 0.12 * ease).toFixed(2) + ')');
      ctx.lineWidth = hov ? 1.8 : 1;
      ctx.stroke();

      ctx.fillStyle = it.c.color;
      ctx.fillRect(it.x + 1, it.y + 10, 3, Math.max(14, it.h - 20));

      const px = it.x + 14;
      const pw = Math.max(60, it.w - 26);
      ctx.font = font(10, 600, true);
      ctx.textBaseline = 'top';
      ctx.fillStyle = it.c.color;
      ctx.fillText(it.c.tag, px, it.y + 12);

      ctx.textAlign = 'right';
      ctx.fillStyle = hov ? '#ffffff' : 'rgba(255,255,255,0.62)';
      ctx.fillText(it.c.href + ' ↗', it.x + it.w - 12, it.y + 12);
      ctx.textAlign = 'left';

      ctx.font = font(ease > 0.6 ? 15 : 18, 600);
      ctx.fillStyle = '#f5f4f0';
      ctx.fillText(it.c.title, px, it.y + 28);

      if (it.h > 78) {
        ctx.font = font(ease > 0.6 ? 11.5 : 13, 400);
        ctx.fillStyle = 'rgba(235,232,226,0.72)';
        drawTextWrap(ctx, it.c.body, px, it.y + (ease > 0.6 ? 49 : 54), pw, ease > 0.6 ? 15 : 18, ease > 0.6 ? 2 : 3);
      }
      ctx.restore();
    }

    // Bottom HUD: Handwire Circuit Breaker (left) + live animated telemetry (center) + 2D<->3D morph pill (right)
    const hudY = r.y + r.h - 42;
    const brW = narrow ? 184 : 244;
    const brH = 30;
    const brX = r.x + 14;
    AW.breakerBox = { x: brX, y: hudY, w: brW, h: brH };
    if (typeof app !== 'undefined' && app && app.region) {
      app.region({
        x: brX, y: hudY - S.scrollY, w: brW, h: brH,
        id: 'aw-breaker', module: 'lab', role: 'switch', label: 'Anomaly circuit breaker',
        onTap: () => { if (!AW._suppressTapAt || performance.now() - AW._suppressTapAt >= 250) awTrip(performance.now() / 1000 - AW.t0, true); },
      });
    }
    const brHov = AW.hoverId === '__breaker';
    ctx.save();
    rr(brX, hudY, brW, brH, 8);
    ctx.fillStyle = AW.tripped ? 'rgba(243,128,32,0.22)' : 'rgba(17,17,22,0.78)';
    ctx.fill();
    ctx.strokeStyle = AW.tripped ? '#f38020' : (brHov ? 'rgba(255,255,255,0.5)' : 'rgba(255,255,255,0.18)');
    ctx.lineWidth = AW.tripped ? 1.5 : 1;
    ctx.stroke();
    // Tactile breaker toggle switch
    const swX = brX + 8, swY = hudY + 7, swW = 28, swH = 16;
    rr(swX, swY, swW, swH, 8);
    ctx.fillStyle = AW.tripped ? '#f38020' : 'rgba(255,255,255,0.16)';
    ctx.fill();
    ctx.fillStyle = '#faf9f7';
    ctx.beginPath(); ctx.arc(AW.tripped ? (swX + swW - 8) : (swX + 8), swY + 8, 5.5, 0, Math.PI * 2); ctx.fill();
    ctx.font = font(10.5, 600, true);
    ctx.textBaseline = 'middle';
    ctx.fillStyle = AW.tripped ? '#ffbe7d' : 'rgba(245,244,240,0.85)';
    const brLabel = AW.tripped ? ('TRIPPED · ' + AW_ANOMALIES[AW.anomalyKind]) : 'BREAKER · ARMED';
    ctx.fillText(brLabel, swX + swW + 9, hudY + brH * 0.5 + 0.5);
    ctx.restore();

    // Live animated telemetry readout in center (desktop)
    if (!narrow) {
      ctx.save();
      ctx.font = font(10.5, 500, true);
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(245,244,240,0.68)';
      const tele = 'SUN ' + Math.round(sunElev * 100) + '% · FOG ' + Math.round(fog * 100) + '% · HILLS ' + hills.toFixed(2) + '× · DIST ' + dist.toFixed(1);
      ctx.fillText(tele, r.x + r.w * 0.5 + 36, hudY + brH * 0.5 + 0.5);
      ctx.restore();
    }

    // Compact 2D <-> 3D morph pill (bottom right)
    const mpW = 86;
    const mpX = r.x + r.w - mpW - 14;
    AW.morphBox = { x: mpX, y: hudY, w: mpW, h: brH };
    if (typeof app !== 'undefined' && app && app.region) {
      app.region({
        x: mpX, y: hudY - S.scrollY, w: mpW, h: brH,
        id: 'aw-morph', module: 'lab', role: 'button', label: 'Morph 2D and 3D',
        onTap: () => { if (!AW._suppressTapAt || performance.now() - AW._suppressTapAt >= 250) { AW.morphTarget = AW.morphTarget > 0.5 ? 0 : 1; wake('aw-morph'); } },
      });
    }
    const mpHov = AW.hoverId === '__morph';
    ctx.save();
    rr(mpX, hudY, mpW, brH, 8);
    ctx.fillStyle = mpHov ? 'rgba(243,128,32,0.22)' : 'rgba(17,17,22,0.78)';
    ctx.fill();
    ctx.strokeStyle = mpHov ? '#f38020' : 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.font = font(10.5, 600, true);
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#faf9f7';
    ctx.fillText(AW.morphTarget > 0.5 ? '2D FLAT' : '3D WORLD', mpX + mpW * 0.5, hudY + brH * 0.5 + 0.5);
    ctx.restore();

    ctx.restore();
    ctx.save();
    rr(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1, 14);
    ctx.strokeStyle = P().line;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
  }
  function awHitBox(b, px, py) { return b && px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h; }
  function awHitBeacon(px, py) {
    for (let i = AW.hitCards.length - 1; i >= 0; i--) {
      const b = AW.hitCards[i];
      if (px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h) return b;
    }
    return null;
  }
  if (typeof canvas !== 'undefined' && canvas && canvas.addEventListener) {
    canvas.addEventListener('pointerdown', (e) => {
      if (!AW.stage) return;
      const rect = canvas.getBoundingClientRect();
      const px = e.clientX - rect.left, py = e.clientY - rect.top + S.scrollY;
      const r = AW.stage;
      if (px < r.x || px > r.x + r.w || py < r.y || py > r.y + r.h) return;
      AW.drag = { id: e.pointerId, x0: e.clientX, y0: e.clientY, yaw0: AW.yaw, pitch0: AW.pitch, moved: false };
    }, { passive: true });
    window.addEventListener('pointermove', (e) => {
      if (AW.drag && AW.drag.id === e.pointerId) {
        const dx = e.clientX - AW.drag.x0, dy = e.clientY - AW.drag.y0;
        if (Math.hypot(dx, dy) > 5) AW.drag.moved = true;
        if (AW.drag.moved && AW.morph > 0.1) {
          AW.yaw = AW.drag.yaw0 - dx * 0.008;
          AW.pitch = Math.max(0.06, Math.min(0.68, AW.drag.pitch0 + dy * 0.005));
          wake('alien-orbit');
        }
        return;
      }
      if (!AW.stage) return;
      const rect = canvas.getBoundingClientRect();
      const px = e.clientX - rect.left, py = e.clientY - rect.top + S.scrollY;
      let next = null;
      if (awHitBox(AW.breakerBox, px, py)) next = '__breaker';
      else if (awHitBox(AW.morphBox, px, py)) next = '__morph';
      else { const b = awHitBeacon(px, py); if (b) next = b.id; }
      if (next !== AW.hoverId) { AW.hoverId = next; canvas.style.cursor = next ? 'pointer' : ''; wake('alien-hover'); }
    }, { passive: true });
    window.addEventListener('pointerup', (e) => {
      if (AW.drag && AW.drag.id === e.pointerId) {
        const wasMoved = AW.drag.moved;
        AW.drag = null;
        if (wasMoved) AW._suppressTapAt = performance.now();
      }
    }, { passive: true });
  }
  function buildLab(W, small) {
    return col({ id: 'lab', gap: 20 },
      heading('10', 'lab', C.lab.title, C.lab.body),
      { id: 'alien-stage', h: small ? 480 : 540, live: true, draw: drawAlienStage });
  }
  function ago(at) {
    const s = Math.max(0, (Date.now() - at) / 1000);
    if (s < 60) return 'now'; if (s < 3600) return Math.floor(s / 60) + 'm'; if (s < 86400) return Math.floor(s / 3600) + 'h'; return Math.floor(s / 86400) + 'd';
  }
  function build(W) {
    S.w = W;
    const small = W < 640;
    const logo = {
      id: 'logo', w: 132, h: 44, live: true,
      onTap: () => navigate('start'),
      draw(r, st) {
        const p = P(); const cx = r.x + 16, cy = r.y + r.h / 2;
        // Organic, slow, playful intermittent Wormhole Shift turn (rests calmly, breathes & turns occasionally)
        const cyc = (st.t % 11.7) / 11.7;
        let ang = 0, sep = 0;
        if (cyc > 0.54 && cyc < 0.74) {
          const u = ease((cyc - 0.54) / 0.20);
          ang = u * Math.PI;
          sep = Math.sin(u * Math.PI) * 1.5;
        } else if (cyc >= 0.74 && cyc < 0.86) {
          ang = Math.PI;
        } else if (cyc >= 0.86) {
          const u = ease((cyc - 0.86) / 0.14);
          ang = Math.PI + u * Math.PI;
          sep = Math.sin(u * Math.PI) * 1.1;
        }
        const sc = 28 / 64;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(sc, sc);
        ctx.rotate(ang);
        // Top half-ring (fg)
        ctx.beginPath();
        ctx.arc(-4, -2 - sep, 22, Math.PI, 0, false);
        ctx.lineTo(5, -2 - sep);
        ctx.arc(-4, -2 - sep, 9, 0, Math.PI, true);
        ctx.closePath();
        ctx.fillStyle = p.fg;
        ctx.fill();
        // Bottom half-ring (brand amber)
        ctx.beginPath();
        ctx.arc(4, 2 + sep, 22, 0, Math.PI, false);
        ctx.lineTo(-5, 2 + sep);
        ctx.arc(4, 2 + sep, 9, Math.PI, 0, true);
        ctx.closePath();
        ctx.fillStyle = p.brand;
        ctx.fill();
        ctx.restore();
        if (st && st.focus) {
          ctx.strokeStyle = p.brand; ctx.lineWidth = 1.5;
          ctx.strokeRect(r.x + 1, r.y + 4, r.w - 2, r.h - 8);
        }
        ctx.font = font(20, 600); ctx.textBaseline = 'middle'; ctx.fillStyle = p.fg; ctx.fillText('cosmic', cx + 22, cy + 1);
      },
    };
    // every tab is a pure cosmic canvas tab that smooth-scrolls to its solveLayout() section on / (the site is one page)
    const compactNav = W < 880;
    const drawTabRing = (r, p, st) => {
      if (st && (st.focus || st.hover)) {
        ctx.save();
        ctx.strokeStyle = st.focus ? p.brand : p.line;
        ctx.lineWidth = st.focus ? 1.5 : 1;
        ctx.beginPath(); ctx.roundRect(r.x + 2, r.y + 3, r.w - 4, r.h - 6, 7); ctx.stroke();
        ctx.restore();
      }
    };
    const tabs = SECTIONS.map((s) => ({
      id: 'tab-' + s, grow: 1, h: 36, onTap: () => navigate(s),
      draw(r, st) {
        const p = P(); const on = S.section === s, label = s.toUpperCase();
        drawTabRing(r, p, st);
        let fs = compactNav ? 11 : 12; ctx.font = font(fs, 500, true); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.letterSpacing = compactNav ? '0.05em' : '0.1em'; ctx.fillStyle = (on || (st && st.hover)) ? p.fg : p.mut;
        while (fs > 9.5 && ctx.measureText(label).width > r.w - 8) { fs -= 0.5; ctx.font = font(fs, 500, true); }
        ctx.fillText(label, r.x + r.w / 2, r.y + r.h / 2); ctx.letterSpacing = '0px'; ctx.textAlign = 'left';
        if (on) { ctx.fillStyle = p.brand; ctx.fillRect(r.x + r.w / 2 - 10, r.y + r.h - 4, 20, 2); }
      },
    }));
    const cosmTab = {
      id: 'tab-cosm', grow: 1, h: 36, onTap: () => { location.href = '/cosm'; },
      draw(r, st) {
        const p = P(); drawTabRing(r, p, st);
        let fs = compactNav ? 11 : 12; ctx.font = font(fs, 600, true); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.letterSpacing = compactNav ? '0.05em' : '0.1em'; ctx.fillStyle = p.brand;
        while (fs > 9.5 && ctx.measureText('COSM').width > r.w - 8) { fs -= 0.5; ctx.font = font(fs, 600, true); }
        ctx.fillText('COSM', r.x + r.w / 2, r.y + r.h / 2); ctx.letterSpacing = '0px'; ctx.textAlign = 'left';
      },
    };
    tabs.push(cosmTab);
    const themeBtn = M.theme.tag({
      id: 'theme', w: 36, h: 36, onTap: () => setTheme(S.theme === 'dark' ? 'light' : 'dark'),
      draw(r, st) {
        const p = P(); const cx = r.x + r.w / 2, cy = r.y + r.h / 2;
        if (st && (st.focus || st.hover)) {
          ctx.save(); ctx.strokeStyle = st.focus ? p.brand : p.line; ctx.lineWidth = st.focus ? 1.5 : 1;
          ctx.beginPath(); ctx.roundRect(r.x + 2, r.y + 4, r.w - 4, r.h - 8, 8); ctx.stroke(); ctx.restore();
        }
        ctx.beginPath(); ctx.arc(cx, cy, 8, 0, Math.PI * 2); ctx.strokeStyle = p.fg; ctx.lineWidth = 1.5; ctx.stroke();
        ctx.beginPath(); ctx.arc(cx, cy, 8, -Math.PI / 2, Math.PI / 2); ctx.closePath(); ctx.fillStyle = p.fg; ctx.fill();
      },
    });
    const nav = M.nav.tag(compactNav
      ? col({ id: 'nav', gap: 4 },
          row({ h: 44 }, logo, { grow: 1, h: 44 }, { ...themeBtn, h: 44 }),
          row({ h: 36, gap: 2 }, ...tabs.slice(0, 6)),
          row({ h: 36, gap: 2 }, ...tabs.slice(6)))
      : row({ id: 'nav', h: 44, gap: 4 }, logo, { grow: 1, h: 44 }, row({ w: Math.max(520, Math.min(820, W - 240)), h: 44, pad: [4, 0, 4, 0] }, ...tabs), { ...themeBtn, h: 44 }));

    const hero = row({ id: 'start', stackBelow: 820, gap: 32, align: 'start' },
      col({ grow: 1, gap: 18, pad: [small ? 8 : 40, 0, 0, 0] },
        text('hero-eyebrow', C.hero.eyebrow, 12, 500, 'brand', { mono: true, track: '0.12em' }),
        text('hero-title', C.hero.title, small ? 56 : 84, 600, 'fg', { lh: 1.0 }),
        text('hero-tagline', C.hero.tagline, small ? 19 : 22, 400, 'mut', { lh: 1.45 }),
        row({ h: 44, gap: 10 },
          button('cta-demo', 'try the demo', { w: small ? 128 : 148, primary: true, onTap: () => navigate('demo') }),
          button('cta-benchmarks', 'benchmarks →', { w: small ? 132 : 148, onTap: () => { location.href = '/benchmarks'; } }),
          button('cta-github', 'github', { w: small ? 84 : 104, onTap: () => window.open(C.repo, '_blank', 'noopener') }),
          { grow: 1, h: 44 })),
      M.hero.node({ id: 'orbit', grow: 1, h: small ? 300 : 380, live: true }));

    const demo = col({ id: 'demo', gap: 24 },
      heading('02', 'demo', C.demo.title, C.demo.body),
      row({ stackBelow: 820, gap: 24, align: 'start' },
        M.limiter.node({ id: 'limiter', grow: 3, h: W < 820 ? 380 : 260, live: true }),
        col({ grow: 2, gap: 14 },
          ...C.demo.points.map((pt, i) => text('demo-pt-' + i, '→ ' + pt, 15, 400, 'fg', { lh: 1.5 })),
          row({ h: 40, gap: 12 }, button('morph', () => (S.limitMorph > 0.5 ? 'morph horizontal' : 'morph vertical'), { w: 170, h: 40, onTap: toggleMorph }), { grow: 1, h: 40 }))));

    const docs = M.docs.tag(col({ id: 'docs', gap: 24 },
      heading('03', 'docs', C.docs.title, C.docs.body),
      row({ stackBelow: 820, gap: 16, align: 'start' }, ...C.docs.code.slice(0, 2).map((c, i) => codeView('code-' + i, c.title, () => c.code, () => c.lang || 'js', { grow: 1 }))),
      row({ stackBelow: 820, gap: 16, align: 'start' }, ...C.docs.code.slice(2, 4).map((c, i) => codeView('code-' + (i + 2), c.title, () => c.code, () => c.lang || 'js', { grow: 1 })))));

    const sink = buildSink(W, small);

    // form card: 24px inner padding, 8px label→input, 20px between field groups
    const board = col({ id: 'board', gap: 24 },
      heading('05', 'board', C.board.title, C.board.body),
      row({ stackBelow: 820, gap: 24, align: 'start' },
        M.board.tag(col({ id: 'board-form', grow: 1, gap: 20, pad: small ? 20 : 24, draw: (r) => card(r) },
          col({ gap: 8 },
            text('lbl-name', 'NAME', 11, 500, 'mut', { mono: true, track: '0.12em' }),
            field('name', 'your name (optional)', 48)),
          col({ gap: 8 },
            text('lbl-msg', 'MESSAGE', 11, 500, 'mut', { mono: true, track: '0.12em' }),
            field('message', 'say something to the board…', 112, true)),
          row({ h: 44, gap: 12 },
            button('submit', 'post note', { w: 140, primary: true, onTap: submit }),
            { id: 'msg-count', grow: 1, h: 44, draw(r) { ctx.font = font(11, 500, true); ctx.textBaseline = 'middle'; ctx.textAlign = 'right'; ctx.fillStyle = P().mut; ctx.fillText(S.form.message.length + ' / 280', r.x + r.w, r.y + r.h / 2); ctx.textAlign = 'left'; } }),
          text('status', () => S.status || ' ', 13, 500, 'brand', { mono: true }))),
        col({ grow: 1, gap: 10 }, ...S.notes.slice(0, 6).map(noteCard))));

    const footer = row({ id: 'footer', stackBelow: 640, gap: 8, align: 'start' },
      text('foot-l', C.footer, 12, 500, 'mut', { mono: true }),
      { id: 'foot-r', grow: 1, h: 18, onTap: () => window.open(C.repo, '_blank', 'noopener'),
        draw(r) { ctx.font = font(12, 500, true); ctx.fillStyle = P().brand; ctx.textBaseline = 'top'; ctx.textAlign = small ? 'left' : 'right'; ctx.fillText('github.com/acoyfellow/cosmic ↗', small ? r.x : r.x + r.w, r.y + 2); ctx.textAlign = 'left'; } });

    const pad = small ? 18 : 28;
    return col({ gap: small ? 64 : 96, pad: [S.safe.t + 12, pad + S.safe.r, S.safe.b + 48, pad + S.safe.l] }, nav, hero, demo, docs, sink, board, buildEval(W, small), buildSlides(W, small), build3D(W, small), buildCost(W, small), buildLab(W, small), footer);
  }
  function relayout(W) {
    const cs = getComputedStyle(probe);
    S.safe = { t: parseFloat(cs.paddingTop) || 0, r: parseFloat(cs.paddingRight) || 0, b: parseFloat(cs.paddingBottom) || 0, l: parseFloat(cs.paddingLeft) || 0 };
    const maxW = 1200; const w = Math.min(W, maxW); const x = (W - w) / 2;
    RF.cache.clear(); PT.box.on = false; SL.box.on = false; E3.box.on = false; for (const id in CV) CV[id].on = false;
    S.layout = solveLayout(build(W), { x, y: 0, w });
    S.liveRects = [];
    for (const r of S.layout.rects) {
      const q = r.node.props || r.node;
      if (q.live) S.liveRects.push(r);
      // compiled hit regions carry their module metadata (id / role / label) from defineModule().tag()/node()
      if (r.node.onTap) r.region = { x: r.x, y: r.y, w: r.w, h: r.h, onTap: r.node.onTap, id: r.id, module: q.module || null, role: q.moduleRole || null, label: q.moduleLabel || null };
    }
    S.layoutW = W; S.dirty = false;
    spacer.style.height = Math.ceil(S.layout.height) + 'px';
    if (S.pendingNav) {
      const r = S.layout.byId[S.pendingNav];
      if (r) { window.scrollTo(0, Math.max(0, r.y - 16)); S.scrollY = window.scrollY; S.section = S.pendingNav; }
      if (performance.now() > S.pendingUntil) S.pendingNav = null;
    }
  }

  // ---------- render loop ----------
  // Cached leaves (node.cache) paint once into an offscreen tile keyed by (id, w, h, theme, version) and
  // composite with a single drawImage(); everything else draws live. node.pre() runs every frame for
  // geometry side effects (hit boxes) that must not depend on whether the tile was a hit.
  function drawNode(n, d, r, st) {
    if (n.pre) n.pre(r, st);
    const v = n.cache ? (typeof n.cache === 'function' ? n.cache() : 0) : false;
    if (v === false || S.tilesOff) { d(r, st); return; }
    TILES.draw(ctx, n.id || 'leaf', r, S.theme + (S.w < 640 ? '/s' : ''), v, st.dpr, (tc) => {
      const prev = ctx; ctx = tc; tc.translate(-r.x, -r.y);
      try { d(r, st); } finally { ctx = prev; }
    });
  }
  // damage tracking: the loop may sleep only when nothing visible can change on its own
  function idle(st) {
    if (S.sleepMode !== 'auto' || S.dirty || S.pendingNav || PERF.count < 30) return false;
    if (S.dragging || pan || pinch || cvDrag || PT.drag || PT.pinch || TOUCH.size || PT.touches.size || SL.hold || E3.drag) return false;
    if (performance.now() - S.lastScrollAt < 250) return false;
    const now = performance.now() / 1000;
    for (const id in CV) if (now - CV[id].copiedAt < 1.6) return false;
    if (now - COST.copiedAt < 1.6) return false;
    const top = S.scrollY - 8, bot = S.scrollY + st.h + 8;
    for (let i = 0; i < S.liveRects.length; i++) { const r = S.liveRects[i]; if (r.y + r.h > top && r.y < bot) return false; }
    return true;
  }
  const app = createCosmic(canvas, {
    onResize: () => { S.dirty = true; },
    idle, autoSleep: S.sleepMode === 'auto', settleFrames: 3,
    render(c, st, api) {
      const t0 = performance.now();
      ctx = c; S.pointer = st.pointer;
      S.scrollY = window.scrollY; S.viewW = st.w; S.viewH = st.h;
      if (S.dirty || S.layoutW !== st.w) relayout(st.w);
      E3.drew = false;
      // warm the WebGL2 engine (shaders + 50,000-instance buffers) one viewport before the 3D stage scrolls in
      if (!E3.eng) { const lr = S.layout.byId['e3-stage']; if (lr && lr.y - S.scrollY < st.h * 1.5 && lr.y + lr.h - S.scrollY > -st.h) e3Init(); }
      TILES.frame();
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
        if (d) drawNode(n, d, r, st);
        if (r.region) { r.region.y = r.y - S.scrollY; api.region(r.region); }
      }
      c.restore();
      // scroll progress hairline
      const max = Math.max(1, document.documentElement.scrollHeight - st.h);
      c.fillStyle = p.brand; c.fillRect(0, 0, st.w * clamp01(S.scrollY / max), 2);
      // section tracking
      let cur = 'start';
      for (const s of SECTIONS) { const r = S.layout.byId[s]; if (r && r.y <= S.scrollY + st.h * 0.35) cur = s; }
      if (cur !== S.section) { S.section = cur; syncMirror(); }
      // promoted native field follows the field's projected rect (scroll / relayout) via translate3d
      if (PROMO.active && S.fieldRects) PROMO.place(S.fieldRects[PROMO.active], S.scrollY);
      if (S.status && !S._statusTimer) { S._statusTimer = setTimeout(() => { S.status = ''; S._statusTimer = null; syncMirror(); }, 3000); }
      // tile-cache telemetry: fillText calls issued by cached cards this frame (0 when every tile hits) + saved
      const tf = TILES.stats.frame;
      PERF.tileAcc.h += tf.hits; PERF.tileAcc.m += tf.misses; PERF.tileText = tf.painted; PERF.tileSaved = tf.saved;
      const ms = performance.now() - t0;
      PERF.ms = PERF.ms ? PERF.ms * 0.9 + ms * 0.1 : ms;
      PERF.frames++; PERF.count++; PERF.win += st.dt;
      if (PERF.win >= 0.5) {
        PERF.fps = PERF.frames / PERF.win; PERF.frames = 0; PERF.win = 0;
        PERF.tilesWin = PERF.tileAcc; PERF.tileAcc = { h: 0, m: 0 };
        evalAudit();
        PERF.hud = hudText(st);
      }
      if (st.sleeping) { PERF.fps = 0; PERF.frames = 0; PERF.win = 0; evalAudit(); PERF.hud = hudText(st); }
      else if (PERF.hud.startsWith('IDLE')) PERF.hud = hudText(st);
      // live perf HUD: ACTIVE/IDLE · FPS · frame ms · visible nodes · tiles
      drawHUD(st, api);
      portalSync();
      e3Sync();
      selSync();
    },
  });
  APP = app;

  // limiter drag: pointer + non-passive touch so vertical drags don't scroll the page
  const inLimiter = (x, y) => { const g = S.limGeom; return g && x >= g.r.x && x <= g.r.x + g.r.w && y >= g.r.y && y <= g.r.y + g.r.h; };
  const local = (e) => { const b = canvas.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  canvas.addEventListener('touchstart', (e) => { const [x, y] = local(e.touches[0]); if (inLimiter(x, y)) e.preventDefault(); }, { passive: false });
  canvas.addEventListener('pointerdown', (e) => { const [x, y] = local(e); if (inLimiter(x, y)) { S.dragging = true; canvas.setPointerCapture(e.pointerId); setLimitFromPointer(x, y); } });
  canvas.addEventListener('pointermove', (e) => { if (S.dragging) { const [x, y] = local(e); setLimitFromPointer(x, y); } });
  canvas.addEventListener('pointerdown', (e) => { const [x, y] = local(e); if (inSlides(x, y)) { SL.hold = true; wake('slides'); } });
  const end = () => { S.dragging = false; SL.hold = false; };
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
  // any pan, pinch or wheel on the canvas demotes a promoted native field back to canvas
  canvas.addEventListener('touchmove', (e) => demoteField(e.touches.length > 1 ? 'pinch' : 'pan'), { passive: true });
  canvas.addEventListener('wheel', (e) => demoteField(e.ctrlKey || e.metaKey ? 'pinch' : 'wheel'), { passive: true });
  canvas.addEventListener('pointermove', (e) => { if (pan || pinch || S.dragging || (PT.drag && PT.drag.moved > 4)) demoteField('pan'); });
  canvas.addEventListener('wheel', (e) => {
    const [x, y] = local(e); if (!inField(x, y) || !(e.ctrlKey || e.metaKey)) return;
    e.preventDefault(); zoomAt(x, y, CAM.zoom * Math.exp(-e.deltaY * 0.005));
  }, { passive: false });
  canvas.addEventListener('dblclick', (e) => { const [x, y] = local(e); if (inField(x, y)) resetCam(); });
  // EVAL gestures: code views scroll inside themselves (wheel / drag) without moving the page;
  // the portal stage pans (drag), pinch-zooms (two fingers / ctrl+wheel) and fits (double-click).
  let cvDrag = null;
  canvas.addEventListener('wheel', (e) => {
    if (e.ctrlKey || e.metaKey) return;
    const [x, y] = local(e); const cv = cvAt(x, y); if (!cv) return;
    let dx = e.deltaX, dy = e.deltaY;
    if (e.deltaMode === 1) { dx *= 20; dy *= 20; }
    if (e.shiftKey && !dx) { dx = dy; dy = 0; }
    const vertical = Math.abs(dy) >= Math.abs(dx);
    if (vertical ? cv.maxY <= 0 : cv.maxX <= 0) return;
    e.preventDefault();
    cv.sy = Math.max(0, Math.min(cv.maxY, cv.sy + dy)); cv.sx = Math.max(0, Math.min(cv.maxX, cv.sx + dx));
  }, { passive: false });
  canvas.addEventListener('touchstart', (e) => { const [x, y] = local(e.touches[0]); const cv = cvAt(x, y); if (cv && cv.maxY > 0) e.preventDefault(); }, { passive: false });
  canvas.addEventListener('pointerdown', (e) => {
    const [x, y] = local(e); const cv = cvAt(x, y);
    for (const id in CV) CV[id].moved = false;
    if (!cv || (cv.maxY <= 0 && cv.maxX <= 0)) return;
    cvDrag = { cv, x, y, sx: cv.sx, sy: cv.sy };
    if (e.pointerType !== 'touch' || cv.maxY > 0) { try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ } }
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!cvDrag) return;
    const [x, y] = local(e); const cv = cvDrag.cv, dx = x - cvDrag.x, dy = y - cvDrag.y;
    if (Math.abs(dx) + Math.abs(dy) > 4) cv.moved = true;
    cv.sx = Math.max(0, Math.min(cv.maxX, cvDrag.sx - dx)); cv.sy = Math.max(0, Math.min(cv.maxY, cvDrag.sy - dy));
  });
  const endCv = () => { cvDrag = null; };
  canvas.addEventListener('pointerup', endCv); canvas.addEventListener('pointercancel', endCv);

  const inStage = (x, y) => { const b = PT.box, py = y + S.scrollY; return b.on && x >= b.x && x <= b.x + b.w && py >= b.y && py <= b.y + b.h; };
  function ptPinchStart() {
    const it = PT.touches.values(); const a = it.next().value, b = it.next().value;
    PT.pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, z: PT.zoom, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 };
  }
  function ptPan(dx, dy) { PT.px -= dx / PT.s; PT.py -= dy / PT.s; PT.ox += dx; PT.oy += dy; PT.lastMove = performance.now(); }
  canvas.addEventListener('pointerdown', (e) => {
    const [x, y] = local(e); if (!inStage(x, y)) { PT.drag = null; return; }
    if (e.pointerType === 'touch') { PT.touches.set(e.pointerId, { x, y }); if (PT.touches.size === 2) { PT.drag = null; ptPinchStart(); } else PT.drag = { x, y, moved: 0, touch: true }; }
    else { PT.drag = { x, y, moved: 0, touch: false }; try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ } }
  });
  canvas.addEventListener('pointermove', (e) => {
    const [x, y] = local(e);
    const tp = PT.touches.get(e.pointerId); if (tp) { tp.x = x; tp.y = y; }
    if (PT.pinch && PT.touches.size >= 2) {
      const it = PT.touches.values(); const a = it.next().value, b = it.next().value;
      const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      ptPan(mx - PT.pinch.mx, my - PT.pinch.my); PT.pinch.mx = mx; PT.pinch.my = my;
      ptZoomAt(mx, my, PT.pinch.z * (Math.hypot(a.x - b.x, a.y - b.y) / PT.pinch.d));
      return;
    }
    if (!PT.drag) return;
    const dx = x - PT.drag.x, dy = PT.drag.touch ? 0 : y - PT.drag.y; // one finger pans horizontally; the page keeps vertical scroll
    PT.drag.moved += Math.abs(dx) + Math.abs(dy); PT.drag.x = x; PT.drag.y = y;
    if (PT.drag.moved > 2) ptPan(dx, dy);
  });
  const endPt = (e) => { PT.touches.delete(e.pointerId); if (PT.touches.size < 2) PT.pinch = null; PT.drag = null; };
  canvas.addEventListener('pointerup', endPt); canvas.addEventListener('pointercancel', endPt);
  canvas.addEventListener('touchstart', (e) => { if (e.touches.length >= 2) { const [x, y] = local(e.touches[0]); if (inStage(x, y)) e.preventDefault(); } }, { passive: false });
  canvas.addEventListener('touchmove', (e) => { if (PT.pinch) e.preventDefault(); }, { passive: false });
  canvas.addEventListener('wheel', (e) => {
    const [x, y] = local(e); if (!inStage(x, y) || !(e.ctrlKey || e.metaKey)) return;
    e.preventDefault(); ptZoomAt(x, y, PT.zoom * Math.exp(-e.deltaY * 0.005));
  }, { passive: false });
  canvas.addEventListener('dblclick', (e) => { const [x, y] = local(e); if (inStage(x, y)) { PT.zoom = 1; PT.px = 0; PT.py = 0; PT.lastMove = performance.now(); } });
  // /#eval (where the old /eval route 301s) opens directly on the EVAL section; re-pinned across font-load relayouts
  // until the user takes over. Any /#<section> deep link works the same way; same-page #<section> links via hashchange.
  const hashSection = () => { let h = ''; try { h = decodeURIComponent(location.hash.slice(1)); } catch (e) { /* malformed */ } const ALIAS = { hero: 'start', 'showcase-bench': 'slides', 'showcase-kit': 'sink', 'showcase-3d': '3d' }; const id = ALIAS[h] || h; return SECTIONS.includes(id) ? id : null; };
  S.pendingNav = hashSection();
  addEventListener('hashchange', () => { const id = hashSection(); if (id) { S.pendingNav = null; navigate(id); } });
  S.pendingUntil = performance.now() + 2500;
  ['wheel', 'touchstart', 'keydown', 'pointerdown'].forEach((ev) => addEventListener(ev, () => { S.pendingNav = null; }, { passive: true, capture: true }));
  syntaxBench();
  reflowSweep();
  glInit();
  evalAudit();
  addEventListener('keydown', (e) => {
    if (document.activeElement && /INPUT|TEXTAREA|BUTTON/.test(document.activeElement.tagName)) return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') { if (S.section === 'demo') { setLimit(S.limit + 5); e.preventDefault(); } }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') { if (S.section === 'demo') { setLimit(S.limit - 5); e.preventDefault(); } }
    if (S.section === 'sink' && e.key >= '1' && e.key <= '4') setSinkMode(SINK_MODES[Number(e.key) - 1]);
    if (S.section === 'sink' && e.key === '0') resetCam();
    if (S.section === 'slides' && e.key >= '1' && e.key <= '3') slideGo(Number(e.key) - 1);
    if (S.section === '3d' && e.key >= '1' && e.key <= '6') e3Mode(E3_MODES[Number(e.key) - 1]);
    if (S.section === '3d' && (e.key === 'o' || e.key === 'O')) e3Orbit();
  });
  if (document.fonts) {
    Promise.all([document.fonts.load(font(84, 600)), document.fonts.load(font(13, 400, true))]).catch(() => {}).then(() => document.fonts.ready).then(() => { TILES.invalidate(); S.dirty = true; wake('fonts'); });
    // webfont CSS is non-render-blocking (media=print -> all on load): re-measure whenever faces arrive
    if (document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', () => { TILES.invalidate(); RF.cache.clear(); S.dirty = true; wake('fonts'); });
  }
  setTheme(S.theme);
  syncMirror();

  // ---------- agent surfaces (tools compiled from the same defineModule() specs as the canvas + ARIA) ----------
  const api = {
    version: C.version,
    get state() { return { section: S.section, theme: S.theme, limit: S.limit, orientation: (S.limitForce != null ? S.limitForce : S.limitMorph >= 0 ? S.limitMorph : (S.w < 860 ? 1 : 0)) > 0.5 ? 'vertical' : 'horizontal', form: { ...S.form }, focus: PROMO.active, notes: S.notes.slice(), sink: { mode: eng.mode, nodes: SINK_N, settled: eng.settled, zoom: CAM.zoom }, sleep: { mode: S.sleepMode, sleeping: app.state.sleeping } }; },
    get perf() {
      const st = app.state, ts = TILES.stats;
      return {
        mode: st.sleeping ? 'IDLE' : 'ACTIVE', sleeping: st.sleeping, autoSleep: st.autoSleep, sleepMode: S.sleepMode,
        fps: st.sleeping ? 0 : PERF.fps, frameMs: PERF.ms, stepMs: PERF.step, visible: PERF.vis, total: SINK_N,
        frames: st.frames, sleeps: st.sleeps, wakes: st.wakes, wakeReason: st.wakeReason, hud: PERF.hud,
        tiles: { size: TILES.size, hits: ts.hits, misses: ts.misses, hitRate: TILES.hitRate(), savedFillText: ts.saved, paintedFillText: ts.painted, cachedFillTextLastFrame: PERF.tileText, savedFillTextLastFrame: PERF.tileSaved },
        promotion: { active: PROMO.active, promotions: PROMO.state.promotions, demotions: PROMO.state.demotions, last: PROMO.state.last, transform: PROMO.state.transform },
      };
    },
    sinkLayout: setSinkMode, resetCamera: resetCam, engine: eng,
    get slides() { return { movement: C.slides.movements[SL.i], index: SL.i, movements: C.slides.movements.slice(), period: SL.period, boost: Math.max(SL.hold ? 1 : 0, SL.boost), frames: SL.frames, shards: { ...SL_N }, rect: SL.box.on ? { ...SL.box } : null }; },
    slideGo,
    get e3d() { return e3Stats(); }, e3dMode: e3Mode, e3dOrbit: e3Orbit,
    get eval() { return evalReport(); },
    get cost() { return costReport(); }, copyMcpUrl: copyMcp,
    get race() { return raceState(); }, raceReplay, raceSpeed,
    evalLang: setLang, copyText,
    get selection() { const sl = getSelection(); return { live: !!SEL.live, blocks: SEL.blocks, builds: SEL.builds, copies: SEL.copies, reflowHold: !!RF.hold, text: sl && SEL.layer && sl.rangeCount && SEL.layer.contains(sl.anchorNode) ? sl.toString() : '' }; },
    layout: () => (S.layout ? S.layout.rects.filter((r) => r.id).map((r) => { const q = r.node.props || r.node; return { id: r.id, x: r.x, y: r.y, w: r.w, h: r.h, dir: r.dir, module: q.module || null }; }) : []),
    navigate, setLimit, setTheme, postNote, toggleMorph, setSleep,
    fill(key, value) { if (!(key in S.form)) return false; S.form[key] = String(value); if (PROMO.active === key) PROMO_EL[key].value = S.form[key]; syncMirror(); return true; },
    submit() { submit(); return api.state.notes[0] || null; },
    // one entry point for every module action: tool name ("cosmic_set_limit") or "<module>.<action>"
    act,
    get tools() { return SCENE.tools.map((t) => ({ name: t.name, description: t.description, inputSchema: t.inputSchema, module: t.module, action: t.action })); },
    get modules() { return SCENE.modules.map((m) => ({ id: m.id, role: m.role, label: m.label, actions: m.actions.map((a) => ({ name: a.name, key: a.key, tool: a.tool, read: a.read })) })); },
    hit: (x, y) => { const g = app.hit(x, y); return g ? { id: g.id || null, module: g.module || null, role: g.role || null } : null; },
    focusField, demote: (why) => demoteField(why || 'api'),
    wake: (why) => app.wake(why || 'api'), tiles: TILES,
    lib: { row, col, solveLayout, drawTextWrap, parseInline, layoutRich, drawRich, createCosmic, defineModule, compileScene, ariaHTML, ariaMount, ariaSync, createTileCache, projectRect, createPromoter, tokenize, drawCode, syntaxTheme, createSink, sinkLayout, sinkStep, sinkDraw, sinkGuides },
    app,
  };
  // every imperative entry point wakes a sleeping render loop first
  for (const k of Object.keys(api)) {
    const d = Object.getOwnPropertyDescriptor(api, k);
    if (d && typeof d.value === 'function' && k !== 'wake' && k !== 'hit' && k !== 'layout') { const f = d.value; api[k] = function () { app.wake('api'); return f.apply(this, arguments); }; }
  }
  window.__cosmic = api;
  const mc = navigator.modelContext;
  const webmcp = () => SCENE.tools.map((t) => ({
    name: t.name, description: t.description, inputSchema: t.inputSchema,
    async execute(args) { const out = await act(t.name, args || {}); return { content: [{ type: 'text', text: JSON.stringify(out) }] }; },
  }));
  if (mc && typeof mc.provideContext !== 'function' && typeof mc.registerTool === 'function') {
    for (const t of webmcp()) { try { mc.registerTool(t); } catch (e) { /* duplicate / unavailable */ } }
  }
  if (mc && typeof mc.provideContext === 'function') {
    try {
      mc.provideContext({
        tools: SCENE.tools.map((t) => ({
          name: t.name, description: t.description, inputSchema: t.inputSchema,
          async execute(args) { const out = await act(t.name, args || {}); return { content: [{ type: 'text', text: JSON.stringify(out) }] }; },
        })),
      });
    } catch (e) { /* WebMCP unavailable */ }
  }
  if ('serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
}
