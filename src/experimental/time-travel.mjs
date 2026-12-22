/**
 * time-travel.mjs — COSM Click-to-Patch Causality & Time Travel.
 * Zero-dependency ESM.
 */

const clone = (v) => (v === undefined ? undefined : structuredClone(v));

function isPlainObject(v) {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}

function pathToString(path) {
  return Array.isArray(path) ? path.join('.') : String(path);
}

export function toPath(path) {
  if (Array.isArray(path)) {
    if (path.length === 0) throw new Error('patch path must not be empty');
    for (const seg of path) {
      if (typeof seg !== 'string' || seg.length === 0) {
        throw new Error(`invalid path segment: ${JSON.stringify(seg)}`);
      }
    }
    return path.slice();
  }
  if (typeof path === 'string') {
    const parts = path.split('.');
    if (parts.some((p) => p.length === 0)) throw new Error(`invalid path: ${path}`);
    return parts;
  }
  throw new TypeError('patch path must be a string or string[]');
}

export function nodeIdForPath(path) {
  const p = toPath(path);
  if (p[0] === 'nodes' && p.length >= 2) return p[1];
  return p[0];
}

function parentOf(spec, path) {
  let cur = spec;
  for (let i = 0; i < path.length - 1; i++) {
    const seg = path[i];
    if (!isPlainObject(cur) || !(seg in cur)) {
      throw new Error(`patch path missing: ${pathToString(path)} (no "${seg}")`);
    }
    cur = cur[seg];
  }
  if (!isPlainObject(cur)) {
    throw new Error(`patch parent is not an object: ${pathToString(path)}`);
  }
  return cur;
}

export function applyPatch(spec, patch) {
  if (!patch || typeof patch !== 'object') throw new TypeError('patch must be an object');
  const { op } = patch;
  const path = toPath(patch.path);
  const parent = parentOf(spec, path);
  const key = path[path.length - 1];
  switch (op) {
    case 'add':
      if (key in parent) throw new Error(`add: ${pathToString(path)} already exists`);
      parent[key] = clone(patch.value);
      break;
    case 'set':
      if (!(key in parent)) throw new Error(`set: ${pathToString(path)} does not exist`);
      parent[key] = clone(patch.value);
      break;
    case 'del':
      if (!(key in parent)) throw new Error(`del: ${pathToString(path)} does not exist`);
      delete parent[key];
      break;
    default:
      throw new Error(`unknown op: ${JSON.stringify(op)}`);
  }
  return spec;
}

export class CosmLog {
  constructor() {
    this.patches = [];
    this.provenance = Object.create(null);
  }
  get length() { return this.patches.length; }
  append(op, path, value, meta = {}) {
    const p = toPath(path);
    const index = this.patches.length;
    const nodeId = meta.nodeId ?? nodeIdForPath(p);
    const patch = { index, op, path: p, nodeId, ts: meta.ts ?? Date.now() };
    if (op === 'add' || op === 'set') patch.value = clone(value);
    this.patches.push(patch);
    this.provenance[nodeId] = { index, op, path: p };
    return patch;
  }
  add(path, value, meta) { return this.append('add', path, value, meta); }
  set(path, value, meta) { return this.append('set', path, value, meta); }
  del(path, meta) { return this.append('del', path, undefined, meta); }
  addNode(node, meta) {
    if (!node || typeof node.id !== 'string') throw new Error('addNode: node.id required');
    return this.append('add', ['nodes', node.id], node, { nodeId: node.id, ...meta });
  }
  setProp(nodeId, key, value, meta) {
    return this.append('set', ['nodes', nodeId, key], value, { nodeId, ...meta });
  }
  delNode(nodeId, meta) {
    return this.append('del', ['nodes', nodeId], undefined, { nodeId, ...meta });
  }
  replayAt(baseSpec, index) { return replayAt(baseSpec, this, index); }
  hitToPatch(rects, x, y) { return hitToPatch(rects, this.provenance, x, y, this.patches); }
  countForNode(nodeId) {
    let n = 0;
    for (const p of this.patches) if (p.nodeId === nodeId) n++;
    return n;
  }
}

function logToPatches(log) {
  if (Array.isArray(log)) return log;
  if (log && Array.isArray(log.patches)) return log.patches;
  throw new TypeError('log must be a CosmLog or an array of patches');
}

export function replayAt(baseSpec, log, index) {
  const patches = logToPatches(log);
  if (!Number.isInteger(index)) throw new TypeError('index must be an integer');
  if (index < -1) throw new RangeError(`index ${index} out of range (-1..${patches.length - 1})`);
  const stop = Math.min(index, patches.length - 1);
  const spec = clone(baseSpec);
  for (let i = 0; i <= stop; i++) {
    const p = patches[i];
    if (p.index !== undefined && p.index !== i) {
      throw new Error(`log out of order at position ${i}: patch.index=${p.index}`);
    }
    applyPatch(spec, p);
  }
  return spec;
}

export function provenanceAt(baseSpec, log, index) {
  const patches = logToPatches(log);
  if (!Number.isInteger(index)) throw new TypeError('index must be an integer');
  if (index < -1) throw new RangeError(`index ${index} out of range`);
  const stop = Math.min(index, patches.length - 1);
  const prov = Object.create(null);
  for (let i = 0; i <= stop; i++) {
    const p = patches[i];
    const nodeId = p.nodeId ?? nodeIdForPath(p.path);
    prov[nodeId] = { index: i, op: p.op, path: toPath(p.path) };
  }
  return prov;
}

export function branchAt(log, index) {
  const patches = logToPatches(log);
  if (!Number.isInteger(index)) throw new TypeError('index must be an integer');
  const stop = Math.min(index, patches.length - 1);
  const out = new CosmLog();
  for (let i = 0; i <= stop; i++) {
    const p = patches[i];
    out.append(p.op, p.path, p.value, { nodeId: p.nodeId, ts: p.ts });
  }
  return out;
}

export function pointInRect(rect, x, y) {
  const rx = rect.x ?? rect.left ?? 0;
  const ry = rect.y ?? rect.top ?? 0;
  const rw = rect.w ?? rect.width ?? 0;
  const rh = rect.h ?? rect.height ?? 0;
  return x >= rx && x < rx + rw && y >= ry && y < ry + rh;
}

export function specToRects(spec) {
  const nodes = (spec && spec.nodes) || {};
  const rects = [];
  for (const id of Object.keys(nodes)) {
    const n = nodes[id];
    if (!n || typeof n !== 'object') continue;
    if (n.x === undefined || n.y === undefined || n.w === undefined || n.h === undefined) continue;
    if (n.visible === false) continue;
    rects.push({ nodeId: id, id, x: n.x, y: n.y, w: n.w, h: n.h, z: n.z ?? 0 });
  }
  rects.sort((a, b) => (a.z - b.z) || (a.nodeId < b.nodeId ? -1 : a.nodeId > b.nodeId ? 1 : 0));
  return rects;
}

function provLookup(provenance, nodeId) {
  if (!provenance) return undefined;
  if (provenance instanceof Map) return provenance.get(nodeId);
  return provenance[nodeId];
}

export function hitToPatch(rects, provenance, x, y, log) {
  if (!Array.isArray(rects)) throw new TypeError('rects must be an array');
  if (typeof x !== 'number' || typeof y !== 'number') throw new TypeError('x and y must be numbers');
  let hit = null;
  for (let i = rects.length - 1; i >= 0; i--) {
    if (pointInRect(rects[i], x, y)) { hit = rects[i]; break; }
  }
  if (!hit) return null;
  const nodeId = hit.nodeId ?? hit.id;
  let entry = provLookup(provenance, nodeId);
  if (typeof entry === 'number') {
    const p = Array.isArray(log) ? log[entry] : undefined;
    entry = { index: entry, op: p ? p.op : undefined, path: p ? p.path : undefined };
  }
  if (!entry) return { nodeId, index: -1, op: 'base', path: null, rect: hit, patched: false };
  return { nodeId, index: entry.index, op: entry.op, path: entry.path ? toPath(entry.path) : null, rect: hit, patched: true };
}

export function lcg(seed = 1337) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function buildWorkload(n = 500, seed = 20240607, baseNodeCount = 40) {
  const rand = lcg(seed);
  const baseSpec = { nodes: {}, meta: { name: 'cosm-bench', version: 0 } };
  for (let i = 0; i < baseNodeCount; i++) {
    baseSpec.nodes[`n${i}`] = {
      id: `n${i}`, x: Math.floor(rand() * 900), y: Math.floor(rand() * 600),
      w: 40 + Math.floor(rand() * 160), h: 24 + Math.floor(rand() * 120),
      z: Math.floor(rand() * 10),
      fill: `#${((i * 2654435761) >>> 8 & 0xffffff).toString(16).padStart(6, '0')}`,
    };
  }
  const log = new CosmLog();
  const live = new Set(Object.keys(baseSpec.nodes));
  let nextId = 0;
  const truth = Object.create(null);
  for (const id of live) truth[id] = { index: -1, op: 'base' };
  const expected = [];
  for (let step = 0; step < n; step++) {
    const r = rand();
    if (r < 0.18) {
      const id = `g${nextId++}`;
      log.addNode({ id, x: Math.floor(rand() * 900), y: Math.floor(rand() * 600), w: 40 + Math.floor(rand() * 160), h: 24 + Math.floor(rand() * 120), z: Math.floor(rand() * 10), fill: '#88ccff' });
      live.add(id);
      truth[id] = { index: step, op: 'add' };
    } else if (r < 0.30 && live.size > 4) {
      const arr = [...live];
      const id = arr[Math.floor(rand() * arr.length)];
      log.delNode(id);
      live.delete(id);
      truth[id] = { index: step, op: 'del' };
    } else {
      const arr = [...live];
      const id = arr[Math.floor(rand() * arr.length)];
      const field = rand() < 0.5 ? 'x' : rand() < 0.5 ? 'y' : 'fill';
      const value = field === 'fill' ? `#${Math.floor(rand() * 0xffffff).toString(16).padStart(6, '0')}` : Math.floor(rand() * 900);
      log.setProp(id, field, value);
      truth[id] = { index: step, op: 'set' };
    }
    expected.push({ ...truth });
  }
  return { baseSpec, log, expected };
}

export default { CosmLog, replayAt, provenanceAt, branchAt, hitToPatch, applyPatch, specToRects, pointInRect, toPath, nodeIdForPath, buildWorkload, lcg };
