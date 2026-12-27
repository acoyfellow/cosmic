// Both modes. The presentation and the browser share one set of pages, so an edit in either shows in both.
export function app(C, scene, desk, boot) {
  const $ = (id) => document.getElementById(id);
  const make = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  const button = (cls, text, act) => { const b = make('button', cls, text); b.type = 'button'; b.onclick = act; return b; };
  const fmt = (n) => n.toLocaleString('en-US');
  const HOME = 'cosm://home', CHECKIN = 'cosm://checkin', OS = 'cosm://os', NAMES = boot.sites.map((s) => 'cosm://' + s.name);
  const FORMATS = ['COSM', 'HTML', 'React'];
  const wires = new Map(), edits = new Map(), zips = new Map(), tabs = [];
  const D = desk(), guests = new Set(); // guests: pages shown outside a tab, in the presentation or inside another page
  let active = null, serial = 0, pane = 'source', mode = 'present', guide = null, demo = null;

  const say = (text) => { $('event').textContent = text; };
  // Real o200k counts for the pages as shipped. An edited page is scaled from its own count, a new page from the total.
  function tokens(url, format, bytes) {
    const [was, count] = boot.tokens[url.slice(7)]?.[format] ?? Object.values(boot.tokens).reduce((a, t) => [a[0] + t[format][0], a[1] + t[format][1]], [0, 0]);
    return Math.round((bytes * count) / was);
  }

  async function gzip(s) {
    if (!zips.has(s)) {
      if (zips.size > 200) zips.clear();
      zips.set(s, new Response(new Blob([s]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer().then((b) => b.byteLength));
    }
    return zips.get(s);
  }

  // Page text comes from the Worker. A sandboxed frame has no origin to fetch from, so it uses the copy sent with the shell.
  async function wire(url, fresh) {
    const name = url.slice(7);
    if (wires.has(url) && !fresh) return wires.get(url);
    if (!NAMES.includes(url)) return null;
    const src = window.origin === 'null' ? boot.pages[name] : await fetch('/browser/cosm/' + name, { cache: 'no-store' }).then((r) => { if (!r.ok) throw Error('The Worker answered ' + r.status + '.'); return r.text(); });
    wires.set(url, src);
    return src;
  }
  const source = async (url) => (edits.has(url) ? edits.get(url) : wire(url));

  // ---- drawing: one element per node, matched by #id so edits keep state ----

  const find = (n, id) => { if (n.id === id) return n; for (const k of n.kids) { const f = find(k, id); if (f) return f; } return null; };
  const flag = (tab, id) => { if (tab.state.has(id)) return tab.state.get(id) === true || tab.state.get(id) === 'pressed'; const n = tab.page && find(tab.page.root, id); return !!n && n.tag === 'tgl' && n.args[1] === 'on'; };

  // What a control is set to, by #id: the person's answer, or the page's default.
  const read = (tab, id) => { if (tab.state.has(id)) return tab.state.get(id); const n = tab.page && find(tab.page.root, id); return !n ? undefined : n.tag === 'tgl' ? n.args[1] === 'on' : n.tag === 'sld' ? +n.args[2] : n.first ? n.args[1] : undefined; };
  // Elements of this page only, not of pages nested in it.
  const mine = (tab, what) => [...tab.view.querySelectorAll(what)].filter((e) => e.closest('[data-view]') === tab.view);

  // Something on a page was used: show or hide its "when" lines, tell live nodes, move the guide on.
  function touched(tab, text) {
    for (const w of mine(tab, '[data-when]')) w.hidden = !flag(tab, w.dataset.when);
    for (const w of mine(tab, '[data-live]')) w._live.changed();
    if (text) say(text);
    if (pane === 'state') inspect();
    follow();
  }

  const BUILD = {
    col: () => make('div', 'col'), row: () => make('div', 'row'), div: () => make('hr'),
    h: () => make('h2'), t: () => make('p'), badge: () => make('span', 'badge'),
    m: () => { const e = make('div', 'm'); e.append(make('span'), make('b')); return e; },
    when: () => { const e = make('p', 'when'); e.setAttribute('role', 'status'); return e; },
    tgl: (tab) => {
      const e = button('tgl', undefined, () => {
        const on = e.getAttribute('aria-checked') !== 'true';
        tab.state.set(e._node.id, on);
        e.setAttribute('aria-checked', on);
        touched(tab, 'toggle #' + e._node.id + (on ? ' on' : ' off'));
      });
      e.setAttribute('role', 'switch');
      e.append(make('i'), make('span'));
      return e;
    },
    btn: (tab) => {
      const e = button('btn', undefined, () => {
        if (e._node.args[1] === 'primary') {
          const empty = mine(tab, '[data-need]').filter((f) => !f.children[1].value.trim());
          for (const f of empty) { f.children[2].hidden = false; f.children[1].setAttribute('aria-invalid', true); }
          if (empty.length) { empty[0].children[1].focus(); return; }
        }
        for (const s of e.parentElement.children) if (s._node.tag === 'btn') { tab.state.delete(s._node.id); s.setAttribute('aria-pressed', s === e); }
        tab.state.set(e._node.id, 'pressed');
        touched(tab, 'press #' + e._node.id);
      });
      return e;
    },
    field: (tab) => {
      const e = make('label', 'field'), i = make('input'), oops = make('em', '', 'Please fill this in.');
      i.type = 'text';
      i.autocomplete = 'off';
      oops.hidden = true;
      i.oninput = () => { tab.state.set(e._node.id, i.value); oops.hidden = true; i.removeAttribute('aria-invalid'); touched(tab, 'type #' + e._node.id); };
      e.append(make('span'), i, oops);
      return e;
    },
    pick: () => { const e = make('fieldset', 'pick'); e.append(make('legend'), make('div')); return e; },
    link: (tab) => {
      const e = make('a', 'link'), to = () => e._node.args[0];
      e.append(make('strong'), make('span'), make('code'));
      e.onclick = (ev) => { ev.preventDefault(); if (tab.demo) reveal(to()); else if (ev.metaKey || ev.ctrlKey) add(to(), true); else go(to(), tab); };
      e.onauxclick = (ev) => { if (ev.button === 1) { ev.preventDefault(); add(to(), true); } };
      return e;
    },
    sld: (tab) => {
      const e = make('label', 'slide'), i = make('input');
      i.type = 'range';
      i.step = 'any';
      i.oninput = () => { tab.state.set(e._node.id, +i.value); e.children[1].textContent = +(+i.value).toFixed(2); touched(tab, 'slide #' + e._node.id + ' ' + e.children[1].textContent); };
      e.append(make('span'), make('b'), i);
      return e;
    },
    desk: (tab) => {
      const e = make('section', 'desk'), dock = make('div', 'dock');
      e._slot = make('div', 'area');
      dock.setAttribute('role', 'toolbar');
      dock.setAttribute('aria-label', 'Windows');
      e.append(e._slot, dock);
      e.dataset.live = '';
      e._live = D.run(e, e._slot, dock, () => tab.state, (text) => { say(text); if (pane === 'state') inspect(); });
      return e;
    },
    win: (tab, up) => {
      const e = make('section', 'win'), cap = make('div', 'cap'), grab = button('grab'), shut = button('shut'), corner = make('i', 'corner');
      e._slot = make('div', 'body');
      shut.append(cross());
      cap.append(grab, shut);
      e.append(cap, e._slot, corner);
      up.parentElement._live.wire(e, grab, corner, shut);
      return e;
    },
    page: (tab) => {
      const e = make('section', 'page'), view = make('div', 'inner');
      const sub = { key: 'p' + ++serial, demo: true, url: '', state: new Map(), view, depth: (tab.depth || 0) + 1 };
      view.dataset.view = '';
      e._sub = sub;
      e.append(view, button('open', 'Open in its own tab', () => reveal(sub.url)));
      guests.add(sub);
      e.dataset.live = '';
      e._live = { changed() {}, dispose() { sub.dead = true; guests.delete(sub); } };
      return e;
    },
    s3d: (tab) => solid((id) => read(tab, id)),
    bench: () => { const e = make('div', 'bench'); e.dataset.live = ''; e._live = race(e); return e; },
  };

  const cross = () => { const s = make('span'); s.innerHTML = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M3 3l6 6M9 3l-6 6"/></svg>'; return s.firstChild; };

  // A page inside a page. It has its own answers, and follows edits like any tab.
  async function nest(sub, url) {
    sub.url = url;
    if (sub.depth > 2) { sub.view.replaceChildren(make('p', '', 'Pages nest two deep. Open this one in its own tab.')); return; }
    try { await wire(url); } catch (e) { if (!sub.dead) diagnose(sub, null, { title: 'This page did not load', message: e.message }); return; }
    if (!sub.dead && sub.url === url) mount(sub, edits.get(url) ?? wires.get(url) ?? null);
  }

  function solid(get) {
    const e = make('figure', 's3d'), box = make('div', 'stage'), c = make('canvas'), note = make('figcaption');
    c.tabIndex = 0;
    c.setAttribute('role', 'img');
    c.setAttribute('aria-label', '3D Studio viewport');
    box.append(c);
    e.append(box, note);
    e.dataset.live = '';
    e._live = scene(c, note, get);
    return e;
  }

  function choices(e, n, tab) {
    e.children[1].replaceChildren(...n.args.slice(1).map((v) => {
      const l = make('label'), i = make('input');
      i.type = 'radio';
      i.name = 'n' + tab.key + '-' + n.id;
      i.value = v;
      i.onchange = () => { tab.state.set(e._node.id, v); touched(tab, 'pick #' + e._node.id); };
      l.append(i, make('span', '', v));
      return l;
    }));
  }

  function fill(e, n, tab, first) {
    e._node = n;
    const held = n.id && tab.state.get(n.id), on = n.tag === 'tgl' ? flag(tab, n.id) : n.tag === 'when' && flag(tab, n.args[0]);
    const sig = n.args.join('\n') + '\n' + first + on + held + n.first;
    if (e._sig === sig) return;
    e._sig = sig;
    const [a, b, c] = n.args, put = (el, s) => { if (el.textContent !== s) el.textContent = s; };
    if (n.id) e.dataset.id = n.id;
    if (n.tag === 'h') { put(e, a); e.className = first ? 'title' : ''; }
    if (n.tag === 't') put(e, a);
    if (n.tag === 'when') { put(e, b); e.dataset.when = a; e.hidden = !on; }
    if (n.tag === 'badge') { put(e, a); e.className = 'badge ' + (b || ''); }
    if (n.tag === 'm') { put(e.children[0], a); put(e.children[1], b); }
    if (n.tag === 'tgl') { put(e.children[1], a); e.setAttribute('aria-checked', on); }
    if (n.tag === 'btn') { put(e, a); e.className = 'btn ' + (b || 'secondary'); e.setAttribute('aria-pressed', held === 'pressed'); }
    if (n.tag === 'link') { e.href = '#' + a; put(e.children[0], b); put(e.children[1], c || ''); put(e.children[2], a); }
    if (n.tag === 'sld') {
      const [lo, hi] = b.split('..'), i = e.children[2], v = Math.max(+lo, Math.min(+hi, read(tab, n.id)));
      put(e.children[0], a);
      put(e.children[1], String(+v.toFixed(2)));
      i.min = lo;
      i.max = hi;
      if (+i.value !== v) i.value = v;
    }
    if (n.tag === 'win') { put(e.firstChild.firstChild, a); e.setAttribute('aria-label', a); e.firstChild.lastChild.setAttribute('aria-label', 'Close window ' + a); }
    if (n.tag === 'page' && e._sub.url !== a) {
      if (e._sub.url || !(held instanceof Map)) tab.state.set(n.id, new Map());
      e._sub.state = tab.state.get(n.id);
      nest(e._sub, a);
    }
    if (n.tag === 'field') {
      const i = e.children[1];
      put(e.children[0], a);
      i.placeholder = b;
      i.required = !!c;
      if (c) e.dataset.need = ''; else delete e.dataset.need;
      if (i.value !== (held || '')) i.value = held || '';
    }
    if (n.tag === 'pick') {
      put(e.children[0], a);
      const set = n.args.slice(1).join('\n');
      if (e._set !== set) { e._set = set; choices(e, n, tab); }
      for (const i of e.querySelectorAll('input')) i.checked = i.value === (held ?? (n.first ? b : undefined));
    }
  }

  function drop(e) {
    if (e._live) e._live.dispose();
    for (const w of e.querySelectorAll('[data-live]')) w._live.dispose();
    e.remove();
  }

  function patch(parent, nodes, tab, mark) {
    const old = new Map(), seen = {};
    for (let e = parent.firstElementChild; e; e = e.nextElementSibling) old.set(e._key, e);
    let at = parent.firstElementChild;
    for (const n of nodes) {
      const key = n.tag + (n.id ? '#' + n.id : ':' + (seen[n.tag] = (seen[n.tag] || 0) + 1));
      let e = old.get(key);
      if (e) old.delete(key); else { e = BUILD[n.tag](tab, parent); e._key = key; }
      if (e === at) at = at.nextElementSibling; else parent.insertBefore(e, at);
      const first = n.tag === 'h' && !mark.h;
      if (first) mark.h = true;
      fill(e, n, tab, first);
      if (n.kids.length || e._slot || n.tag === 'col' || n.tag === 'row') patch(e._slot || e, n.kids, tab, mark);
    }
    for (const e of old.values()) drop(e);
  }

  function wipe(tab) { for (const e of [...tab.view.children]) drop(e); }

  function diagnose(tab, src, err) {
    wipe(tab);
    const box = make('section', 'stop'), lines = (src || '').split('\n');
    box._key = 'stop';
    box.append(make('h2', 'title', err.line ? 'Page stopped at line ' + err.line : err.title), make('p', '', err.message));
    if (err.line && lines[err.line - 1] !== undefined) {
      const pre = make('pre'), from = Math.max(1, err.line - 2);
      for (let i = from; i <= Math.min(lines.length, err.line + 1); i++) {
        if (i > err.line && !lines[i - 1]) continue;
        pre.append(make('span', i === err.line ? 'bad' : '', String(i).padStart(3) + '  ' + lines[i - 1] + '\n'));
        if (i === err.line) pre.append(make('span', 'caret', ' '.repeat(4 + err.col) + '^ ' + err.code + '\n'));
      }
      box.append(pre);
    }
    if (!tab.demo) {
      const row = make('div', 'row');
      row.append(button('btn primary', 'Open source', () => drawer(true, 'source')), button('btn secondary', 'Go home', () => go(HOME, tab)));
      box.append(row);
    }
    tab.view.append(box);
  }

  function mount(tab, src) {
    const t0 = performance.now(), page = src === null
      ? { ok: false, error: { title: 'No page at ' + tab.url, code: 'not-found', message: /^cosm:\/\/[a-z0-9]/.test(tab.url) ? 'Open Source and start typing to make one here.' : 'This browser opens cosm:// addresses only.' } }
      : C.parse(src);
    tab.page = page.ok ? page : null;
    tab.src = src;
    tab.error = page.ok ? null : page.error;
    if (page.ok) {
      if (tab.view.firstElementChild && tab.view.firstElementChild._key === 'stop') wipe(tab);
      patch(tab.view, [page.root], tab, {});
      for (const w of mine(tab, '[data-live]')) w._live.changed();
      const h = tab.view.querySelector('.title');
      tab.title = h ? h.textContent : tab.url;
    } else {
      tab.title = page.error.title || 'Stopped: ' + tab.url.slice(7);
      diagnose(tab, src, page.error);
    }
    tab.ms = performance.now() - t0;
  }

  // ---- tabs and history ----

  async function load(tab, fresh) {
    const turn = (tab.turn = (tab.turn || 0) + 1), url = tab.url;
    let src = null, bad = null;
    try { if (fresh) await wire(url, true); src = await source(url); } catch (e) { bad = e; }
    if (turn !== tab.turn) return;
    if (fresh || !tab.mem.has(url)) tab.mem.set(url, new Map());
    tab.state = tab.mem.get(url);
    wipe(tab);
    if (bad) {
      Object.assign(tab, { page: null, src: null, title: 'Not loaded', ms: 0, error: { title: 'This page did not load', code: 'network', message: bad.message } });
      diagnose(tab, null, tab.error);
    } else mount(tab, src);
    tab.view.scrollTop = 0;
    paint();
  }

  function tidy(text) {
    const s = text.trim();
    if (!s) return HOME;
    if (/^cosm:/i.test(s)) return 'cosm://' + s.replace(/^cosm:\/*/i, '').replace(/\/+$/, '').toLowerCase();
    return /^[a-z][a-z0-9+.-]*:/i.test(s) ? s : 'cosm://' + s.toLowerCase();
  }

  function go(text, tab = active) {
    const url = tidy(text);
    if (url === tab.url) return load(tab, true);
    tab.hist.splice(tab.at + 1);
    tab.hist.push(url);
    tab.at = tab.hist.length - 1;
    tab.url = url;
    return load(tab);
  }
  function step(by) {
    const to = active.at + by;
    if (to < 0 || to >= active.hist.length) return;
    active.at = to;
    active.url = active.hist[to];
    return load(active);
  }

  function add(text = HOME, behind) {
    const url = tidy(text), tab = { key: ++serial, url, hist: [url], at: 0, mem: new Map(), state: new Map(), title: url, src: null, ms: 0, view: make('div', 'view') };
    tab.view.setAttribute('role', 'tabpanel');
    tab.view.dataset.view = '';
    tab.el = make('div', 'tab');
    tab.pick = button('pick-tab', undefined, () => show(tab));
    tab.pick.setAttribute('role', 'tab');
    tab.pick.onauxclick = (e) => { if (e.button === 1) close(tab); };
    tab.shut = button('shut', undefined, () => close(tab));
    tab.shut.append(cross());
    tab.el.append(tab.pick, tab.shut);
    $('tabs').append(tab.el);
    $('views').append(tab.view);
    tab.view.hidden = true;
    tabs.push(tab);
    if (!behind || !active) show(tab);
    tab.ready = load(tab);
    return tab;
  }
  function show(tab) {
    active = tab;
    for (const t of tabs) t.view.hidden = t !== tab;
    paint();
    tab.el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
  function close(tab) {
    const i = tabs.indexOf(tab);
    tab.turn = -1;
    wipe(tab);
    tab.view.remove();
    tab.el.remove();
    tabs.splice(i, 1);
    if (!tabs.length) { active = null; add(); return; }
    if (active === tab) show(tabs[Math.min(i, tabs.length - 1)]);
    active.pick.focus();
  }

  // ---- modes ----

  function setMode(to) {
    mode = to;
    $('present').hidden = to !== 'present';
    $('browser').hidden = to !== 'browser';
    for (const b of $('mode').children) b.setAttribute('aria-pressed', b.dataset.mode === to);
    paint();
  }
  // "Open in Browser": reuse a tab already on that page, or open one.
  function reveal(url, withSource) {
    const open = mode === 'browser' && !$('drawer').hidden;
    setMode('browser');
    const tab = tabs.find((t) => t.url === url);
    if (tab) show(tab); else add(url);
    drawer(!!withSource || open, 'source');
  }

  // ---- chrome ----

  function paint() {
    if (!active) return;
    for (const t of tabs) {
      const on = t === active;
      t.el.classList.toggle('on', on);
      t.el.classList.toggle('bad', !!t.error);
      t.pick.setAttribute('aria-selected', on);
      t.pick.tabIndex = on ? 0 : -1;
      if (t.pick.textContent !== t.title) t.pick.textContent = t.title;
      t.pick.title = t.url;
      t.shut.setAttribute('aria-label', 'Close ' + t.title);
      t.view.setAttribute('aria-label', t.title);
    }
    if (document.activeElement !== $('url')) $('url').value = active.url;
    $('back').disabled = active.at === 0;
    $('next').disabled = active.at === active.hist.length - 1;
    document.title = mode === 'browser' ? active.title + ' - COSM Browser' : 'COSM Browser';
    $('parse').textContent = active.page ? active.page.count + ' lines drawn in ' + active.ms.toFixed(1) + ' ms' : active.error ? 'stopped: ' + active.error.code : 'loading';
    try { history.replaceState(null, '', mode === 'browser' ? '#' + active.url : location.pathname + location.search); } catch { /* sandboxed frames may refuse */ }
    savings();
    inspect();
    follow();
  }

  // Raw bytes, gzip bytes and tokens for one page in three formats.
  async function measure(url, src, root) {
    return Promise.all([src, C.markup(root), C.markup(root, true)].map(async (s, i) => ({ name: FORMATS[i], raw: C.size(s), zip: await gzip(s), tok: tokens(url, i, C.size(s)) })));
  }
  const less = (a, b) => (a <= b ? Math.round((1 - a / b) * 100) + '% smaller' : Math.round((a / b - 1) * 100) + '% larger');

  async function savings() {
    const tab = active, src = tab.src;
    $('savings').disabled = !tab.page;
    if (!tab.page) { $('cut').textContent = tab.error ? 'Page stopped' : 'Loading'; $('raw').textContent = $('tok').textContent = ''; tab.sizes = ''; return; }
    const [a, b] = await measure(tab.url, src, tab.page.root);
    if (tab !== active || src !== tab.src) return;
    $('cut').textContent = less(a.raw, b.raw) + ' than HTML';
    $('raw').textContent = fmt(a.raw) + ' B, not ' + fmt(b.raw) + ' B';
    $('tok').textContent = '~' + fmt(Math.abs(b.tok - a.tok)) + ' tokens ' + (b.tok >= a.tok ? 'saved' : 'more');
    tab.sizes = 'HTML ' + fmt(b.raw) + ' B, ' + fmt(b.zip) + ' B gzipped. COSM ' + fmt(a.raw) + ' B, ' + fmt(a.zip) + ' B gzipped.';
    if (pane === 'html') inspect();
  }

  function bars(rows, top) {
    return rows.map((r) => {
      const line = make('div', 'bar ' + r.name), track = make('i'), ink = make('u');
      ink.style.width = (r.raw / top) * 100 + '%';
      track.append(ink);
      line.append(make('span', '', r.name), track, make('b', '', fmt(r.raw) + ' B'), make('span', '', fmt(r.zip) + ' gz'), make('span', 'tk', '~' + fmt(r.tok) + ' tok'));
      return line;
    });
  }

  function drawer(on, to) {
    if (to) pane = to;
    $('drawer').hidden = !on;
    $('inspect').setAttribute('aria-expanded', on);
    $('browser').classList.toggle('split', on);
    inspect();
  }

  function inspect() {
    if ($('drawer').hidden || !active) return;
    const tab = active, src = tab.src ?? '';
    for (const b of $('panes').children) b.setAttribute('aria-pressed', b.dataset.pane === pane);
    $('edit').hidden = pane !== 'source';
    $('readout').hidden = pane === 'source';
    if ($('code').value !== src) $('code').value = src;
    gutter();
    if (pane === 'html') $('readout').textContent = tab.page ? C.markup(tab.page.root) : 'The page stopped, so there is nothing to compare.';
    if (pane === 'state') $('readout').textContent = tell(tab.state, '').join('\n') || 'Nothing used yet. Flip a toggle, then edit the source. It keeps its position by #id.';
    $('revert').disabled = !edits.has(tab.url);
    const e = tab.error;
    $('verdict').className = e ? 'bad' : '';
    $('verdict').textContent = e ? (e.line ? 'Line ' + e.line + ': ' : '') + e.message : pane === 'html' ? tab.sizes || '' : 'Updated in ' + tab.ms.toFixed(1) + ' ms';
  }
  const word = (v) => (v === true ? 'on' : v === false ? 'off' : typeof v === 'number' ? +v.toFixed(2) : typeof v === 'object' ? Object.entries(v).map(([k, x]) => k + ' ' + (typeof x === 'number' ? Math.round(x) : x ? 'yes' : 'no')).join(', ') : v);
  const tell = (state, under) => [...state].flatMap(([k, v]) => (v instanceof Map ? tell(v, under + '#' + k + ' ') : [under + '#' + k + ' ' + word(v)]));
  function gutter() {
    const n = $('code').value.split('\n').length, bad = active.error && active.error.line;
    $('lines').replaceChildren(...Array.from({ length: n }, (_, i) => make('span', i + 1 === bad ? 'bad' : '', String(i + 1))));
    $('lines').scrollTop = $('code').scrollTop;
  }

  // One edit reaches every tab showing the page, every window holding it, and the presentation.
  function edit(src, url = active.url) {
    if (src === wires.get(url)) edits.delete(url); else edits.set(url, src);
    for (const t of [...tabs, ...guests]) if (t.url === url && !t.dead && !(t.depth > 2)) { t.turn = (t.turn || 0) + 1; mount(t, src); }
    paint();
    if (demo && url === CHECKIN) showDemo();
    if (shown.url === url) compare();
  }
  const revert = (url = active.url) => edit(wires.get(url) ?? null, url);
  const HEADS = ['Welcome back, Sam', 'Check in for your visit'];
  const rename = (s) => s.replace(/h "[^"\n]*"?/, (h) => 'h "' + HEADS[+h.includes(HEADS[0])] + '"');
  const breakIt = (s) => s.replace(/(h "[^"\n]*)"/, '$1');

  // ---- presentation ----

  const shown = { url: CHECKIN, as: 'HTML' };
  async function compare() {
    const url = shown.url, src = await source(url), page = C.parse(src);
    for (const b of $('which').children) b.setAttribute('aria-pressed', b.dataset.url === url);
    for (const b of $('as').children) b.setAttribute('aria-pressed', b.dataset.as === shown.as);
    $('openpage').textContent = 'Open ' + url + ' in Browser';
    $('left').textContent = src;
    if (!page.ok) { $('right').textContent = 'The page is stopped at line ' + page.error.line + '. Undo the edit below to compare it.'; $('bars').replaceChildren(); $('won').textContent = 'This page is stopped'; return; }
    $('right').textContent = C.markup(page.root, shown.as === 'React');
    $('rightname').textContent = shown.as;
    const rows = await measure(url, src, page.root), b = rows[shown.as === 'HTML' ? 1 : 2], a = rows[0];
    if (url !== shown.url || b.name !== shown.as) return;
    $('bars').replaceChildren(...bars(rows, Math.max(...rows.map((r) => r.raw))));
    $('won').textContent = less(a.raw, b.raw) + ' than ' + b.name + ', ' + less(a.zip, b.zip) + ' after gzip';
  }

  function showDemo() {
    if ($('dcode').value !== demo.src) $('dcode').value = demo.src;
    $('dundo').disabled = !edits.has(CHECKIN);
    const e = demo.error;
    $('dsay').className = e ? 'bad' : '';
    $('dsay').textContent = e ? 'Line ' + e.line + ': ' + e.message : 'Updated in ' + demo.ms.toFixed(1) + ' ms';
  }

  // The HTML side really runs, each in its own locked frame. The COSM side goes through the page parser.
  function attacks() {
    const hit = "parent.postMessage('ran','*')", rows = [
      ['A script in the page', '<script>alert(1)<\/script>', '<script>' + hit + '<\/script>', 'script "alert(1)"'],
      ['A handler on a broken image', '<img src=x onerror=alert(1)>', '<img src="data:," onerror="' + hit + '">', 't "<img src=x onerror=alert(1)>"'],
      ['A handler on a button', '<button onclick=alert(1)>Pay</button>', '<button onclick="' + hit + '">Pay</button><script>document.querySelector("button").click()<\/script>', 'btn #pay "Pay" onclick=alert(1)'],
    ];
    const WHY = { tag: 'there is no such line type', argument: 'a button takes no code' };
    for (const [name, html, live, line] of rows) {
      const tr = make('tr'), a = make('td'), b = make('td'), out = make('span', 'mut', 'Running'), r = C.parse('col\n  ' + line);
      const th = make('th', '', name);
      th.scope = 'row';
      a.append(make('code', '', html), out);
      b.append(make('code', '', line), make('span', 'good', r.ok ? 'Shown as plain text' : 'Page stopped: ' + WHY[r.error.code]));
      tr.append(th, a, b);
      $('attacks').append(tr);
      const f = make('iframe');
      f.setAttribute('sandbox', 'allow-scripts');
      f.setAttribute('aria-hidden', true);
      f.hidden = true;
      const done = (ran) => { window.removeEventListener('message', hear); clearTimeout(timer); f.remove(); out.className = ran ? 'bad' : 'mut'; out.textContent = ran ? 'Code ran' : 'Did not run here'; };
      const hear = (e) => { if (e.source === f.contentWindow && e.data === 'ran') done(true); };
      const timer = setTimeout(done, 4000, false);
      window.addEventListener('message', hear);
      f.srcdoc = live;
      document.body.append(f);
    }
  }

  async function present() {
    const calm = matchMedia('(prefers-reduced-motion: reduce)');
    $('solid').append(solid((id) => id === 'spin' && !calm.matches));
    for (const b of $('which').children) b.onclick = () => { shown.url = b.dataset.url; compare(); };
    for (const b of $('as').children) b.onclick = () => { shown.as = b.dataset.as; compare(); };
    $('openpage').onclick = () => reveal(shown.url);
    for (const b of document.querySelectorAll('[data-open]')) b.onclick = () => reveal(b.dataset.open, 'source' in b.dataset);
    attacks();
    const guest = async (key, url, view) => { const g = { key, demo: true, url, state: new Map(), view }; view.dataset.view = ''; mount(g, await source(url)); guests.add(g); return g; };
    demo = await guest('d', CHECKIN, $('live'));
    guest('o', OS, $('oslive'));
    showDemo();
    $('dcode').oninput = () => edit($('dcode').value, CHECKIN);
    $('dname').onclick = () => edit(rename(demo.src), CHECKIN);
    $('dbreak').onclick = () => edit(breakIt(demo.src), CHECKIN);
    $('dundo').onclick = () => revert(CHECKIN);
    compare();
  }

  // ---- guided demo: every step is something the person does, or has done for them ----

  const own = () => { if (!tabs.includes(guide.tab)) guide.tab = add(CHECKIN); else if (active !== guide.tab) show(guide.tab); return guide.tab.ready; };
  const see = (t) => { const b = t.view.querySelector('[data-id=meds]'); if (b) b.scrollIntoView({ block: 'nearest' }); };
  const heading = (t) => t.page && t.view.querySelector('.title').textContent;
  const STEPS = [
    { ask: 'Turn on “I take medicine every day”.', did: 'The page has no script. The browser keeps your answer under #meds.',
      done: (t) => t.state.get('meds') === true, act: async (t) => { const b = t.view.querySelector('[data-id=meds]'); if (b.getAttribute('aria-checked') !== 'true') b.click(); see(t); } },
    { ask: 'Open Source and change the heading.', did: 'New heading, same answer. The toggle was matched by #meds, so it stayed on.',
      done: (t) => heading(t) && heading(t) !== HEADS[1], act: async (t) => { drawer(true, 'source'); edit(rename(t.src)); see(t); } },
    { ask: 'Now break it. Delete a closing quote.', did: 'The page stopped at that line instead of guessing. Your other tabs still work.',
      done: (t) => !!(t.error && t.error.line), act: async (t) => { drawer(true, 'source'); edit(breakIt(t.src)); } },
    { ask: 'Press Undo edits.', did: 'The page is back, and so is your answer.',
      done: (t) => !!t.page && !edits.has(CHECKIN), act: async (t) => { revert(); see(t); } },
    { ask: 'Open cosm://3d in a new tab.', did: 'Drag the solid to turn it. Each canvas pixel is exactly one screen pixel.',
      done: () => active.url === 'cosm://3d' && !!active.page, act: async () => { drawer(false); await add('cosm://3d').ready; } },
    { ask: 'Open cosm://os in a new tab.', did: 'The 3D Studio and the check-in form are both running inside its windows.',
      done: () => active.url === OS && !!active.page, act: async () => { drawer(false); await add(OS).ready; } },
  ];
  async function startGuide() {
    setMode('browser');
    drawer(false);
    guide = null;
    await wire(CHECKIN);
    if (edits.has(CHECKIN)) revert(CHECKIN);
    const tab = add(CHECKIN);
    await tab.ready;
    guide = { i: 0, ok: false, tab };
    follow();
  }
  function endGuide() { guide = null; follow(); }
  function follow() {
    $('guide').hidden = !guide;
    if (!guide) return;
    const s = STEPS[guide.i], last = guide.i === STEPS.length - 1;
    if (!guide.ok && s.done(guide.tab)) guide.ok = true;
    $('gat').textContent = guide.i + 1 + ' of ' + STEPS.length;
    const text = guide.ok ? s.did : s.ask;
    if ($('gsay').textContent !== text) $('gsay').textContent = text;
    $('gdo').textContent = guide.ok ? (last ? 'Finish' : 'Next') : 'Do it for me';
  }
  $('gdo').onclick = async () => {
    if (!guide) return;
    if (guide.ok) { if (guide.i === STEPS.length - 1) return endGuide(); guide.i++; guide.ok = false; follow(); return; }
    const g = guide, s = STEPS[g.i];
    await own();
    if (guide !== g) return;
    await s.act(g.tab);
    follow();
  };
  $('gend').onclick = endGuide;

  // ---- benchmarks ----

  function race(e) {
    let dead = false;
    const sizes = make('div', 'sizes'), out = make('div', 'row'), run = button('btn secondary', 'Time it again', swaps);
    const put = ['COSM update', 'HTML update', 'Faster'].map((k) => { const m = make('div', 'm'), b = make('b', '', '…'); m.append(make('span', '', k), b); out.append(m); return b; });
    e.append(sizes, make('p', 'fine', 'gz is the size after gzip. Tokens were counted with the o200k tokenizer.'), out, run, make('p', 'fine', 'An update changes one value on the check-in page. COSM parses the text and patches in place. HTML replaces innerHTML, which also clears the form.'));

    (async () => {
      const rows = [];
      for (const url of NAMES) { const src = await wire(url), p = C.parse(src); if (p.ok) rows.push([url, await measure(url, src, p.root)]); }
      if (dead) return;
      const top = Math.max(...rows.flatMap((r) => r[1].map((a) => a.raw)));
      for (const [url, all] of rows) { const g = make('div', 'group'); g.append(make('code', '', url), ...bars(all, top)); sizes.append(g); }
    })();

    async function swaps() {
      run.disabled = true;
      const src = await wire(CHECKIN), alt = src.replace('10:30', '10:45'), html = [src, alt].map((s) => C.markup(C.parse(s).root));
      const tab = { key: 'b', state: new Map(), view: make('div') }, box = make('div');
      const time = (f) => { const t = []; for (let i = 0; i < 15; i++) { const t0 = performance.now(); for (let j = 0; j < 200; j++) f(j & 1); t.push((performance.now() - t0) / 200); } return t.sort((x, y) => x - y)[7] * 1000; };
      const viaWire = (i) => { tab.page = C.parse(i ? alt : src); patch(tab.view, [tab.page.root], tab, {}); };
      const viaHtml = (i) => { box.innerHTML = html[i]; };
      await new Promise((r) => setTimeout(r, 60));
      if (dead) return;
      time(viaWire); time(viaHtml);
      const a = time(viaWire), b = time(viaHtml);
      put[0].textContent = a.toFixed(1) + ' µs';
      put[1].textContent = b.toFixed(1) + ' µs';
      put[2].textContent = Math.max(a / b, b / a) < 1.1 ? 'Too close to call' : a < b ? 'COSM by ' + (b / a).toFixed(1) + '×' : 'HTML by ' + (a / b).toFixed(1) + '×';
      run.disabled = false;
    }
    swaps();
    return { changed() {}, dispose() { dead = true; } };
  }

  // ---- address bar ----

  let at = -1, found = [];
  function suggest(all) {
    const q = all ? '' : $('url').value.trim().toLowerCase().replace(/^cosm:\/*/, '');
    const pool = boot.sites.concat([...edits.keys()].filter((u) => !NAMES.includes(u)).map((u) => ({ name: u.slice(7), title: 'Your page', note: '' })));
    found = pool.filter((s) => (s.name + ' ' + s.title + ' ' + s.note).toLowerCase().includes(q));
    found.sort((a, b) => b.name.startsWith(q) - a.name.startsWith(q));
    $('list').replaceChildren(...found.map((s, i) => {
      const o = make('div', 'opt');
      o.id = 'opt-' + i;
      o.setAttribute('role', 'option');
      o.append(make('code', '', 'cosm://' + s.name), make('span', '', s.title));
      o.onpointerdown = (e) => { e.preventDefault(); enter('cosm://' + s.name); };
      return o;
    }));
    $('list').hidden = !found.length;
    $('url').setAttribute('aria-expanded', !!found.length);
    choose(-1);
  }
  function choose(i) {
    at = i;
    [...$('list').children].forEach((o, j) => o.setAttribute('aria-selected', i === j));
    if (i < 0) $('url').removeAttribute('aria-activedescendant'); else $('url').setAttribute('aria-activedescendant', 'opt-' + i);
  }
  const hush = () => { $('list').hidden = true; $('url').setAttribute('aria-expanded', false); };
  function enter(text) { hush(); $('url').blur(); return go(text); }

  $('url').onfocus = () => { $('url').select(); suggest(true); };
  $('url').oninput = () => suggest();
  $('url').onblur = () => { hush(); if (active) $('url').value = active.url; };
  $('url').onkeydown = (e) => {
    if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && !e.altKey) {
      e.preventDefault();
      if ($('list').hidden) suggest();
      if (found.length) choose((at + (e.key === 'ArrowDown' ? 1 : at < 0 ? 0 : -1) + found.length) % found.length);
    } else if (e.key === 'Enter') { e.preventDefault(); enter(at >= 0 ? 'cosm://' + found[at].name : $('url').value); }
    else if (e.key === 'Escape') { hush(); $('url').value = active.url; $('url').blur(); }
  };

  $('back').onclick = () => step(-1);
  $('next').onclick = () => step(1);
  $('reload').onclick = () => load(active, true);
  $('plus').onclick = () => add();
  $('inspect').onclick = () => drawer($('drawer').hidden, 'source');
  $('savings').onclick = () => drawer(true, 'html');
  $('shut').onclick = () => { drawer(false); $('inspect').focus(); };
  $('revert').onclick = () => revert();
  $('tour').onclick = startGuide;
  $('again').onclick = startGuide;
  for (const b of $('mode').children) b.onclick = () => setMode(b.dataset.mode);
  for (const b of $('panes').children) b.onclick = () => { pane = b.dataset.pane; inspect(); };
  $('code').oninput = () => edit($('code').value);
  $('code').onscroll = () => { $('lines').scrollTop = $('code').scrollTop; };
  $('tabs').onkeydown = (e) => {
    const by = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!by || e.altKey) return;
    e.preventDefault();
    show(tabs[(tabs.indexOf(active) + by + tabs.length) % tabs.length]);
    active.pick.focus();
  };
  window.addEventListener('keydown', (e) => {
    if (mode !== 'browser') return;
    const act = e.altKey && !e.ctrlKey && !e.metaKey ? { KeyT: () => add(), KeyW: () => close(active), ArrowLeft: () => step(-1), ArrowRight: () => step(1) }[e.code] : (e.ctrlKey || e.metaKey) && e.code === 'KeyL' ? () => $('url').focus() : null;
    if (act) { e.preventDefault(); act(); }
  });

  // The same controls, for agents.
  window.cosm = {
    go, open: (url) => add(url).ready, back: () => step(-1), forward: () => step(1), edit, revert, mode: setMode, guide: startGuide,
    read: () => ({ mode, url: active.url, title: active.title, source: active.src, error: active.error, state: Object.fromEntries(active.state) }),
    tabs: () => tabs.map((t) => ({ url: t.url, title: t.title, active: t === active })),
  };
  const link = /^#cosm:\/\/[a-z0-9-]+$/.test(location.hash) && location.hash.slice(1);
  add(link || HOME);
  if (link) setMode('browser');
  present();
}
