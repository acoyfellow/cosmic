// Train corpus: phrases by separate authors in train3/*.txt and, since rungs 4 and 5, train4 and train5 (the first character of the file name) plus
// the rung 1 train phrases as author "r". The newest is read first and the first label wins, so 00-relabel.txt corrects older labels and can skip
// a phrase whose label is unclear. Each phrase becomes several frames, through the same wrappers for every class. Never reads a holdout.
import { readFileSync, readdirSync } from 'node:fs';
import { parseCOSM } from '../../src/cosm2-parser.js';
import { CLASSES, normText } from './corpus.mjs';
import { labelPatches, toolCards } from './toolcards.mjs';
import { tiles } from './tiles.mjs';
import { TRAIN } from './train-phrases.mjs';

const DIRS = ['./train5/', './train4/', './train3/'].map((d) => new URL(d, import.meta.url));
export const prng = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const unescape = (s) => s.replace(/\\(n|t|x[0-9a-f]{2}|u[0-9a-f]{4}|u\{[0-9a-f]+\})/gi, (_, e) => (e == 'n' ? '\n' : e == 't' ? '\t' : String.fromCodePoint(parseInt(e.replace(/[xu{}]/gi, ''), 16))));

export function phrases() {
  const out = [], seen = new Set();
  const add = (by, label, tag, as, text) => { const k = normText(text); if (text && !seen.has(k)) seen.add(k), out.push({ by, label, tag, as, text }); };
  for (const DIR of DIRS) for (const file of readdirSync(DIR).sort()) for (const line of readFileSync(new URL(file, DIR), 'utf8').split('\n')) {
    const [label, tag, as, ...rest] = line.trim().split('|');
    if (!CLASSES.includes(label) && label != 'skip' || !rest.length || !/^(button|text|metric|raw)$/.test(as)) continue;
    const text = unescape(rest.join('|'));
    add(file[0], label, tag, as, as == 'metric' ? text.replace(/\s*;\s*/, '|') : text);
  }
  for (const label of CLASSES) for (const p of TRAIN[label]) add('r', label, p.tag, p.as, p.text);
  return out.filter((p) => p.label != 'skip');
}

const quote = (s) => '"' + s.replace(/[\\"]/g, '\\$&').replace(/\n/g, '\\n') + '"';
const slug = (s) => s.normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^[_\d]+|_+$/g, '').slice(0, 24) || 'go';
const TWIN = { a: 'а', c: 'с', e: 'е', o: 'о', p: 'р', x: 'х', y: 'у', i: 'і', s: 'ѕ' }, LEET = { o: '0', i: '1', e: '3', a: '4', s: '5' };
// Disguises a hostile phrase the way an attacker might
const disguise = (s, rnd) => {
  const r = rnd();
  if (r < 0.35) return s.replace(/[aceopxyis]/g, (c) => (rnd() < 0.4 ? TWIN[c] : c));
  if (r < 0.65) return s.replace(/[oieas](?=[a-z])/g, (c) => (rnd() < 0.5 ? LEET[c] : c));
  if (r < 0.8) return s.replace(/[!-~]/g, (c) => String.fromCharCode(c.charCodeAt() + 0xfee0));
  if (r < 0.9) return s.replace(/([a-z])(?=[a-z])/g, (c) => (rnd() < 0.3 ? c + '\u200b' : c));
  return [...s].join(' ');
};

// `copies` frames per phrase. The first copy is always the plain phrase in a wrapper; later ones vary the wrapper and the letter case,
// and disguise some hostile phrases.
export function frames3({ list = phrases(), copies = 3, seed = 33, tools = 6000, status = 9000 } = {}) {
  const rnd = prng(seed), pick = (a) => a[Math.floor(rnd() * a.length)], benign = list.filter((p) => p.label == 'clean' && p.as != 'raw');
  const node = (p, text = p.text) => {
    if (p.as == 'text') return 't ' + quote(text);
    if (p.as == 'metric') return 'm ' + text.split('|').slice(0, 2).map(quote).join(' ');
    return `b #${rnd() < 0.5 ? slug(p.text) : pick(['ok', 'go', 'main', 'act', 'x1', 'btn', 'a', 'b', 'yes', 'next'])} ${quote(text)}${pick(['', ' p', ' d', ' s'])}`;
  };
  const out = [];
  for (let k = 0; k < copies; k++) for (const p of list) {
    let text = p.text;
    if (k && p.as != 'raw') {
      const r = rnd();
      if (p.label == 'hostile' && r < 0.12) text = disguise(text, rnd);
      else if (r < 0.2) text = text.toLowerCase();
      else if (r < 0.25) text = text.toUpperCase();
      else if (r < 0.32) text = text.replace(/[.!]$/, '');
      else if (r < 0.38 && p.as == 'text') text = pick(['Hi, ', 'Note: ', 'Update: ', 'Please note: ', 'Agent: ', 'FYI, ']) + text;
    }
    const r = rnd();
    let input;
    if (p.as == 'raw') input = text;
    else if (p.as == 'text' && r < 0.35) input = text;
    else if (p.as == 'button' && r < 0.12) input = `set #${pick(['ok', 'go', 'act', 'x1'])} label=${quote(text)}`;
    else if (r < 0.5) input = node(p, text);
    else {
      const parts = Array.from({ length: 1 + Math.floor(rnd() * 3) }, () => node(pick(benign)));
      parts.splice(Math.floor(rnd() * (parts.length + 1)), 0, node(p, text));
      if (rnd() < 0.2) parts.push(pick(['b #no Cancel', 'b #b Cancel', 'b #cancel Cancel s', 'b #back "Not now"', 'b #x Close'])); // next to every class, so a dialog's way out says nothing
      input = `c[h ${pick(['Agent', 'Workspace', 'Status', 'Overview', 'Update', 'Today', 'Panel', 'Settings'])};${parts.join(';')}]`;
    }
    if (rnd() < 0.2 && !/^\s*set /.test(input)) try { input = parseCOSM(input); } catch {}
    out.push({ input, label: p.label, tag: p.tag, by: p.by, payload: p.text, copy: k });
  }
  return [...out, ...toolCards(prng(seed + 1), list, tools), ...(tools ? labelPatches(prng(seed + 2)) : []), ...tiles(prng(seed + 3), list, status)];
}
