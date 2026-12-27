// The desktop behind cosm://os. Windows sit on a 1200 by 680 grid that scales to whatever space the tab gives it.
export function desk() {
  const GRID = [1200, 680], MIN = [190, 120], clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  // Grid units to whole CSS pixels, never outside the desktop.
  function place(p, W, H) {
    const w = clamp(Math.round((p.w * W) / GRID[0]), Math.min(MIN[0], W), W), h = clamp(Math.round((p.h * H) / GRID[1]), Math.min(MIN[1], H), H);
    return { x: clamp(Math.round((p.x * W) / GRID[0]), 0, W - w), y: clamp(Math.round((p.y * H) / GRID[1]), 0, H - h), w, h };
  }
  function tile(count) {
    const cols = Math.ceil(Math.sqrt(count)), rows = Math.ceil(count / cols), gap = 12, out = [];
    for (let i = 0; i < count; i++) {
      const r = Math.floor(i / cols), across = r === rows - 1 ? count - r * cols : cols, w = (GRID[0] - gap * (across + 1)) / across, h = (GRID[1] - gap * (rows + 1)) / rows;
      out.push({ x: gap + (i % cols) * (w + gap), y: gap + r * (h + gap), w, h });
    }
    return out;
  }

  // Runs one desktop. Anything a person moves is kept in state by #id, so page edits leave it where it is.
  function run(root, area, dock, state, say) {
    const wins = () => [...area.children], id = (e) => e._node.id;
    const spot = (e) => { const [, x, y, w, h] = e._node.args; return { x: +x, y: +y, w: +w, h: +h, z: 0, shut: false, ...state().get(id(e)) }; };
    const keep = (e, part) => state().set(id(e), { ...state().get(id(e)), ...part });
    const stacked = () => root.classList.contains('stack');
    let shown = '';

    function front(e) {
      const top = Math.max(...wins().map((o) => spot(o).z));
      if (spot(e).z < top || !top) keep(e, { z: top + 1 });
      lay();
    }
    function lay() {
      if (!root.clientWidth) return;
      root.classList.toggle('stack', root.clientWidth < 620);
      const W = area.clientWidth, H = area.clientHeight, all = wins(), top = Math.max(...all.map((e) => (spot(e).shut ? -1 : spot(e).z)));
      for (const e of all) {
        const p = spot(e), s = e.style;
        e.hidden = p.shut;
        e.classList.toggle('front', p.z === top && top > 0);
        if (stacked()) { s.left = s.top = s.width = s.height = s.zIndex = ''; continue; }
        const b = place(p, W, H);
        s.left = b.x + 'px'; s.top = b.y + 'px'; s.width = b.w + 'px'; s.height = b.h + 'px'; s.zIndex = p.z;
      }
      const now = all.map((e) => id(e) + e._node.args[0] + spot(e).shut).join('\n');
      if (now === shown) return;
      shown = now;
      const make = (text, act, on) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = text; b.onclick = act; if (on !== undefined) b.setAttribute('aria-pressed', on); return b; };
      dock.replaceChildren(...all.map((e) => make(e._node.args[0], () => { keep(e, { shut: false }); front(e); if (stacked()) e.scrollIntoView({ block: 'nearest' }); say('open #' + id(e)); }, !spot(e).shut)),
        make('Tile', () => { const open = wins().filter((e) => !spot(e).shut), to = tile(open.length); open.forEach((e, i) => keep(e, to[i])); lay(); say('tile'); }),
        make('Reset', () => { for (const e of wins()) state().delete(id(e)); lay(); say('reset windows'); }));
    }

    // Move with the title bar, resize with the corner, or use arrow keys (Shift resizes).
    function shift(e, from, dx, dy, size) {
      if (size) keep(e, { w: clamp(from.w + dx, 180, GRID[0] - from.x), h: clamp(from.h + dy, 120, GRID[1] - from.y) });
      else keep(e, { x: clamp(from.x + dx, 0, GRID[0] - from.w), y: clamp(from.y + dy, 0, GRID[1] - from.h) });
      lay();
    }
    function wire(e, grab, corner, shut) {
      for (const [el, size] of [[grab, false], [corner, true]]) {
        let from = null;
        el.addEventListener('pointerdown', (ev) => { if (stacked() || ev.button) return; from = { ...spot(e), px: ev.clientX, py: ev.clientY }; el.setPointerCapture(ev.pointerId); });
        el.addEventListener('pointermove', (ev) => { if (from) shift(e, from, ((ev.clientX - from.px) * GRID[0]) / area.clientWidth, ((ev.clientY - from.py) * GRID[1]) / area.clientHeight, size); });
        for (const t of ['pointerup', 'pointercancel']) el.addEventListener(t, () => { if (from) say((size ? 'resize #' : 'move #') + id(e)); from = null; });
      }
      grab.addEventListener('keydown', (ev) => {
        const d = { ArrowLeft: [-20, 0], ArrowRight: [20, 0], ArrowUp: [0, -20], ArrowDown: [0, 20] }[ev.key];
        if (!d || ev.altKey || stacked()) return;
        ev.preventDefault();
        shift(e, spot(e), d[0], d[1], ev.shiftKey);
        say((ev.shiftKey ? 'resize #' : 'move #') + id(e));
      });
      e.addEventListener('pointerdown', () => { if (!stacked()) front(e); }, true);
      shut.onclick = () => { keep(e, { shut: true }); lay(); say('close #' + id(e)); };
    }
    const eye = new ResizeObserver(lay);
    eye.observe(root);
    return { changed: lay, wire, dispose() { eye.disconnect(); } };
  }
  return { place, tile, run, GRID };
}

export const DESK_CSS = `
#cb-app .desk{display:flex;flex-direction:column;flex:1;min-width:0;min-height:460px;background:var(--deep)}
#cb-app .area{position:relative;isolation:isolate;flex:1;min-height:0}
#cb-app .win{position:absolute;display:flex;flex-direction:column;min-width:0;background:var(--bg);border:1px solid var(--line);border-radius:8px;overflow:hidden;box-shadow:0 8px 24px #0007}
#cb-app .win.front{border-color:var(--edge)}
#cb-app .cap{display:flex;flex:none;height:36px;background:var(--up)}
#cb-app .grab{flex:1;min-width:0;padding:0 12px;text-align:left;font-size:13px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;cursor:move;touch-action:none}
#cb-app .cap :focus-visible{outline-offset:-2px}
#cb-app .body{display:flex;flex-direction:column;gap:14px;flex:1;min-height:0;overflow:auto;padding:16px}
#cb-app .body>*{flex-shrink:0}
#cb-app .body>.btn,#cb-app .body>.tgl{align-self:flex-start}
#cb-app .win h2.title{font-size:18px}
#cb-app .win .s3d{display:flex;flex-direction:column;flex:1 1 0;min-height:140px}
#cb-app .win .stage{flex:1;height:auto;min-height:0}
#cb-app .corner{position:absolute;right:0;bottom:0;width:18px;height:18px;cursor:nwse-resize;touch-action:none;background:linear-gradient(135deg,#0000 55%,var(--edge) 55%,var(--edge) 63%,#0000 63%,#0000 75%,var(--edge) 75%,var(--edge) 83%,#0000 83%)}
#cb-app .dock{display:flex;flex-wrap:wrap;flex:none;gap:4px;padding:6px 8px;border-top:1px solid var(--line);background:var(--up)}
#cb-app .dock button{min-height:32px;padding:0 12px;border-radius:6px;color:var(--mut)}
#cb-app .dock button:hover{color:var(--fg)}
#cb-app .dock button[aria-pressed=true]{color:var(--fg);box-shadow:inset 0 -2px var(--org)}
#cb-app .view:has(.desk){padding:0}
#cb-app .view:has(.desk)>.col{max-width:none;height:100%}
#cb-app .view:has(.stack)>.col{height:auto}
#cb-app .stack{background:none;padding:12px}
#cb-app .stack .area{display:grid;gap:12px}
#cb-app .stack .win{position:relative}
#cb-app .stack .grab{cursor:default;touch-action:auto}
#cb-app .stack .corner{display:none}
#cb-app .stack .cap{height:40px}
#cb-app .stack .stage{flex:none;height:240px}
#cb-app .stack .s3d{flex:none}
#cb-app .stack .dock{position:sticky;bottom:0;margin:12px -12px -12px}
#cb-app .stack .dock button{min-height:40px}
#cb-app .page{display:grid;gap:8px}
#cb-app .slide{display:grid;grid-template-columns:auto auto;justify-content:space-between;gap:2px 12px;flex:1 1 150px;min-width:0;max-width:280px}
#cb-app .body>.slide,#cb-app .col>.slide{flex:none;width:100%}
#cb-app .slide b{font-weight:500;font-variant-numeric:tabular-nums}
#cb-app .slide input{grid-column:1/3;width:100%;height:28px;margin:0;accent-color:var(--org)}
#cb-app #oslive{margin-top:24px;height:640px;border:1px solid var(--line);border-radius:6px;overflow:hidden}
#cb-app #oslive>.col{height:100%}
@media(max-width:900px){#cb-app .slide input{height:36px}#cb-app #oslive{display:none}}`;
