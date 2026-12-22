// Experiment #6 — Struct-of-Arrays Float32Array scene graph + dirty-rect differ.
// Zero dependencies, ESM.

const DIRTY_BIT = 1;

/** Round a float32 so rect comparisons are stable across typed-buffer and object stores. */
const f32 = (v) => Math.fround(v);

export class SoASceneGraph {
  /**
   * @param {number} count number of nodes
   */
  constructor(count) {
    this.count = count;
    this.x = new Float32Array(count);
    this.y = new Float32Array(count);
    this.w = new Float32Array(count);
    this.h = new Float32Array(count);
    this.hash = new Uint32Array(count);
    this.flags = new Uint32Array(count);
    // compact list of dirty ids; duplicates prevented via flags bit
    this._dirtyIds = new Uint32Array(count);
    this._dirtyLen = 0;
    this._dirtyTotal = 0; // lifetime counter (monotonic, for diagnostics)
    this._rects = []; // scratch output
  }

  /** Bytes actually held by the typed buffers. */
  get byteLength() {
    return (
      this.x.byteLength +
      this.y.byteLength +
      this.w.byteLength +
      this.h.byteLength +
      this.hash.byteLength +
      this.flags.byteLength
    );
  }

  get bytesPerNode() {
    return this.byteLength / this.count;
  }

  get dirtyCount() {
    return this._dirtyLen;
  }

  setRect(id, x, y, w, h) {
    this.x[id] = f32(x);
    this.y[id] = f32(y);
    this.w[id] = f32(w);
    this.h[id] = f32(h);
    this.markDirty(id);
  }

  setX(id, x) {
    this.x[id] = f32(x);
    this.markDirty(id);
  }

  setY(id, y) {
    this.y[id] = f32(y);
    this.markDirty(id);
  }

  setW(id, w) {
    this.w[id] = f32(w);
    this.markDirty(id);
  }

  setH(id, h) {
    this.h[id] = f32(h);
    this.markDirty(id);
  }

  setHash(id, hash) {
    this.hash[id] = hash >>> 0;
    this.markDirty(id);
  }

  isDirty(id) {
    return (this.flags[id] & DIRTY_BIT) !== 0;
  }

  /** Mark one node dirty. Idempotent until collected. O(1). */
  markDirty(id) {
    const f = this.flags[id];
    if ((f & DIRTY_BIT) === 0) {
      this.flags[id] = f | DIRTY_BIT;
      this._dirtyIds[this._dirtyLen++] = id;
      this._dirtyTotal++;
    }
  }

  /**
   * Drain the dirty set into merged bounding rects.
   * Idle graph -> [] (zero rects). One mutated node -> exactly one rect.
   * Overlapping / touching dirty rects are merged.
   * @returns {{x:number,y:number,w:number,h:number}[]}
   */
  collectDirtyRects() {
    const len = this._dirtyLen;
    if (len === 0) return [];

    const ids = this._dirtyIds;
    const flags = this.flags;
    const X = this.x, Y = this.y, W = this.w, H = this.h;
    const rects = [];

    for (let i = 0; i < len; i++) {
      const id = ids[i];
      flags[id] &= ~DIRTY_BIT;
      rects.push({ x: X[id], y: Y[id], w: W[id], h: H[id] });
    }
    this._dirtyLen = 0;

    if (rects.length === 1) return rects;
    // Fast path for very large dirty sets: one bounding box.
    if (rects.length > 512) {
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      for (let i = 0; i < rects.length; i++) {
        const r = rects[i];
        if (r.x < minX) minX = r.x;
        if (r.y < minY) minY = r.y;
        const rx = r.x + r.w, ry = r.y + r.h;
        if (rx > maxX) maxX = rx;
        if (ry > maxY) maxY = ry;
      }
      return [{ x: minX, y: minY, w: maxX - minX, h: maxY - minY }];
    }
    return mergeRects(rects);
  }
}

/** Two rects touch or overlap. */
function touches(a, b) {
  return (
    a.x <= b.x + b.w &&
    b.x <= a.x + a.w &&
    a.y <= b.y + b.h &&
    b.y <= a.y + a.h
  );
}

/** Union-merge overlapping/touching rects. O(k^2) worst case, k = dirty count. */
export function mergeRects(rects) {
  const out = rects.slice();
  let merged = true;
  while (merged) {
    merged = false;
    for (let i = 0; i < out.length; i++) {
      const a = out[i];
      for (let j = i + 1; j < out.length; j++) {
        const b = out[j];
        if (touches(a, b)) {
          const minX = Math.min(a.x, b.x);
          const minY = Math.min(a.y, b.y);
          const maxX = Math.max(a.x + a.w, b.x + b.w);
          const maxY = Math.max(a.y + a.h, b.y + b.h);
          a.x = minX; a.y = minY; a.w = maxX - minX; a.h = maxY - minY;
          out.splice(j, 1);
          j--;
          merged = true;
        }
      }
    }
  }
  return out;
}

/** Baseline: array of 10k plain JS objects, same API shape. */
export class ObjectSceneGraph {
  constructor(count) {
    this.count = count;
    this.nodes = new Array(count);
    for (let i = 0; i < count; i++) {
      // double-valued fields from the start: keeps V8 fields in unboxed double
      // representation instead of boxing every value into a HeapNumber.
      this.nodes[i] = { x: 0.5, y: 0.5, w: 0.5, h: 0.5, hash: 0, flags: 0 };
    }
    this._dirty = [];
    this._dirtyTotal = 0;
  }

  get dirtyCount() {
    return this._dirty.length;
  }

  setRect(id, x, y, w, h) {
    const n = this.nodes[id];
    n.x = f32(x); n.y = f32(y); n.w = f32(w); n.h = f32(h);
    this.markDirty(id);
  }

  setX(id, x) {
    this.nodes[id].x = f32(x);
    this.markDirty(id);
  }

  markDirty(id) {
    const n = this.nodes[id];
    if ((n.flags & DIRTY_BIT) === 0) {
      n.flags |= DIRTY_BIT;
      this._dirty.push(id);
      this._dirtyTotal++;
    }
  }

  collectDirtyRects() {
    const len = this._dirty.length;
    if (len === 0) return [];
    const rects = [];
    for (let i = 0; i < len; i++) {
      const n = this.nodes[this._dirty[i]];
      n.flags &= ~DIRTY_BIT;
      rects.push({ x: n.x, y: n.y, w: n.w, h: n.h });
    }
    this._dirty.length = 0;
    if (rects.length === 1) return rects;
    if (rects.length > 512) {
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      for (const r of rects) {
        minX = Math.min(minX, r.x); minY = Math.min(minY, r.y);
        maxX = Math.max(maxX, r.x + r.w); maxY = Math.max(maxY, r.y + r.h);
      }
      return [{ x: minX, y: minY, w: maxX - minX, h: maxY - minY }];
    }
    return mergeRects(rects);
  }
}

/** Deterministic PRNG so benchmarks/tests are reproducible. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function rand() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Fill a graph with a deterministic grid-ish layout. */
export function populate(graph, count, seed = 1234) {
  const rand = mulberry32(seed);
  for (let i = 0; i < count; i++) {
    const col = i % 100;
    const row = (i / 100) | 0;
    graph.setRect(
      i,
      col * 12 + rand() * 4,
      row * 10 + rand() * 4,
      8 + rand() * 2,
      6 + rand() * 2
    );
  }
  graph.setHash && graph.hash && graph.hash.fill(0);
  if (graph instanceof SoASceneGraph) {
    graph.hash.fill(0);
    graph.flags.fill(0);
    graph._dirtyLen = 0;
    graph._dirtyTotal = 0;
  } else {
    for (const n of graph.nodes) { n.hash = 0; n.flags = 0; }
    graph._dirty.length = 0;
    graph._dirtyTotal = 0;
  }
  return graph;
}

export function benchmarkSingleNode(count = 10000, iterations = 50000) {
  const soa = populate(new SoASceneGraph(count), count);
  const obj = populate(new ObjectSceneGraph(count), count);

  for (let i = 0; i < 2000; i++) {
    const id = i % count;
    soa.setX(id, (i & 255) + 0.5);
    soa.collectDirtyRects();
    obj.setX(id, (i & 255) + 0.5);
    obj.collectDirtyRects();
  }

  let sink = 0;

  const t0 = process.hrtime.bigint();
  for (let i = 0; i < iterations; i++) {
    const id = (i * 7919) % count;
    soa.setX(id, (i & 1023) + 0.5);
    const rects = soa.collectDirtyRects();
    sink += rects.length;
  }
  const t1 = process.hrtime.bigint();
  const soaMsTotal = Number(t1 - t0) / 1e6;

  const t2 = process.hrtime.bigint();
  for (let i = 0; i < iterations; i++) {
    const id = (i * 7919) % count;
    obj.setX(id, (i & 1023) + 0.5);
    const rects = obj.collectDirtyRects();
    sink += rects.length;
  }
  const t3 = process.hrtime.bigint();
  const objMsTotal = Number(t3 - t2) / 1e6;

  return {
    count,
    iterations,
    soaMsPerOp: soaMsTotal / iterations,
    soaNsPerOp: (soaMsTotal / iterations) * 1e6,
    objMsPerOp: objMsTotal / iterations,
    objNsPerOp: (objMsTotal / iterations) * 1e6,
    soaTotalMs: soaMsTotal,
    objTotalMs: objMsTotal,
    sink,
  };
}

export function benchmarkMemory(count = 10000) {
  const soa = new SoASceneGraph(count);
  const soaBytes = soa.byteLength;

  const canGc = typeof globalThis.gc === 'function';
  const warm = new ObjectSceneGraph(count);
  populate(warm, count);
  if (canGc) globalThis.gc();
  const before = process.memoryUsage().heapUsed;
  const obj = new ObjectSceneGraph(count);
  populate(obj, count);
  if (canGc) globalThis.gc();
  const after = process.memoryUsage().heapUsed;
  const measuredObjBytes = Math.max(0, after - before);

  const V8_HEADER_BYTES = 24;
  const V8_SLOT_BYTES = 8;
  const objectModelBytesPerNode = V8_HEADER_BYTES + 6 * V8_SLOT_BYTES;
  const objectModelTotalBytes = objectModelBytesPerNode * count;

  return {
    count,
    soaBytes,
    soaBytesPerNode: soaBytes / count,
    objectModelBytesPerNode,
    objectModelTotalBytes,
    measuredObjBytes,
    measuredObjBytesPerNode: measuredObjBytes / count,
    measuredWithGc: canGc,
    ratioSoaToObjectModel: soaBytes / objectModelTotalBytes,
    _keep: obj.nodes.length + warm.nodes.length,
  };
}
