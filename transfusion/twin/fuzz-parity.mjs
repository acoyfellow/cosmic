#!/usr/bin/env node
// Replays one generated event trace through three hosts and compares every line of output:
//   node    host.mjs on Node's V8 WebAssembly
//   chrome  host.mjs in headless Chrome
//   native  twin.blood inside the cosm-native-ui binary
// While generating, the Node host is also checked against an oracle that uses no WebAssembly.
//
//   node fuzz-parity.mjs [--cases 10000] [--seed 1] [--no-chrome] [--fuzz N] [--write]
//
// --fuzz also runs Blood's coverage-guided target. --write saves the result in receipts.json.
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { Host, LAYOUT_HASH, OFF_REV, replayTrace, sha256Hex, step } from './host.mjs';
import { BROKEN, EMITTERS, LATE, expectedFrame, heart, parseEdit } from './patches.mjs';

const { values: args } = parseArgs({
  options: {
    cases: { type: 'string', default: '10000' },
    seed: { type: 'string', default: '1' },
    fuzz: { type: 'string', default: '0' },
    'no-chrome': { type: 'boolean', default: false },
    write: { type: 'boolean', default: false },
  },
});
const CASES = Number(args.cases);
const SEED = Number(args.seed);
const here = import.meta.dirname;
const blood = process.env.BLOOD ?? 'blood';
const nativeDir = path.join(here, '../../blood/cosm-native-ui');
const sha256 = (x) => crypto.createHash('sha256').update(x).digest('hex');

const corpusRaw = fs.readFileSync(path.join(here, '../corpus/edits.json'));
const corpusSha = sha256(corpusRaw);
assert.equal(corpusSha, fs.readFileSync(path.join(here, '../corpus/SHA256'), 'utf8').trim(), 'corpus is not the frozen one');
const corpus = JSON.parse(corpusRaw).edits.map((e) => ({ ...e, ...parseEdit(e) }));
for (const n of [0, 55, 56, 64, 84, 200]) {
  const m = crypto.randomBytes(n);
  assert.equal(sha256Hex(m), sha256(m));
}

// ---- generator + oracle ----

function rng(seed) {
  let a = seed >>> 0;
  return (n) => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return Math.floor((((t ^ (t >>> 14)) >>> 0) / 2 ** 32) * n);
  };
}
const hex = (v) => (v >>> 0).toString(16).padStart(8, '0');
const f32hex = (x) => hex(new Uint32Array(Float32Array.of(x).buffer)[0]);
const EMPTY = new Uint8Array(4);
const FLOATS = [['xw', 8], ['yw', 12], ['zw', 16], ['w_slice', 20], ['breath', 24]];
const EMITTER_NAMES = Object.keys(EMITTERS);
const LATE_KINDS = Object.entries(LATE);
const KINDS = ['sequence', 'sequence', 'sequence', 'sequence', 'out_of_order', 'out_of_order', 'broken', 'broken', 'late', 'mutated'];

const lines = [];
const nodeOut = [];
const caseOf = [];
const failures = [];
const count = {};
const bump = (key) => { count[key] = (count[key] ?? 0) + 1; };
const usedEdits = new Set();
let oracleFrames = 0;
let lostState = 0;
let convergenceChecks = 0;
let rollbacks = 0;
const broken = {};

function runCase(id) {
  const r = rng(Math.imul(SEED, 0x9e3779b1) + id);
  const kind = KINDS[id % KINDS.length];
  bump(`cases_${kind}`);
  let host;
  // Oracle state. `slots` holds the installed deliveries, newest last. A byte-mutated patch that
  // passes the gate can draw anything, so from then on only parity, counter and layout are checked.
  const s = { counter: 0, xw: 0, yw: 0, zw: 0, w_slice: 0, breath: 0, color: 0 };
  let rev = 0;
  let slots = [];
  let faults = 0;
  let predictable = true;

  const send = (line) => {
    let verdict;
    [host, verdict] = step(host, line);
    const frame = host.frame();
    lines.push(line);
    caseOf.push(id);
    nodeOut.push(`${verdict} ${host.counter} ${host.get(OFF_REV)} ${host.faults} ${sha256Hex(frame)}`);
    return { verdict, frame };
  };
  const fail = (what) => failures.push({ case: id, kind, line: lines.length, what });
  const settle = (frame, what) => {
    if (host.counter !== s.counter || host.get(0) !== LAYOUT_HASH) { lostState++; fail(`lost state after ${what}`); }
    if (!predictable) return;
    while (slots.length && slots.at(-1).failsAt === s.counter) { slots.pop(); faults++; rollbacks++; }
    const want = slots.length ? expectedFrame(slots.at(-1).edit, s) : EMPTY;
    if (Buffer.compare(want, frame)) fail(`frame differs from oracle after ${what}`);
    if (host.get(OFF_REV) !== rev || host.faults !== faults) fail(`rev or faults differ from oracle after ${what}`);
    oracleFrames++;
  };
  const setWord = (off, word) => settle(send(`S ${hex(off)} ${word}`).frame, 'set');
  const nudge = ([key, off]) => { s[key] = Math.fround((r(4001) - 2000) / 1000); setWord(off, f32hex(s[key])); };
  const tick = (n) => { s.counter = (s.counter + n) >>> 0; settle(send(`T ${hex(n)}`).frame, 'tick'); };

  const offer = (d) => {
    const { verdict, frame } = send(`P ${hex(d.rev)} ${Buffer.from(d.bytes).toString('hex')}`);
    bump(`verdict_${verdict}`);
    if (d.mutant) {
      if (verdict === 'accepted') { rev = d.rev; predictable = false; }
    } else {
      let want = d.rev <= rev ? 'stale' : d.want;
      if (want === 'accepted' && d.failsAt === s.counter) want = d.late;
      if (verdict !== want) fail(`${d.name}: expected ${want}, got ${verdict}`);
      if (d.want !== 'accepted') {
        const b = (broken[d.name] ??= { offered: 0, rejected: 0, staleFirst: 0 });
        b.offered++;
        if (verdict !== 'accepted') b.rejected++;
        if (verdict === 'stale') b.staleFirst++; // rejected by rev, so the gate never saw it
      } else if (verdict === 'accepted') {
        bump(`accepted_${d.name}`);
        rev = d.rev;
        slots = [...slots.slice(-1), d];
      }
    }
    settle(frame, d.name);
  };

  send('N');
  s.counter = r(4) === 0 ? 0xfffffffa + r(6) : r(100000);
  setWord(4, hex(s.counter));
  s.color = r(0x1000000);
  setWord(28, hex(s.color));
  for (const f of FLOATS) if (r(2)) nudge(f);

  const makeDelivery = (i, stride) => {
    const edit = corpus[(id + i * stride) % corpus.length];
    usedEdits.add(edit.id);
    const emitter = EMITTER_NAMES[r(EMITTER_NAMES.length)];
    const d = { rev: i + 1, edit, emitter, want: 'accepted', name: `clean_${emitter}` };
    const dice = r(100);
    if (edit.broken) return { ...d, want: 'layout', name: `corpus_layout_dead_${emitter}`, bytes: EMITTERS[emitter](edit) };
    if (dice < ({ broken: 60, out_of_order: 20, sequence: 10 }[kind] ?? 0)) {
      const names = Object.keys(BROKEN);
      const name = names[r(names.length)];
      const [want, make] = BROKEN[name];
      return { ...d, want, name, bytes: make(edit, r) };
    }
    if (kind === 'late' && dice < 50) {
      const [name, make] = LATE_KINDS[r(LATE_KINDS.length)];
      const failsAt = (s.counter + 1 + r(6)) >>> 0;
      return { ...d, name, late: name.slice(5), failsAt, bytes: make(edit, failsAt) };
    }
    if (kind === 'mutated' && dice < 70) {
      const bytes = EMITTERS[emitter](edit);
      for (let k = 1 + r(3); k > 0; k--) bytes[8 + r(bytes.length - 8)] = r(256);
      return { ...d, name: 'mutant', mutant: true, bytes };
    }
    return { ...d, bytes: EMITTERS[emitter](edit) };
  };
  const stride = 1 + r(199);
  const deliveries = Array.from({ length: 3 + r(6) }, (_, i) => makeDelivery(i, stride));
  const order = [...deliveries];
  if (kind === 'out_of_order') {
    for (let i = order.length - 1; i > 0; i--) { const j = r(i + 1); [order[i], order[j]] = [order[j], order[i]]; }
    order.push(order[r(order.length)]);
  }
  for (const d of order) {
    offer(d);
    if (r(2)) tick(1 + r(3));
    if (r(4) === 0) nudge(FLOATS[r(5)]);
  }
  if (kind === 'out_of_order') {
    // Any delivery order must end on the newest valid patch.
    const newest = deliveries.findLast((d) => d.want === 'accepted');
    const want = newest ? expectedFrame(newest.edit, s) : EMPTY;
    convergenceChecks++;
    if (Buffer.compare(want, host.frame()) || host.get(OFF_REV) !== (newest?.rev ?? 0)) fail('out-of-order delivery did not converge');
  }
}

let t0 = performance.now();
for (let id = 0; id < CASES; id++) runCase(id);
const nodeMs = Math.round(performance.now() - t0);
const traceText = lines.join('\n');
console.error(`generated ${CASES} cases, ${lines.length} events, ${failures.length} oracle failures (${nodeMs} ms)`);

// ---- the other two hosts ----

function diff(text, reference = nodeOut) {
  const got = text.trimEnd().split('\n');
  let mismatches = Math.abs(got.length - reference.length);
  let first = null;
  for (let i = 0; i < Math.min(got.length, reference.length); i++) {
    if (got[i] === reference[i]) continue;
    mismatches++;
    first ??= { case: caseOf[i], event: lines[i], node: reference[i], other: got[i] };
  }
  return { lines: got.length, mismatches, first };
}

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'twin-'));
const bin = path.join(tmp, 'cosm-native-ui');
execFileSync(blood, ['build', '--release', '-o', bin], { cwd: nativeDir, stdio: ['ignore', 2, 2] });
const tracePath = path.join(tmp, 'trace.txt');
const outPath = path.join(tmp, 'native.txt');
fs.writeFileSync(tracePath, traceText);
t0 = performance.now();
execFileSync(bin, ['--twin', tracePath, outPath]);
const nativeMs = Math.round(performance.now() - t0);
const nativeText = fs.readFileSync(outPath, 'utf8');
const native = diff(nativeText);

// ---- Heart's canonical parity hash ----
// Heart hashes each draw list on one fixed state. Blood must give the same hash for every corpus edit
// and emitter, or both must reject the layout.
const canonical = { hashesCompared: 0, bothRejected: 0, mismatches: 0 };
{
  const state = [[4, hex(4812)], [8, f32hex(0.5)], [12, f32hex(0.25)], [16, f32hex(0.125)]].map(([off, v]) => `S ${hex(off)} ${v}`);
  const events = [];
  const want = [];
  for (const edit of corpus) {
    for (const emit of Object.values(EMITTERS)) {
      const bytes = emit(edit);
      want.push(await heart.verify(bytes).then((v) => v.parity, (e) => { if (e instanceof heart.Rejected) return e.stage; throw e; }));
      events.push('N', ...state, `P ${hex(1)} ${Buffer.from(bytes).toString('hex')}`);
    }
  }
  fs.writeFileSync(tracePath, events.join('\n'));
  execFileSync(bin, ['--twin', tracePath, outPath]);
  const got = fs.readFileSync(outPath, 'utf8').trimEnd().split('\n').filter((_, i) => i % 6 === 5).map((l) => l.split(' '));
  assert.equal(got.length, want.length);
  got.forEach((f, i) => {
    if (f[0] === 'accepted' && f.at(-1) === want[i]) canonical.hashesCompared++;
    else if (f[0] === 'layout' && want[i] === 'layout') canonical.bothRejected++;
    else canonical.mismatches++;
  });
}

async function chromeReplay() {
  const page = `<script type=module>
    import { replayTrace } from '/host.mjs';
    let body;
    try { body = replayTrace((await (await fetch('/trace.txt')).text()).split('\\n')).join('\\n') + '\\n'; }
    catch (e) { body = 'error ' + e.stack; }
    await fetch('/result', { method: 'POST', headers: { 'x-ua': navigator.userAgent }, body });
  </script>`;
  const chromePath = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
  const server = http.createServer();
  let child;
  try {
    return await new Promise((resolve, reject) => {
      server.on('request', (req, res) => {
        if (req.url === '/result') {
          const parts = [];
          req.on('data', (d) => parts.push(d));
          req.on('end', () => { res.end(); resolve({ text: Buffer.concat(parts).toString(), ua: req.headers['x-ua'] }); });
        } else if (req.url === '/host.mjs') {
          res.setHeader('content-type', 'text/javascript');
          res.end(fs.readFileSync(path.join(here, 'host.mjs')));
        } else if (req.url === '/trace.txt') {
          res.end(traceText);
        } else {
          res.setHeader('content-type', 'text/html');
          res.end(page);
        }
      });
      server.listen(0, '127.0.0.1', () => {
        child = spawn(chromePath, ['--headless=new', '--no-first-run', `--user-data-dir=${path.join(tmp, 'chrome')}`, `http://127.0.0.1:${server.address().port}/`], { stdio: 'ignore' });
        child.on('error', reject);
      });
      setTimeout(() => reject(new Error('chrome timed out')), 240000).unref();
    });
  } finally {
    if (child?.pid) { const gone = new Promise((done) => child.on('exit', done)); child.kill(); await gone; }
    server.closeAllConnections();
    server.close();
  }
}
let chrome = null;
if (!args['no-chrome']) {
  t0 = performance.now();
  const { text, ua } = await chromeReplay();
  chrome = { ...diff(text), userAgent: ua, ms: Math.round(performance.now() - t0) };
}

// ---- can the comparison fail at all? ----
// Each sabotaged host drops one guarantee; native output must stop matching it.
const SABOTAGE = {
  accepts_any_layout: class extends Host { layoutOk() { return true; } },
  accepts_stale_revs: class extends Host { offer(rev, b) { this.set(OFF_REV, 0); return super.offer(rev, b); } },
  loses_counter_on_swap: class extends Host { offer(rev, b) { const v = super.offer(rev, b); if (v === 'accepted') this.set(4, 0); return v; } },
};
const sampleLines = lines.slice(0, 20000);
const nativeSample = nativeText.split('\n').slice(0, sampleLines.length).join('\n');
const sabotage = Object.fromEntries(Object.entries(SABOTAGE).map(([k, H]) => [k, diff(nativeSample, replayTrace(sampleLines, H)).mismatches]));

// ---- Blood coverage-guided fuzzing ----
let bloodFuzz = null;
if (Number(args.fuzz)) {
  const log = execFileSync(blood, ['test', '--fuzz', args.fuzz, '-k', 'twin fuzz'], { cwd: nativeDir, encoding: 'utf8' });
  const m = log.match(/pass cases=(\d+) corpus=(\d+) edges=(\d+)/);
  assert(m, `Blood fuzzing did not pass:\n${log}`);
  bloodFuzz = { cases: +m[1], corpus: +m[2], edges: +m[3] };
}

const sum = (key) => Object.values(broken).reduce((n, b) => n + b[key], 0);
const mismatches = native.mismatches + (chrome?.mismatches ?? 0) + canonical.mismatches;
const pass = CASES > 0 && !failures.length && !mismatches && !lostState
  && sum('offered') === sum('rejected') && Object.values(sabotage).every((n) => n > 0);
const receipt = {
  abi: 'v1.1 (5-op draw list, no data segment)',
  pass,
  cases: CASES,
  seed: SEED,
  events: lines.length,
  parityMismatches: mismatches,
  lostStateRegressions: lostState,
  brokenPatches: { offered: sum('offered'), rejected: sum('rejected'), staleFirst: sum('staleFirst'), byKind: broken },
  oracle: { failures: failures.length, framesChecked: oracleFrames, convergenceChecks, rollbacks },
  heartCanonicalHash: canonical,
  hosts: {
    node: { version: process.version, ms: nodeMs },
    native: { linesCompared: native.lines, mismatches: native.mismatches, ms: nativeMs },
    chrome: chrome && { linesCompared: chrome.lines, mismatches: chrome.mismatches, ms: chrome.ms, userAgent: chrome.userAgent },
  },
  sabotageMismatches: sabotage,
  bloodFuzz,
  counts: count,
  emitters: EMITTER_NAMES,
  corpusSha256: corpusSha,
  corpusEditsUsed: usedEdits.size,
  sourceSha256: Object.fromEntries(['twin/host.mjs', 'twin/patches.mjs', 'scalpel/emit.mjs', '../src/lab/transfusion-runtime.js', '../blood/cosm-native-ui/twin.blood', '../blood/cosm-native-ui/main.blood', '../blood/cosm-native-ui/twin_tests.blood']
    .map((f) => [f, sha256(fs.readFileSync(path.join(here, '..', f)))])),
  traceSha256: sha256(traceText),
  nodeOutputSha256: sha256(nodeOut.join('\n') + '\n'),
  nativeOutputSha256: sha256(nativeText),
  blood: execFileSync(blood, ['--version'], { encoding: 'utf8' }).trim(),
};
console.log(JSON.stringify(receipt, null, 2));
if (args.write) {
  const file = path.join(here, 'receipts.json');
  const all = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file)) : {};
  fs.writeFileSync(file, JSON.stringify({ ...all, parity: { ...all.parity, [`seed ${SEED}`]: receipt } }, null, 2) + '\n');
}
if (failures.length) console.error('oracle failures:', failures.slice(0, 5));
if (native.first) console.error('native mismatch:', native.first);
if (chrome?.first) console.error('chrome mismatch:', chrome.first);
fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
process.exitCode = pass ? 0 : 1;
