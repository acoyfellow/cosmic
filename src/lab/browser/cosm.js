// COSM wire core. Runs unchanged in the Worker and in the page (served with Function.toString).
export function cosm() {
  const MAX = { bytes: 65536, nodes: 2000, depth: 12 };
  const SIG = {
    col: [], row: [], div: [],
    h: ['str'], t: ['str'], m: ['str', 'str'],
    badge: ['str', '?warn|bad'],
    tgl: ['id', 'str', '?on'],
    btn: ['id', 'str', '?primary|secondary|danger'],
    field: ['id', 'str', 'str', '?need'],
    pick: ['id', 'str', 'str', 'str', '?str', '?str', '?first'],
    sld: ['id', 'str', 'range', 'num'],
    when: ['ref', 'str'],
    link: ['url', 'str', '?str'],
    s3d: ['id'], bench: ['id'],
    desk: ['id'], win: ['id', 'str', 'num', 'num', 'num', 'num'],
    page: ['id', 'url'],
  };
  const TAGS = Object.keys(SIG), HOLDS = ['col', 'row', 'desk', 'win'];
  const WANT = { id: 'an #id', ref: 'an #id', str: 'a "quoted string"', url: 'a cosm:// address', num: 'a number', range: 'a range like 0..10', first: 'the word first, or nothing,' };
  const enc = new TextEncoder(), size = (s) => enc.encode(s).length;
  const stop = (line, col, code, message) => { throw { cosm: { line, col, code, message } }; };

  function words(s, from, line) {
    const out = [];
    let i = from;
    while (i < s.length) {
      if (s[i] === ' ') { i++; continue; }
      const col = i + 1;
      if (s[i] === '"') {
        let v = '';
        i++;
        while (i < s.length && s[i] !== '"') {
          if (s[i] === '\\') {
            if (s[i + 1] !== '"' && s[i + 1] !== '\\') stop(line, i + 1, 'escape', 'Only \\" and \\\\ can be escaped.');
            i++;
          }
          v += s[i++];
        }
        if (i >= s.length) stop(line, col, 'string', 'This string is never closed.');
        i++;
        if (i < s.length && s[i] !== ' ') stop(line, i + 1, 'space', 'Put a space after the closing quote.');
        out.push({ str: true, v, col });
      } else {
        const start = i;
        while (i < s.length && s[i] !== ' ') i++;
        out.push({ str: false, v: s.slice(start, i), col });
      }
    }
    return out;
  }

  function fits(kind, w) {
    if (kind === 'str') return w.str;
    if (w.str) return false;
    if (kind === 'id' || kind === 'ref') return /^#[A-Za-z][\w-]{0,39}$/.test(w.v);
    if (kind === 'url') return /^cosm:\/\/[a-z0-9][a-z0-9-]{0,39}$/.test(w.v);
    if (kind === 'num') return /^-?\d{1,4}(\.\d{1,3})?$/.test(w.v);
    if (kind === 'range') { const r = w.v.split('..'); return r.length === 2 && r.every((v) => fits('num', { v })) && +r[0] < +r[1]; }
    return kind.split('|').includes(w.v);
  }

  function read(src) {
    const bytes = size(src);
    if (bytes > MAX.bytes) stop(1, 1, 'size', 'Pages can be at most 64 KB.');
    const ids = new Map(), stack = [];
    let root = null, count = 0;
    src.replace(/\r\n/g, '\n').split('\n').forEach((s, n) => {
      const line = n + 1;
      if (!s.trim()) return;
      if (s.includes('\t')) stop(line, s.indexOf('\t') + 1, 'tab', 'Indent with spaces, not tabs.');
      const pad = s.length - s.trimStart().length;
      if (pad % 2) stop(line, pad + 1, 'indent', 'Indent in steps of two spaces.');
      const depth = pad / 2;
      const ws = words(s, pad, line), head = ws.shift(), tag = head.v;
      if (head.str || !TAGS.includes(tag)) stop(line, head.col, 'tag', 'Unknown tag. Use one of: ' + TAGS.join(', ') + '.');
      if (!root && (depth || tag !== 'col')) stop(line, 1, 'root', 'A page starts with col, with no indent.');
      if (root && !depth) stop(line, 1, 'root', 'A page has one col at the top. Indent this line under it.');
      if (depth > stack.length) stop(line, pad + 1, 'indent', 'This line is indented too far.');
      if (depth >= MAX.depth) stop(line, pad + 1, 'depth', 'Pages can nest at most 12 levels.');
      if (++count > MAX.nodes) stop(line, 1, 'nodes', 'Pages can hold at most 2,000 nodes.');
      const node = { tag, line, args: [], kids: [] };
      for (const want of SIG[tag]) {
        const opt = want[0] === '?', kind = opt ? want.slice(1) : want, w = ws[0];
        if (!w) {
          if (opt) break;
          stop(line, s.trimEnd().length + 1, 'missing', tag + ' needs ' + WANT[kind] + ' here.');
        }
        if (opt && kind === 'str' && !w.str) continue;
        if (!fits(kind, w)) stop(line, w.col, 'argument', 'Expected ' + (WANT[kind] || kind.split('|').join(', ')) + ' here.');
        if (kind === 'id') {
          node.id = w.v.slice(1);
          if (ids.has(node.id)) stop(line, w.col, 'duplicate-id', w.v + ' is already used on line ' + ids.get(node.id).line + '.');
          ids.set(node.id, node);
        } else if (kind === 'ref') {
          const to = ids.get(w.v.slice(1));
          if (!to || (to.tag !== 'tgl' && to.tag !== 'btn')) stop(line, w.col, 'reference', 'No tgl or btn above this line is called ' + w.v + '.');
          node.args.push(w.v.slice(1));
        } else if (kind === 'first') node.first = true;
        else node.args.push(w.v);
        ws.shift();
      }
      if (ws.length) stop(line, ws[0].col, 'extra', tag + ' takes nothing more after this point.');
      if (tag === 'sld') { const [lo, hi] = node.args[1].split('..'), v = +node.args[2]; if (v < +lo || v > +hi) stop(line, s.trimEnd().length, 'range', 'The value has to be inside ' + node.args[1] + '.'); }
      if (depth) {
        const up = stack[depth - 1];
        if (!HOLDS.includes(up.tag)) stop(line, pad + 1, 'parent', up.tag + ' cannot contain other lines. Only ' + HOLDS.join(', ') + ' can.');
        if ((up.tag === 'desk') !== (tag === 'win')) stop(line, pad + 1, 'parent', tag === 'win' ? 'A win has to sit directly under a desk.' : 'A desk only holds win lines.');
        up.kids.push(node);
      } else root = node;
      stack.length = depth;
      stack.push(node);
    });
    if (!root) stop(1, 1, 'empty', 'This page is empty. Start with col.');
    return { ok: true, root, count, bytes, ids: [...ids.keys()] };
  }

  // Fail-stop: one mistake and no tree is returned, so nothing half-read can be drawn.
  function parse(src) {
    try { return read(String(src)); } catch (e) {
      if (e && e.cosm) return { ok: false, error: e.cosm };
      throw e;
    }
  }

  // The same page as semantic HTML (minified) or React JSX (indented). No CSS or script is counted.
  function markup(root, jsx) {
    const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/[{}]/g, (c) => (jsx ? '&#' + c.charCodeAt(0) + ';' : c));
    const cls = jsx ? 'className' : 'class', end = jsx ? ' />' : '>';
    const draw = (n, d) => {
      const [a, b, c] = n.args.map(esc), at = (k) => (jsx ? '\n' + '  '.repeat(d + k) : ''), nl = at(0);
      const kids = () => n.kids.map((k) => draw(k, d + 1)).join('') + nl;
      switch (n.tag) {
        case 'col': return nl + '<div ' + cls + '="flex flex-col gap-4">' + kids() + '</div>';
        case 'row': return nl + '<div ' + cls + '="flex flex-row flex-wrap items-center gap-4">' + kids() + '</div>';
        case 'div': return nl + '<hr ' + cls + '="divider"' + end;
        case 'h': return nl + '<h2 ' + cls + '="heading">' + a + '</h2>';
        case 't': return nl + '<p ' + cls + '="text-muted">' + a + '</p>';
        case 'm': return nl + '<dl ' + cls + '="metric"><dt>' + a + '</dt><dd>' + b + '</dd></dl>';
        case 'badge': return nl + '<span ' + cls + '="badge' + (b ? ' badge-' + b : '') + '">' + a + '</span>';
        case 'tgl': return nl + '<label ' + cls + '="toggle"><input type="checkbox" role="switch" id="' + n.id + '"' + (b ? (jsx ? ' defaultChecked' : ' checked') : '') + end + '<span>' + a + '</span></label>';
        case 'btn': return nl + '<button type="button" id="' + n.id + '" ' + cls + '="btn btn-' + (b || 'secondary') + '">' + a + '</button>';
        case 'field': return nl + '<label ' + cls + '="field"><span>' + a + '</span><input type="text" id="' + n.id + '" placeholder="' + b + '"' + (c ? ' required' : '') + end + '</label>';
        case 'pick': return nl + '<fieldset ' + cls + '="choices">' + at(1) + '<legend>' + a + '</legend>' + n.args.slice(1).map(esc).map((v, i) => at(1) + '<label><input type="radio" name="' + n.id + '" value="' + v + '"' + (n.first && i === 0 ? (jsx ? ' defaultChecked' : ' checked') : '') + end + '<span>' + v + '</span></label>').join('') + nl + '</fieldset>';
        case 'when': return nl + '<p ' + cls + '="text-muted" role="status" data-when="' + a + '" hidden>' + b + '</p>';
        case 'link': return nl + '<a href="' + a + '" ' + cls + '="link"><strong>' + b + '</strong>' + (c ? '<span>' + c + '</span>' : '') + '</a>';
        case 'sld': { const [lo, hi] = b.split('..'); return nl + '<label ' + cls + '="slider"><span>' + a + '</span><input type="range" id="' + n.id + '" min="' + lo + '" max="' + hi + '" step="any" ' + (jsx ? 'defaultValue' : 'value') + '="' + c + '"' + end + '</label>'; }
        case 'desk': return nl + '<section id="' + n.id + '" ' + cls + '="desktop">' + kids() + '</section>';
        case 'win': { const box = ['left', 'top', 'width', 'height'].map((k, i) => (jsx ? k + ': ' + n.args[i + 1] : k + ':' + n.args[i + 1] + 'px')); return nl + '<section id="' + n.id + '" ' + cls + '="window" aria-label="' + a + '" style=' + (jsx ? '{{ ' + box.join(', ') + ' }}' : '"' + box.join(';') + '"') + '>' + at(1) + '<header>' + a + '</header>' + kids() + '</section>'; }
        case 'page': return nl + '<iframe id="' + n.id + '" src="' + a + '"></iframe>';
        case 's3d': return nl + '<canvas id="' + n.id + '" ' + cls + '="viewport"></canvas>';
        default: return nl + '<div id="' + n.id + '" ' + cls + '="' + n.tag + '"></div>';
      }
    };
    return draw(root, 0).trim();
  }

  return { parse, markup, size, TAGS };
}
