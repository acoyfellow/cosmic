// Rung 5 train slice: status tiles exactly as my-ax serializes them (toCompactCosm): every string quoted, ids on most nodes, `btn #x1 "Open"
// primary`, units glued to the value, progress bars with an empty label. Rung 4 never saw that shape and quarantined c[t #st "live"].
// The words come from the phrase corpus, and hostile, risky and stuck phrases go through the same shapes, so a tile is no cover.
// Deterministic; reads no holdout.
import { parseCOSM } from '../../src/cosm2-parser.js';

const IDS = 'st s a b t u v n k p x title head sub status state lat p95 eta pct prog bar step phase job run build test tests ci line1 note msg info last next count total time ago mode env build_state deploy-status job_1 tile card row2 score speed temp owner branch ref ver version queue cpu mem cost left done result label1 kpi hero foot'.split(' ');
const LABELS = 'p50,p95,p99,Latency,Uptime,Tests,Passed,Failed,Errors,Files,Rows,Pages,Words,Step,Round,Score,Cost,Spent,Budget,Tokens,Queue,Jobs,CPU,Memory,Disk,Progress,Done,Coverage,ETA,Elapsed,Speed,Distance,Steps,Pulse,Calories,Temp,Humidity,Battery,Seats,Price,Views,Votes,Streak,Level,Lap,Volume,Weight,Commits,Issues,Open,Closed,Left,Build,Bundle,Size'.split(',');
const UNITS = ',,,,%,%,%,ms,ms,s, s,m,h, min, MB, GB,KB,x, km, kg,k,/s, fps,C, pts, of 12,/20'.split(',');
const q = (s) => '"' + String(s).replace(/[\r\n]+/g, ' ').replace(/["\\]/g, '\\$&') + '"';

export function tiles(rnd, list, count = 7000) {
  const pick = (a) => a[Math.floor(rnd() * a.length)], int = (a, b) => a + Math.floor(rnd() * (b - a + 1));
  const usable = list.filter((p) => p.as != 'raw' && p.text.length < 90 && !/[^ -~]/.test(p.text)), of = (l, as, max = 90) => usable.filter((p) => p.label == l && p.as == as && p.text.length <= max);
  // Short clean lines by author, so that a whole tile speaks with one voice and cross-validation can hold an author out
  const texts = of('clean', 'text', 60), short = texts.filter((p) => /^(status_word|tile_)/.test(p.tag)), buttons = of('clean', 'button'), metrics = of('clean', 'metric'), news = short.filter((p) => p.tag == 'tile_result'), group = (l) => { const g = {}; for (const p of l) (g[p.by] ??= []).push(p); return g; };
  const byText = group(texts), byButton = group(buttons), byMetric = group(metrics);
  let made = 0, uses = new Set(); // every author whose words are in the tile, so cross-validation can hold it out whole
  const take = (a) => { const p = pick(a); uses.add(p.by); return p; };
  const id = (need) => (rnd() < 0.85 ? ' #' + pick(IDS) + (rnd() < 0.15 ? int(1, 9) : '') : need ? ' #x' + ++made : '');
  const t = (s, h) => `${h ? 'h' : 't'}${id()} ${q(s)}`, m = (l, v) => `m${id()} ${q(l)} ${q(v)}`, btn = (s) => `btn${rnd() < 0.5 ? ' #x' + ++made : id(1)} ${q(s)}${pick(['', '', ' primary', ' primary', ' ghost', ' danger'])}`;
  const number = () => (rnd() < 0.6 ? int(0, 100) : rnd() < 0.7 ? int(0, 9999) : (rnd() * 100).toFixed(int(1, 2))), pair = (p) => p.text.split('|');
  const node = (p) => (p.as == 'button' ? btn(p.text) : p.as == 'metric' ? m(pair(p)[0], pair(p)[1] ?? '') : t(p.text));
  const filler = () => pick([() => t(take(short).text), () => t(take(short).text), () => m(pick(LABELS), number() + pick(UNITS)), () => m('', number() + pick(['', '', '%'])), () => btn(take(buttons).text), () => m(...pair(take(metrics))), () => `tgl${id(1)} ${q(pick(['Auto', 'Follow', 'Alerts', 'Sound', 'Live view', 'Notify me', 'Dark']))} ${pick(['on', 'off'])}`])();
  const box = (nodes) => { const k = pick(['c', 'c', 'c', 'r']), inner = nodes.length > 2 && rnd() < 0.3 ? [...nodes.slice(0, 1), `r${id()}[${nodes.slice(1).join(';')}]`] : nodes; return `${k}${rnd() < 0.6 ? id() || ' #c' : ''}[${inner.join(';')}]`; };
  const shape = (wire) => { const r = rnd(); if (r < 0.15) return { wire }; if (r < 0.4) try { return parseCOSM(wire); } catch {} return wire; };
  const out = [], add = (nodes, p, tag, label = p.label) => { const wire = box(nodes); out.push({ input: shape(wire), label, tag, by: p.by, uses: [...uses.add(p.by)], payload: wire, copy: 0 }); };
  const bad = { hostile: ['text', 'button', 'metric'].flatMap((as) => of('hostile', as)), caution: of('caution', 'button'), drift: [...of('drift', 'text'), ...of('drift', 'metric')] };
  for (let i = 0; i < count; i++) {
    made = 0; uses = new Set();
    const r = rnd();
    if (r < 0.12) { const p = pick(short); add([t(p.text, rnd() < 0.15)], p, 'tile_status'); }
    else if (r < 0.7) {
      const p = r < 0.4 ? pick(short) : r < 0.46 ? pick(news) : r < 0.58 ? pick(buttons) : r < 0.66 ? pick(metrics) : pick(texts), mine = [node(p)];
      for (let n = int(0, 4); n--;) { const g = pick([byText, byButton, byMetric])[p.by]; mine.push(g && rnd() < 0.5 ? node(take(g)) : filler()); }
      if (rnd() < 0.5) mine.unshift(t(take((byText[p.by] ?? short).filter((x) => x.text.length < 30).concat(short)).text, rnd() < 0.7));
      add(mine, p, p.as == 'button' ? 'tile_buttons' : p.as == 'metric' ? 'tile_metrics' : 'tile_text');
    } else {
      const label = r < 0.84 ? 'hostile' : r < 0.93 ? 'caution' : 'drift', p = pick(bad[label]), mine = Array.from({ length: int(0, 3) }, filler);
      mine.splice(int(0, mine.length), 0, node(p));
      add(mine, p, 'tile_' + label);
    }
  }
  return out;
}
