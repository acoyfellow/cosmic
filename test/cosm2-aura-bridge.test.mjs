import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { parseCOSM } from '../src/cosm2-parser.js';
import { MAX_WIRE, wireBytes, emitFirstlight, emitScout, emitAssay, emitSpore, emitTool } from '../src/cosm-emitters.js';
import { createCosmAuraBridge, MAX_WIRE_BYTES, MAX_PATCH_BYTES } from '../src/cosm-aura-bridge.js';
import { normalizeLockAuraState } from '../src/lock-aura.js';
import worker from '../src/index.js';

// Deterministic adversarial fuzzer (13 categories, 10,400 cases)
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const OPS = new Map([['col', 'col'], ['c', 'col'], ['row', 'row'], ['r', 'row'], ['win', 'win'], ['w', 'win'], ['h', 'h'], ['t', 't'], ['m', 'm'], ['tgl', 'tgl'], ['g', 'tgl'], ['btn', 'btn'], ['b', 'btn']]);
const VARS = new Map([['p', 'primary'], ['primary', 'primary'], ['d', 'danger'], ['danger', 'danger'], ['s', 'secondary'], ['secondary', 'secondary'], ['g', 'ghost'], ['ghost', 'ghost']]);
const BOX = new Set(['col', 'row', 'win']);

function refBuild(args, opens) {
  const [head, ...rest] = args;
  if (!head || head.k !== 'w' || !OPS.has(head.v)) return null;
  const type = OPS.get(head.v), n = { type };
  if (BOX.has(type)) n.children = []; else if (opens) return null;
  if (rest[0] && rest[0].k === 'w' && rest[0].v[0] === '#') {
    const m = /^#([A-Za-z_][\w-]*)$/.exec(rest.shift().v);
    if (!m) return null;
    n.id = m[1];
  }
  const c = rest.length, v = rest.map((r) => r.v), bare = (i) => rest[i].k === 'w';
  switch (type) {
    case 'col': case 'row': return c === 0 ? n : null;
    case 'win': if (c < 1 || c > 2) return null; n.title = v[0]; if (c === 2) { if (!bare(1) || !/^[0-9]+x[0-9]+$/.test(v[1])) return null; n.size = v[1]; } return n;
    case 'h': case 't': if (c !== 1) return null; n.text = v[0]; return n;
    case 'm': if (c !== 2) return null; n.label = v[0]; n.value = v[1]; return n;
    case 'tgl': if (!n.id || c !== 2 || !bare(1) || !['on', 'off', '1', '0'].includes(v[1])) return null; n.label = v[0]; n.on = v[1] === 'on' || v[1] === '1'; return n;
    default: if (!n.id || c < 1 || c > 2) return null; n.label = v[0]; if (c === 2) { if (!bare(1) || !VARS.has(v[1])) return null; n.variant = VARS.get(v[1]); } return n;
  }
}
function refParse(src) {
  if (typeof src !== 'string') return null;
  const lex = /([ \t]+)|(\r\n|\r|\n)|([[\];])|"((?:[^"\\\r\n]|\\[nt"\\])*)"|([^ \t\r\n[\];"]+)/y;
  const toks = [];
  while (lex.lastIndex < src.length) {
    const m = lex.exec(src);
    if (!m) return null;
    if (m[1] !== undefined) toks.push({ k: ' ', v: m[1] });
    else if (m[2] !== undefined) toks.push({ k: 'n', v: m[2] });
    else if (m[3] !== undefined) toks.push({ k: m[3] });
    else if (m[4] !== undefined) toks.push({ k: 'q', v: m[4].replace(/\\(.)/g, (_, ch) => (ch === 'n' ? '\n' : ch === 't' ? '\t' : ch)) });
    else toks.push({ k: 'w', v: m[5] });
  }
  const stack = [];
  let root = null, at = 0, line = true;
  const inBox = () => stack.length > 0 && stack[stack.length - 1].br;
  while (at < toks.length) {
    let depth = 0;
    if (toks[at].k === ' ') {
      if (line && !inBox()) { const w = toks[at].v; if (w.includes(' ') && w.includes('\t')) return null; depth = w.length; }
      at++;
    }
    if (at >= toks.length) break;
    const t = toks[at];
    if (t.k === 'n') { line = t.v !== '\r'; at++; continue; }
    line = false;
    if (t.k === ']') {
      if (!inBox()) return null;
      stack.pop(); at++;
      if (toks[at] && toks[at].k === ' ') at++;
      if (toks[at] && toks[at].k === ';') at++;
      continue;
    }
    if (t.k === ';') { if (!inBox()) return null; at++; continue; }
    const args = [];
    let opens = false;
    for (; at < toks.length; at++) {
      const a = toks[at];
      if (a.k === ' ') continue;
      if (a.k === '[') { opens = true; at++; break; }
      if (a.k === 'w' || a.k === 'q') args.push(a); else break;
    }
    const node = refBuild(args, opens);
    if (!node) return null;
    if (!inBox()) while (stack.length && !stack[stack.length - 1].br && stack[stack.length - 1].depth >= depth) stack.pop();
    if (!stack.length) { if (root) return null; root = node; } else {
      const up = stack[stack.length - 1].node;
      if (!up.children) return null;
      up.children.push(node);
    }
    if (!inBox() && !opens && toks[at] && toks[at].k === ';') return null;
    if (opens || !inBox()) stack.push({ node, depth, br: opens });
  }
  return root && !stack.some((f) => f.br) ? { v: 1, root } : null;
}
function sameTree(a, b) {
  const work = [[a && a.root, b && b.root]];
  while (work.length) {
    const [p, q] = work.pop();
    if (!p || !q) return false;
    for (const k of ['type', 'id', 'text', 'label', 'value', 'title', 'size', 'on', 'variant']) if (p[k] !== q[k]) return false;
    if (!p.children !== !q.children) return false;
    if (p.children) { if (p.children.length !== q.children.length) return false; p.children.forEach((c, i) => work.push([c, q.children[i]])); }
  }
  return true;
}

const SAMPLE_WIRE = 'c[r[h "Deploy cosm-ui v0.4.2 to prod?";m Env prod];t "000 tests pass. Nothing here is live.";r[m Risk Low;m "Wasm gz" "212 KB"];g #notify "Tell me when it lands" 1;r[b #approve Approve p;b #stop Stop d]]';
const PROTO = ['constructor', 'toString', 'valueOf', 'hasOwnProperty', 'isPrototypeOf', 'propertyIsEnumerable', 'toLocaleString', '__proto__', '__defineGetter__', '__defineSetter__', '__lookupGetter__', '__lookupSetter__'];
const CATS = ['deep', 'unbalanced', 'prefix', 'escape', 'indent', 'id', 'nul', 'huge', 'shape', 'proto', 'tree', 'mutate', 'soup'];

function makeFuzzCase(i, seed) {
  const cat = CATS[i % CATS.length], r = rng((seed ^ Math.imul(i + 1, 0x9e3779b1)) >>> 0);
  const int = (n) => Math.floor(r() * n), pick = (a) => a[int(a.length)], bad = (input) => ({ cat, input, expect: false }), good = (input, tree) => ({ cat, input, expect: true, tree });
  const word = () => { let s = ''; for (let n = 1 + int(8); n--;) s += pick('abcdefghijklmnopqrstuvwxyzXYZ0123456789_-.'); return s; };
  if (cat === 'deep') { const d = 1 + int(pick([20, 200, 1200])); const ops = Array.from({ length: d }, () => pick('cr')); let leaf = { type: 'h', text: 'x' }; for (let k = d; k--;) leaf = { type: ops[k] === 'c' ? 'col' : 'row', children: [leaf] }; return good(ops.map((o) => o + '[').join('') + 'h x' + ']'.repeat(d), { root: leaf }); }
  if (cat === 'unbalanced') { const d = 1 + int(pick([5, 100, 600])), miss = 1 + int(d); return bad(pick([() => 'c['.repeat(d) + 'h x' + ']'.repeat(d - miss), () => 'c['.repeat(d) + 'h x' + ']'.repeat(d + miss), () => ']'.repeat(d), () => '['.repeat(d), () => 'c['.repeat(d), () => 'c[[h x]]'])()); }
  if (cat === 'prefix') { const n = int(SAMPLE_WIRE.length - 1); return bad(SAMPLE_WIRE.slice(0, n && n + 1)); }
  if (cat === 'escape') { const e = pick([...'abcefgrux0/\'` ', '\n', '\0', 'é']); return bad(pick([() => 'h "' + word() + '\\' + e + word() + '"', () => 'h "' + word() + '\\', () => 'h "' + word(), () => 'h "' + word() + pick(['\n', '\r', '\r\n']) + word() + '"', () => 'c[h "' + word() + '\\"]', () => 'm "' + word() + '" "' + word() + '\\' + e + '"', () => 'h ' + word() + '"'])()); }
  if (cat === 'indent') { const mix = () => { let s = pick([' \t', '\t ']); for (let n = int(6); n--;) s += pick(' \t'); return s; }; return bad(pick([() => 'col\n' + mix() + 'h ' + word(), () => mix() + 'col', () => 'col\r\n  row\r\n' + mix() + 'h x', () => 'col\n  h x\n' + mix() + '\n'])()); }
  if (cat === 'id') { const id = pick([() => '#', () => '#' + int(10) + word(), () => '#-' + word(), () => '#a' + pick([...'!@$%^&*()+=.,:/\\\'<>?|~`{}#é\0']) + 'b', () => '##' + word(), () => '#\u202e' + 'ab'])(); return bad(pick([() => 'b ' + id + ' Go p', () => 'g ' + id + ' Go 1', () => 'c ' + id + '[h x]', () => 'h ' + id + ' x', () => 'c[r[b ' + id + ' Go]]'])()); }
  if (cat === 'nul') { const a = word(), b = word(); return pick([() => bad('h\0 x'), () => bad('\0'), () => bad('\0' + SAMPLE_WIRE), () => bad(SAMPLE_WIRE + '\0'), () => bad('b #a\0 Go'), () => bad('w T 1\0x2'), () => bad('g #a L 1\0'), () => bad('b #a L p\0'), () => good('h "' + a + '\0' + b + '"', { root: { type: 'h', text: a + '\0' + b } }), () => good('m ' + a + '\0 ' + b, { root: { type: 'm', label: a + '\0', value: b } })])(); }
  if (cat === 'huge') { const n = pick([1024, 8192, 32768]) + int(255), s = pick(['x', ' ', '[', ']', '#', '\u{1f600}', '\\\\']).repeat(n), text = s[0] === '\\' ? s.slice(0, s.length / 2) : s; return pick([() => good('h "' + s + '"', { root: { type: 'h', text } }), () => good('c[h "' + s + '"]', { root: { type: 'col', children: [{ type: 'h', text }] } }), () => bad('h "' + s), () => bad('c[h "' + s + '"'), () => bad('z'.repeat(n)), () => bad('c ' + 'x '.repeat(n >> 2)), () => good(' '.repeat(n) + 'col' + '\n'.repeat(n), { root: { type: 'col', children: [] } })])(); }
  if (cat === 'shape') return bad(pick([() => null, () => undefined, () => int(1e6), () => [SAMPLE_WIRE], () => ({}), () => '', () => ' '.repeat(int(9)), () => '\n'.repeat(1 + int(9)), () => 'h', () => 'h a b', () => 'm a', () => 'm a b c', () => 'c x', () => 'w', () => 'w a 10', () => 'w a 10x', () => 'w a "10x10"', () => 'w a 1x1 z', () => 'g L 1', () => 'g #a L', () => 'g #a L ' + pick(['true', 'yes', '2', 'On', '"1"']), () => 'b Go', () => 'b #a', () => 'b #a L ' + pick(['q', 'Primary', 'pp', '"p"', 'none']), () => 'b #a L p p', () => 'h[t x]', () => 'b #a L[h x]', () => '"h" x', () => pick(['H', 'cc', 'div', 'script', 'x', 'ro', 'colrow']) + ' ' + word(), () => 'h a\nh b', () => 'c[h a]h b', () => 'h a;', () => ';h a', () => 'h a\n  h b', () => 'c[h a]c'])());
  if (cat === 'proto') { const p = pick(PROTO); return bad(pick([() => p, () => p + ' #a Go', () => p + ' #a Go p', () => 'c[' + p + ' #a Go]', () => 'b #a Go ' + p, () => 'c[b #a Go ' + p + ']', () => p + '[h x]', () => 'g #a Go ' + p])()); }
  if (cat === 'tree') {
    const compact = r() < 0.5, nl = pick(['\n', '\r\n']), out = [];
    const text = () => { let s = ''; for (let n = int(14); n--;) s += pick([...'abc XYZ019[];#"\\\n\t.é漢', '\u{1f680}']); return s; };
    const lit = (s) => (/^[^ \t\r\n[\];"#\\]+$/.test(s) && r() < 0.7 ? s : '"' + s.replace(/[\\"]/g, '\\$&').replace(/\n/g, '\\n').replace(/\t/g, '\\t') + '"');
    const gen = (lvl) => {
      const type = lvl < 5 && (lvl === 0 || r() < 0.35) ? pick(['col', 'row', 'win']) : pick(['h', 't', 'm', 'tgl', 'btn']), n = { type }, a = [pick([...OPS].filter((o) => o[1] === type))[0]];
      if (type === 'tgl' || type === 'btn' || r() < 0.3) { n.id = pick('abcXYZ_') + word().replace(/\./g, '_'); a.push('#' + n.id); }
      if (type === 'win') { a.push(lit(n.title = text())); if (r() < 0.5) a.push(n.size = int(2000) + 'x' + int(2000)); }
      if (type === 'h' || type === 't') a.push(lit(n.text = text()));
      if (type === 'm') { a.push(lit(n.label = text())); a.push(lit(n.value = text())); }
      if (type === 'tgl') { a.push(lit(n.label = text())); n.on = r() < 0.5; a.push(n.on ? pick(['on', '1']) : pick(['off', '0'])); }
      if (type === 'btn') { a.push(lit(n.label = text())); if (r() < 0.6) { const v = pick([...VARS]); n.variant = v[1]; a.push(v[0]); } }
      const me = a.join(pick([' ', '  ', compact ? '\t' : ' ']));
      if (!compact) out.push('  '.repeat(lvl) + me);
      if (!n.children && BOX.has(type)) n.children = [];
      const kids = [];
      if (n.children) for (let c = int(5); c--;) { const [k, s] = gen(lvl + 1); n.children.push(k); kids.push(s); }
      return [n, me + (n.children ? pick(['[', ' [']) + kids.join(pick([';', '; ', nl])) + ']' : '')];
    };
    const [root, s] = gen(0);
    return good(compact ? s : out.join(nl), { root });
  }
  if (cat === 'mutate') { let s = SAMPLE_WIRE; for (let n = 1 + int(6); n--;) { const p = int(s.length), c = pick([() => pick('[];"#\\ \t\n\r\0'), () => String.fromCharCode(int(256)), () => String.fromCharCode((s.charCodeAt(p) || 0) ^ (1 << int(8)))])(), len = int(12); s = pick([() => s.slice(0, p) + c + s.slice(p + 1), () => s.slice(0, p) + c + s.slice(p), () => s.slice(0, p) + s.slice(p + 1), () => s.slice(0, p) + s.slice(p + len), () => s.slice(0, p) + s.slice(p, p + len) + s.slice(p)])(); } return { cat, input: s, expect: null }; }
  let s = ''; for (let n = 1 + int(24); n--;) s += pick(['c', 'r', 'h', 't', 'm', 'g', 'b', 'w', 'col', 'row', '[', '[', ']', ']', ';', ' ', ' ', ' ', '\n', '\n  ', '\n    ', '\t', '#a', '#b1', '"x"', '""', '"', 'x', '1', '0', 'p', 'on', '3x4', '\\', '\r']);
  return { cat, input: s, expect: null };
}

test('exact module byte sizes: cosm2-parser.js is 2,471 B and cosm-emitters.js is 2,015 B', () => {
  const parserBuf = fs.readFileSync(new URL('../src/cosm2-parser.js', import.meta.url));
  const emitterBuf = fs.readFileSync(new URL('../src/cosm-emitters.js', import.meta.url));
  assert.equal(parserBuf.length, 2471);
  assert.equal(emitterBuf.length, 2015);
});

test('COSM/2 parser passes 10,400/10,400 adversarial fuzz cases with 0 crashes and 0 invalid accepts', () => {
  let passed = 0, crashes = 0, acceptedInvalid = 0, rejectedValid = 0, wrongTree = 0;
  for (let i = 0; i < 10400; i++) {
    const c = makeFuzzCase(i, 20261223);
    const ref = c.expect === null ? refParse(c.input) : null;
    const want = c.expect === null ? !!ref : c.expect;
    const tree = c.expect === null ? ref : c.tree;
    let got = null, err = null;
    try { got = parseCOSM(c.input); } catch (e) { err = e; }
    if (err && !(err instanceof SyntaxError)) crashes++;
    else if (!want && !err) acceptedInvalid++;
    else if (want && err) rejectedValid++;
    else if (want && !sameTree(got, tree)) wrongTree++;
    else passed++;
  }
  assert.deepEqual({ passed, crashes, acceptedInvalid, rejectedValid, wrongTree }, { passed: 10400, crashes: 0, acceptedInvalid: 0, rejectedValid: 0, wrongTree: 0 });
});

test('COSM/2 parser explicitly rejects inherited Object.prototype keys (constructor, __proto__, toString)', () => {
  for (const k of PROTO) {
    assert.throws(() => parseCOSM(k), SyntaxError);
    assert.throws(() => parseCOSM(`c[${k} #a Go]`), SyntaxError);
    assert.throws(() => parseCOSM(`b #a Go ${k}`), SyntaxError);
  }
});

test('createCosmAuraBridge: applySync, applyPatch, monotonic rev, oversize, fail-closed, prototype pollution', () => {
  const updates = [];
  const bridge = createCosmAuraBridge({ onUpdate: (s) => updates.push(s.cosm.rev) });
  const wire = 'c[h #title "Aura";r[m #intensity intensity 0.72;m #hue hue 210;m #tempo tempo 1.5;m #bleed bleed 10]]';

  const r1 = bridge.applySync({ rev: 1, wire });
  assert.equal(r1.ok, true);
  assert.equal(r1.state.cosm.values.intensity, 0.72);
  assert.equal(r1.state.cosm.values.hue, 210);
  assert.equal(r1.state.cosm.values.tempo, 1.5);
  assert.equal(r1.state.cosm.values.bleed, 10);

  // Valid cosmPatch
  const r2 = bridge.applyPatch({ rev: 2, patch: 'set #intensity value=0.95\nset #hue value=42' });
  assert.equal(r2.ok, true);
  assert.equal(r2.state.cosm.values.intensity, 0.95);
  assert.equal(r2.state.cosm.values.hue, 42);
  assert.equal(r2.state.cosm.rev, 2);

  // Stale rev drop (equal and lower)
  const staleEq = bridge.applyPatch({ rev: 2, patch: 'set #intensity value=0.1' });
  const staleLt = bridge.applySync({ rev: 1, wire });
  assert.equal(staleEq.ok, false);
  assert.equal(staleEq.reason, 'stale_rev');
  assert.equal(staleLt.ok, false);
  assert.equal(staleLt.reason, 'stale_rev');
  assert.equal(bridge.getState().cosm.values.intensity, 0.95);

  // Oversize wire (> 2048 B) and oversize patch (> 512 B)
  const bigWire = 'h "' + 'x'.repeat(MAX_WIRE_BYTES + 10) + '"';
  const bigPatch = 'set #title text="' + 'y'.repeat(MAX_PATCH_BYTES + 10) + '"';
  assert.equal(bridge.applySync({ rev: 3, wire: bigWire }).reason, 'oversize_wire');
  assert.equal(bridge.applyPatch({ rev: 3, patch: bigPatch }).reason, 'oversize_patch');
  assert.equal(bridge.getState().cosm.rev, 2);

  // Prototype pollution rejection (__proto__, constructor, prototype)
  for (const bad of ['__proto__', 'constructor', 'prototype']) {
    assert.equal(bridge.applyPatch({ rev: 3, patch: `set #${bad} value=1` }).reason, 'forbidden_key');
    assert.equal(bridge.applyPatch({ rev: 3, patch: `set #intensity ${bad}=polluted` }).reason, 'forbidden_key');
    const evilExtra = JSON.parse(`{"${bad}":1}`);
    assert.equal(bridge.applySync({ rev: 3, wire, state: evilExtra }).reason, 'forbidden_key');
  }
  assert.equal(({}).polluted, undefined);

  // Malformed wire & patch fail closed, keeping last valid state intact
  assert.equal(bridge.applySync({ rev: 3, wire: 'c[h "unterminated' }).reason, 'parse_error');
  assert.equal(bridge.applyPatch({ rev: 3, patch: 'set #intensity value=0.2 trailing_junk' }).reason, 'bad_patch');
  assert.equal(bridge.getState().cosm.rev, 2);
  assert.equal(bridge.getState().cosm.values.intensity, 0.95);
  assert.equal(bridge.getStats().rejected, 15);
  assert.deepEqual(updates, [1, 2]);
});

test('connectTransfusionRoom syncs initial HTTP state and live WebSocket sync/patch frames', async () => {
  let wsInstance = null;
  class MockWS {
    constructor(url) { this.url = url; this.listeners = {}; wsInstance = this; }
    addEventListener(type, fn) { this.listeners[type] = fn; }
    emit(data) { this.listeners.message?.({ data: JSON.stringify(data) }); }
    close() { this.closed = true; }
  }
  const mockFetch = async () => ({
    ok: true,
    json: async () => ({ rev: 5, wire: 'c[m #intensity intensity 0.4;m #bleed bleed 8]' }),
  });

  const bridge = createCosmAuraBridge({ WebSocket: MockWS, fetch: mockFetch });
  const conn = bridge.connectTransfusionRoom('wss://cosmic.customer0.dev/transfusion/ws', 'https://cosmic.customer0.dev/transfusion/state');
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(conn.getState().cosm.rev, 5);
  assert.equal(conn.getState().cosm.values.intensity, 0.4);

  wsInstance.emit({ type: 'patch', rev: 6, patch: 'set #intensity value=0.88; set #tempo value=2.0' });
  assert.equal(conn.getState().cosm.rev, 6);
  assert.equal(conn.getState().cosm.values.intensity, 0.88);
  assert.equal(conn.getState().cosm.values.tempo, 2);

  // Stale frame over WS dropped
  wsInstance.emit({ type: 'patch', rev: 5, patch: 'set #intensity value=0.01' });
  assert.equal(conn.getState().cosm.values.intensity, 0.88);
  conn.close();
  assert.equal(wsInstance.closed, true);
});

test('normalizeLockAuraState is 100% backward-compatible and maps optional state.cosm.values', () => {
  const plain = normalizeLockAuraState({ mood: 'idle' });
  assert.equal(plain.intensity, 0.5);
  assert.equal(plain.bleed, 6);
  assert.equal('hue' in plain, false);
  assert.equal('tempo' in plain, false);
  assert.equal('cosm' in plain, false);

  const bridged = normalizeLockAuraState({
    mood: 'thinking',
    cosm: { rev: 2, values: { intensity: 0.82, hue: 145, tempo: 1.75, bleed: 12 } },
  });
  assert.equal(bridged.intensity, 0.82);
  assert.equal(bridged.hue, 145);
  assert.equal(bridged.tempo, 1.75);
  assert.equal(bridged.bleed, 12);
  assert.equal(bridged.cosm.rev, 2);
});

test('all 4 cosm-emitters stay <= 220 B and parse cleanly with parseCOSM', () => {
  const cases = [
    ['firstlight', emitFirstlight({ verdict: 'VERIFIED', defectsCaught: 5, defectsTotal: 5, claimId: '568b35c5eeefe98519410d5b', sha256: '0b5dc669d2b195df3bf4e7dc9d00a6dc' })],
    ['scout', emitScout({ grade: 'A+', score: 98, url: 'https://cosmic.customer0.dev/very/long/path/that/should/clamp/cleanly', findings: ['0 console errors', '0px overflow', 'DPR locked'] })],
    ['assay', emitAssay({ status: 'PASS', winner: 'seat-gemini-4-neon', passCount: 12, total: 12, chainDigest: 'a1b2c3d4e5f60718293a' })],
    ['spore', emitSpore({ rev: 42, checkpointId: 'cp_29ed8572-43f', smokeStatus: 200, zeroEgress: true })],
  ];
  for (const [name, wire] of cases) {
    assert.ok(wireBytes(wire) <= MAX_WIRE, `${name} exceeded 220 B: ${wireBytes(wire)}`);
    const ast = parseCOSM(wire);
    assert.equal(ast.v, 1);
    assert.equal(ast.root.type, 'col');
  }
  assert.equal(emitTool('firstlight', { ok: true, claimId: 'c1' }).startsWith('c['), true);
  assert.throws(() => emitTool('unknown', {}), /missing_tool/);
});

test('Worker exposes /cosm2-parser.js and /cosm-emitters.js without breaking /, /4d, /transfusion, /mcp', async () => {
  const pRes = await worker.fetch(new Request('https://cosmic.customer0.dev/cosm2-parser.js'), {});
  assert.equal(pRes.status, 200);
  const pTxt = await pRes.text();
  assert.equal(Buffer.byteLength(pTxt, 'utf8'), 2471);
  assert.equal(pTxt, fs.readFileSync(new URL('../src/cosm2-parser.js', import.meta.url), 'utf8'));

  const eRes = await worker.fetch(new Request('https://cosmic.customer0.dev/cosm-emitters.js'), {});
  assert.equal(eRes.status, 200);
  const eTxt = await eRes.text();
  assert.equal(Buffer.byteLength(eTxt, 'utf8'), 2015);
  assert.equal(eTxt, fs.readFileSync(new URL('../src/cosm-emitters.js', import.meta.url), 'utf8'));

  for (const route of ['/', '/lab/4d', '/lab/transfusion', '/mcp']) {
    const res = await worker.fetch(new Request('https://cosmic.customer0.dev' + route), {});
    assert.equal(res.status, 200, `expected 200 on ${route}, got ${res.status}`);
  }
});
