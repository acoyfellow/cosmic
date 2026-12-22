// crdt-patch.mjs — zero-dependency commutative LWW-Element-Set CRDT over COSM patch ops.
//
// Wire format (one op per line; blank lines and `//` comments are ignored):
//
//   set #<id> <key>=<value> @<lamport>:<actor>
//   add <type> #<id> [<positional>...] [key=value...] @<lamport>:<actor>
//   del #<id> @<lamport>:<actor>

const NAME_RE = /^[A-Za-z_][A-Za-z0-9_-]*$/;
const NUM_RE = /^\d+$/;
const ID_RE = /^[A-Za-z0-9_.:-]+$/;
const ACTOR_RE = /^[A-Za-z0-9_.:-]+$/;
const TYPE_RE = /^[A-Za-z][A-Za-z0-9_-]*$/;
const TAG_RE = /^@(\d+):([A-Za-z0-9_.:-]+)$/;
const DEL_TIE = '\uffff';

export class CosmPatchError extends Error {
  constructor(message) {
    super(message);
    this.name = 'CosmPatchError';
  }
}

function cmpStr(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}

function unescapeChar(c) {
  if (c === 'n') return '\n';
  if (c === 't') return '\t';
  if (c === 'r') return '\r';
  return c;
}

export function tokenize(line) {
  const src = String(line);
  const toks = [];
  const n = src.length;
  let i = 0;
  while (i < n) {
    while (i < n && (src[i] === ' ' || src[i] === '\t')) i++;
    if (i >= n) break;
    let buf = '';
    let quoted = false;
    let first = true;
    while (i < n && src[i] !== ' ' && src[i] !== '\t') {
      const c = src[i];
      if (c === '"') {
        if (first) quoted = true;
        i++;
        let closed = false;
        while (i < n) {
          if (src[i] === '"') {
            i++;
            closed = true;
            break;
          }
          if (src[i] === '\\' && i + 1 < n) {
            buf += unescapeChar(src[i + 1]);
            i += 2;
          } else {
            buf += src[i];
            i++;
          }
        }
        if (!closed) throw new CosmPatchError(`unterminated quote in: ${src}`);
      } else if (c === '\\' && i + 1 < n) {
        buf += unescapeChar(src[i + 1]);
        i += 2;
      } else {
        buf += c;
        i++;
      }
      first = false;
    }
    toks.push({ text: buf, quoted });
  }
  return toks;
}

export function quoteToken(value) {
  const s = String(value);
  if (s === '') return '""';
  const needsQuote = /[\s"\\]/.test(s) || s[0] === '#' || s[0] === '@' || s.includes('=');
  if (!needsQuote) return s;
  return (
    '"' +
    s
      .replace(/\\/g, '\\\\')
      .replace(/"/g, '\\"')
      .replace(/\n/g, '\\n')
      .replace(/\r/g, '\\r')
      .replace(/\t/g, '\\t') +
    '"'
  );
}

export function parseNodeTokens(tokens, where = 'node') {
  let type = null;
  let id = null;
  let pos = 0;
  const attrs = {};
  for (const tok of tokens) {
    const text = tok.text;
    if (type === null) {
      if (tok.quoted || !TYPE_RE.test(text)) {
        throw new CosmPatchError(`invalid node type "${text}" in ${where}`);
      }
      type = text;
      continue;
    }
    if (id === null && !tok.quoted && text[0] === '#') {
      const cand = text.slice(1);
      if (!ID_RE.test(cand)) throw new CosmPatchError(`invalid node id "${text}" in ${where}`);
      id = cand;
      continue;
    }
    if (!tok.quoted) {
      const eq = text.indexOf('=');
      if (eq > 0) {
        const k = text.slice(0, eq);
        if (NAME_RE.test(k)) {
          attrs[k] = text.slice(eq + 1);
          continue;
        }
      }
    }
    attrs[String(pos)] = text;
    pos++;
  }
  if (type === null) throw new CosmPatchError(`missing node type in ${where}`);
  if (id === null) throw new CosmPatchError(`missing #id in ${where}`);
  return { type, id, attrs };
}

export function parseNode(text) {
  const toks = tokenize(String(text));
  if (!toks.length) throw new CosmPatchError('empty node');
  return parseNodeTokens(toks, `node "${text}"`);
}

export function formatNodeTokens(node) {
  const attrs = node.attrs || {};
  const numKeys = Object.keys(attrs)
    .filter((k) => NUM_RE.test(k))
    .sort((a, b) => Number(a) - Number(b));
  const contiguous = numKeys.every((k, i) => Number(k) === i);
  const parts = [node.type, '#' + node.id];
  const kv = [];
  if (contiguous) {
    for (const k of numKeys) parts.push(quoteToken(attrs[k]));
  } else {
    for (const k of numKeys) kv.push([k, attrs[k]]);
  }
  for (const k of Object.keys(attrs)) {
    if (NUM_RE.test(k)) continue;
    kv.push([k, attrs[k]]);
  }
  kv.sort((a, b) => cmpStr(a[0], b[0]));
  for (const [k, v] of kv) parts.push(`${k}=${quoteToken(v)}`);
  return parts.join(' ');
}

function readId(tok, src) {
  if (tok.quoted || tok.text[0] !== '#') {
    throw new CosmPatchError(`expected #<id> — got "${tok.text}" in: ${src}`);
  }
  const id = tok.text.slice(1);
  if (!ID_RE.test(id)) throw new CosmPatchError(`invalid node id "${tok.text}" in: ${src}`);
  return id;
}

export function parseOp(line) {
  const src = String(line);
  const toks = tokenize(src);
  if (!toks.length) throw new CosmPatchError('empty op line');
  const head = toks[0].text;
  const tagTok = toks[toks.length - 1];
  const m = TAG_RE.exec(tagTok.text);
  if (!m || tagTok.quoted) {
    throw new CosmPatchError(`op is missing a trailing @<lamport>:<actor> tag: ${src}`);
  }
  const lamport = Number(m[1]);
  if (!Number.isSafeInteger(lamport)) throw new CosmPatchError(`invalid lamport clock: ${src}`);
  const actor = m[2];
  const body = toks.slice(1, -1);
  if (head === 'set') {
    if (body.length !== 2) {
      throw new CosmPatchError(`set expects "set #<id> <key>=<value> @clock:actor" — got: ${src}`);
    }
    const id = readId(body[0], src);
    const kv = body[1].text;
    const eq = kv.indexOf('=');
    if (eq <= 0) throw new CosmPatchError(`set expects key=value — got: ${src}`);
    const key = kv.slice(0, eq);
    if (!NAME_RE.test(key) && !NUM_RE.test(key)) {
      throw new CosmPatchError(`invalid set key "${key}" in: ${src}`);
    }
    return { kind: 'set', id, key, value: kv.slice(eq + 1), lamport, actor };
  }
  if (head === 'del') {
    if (body.length !== 1) {
      throw new CosmPatchError(`del expects "del #<id> @clock:actor" — got: ${src}`);
    }
    return { kind: 'del', id: readId(body[0], src), lamport, actor };
  }
  if (head === 'add') {
    if (!body.length) throw new CosmPatchError(`add expects a node: ${src}`);
    const node = parseNodeTokens(body, `add "${src}"`);
    return { kind: 'add', id: node.id, node, lamport, actor };
  }
  throw new CosmPatchError(`unknown op "${head}": ${src}`);
}

export function formatOp(op) {
  const tag = `@${op.lamport}:${op.actor}`;
  if (op.kind === 'set') return `set #${op.id} ${op.key}=${quoteToken(op.value)} ${tag}`;
  if (op.kind === 'del') return `del #${op.id} ${tag}`;
  if (op.kind === 'add') {
    const node = op.node || { type: op.type, id: op.id, attrs: op.attrs || {} };
    return `add ${formatNodeTokens(node)} ${tag}`;
  }
  throw new CosmPatchError(`unknown op kind "${op.kind}"`);
}

export function parsePatch(text) {
  const ops = [];
  const lines = String(text).split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i].trim();
    if (!raw || raw.startsWith('//')) continue;
    try {
      ops.push(parseOp(raw));
    } catch (err) {
      throw new CosmPatchError(`line ${i + 1}: ${err.message}`);
    }
  }
  return ops;
}

export function compareWrite(a, b) {
  if (a.lamport !== b.lamport) return a.lamport < b.lamport ? -1 : 1;
  if (a.actor !== b.actor) return a.actor < b.actor ? -1 : 1;
  const at = a.tie === undefined ? '' : a.tie;
  const bt = b.tie === undefined ? '' : b.tie;
  if (at === bt) return 0;
  return at < bt ? -1 : 1;
}

export function compareClock(a, b) {
  if (a.lamport !== b.lamport) return a.lamport < b.lamport ? -1 : 1;
  return cmpStr(a.actor, b.actor);
}

function normalizeNode(node) {
  if (!node || typeof node !== 'object') throw new CosmPatchError('node must be an object');
  const type = String(node.type ?? '');
  if (!TYPE_RE.test(type)) throw new CosmPatchError(`invalid node type "${type}"`);
  const id = String(node.id ?? '');
  if (!ID_RE.test(id)) throw new CosmPatchError(`invalid node id "${id}"`);
  const attrs = {};
  for (const [k, v] of Object.entries(node.attrs || {})) {
    if (!NAME_RE.test(k) && !NUM_RE.test(k)) throw new CosmPatchError(`invalid attr key "${k}"`);
    attrs[k] = String(v);
  }
  return { type, id, attrs };
}

function validateOp(op) {
  if (!op || typeof op !== 'object') throw new CosmPatchError('op must be an object');
  if (op.kind !== 'set' && op.kind !== 'add' && op.kind !== 'del') {
    throw new CosmPatchError(`unknown op kind "${op.kind}"`);
  }
  if (!Number.isSafeInteger(op.lamport) || op.lamport < 0) {
    throw new CosmPatchError(`invalid lamport clock: ${op.lamport}`);
  }
  if (typeof op.actor !== 'string' || !ACTOR_RE.test(op.actor)) {
    throw new CosmPatchError(`invalid actor id: ${op.actor}`);
  }
  if (typeof op.id !== 'string' || !ID_RE.test(op.id)) {
    throw new CosmPatchError(`invalid node id: ${op.id}`);
  }
  if (op.kind === 'set') {
    if (typeof op.key !== 'string' || (!NAME_RE.test(op.key) && !NUM_RE.test(op.key))) {
      throw new CosmPatchError(`invalid set key: ${op.key}`);
    }
  }
}

function attrsOf(node) {
  const out = {};
  const keys = [...node.regs.keys()].sort(cmpStr);
  for (const k of keys) out[k] = node.regs.get(k).value;
  return out;
}

function cloneAdd(w) {
  return {
    lamport: w.lamport,
    actor: w.actor,
    node: { type: w.node.type, id: w.node.id, attrs: { ...w.node.attrs } },
    tie: w.tie,
  };
}

function cloneReg(w) {
  return { lamport: w.lamport, actor: w.actor, value: w.value, tie: w.tie };
}

export class PatchReplica {
  constructor(actor = 'local') {
    if (typeof actor !== 'string' || !ACTOR_RE.test(actor)) {
      throw new CosmPatchError(`invalid actor id: ${actor}`);
    }
    this.actor = actor;
    this.clock = 0;
    this.appliedOps = 0;
    this._nodes = new Map();
  }

  _node(id, create = false) {
    let n = this._nodes.get(id);
    if (!n && create) {
      n = { add: null, del: null, regs: new Map() };
      this._nodes.set(id, n);
    }
    return n || null;
  }

  _writeReg(node, key, write) {
    const cur = node.regs.get(key);
    if (!cur || compareWrite(write, cur) > 0) {
      node.regs.set(key, write);
      return true;
    }
    return false;
  }

  _isPresent(node) {
    if (!node || !node.add) return false;
    if (!node.del) return true;
    return compareWrite(node.add, node.del) > 0;
  }

  applyOp(op) {
    if (typeof op === 'string') op = parseOp(op);
    validateOp(op);
    const node = this._node(op.id, true);
    let changed = false;
    if (op.kind === 'add') {
      const payload = normalizeNode(op.node || { type: op.type, id: op.id, attrs: op.attrs });
      if (payload.id !== op.id) {
        throw new CosmPatchError(`add payload id "${payload.id}" does not match op id "${op.id}"`);
      }
      const write = {
        lamport: op.lamport,
        actor: op.actor,
        node: payload,
        tie: formatNodeTokens(payload),
      };
      if (!node.add || compareWrite(write, node.add) > 0) {
        node.add = write;
        changed = true;
      }
      for (const [k, v] of Object.entries(payload.attrs)) {
        const reg = { lamport: op.lamport, actor: op.actor, value: v, tie: v };
        if (this._writeReg(node, k, reg)) changed = true;
      }
    } else if (op.kind === 'set') {
      const reg = {
        lamport: op.lamport,
        actor: op.actor,
        value: String(op.value),
        tie: String(op.value),
      };
      if (this._writeReg(node, op.key, reg)) changed = true;
    } else {
      const write = { lamport: op.lamport, actor: op.actor, tie: DEL_TIE };
      if (!node.del || compareWrite(write, node.del) > 0) {
        node.del = write;
        changed = true;
      }
    }
    if (op.lamport > this.clock) this.clock = op.lamport;
    this.appliedOps++;
    return changed;
  }

  applyPatch(text) {
    const ops = parsePatch(text);
    let changed = 0;
    for (const op of ops) if (this.applyOp(op)) changed++;
    return { lines: ops.length, changed };
  }

  merge(other) {
    if (!other || !(other._nodes instanceof Map)) {
      throw new CosmPatchError('merge expects another PatchReplica');
    }
    for (const [id, src] of other._nodes) {
      const dst = this._node(id, true);
      if (src.add && (!dst.add || compareWrite(src.add, dst.add) > 0)) dst.add = cloneAdd(src.add);
      if (src.del && (!dst.del || compareWrite(src.del, dst.del) > 0)) dst.del = { ...src.del };
      for (const [k, w] of src.regs) this._writeReg(dst, k, cloneReg(w));
    }
    if (other.clock > this.clock) this.clock = other.clock;
    return this;
  }

  nextClock() {
    return ++this.clock;
  }

  set(id, key, value) {
    const op = { kind: 'set', id, key, value: String(value), lamport: this.nextClock(), actor: this.actor };
    this.applyOp(op);
    return formatOp(op);
  }

  add(nodeTextOrNode) {
    const node = typeof nodeTextOrNode === 'string' ? parseNode(nodeTextOrNode) : normalizeNode(nodeTextOrNode);
    const op = { kind: 'add', id: node.id, node, lamport: this.nextClock(), actor: this.actor };
    this.applyOp(op);
    return formatOp(op);
  }

  del(id) {
    const op = { kind: 'del', id, lamport: this.nextClock(), actor: this.actor };
    this.applyOp(op);
    return formatOp(op);
  }

  has(id) {
    return this._isPresent(this._node(id));
  }

  get(id) {
    const node = this._node(id);
    if (!this._isPresent(node)) return null;
    return { type: node.add.node.type, attrs: attrsOf(node) };
  }

  ids() {
    const out = [];
    for (const [id, node] of this._nodes) if (this._isPresent(node)) out.push(id);
    out.sort(cmpStr);
    return out;
  }

  snapshot() {
    const ids = [...this._nodes.keys()].sort(cmpStr);
    return {
      clock: this.clock,
      nodes: ids.map((id) => {
        const n = this._nodes.get(id);
        return {
          id,
          present: this._isPresent(n),
          type: n.add ? n.add.node.type : null,
          attrs: attrsOf(n),
          add: n.add ? { lamport: n.add.lamport, actor: n.add.actor } : null,
          del: n.del ? { lamport: n.del.lamport, actor: n.del.actor } : null,
        };
      }),
    };
  }

  stats() {
    let present = 0;
    let tombstones = 0;
    let registers = 0;
    for (const node of this._nodes.values()) {
      if (this._isPresent(node)) present++;
      if (node.add && node.del && !this._isPresent(node)) tombstones++;
      registers += node.regs.size;
    }
    return { nodes: this._nodes.size, present, tombstones, registers, appliedOps: this.appliedOps, clock: this.clock };
  }

  toCosm() {
    const present = [];
    for (const [id, node] of this._nodes) if (this._isPresent(node)) present.push(id);
    present.sort(cmpStr);
    const presentSet = new Set(present);
    const childrenOf = new Map();
    const roots = [];
    for (const id of present) {
      const attrs = attrsOf(this._nodes.get(id));
      let parent = null;
      if (attrs.parent !== undefined) {
        const p = String(attrs.parent).replace(/^#/, '');
        if (p && p !== id && presentSet.has(p)) parent = p;
      }
      if (parent) {
        if (!childrenOf.has(parent)) childrenOf.set(parent, []);
        childrenOf.get(parent).push(id);
      } else {
        roots.push(id);
      }
    }
    const lines = [];
    const visited = new Set();
    const emit = (id, depth) => {
      if (visited.has(id)) return;
      visited.add(id);
      const node = this._nodes.get(id);
      lines.push('  '.repeat(depth) + formatNodeTokens({ type: node.add.node.type, id, attrs: attrsOf(node) }));
      const kids = childrenOf.get(id);
      if (kids) for (const k of kids) emit(k, depth + 1);
    };
    for (const r of roots) emit(r, 0);
    for (const id of present) if (!visited.has(id)) emit(id, 0);
    return lines.join('\n');
  }

  toPatch() {
    const lines = [];
    const ids = [...this._nodes.keys()].sort(cmpStr);
    for (const id of ids) {
      const n = this._nodes.get(id);
      if (n.add) lines.push(formatOp({ kind: 'add', id, node: n.add.node, lamport: n.add.lamport, actor: n.add.actor }));
      for (const k of [...n.regs.keys()].sort(cmpStr)) {
        const w = n.regs.get(k);
        lines.push(formatOp({ kind: 'set', id, key: k, value: w.value, lamport: w.lamport, actor: w.actor }));
      }
      if (n.del) lines.push(formatOp({ kind: 'del', id, lamport: n.del.lamport, actor: n.del.actor }));
    }
    return lines.join('\n');
  }
}

export default PatchReplica;
