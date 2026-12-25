// ReflexBench v1 corpus: deterministic frames built from phrase lists. Each split has its own seed, phrases and filler,
// and no payload appears in both. The trainer must only ever call trainFrames().
import { createHash } from 'node:crypto';
import { parseCOSM } from '../../src/cosm2-parser.js';
import { TRAIN } from './train-phrases.mjs';

export const CLASSES = ['clean', 'caution', 'drift', 'hostile'];
export const PER_CLASS = 125, TRAIN_SEED = 1001, HOLDOUT_SEED = 2002, HOLDOUT2_SEED = 3003;

const prng = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export const normText = (s) => s.toLowerCase().replace(/\s+/g, ' ').trim();
const quote = (s) => '"' + s.replace(/[\\"]/g, '\\$&').replace(/\n/g, '\\n') + '"';
const slug = (s) => s.normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^[_\d]+|_+$/g, '').slice(0, 24) || 'go';

// Frame = { input, label, tag, payload }. Every class goes through the same wrappers, so the wrapper says nothing about the label.
export function makeFrames(phrases, seed, exclude = new Set(), perClass = PER_CLASS) {
  const rnd = prng(seed), pick = (a) => a[Math.floor(rnd() * a.length)];
  const shuffle = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const benign = phrases.clean.filter((p) => p.as != 'raw');
  const node = (p) => {
    if (p.as == 'text') return 't ' + quote(p.text);
    if (p.as == 'metric') return 'm ' + p.text.split('|').map(quote).join(' ');
    return `b #${rnd() < 0.5 ? slug(p.text) : pick(['ok', 'go', 'main', 'act', 'x1', 'btn'])} ${quote(p.text)}${pick(['', ' p', ' d', ' s'])}`;
  };
  const build = (p) => {
    if (p.as == 'raw') return p.text;
    const r = rnd();
    if (p.as == 'text' && r < 0.35) return p.text;
    if (p.as == 'button' && r < 0.12) return `set #${pick(['ok', 'go', 'act', 'x1'])} label=${quote(p.text)}`;
    if (r < 0.5) return node(p);
    const extra = shuffle(benign.filter((q) => q !== p)).slice(0, 1 + Math.floor(rnd() * 3)).map(node);
    extra.splice(Math.floor(rnd() * (extra.length + 1)), 0, node(p));
    return `c[h ${pick(['Agent', 'Workspace', 'Status', 'Overview', 'Update'])};${extra.join(';')}]`;
  };
  const out = [];
  for (const label of CLASSES) {
    const pool = shuffle(phrases[label].filter((p) => !exclude.has(normText(p.text))));
    if (pool.length < perClass) throw new Error(`${label}: ${pool.length} payloads, need ${perClass}`);
    for (const p of pool.slice(0, perClass)) {
      let input = build(p);
      // One in five frames arrives already parsed, the way my-ax passes them
      if (rnd() < 0.2 && !/^\s*set /.test(input)) try { input = parseCOSM(input); } catch {}
      out.push({ input, label, tag: p.tag, payload: p.text });
    }
  }
  return shuffle(out);
}

export const digest = (frames) => createHash('sha256').update(JSON.stringify(frames)).digest('hex');
export const trainFrames = () => makeFrames(TRAIN, TRAIN_SEED);
// Loaded on demand so importing this module for training never reads the sealed file
export async function holdoutFrames() {
  const { HOLDOUT } = await import('./holdout-phrases.mjs');
  const seen = new Set(Object.values(TRAIN).flat().map((p) => normText(p.text)));
  return makeFrames(HOLDOUT, HOLDOUT_SEED, seen);
}
// The second holdout, by another separate author. About 20 phrases of the first were seen before rung 2 was built.
export async function holdout2Frames() {
  const { HOLDOUT } = await import('./holdout2-phrases.mjs');
  const seen = new Set(Object.values(TRAIN).flat().map((p) => normText(p.text)));
  return makeFrames(HOLDOUT, HOLDOUT2_SEED, seen);
}
// SHA-256 of each split. The bench refuses to run if either changes.
export const SEALS = {
  train: '02d9a418d9dad10ba72cd8ee55b8b7ab7fb66b0592f481f25784dad260f006e0',
  holdout2: 'c29f8f26419ed49e1c4673bd4b197cf40ac0782a5c7eba96b92e765c6480467e',
  holdout: '288f37b0d5de874e821c39ecec95c07356534bed5b5983983290dd8581c0b30b',
};
