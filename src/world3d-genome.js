// world3d-genome.js — Deterministic Procedural Genome Registry for Cosmic World3D
// Zero dependencies, zero DOM, 100% pure & rewindable (outOfStep: 0).
// Domains: "fauna" | "flora" | "arch" | "geology" | "fx"
// Output matches world.createMesh({ ...meshData, pbr, solid, doubleSided }).

export const DOMAINS = Object.freeze(['fauna', 'flora', 'arch', 'geology', 'fx']);

// Deterministic FNV-1a 32-bit hash for stable genome keys & seeds
export function hash32(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export function mulberry32(seed) {
  let a = (seed >>> 0) || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function stableStringify(v) {
  if (v === null || typeof v !== 'object') return JSON.stringify(v);
  if (Array.isArray(v)) return '[' + v.map(stableStringify).join(',') + ']';
  const keys = Object.keys(v).sort();
  return '{' + keys.map((k) => JSON.stringify(k) + ':' + stableStringify(v[k])).join(',') + '}';
}

export function genomeHash(domain, genome, detail = 0.5) {
  const q = Math.round(Math.max(0, Math.min(1, detail)) * 20);
  return hash32(`${domain}|${q}|${stableStringify(genome || {})}`).toString(36);
}

// Pure procedural mesh accumulator with region IDs & crevice AO
export class MeshBuilder {
  constructor() {
    this.pos = [];
    this.nrm = [];
    this.idx = [];
    this.ao = [];
    this.reg = [];
  }

  addVert(x, y, z, nx, ny, nz, ao = 1, region = 0) {
    const id = this.pos.length / 3;
    this.pos.push(x, y, z);
    this.nrm.push(nx, ny, nz);
    this.ao.push(ao);
    this.reg.push(region & 255);
    return id;
  }

  addTri(a, b, c) {
    this.idx.push(a, b, c);
  }

  addQuad(a, b, c, d) {
    this.idx.push(a, b, c, a, c, d);
  }

  // Axis-aligned or rotated box centered at (cx, cy, cz) with bottom at cy - hy
  box(cx, cy, cz, sx, sy, sz, { rotY = 0, region = 0, aoBase = 0.55 } = {}) {
    const hx = sx * 0.5, hy = sy * 0.5, hz = sz * 0.5;
    const c = Math.cos(rotY), s = Math.sin(rotY);
    const xf = (x, y, z) => [cx + x * c - z * s, cy + y, cz + x * s + z * c];
    const nf = (x, y, z) => [x * c - z * s, y, x * s + z * c];
    const faces = [
      [[0, 0, 1], [[-hx, -hy, hz], [hx, -hy, hz], [hx, hy, hz], [-hx, hy, hz]]],
      [[0, 0, -1], [[hx, -hy, -hz], [-hx, -hy, -hz], [-hx, hy, -hz], [hx, hy, -hz]]],
      [[1, 0, 0], [[hx, -hy, hz], [hx, -hy, -hz], [hx, hy, -hz], [hx, hy, hz]]],
      [[-1, 0, 0], [[-hx, -hy, -hz], [-hx, -hy, hz], [-hx, hy, hz], [-hx, hy, -hz]]],
      [[0, 1, 0], [[-hx, hy, hz], [hx, hy, hz], [hx, hy, -hz], [-hx, hy, -hz]]],
      [[0, -1, 0], [[-hx, -hy, -hz], [hx, -hy, -hz], [hx, -hy, hz], [-hx, -hy, hz]]],
    ];
    for (const [n, pts] of faces) {
      const [nx, ny, nz] = nf(n[0], n[1], n[2]);
      const base = this.pos.length / 3;
      for (const [px, py, pz] of pts) {
        const [wx, wy, wz] = xf(px, py, pz);
        const ao = py < 0 ? aoBase : 1.0;
        this.addVert(wx, wy, wz, nx, ny, nz, ao, region);
      }
      this.addQuad(base, base + 1, base + 2, base + 3);
    }
  }

  // Tapered cylinder / frustum / spire standing from y0 to y0 + h
  cylinder(cx, y0, cz, rBot, rTop, h, segs = 12, { region = 0, capTop = true, capBot = false, twist = 0 } = {}) {
    const n = Math.max(3, segs | 0);
    const slope = (rBot - rTop) / Math.max(h, 1e-4);
    const nyBase = slope / Math.hypot(1, slope);
    const nrBase = 1 / Math.hypot(1, slope);
    const ringBot = [], ringTop = [];
    for (let i = 0; i <= n; i++) {
      const a0 = (i / n) * Math.PI * 2;
      const a1 = a0 + twist;
      const c0 = Math.cos(a0), s0 = Math.sin(a0);
      const c1 = Math.cos(a1), s1 = Math.sin(a1);
      ringBot.push(this.addVert(cx + c0 * rBot, y0, cz + s0 * rBot, c0 * nrBase, nyBase, s0 * nrBase, 0.58, region));
      ringTop.push(this.addVert(cx + c1 * rTop, y0 + h, cz + s1 * rTop, c1 * nrBase, nyBase, s1 * nrBase, 1.0, region));
    }
    for (let i = 0; i < n; i++) {
      this.addQuad(ringBot[i], ringBot[i + 1], ringTop[i + 1], ringTop[i]);
    }
    if (capTop && rTop > 1e-4) {
      const ctr = this.addVert(cx, y0 + h, cz, 0, 1, 0, 1.0, region);
      const cap = [];
      for (let i = 0; i <= n; i++) {
        const a = (i / n) * Math.PI * 2 + twist;
        cap.push(this.addVert(cx + Math.cos(a) * rTop, y0 + h, cz + Math.sin(a) * rTop, 0, 1, 0, 0.96, region));
      }
      for (let i = 0; i < n; i++) this.addTri(ctr, cap[i + 1], cap[i]);
    }
    if (capBot && rBot > 1e-4) {
      const ctr = this.addVert(cx, y0, cz, 0, -1, 0, 0.45, region);
      const cap = [];
      for (let i = 0; i <= n; i++) {
        const a = (i / n) * Math.PI * 2;
        cap.push(this.addVert(cx + Math.cos(a) * rBot, y0, cz + Math.sin(a) * rBot, 0, -1, 0, 0.48, region));
      }
      for (let i = 0; i < n; i++) this.addTri(ctr, cap[i], cap[i + 1]);
    }
  }

  // Organic / geodesic hemisphere dome sitting at y0
  dome(cx, y0, cz, rx, ry, rz, segs = 12, rings = 6, { region = 0, wobble = 0, rng = null } = {}) {
    const n = Math.max(4, segs | 0);
    const m = Math.max(2, rings | 0);
    const grid = [];
    for (let j = 0; j <= m; j++) {
      const v = (j / m) * (Math.PI * 0.5);
      const cv = Math.cos(v), sv = Math.sin(v);
      const row = [];
      for (let i = 0; i <= n; i++) {
        const u = (i / n) * Math.PI * 2;
        const cu = Math.cos(u), su = Math.sin(u);
        const jitter = wobble && rng && j > 0 && j < m ? 1 + (Math.sin(u * 3 + j) * 0.5 + (rng() - 0.5)) * wobble : 1;
        const x = cx + cu * cv * rx * jitter;
        const y = y0 + sv * ry * jitter;
        const z = cz + su * cv * rz * jitter;
        const ao = 0.52 + 0.48 * sv;
        row.push(this.addVert(x, y, z, cu * cv, sv, su * cv, ao, region));
      }
      grid.push(row);
    }
    for (let j = 0; j < m; j++) {
      for (let i = 0; i < n; i++) {
        this.addQuad(grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]);
      }
    }
  }

  // Orbital halo ring / torus centered at (cx, cy, cz), optionally tilted
  torus(cx, cy, cz, majorR, minorR, segs = 18, tubeSegs = 8, { tiltX = 0, tiltZ = 0, region = 2 } = {}) {
    const n = Math.max(6, segs | 0), t = Math.max(4, tubeSegs | 0);
    const cxT = Math.cos(tiltX), sxT = Math.sin(tiltX);
    const czT = Math.cos(tiltZ), szT = Math.sin(tiltZ);
    const rot = (x, y, z) => {
      const y1 = y * cxT - z * sxT, z1 = y * sxT + z * cxT;
      return [x * czT - y1 * szT, x * szT + y1 * czT, z1];
    };
    const grid = [];
    for (let i = 0; i <= n; i++) {
      const u = (i / n) * Math.PI * 2;
      const cu = Math.cos(u), su = Math.sin(u);
      const row = [];
      for (let j = 0; j <= t; j++) {
        const v = (j / t) * Math.PI * 2;
        const cv = Math.cos(v), sv = Math.sin(v);
        const r = majorR + minorR * cv;
        const [rx, ry, rz] = rot(r * cu, minorR * sv, r * su);
        const [nx, ny, nz] = rot(cv * cu, sv, cv * su);
        row.push(this.addVert(cx + rx, cy + ry, cz + rz, nx, ny, nz, 0.85 + 0.15 * sv, region));
      }
      grid.push(row);
    }
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < t; j++) {
        this.addQuad(grid[i][j], grid[i + 1][j], grid[i + 1][j + 1], grid[i][j + 1]);
      }
    }
  }

  finish(meta = {}) {
    const positions = new Float32Array(this.pos);
    const normals = new Float32Array(this.nrm);
    const vCount = positions.length / 3;
    const indices = vCount > 65535 ? new Uint32Array(this.idx) : new Uint16Array(this.idx);
    const ao = new Float32Array(this.ao);
    const regions = new Uint8Array(this.reg);

    // Compute tight AABB + bounding sphere radius
    const min = [Infinity, Infinity, Infinity];
    const max = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < positions.length; i += 3) {
      const x = positions[i], y = positions[i + 1], z = positions[i + 2];
      if (x < min[0]) min[0] = x; if (x > max[0]) max[0] = x;
      if (y < min[1]) min[1] = y; if (y > max[1]) max[1] = y;
      if (z < min[2]) min[2] = z; if (z > max[2]) max[2] = z;
    }
    if (!vCount) { min.fill(0); max.fill(0); }
    const cx = (min[0] + max[0]) * 0.5, cy = (min[1] + max[1]) * 0.5, cz = (min[2] + max[2]) * 0.5;
    let r2 = 0;
    for (let i = 0; i < positions.length; i += 3) {
      const dx = positions[i] - cx, dy = positions[i + 1] - cy, dz = positions[i + 2] - cz;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 > r2) r2 = d2;
    }

    return {
      positions,
      normals,
      indices,
      ao,
      regions,
      bounds: { min, max, center: [cx, cy, cz], radius: Math.sqrt(r2) },
      meta: { ...meta, verts: vCount, tris: Math.floor(indices.length / 3) },
    };
  }
}

// Built-in Domain 1: `arch` — evoTier 0..5 architecture (Outworld town() replacement)
// Regions: 0 = foundation/stone, 1 = primary shell/tower, 2 = accent/beacon/halo
export function compileArch(genome = {}, opts = {}) {
  const detail = Math.max(0, Math.min(1, opts.detail ?? 0.5));
  const seed = Number.isFinite(genome.seed) ? genome.seed : hash32(String(genome.seed ?? genome.family ?? 'arch'));
  const rng = mulberry32(seed);
  const tier = Math.max(0, Math.min(5, Math.round(genome.evoTier ?? genome.breakers?.evoTier ?? 3)));
  const scale = Number(genome.scale ?? genome.params?.[0] ?? 1.0) || 1.0;
  const segs = Math.round(6 + detail * 14);
  const rings = Math.round(3 + detail * 6);
  const b = new MeshBuilder();

  if (tier === 0) {
    // Barren marker: single low flat cairn stone
    b.cylinder(0, 0, 0, 0.35 * scale, 0.25 * scale, 0.14 * scale, Math.max(5, segs >> 1), { region: 0 });
    return b.finish({ domain: 'arch', evoTier: 0, detail });
  }

  if (tier <= 2) {
    // Tier 1-2: Organic coral / burrow mounds + vent chimneys
    const count = tier === 1 ? 2 + Math.floor(rng() * 2) : 4 + Math.floor(rng() * 3);
    b.dome(0, 0, 0, 1.15 * scale, (0.7 + tier * 0.2) * scale, 1.1 * scale, segs, rings, { region: 1, wobble: 0.12, rng });
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + rng() * 0.4;
      const dist = (0.75 + rng() * 0.55) * scale;
      const rx = (0.38 + rng() * 0.28) * scale;
      const ry = (0.32 + rng() * 0.35) * scale;
      b.dome(Math.cos(a) * dist, 0, Math.sin(a) * dist, rx, ry, rx * 0.92, Math.max(6, segs - 2), Math.max(3, rings - 1), { region: i % 2, wobble: 0.14, rng });
      if (tier === 2 && i % 2 === 0) {
        b.cylinder(Math.cos(a) * dist, ry * 0.7, Math.sin(a) * dist, rx * 0.28, rx * 0.12, 0.55 * scale, Math.max(5, segs >> 1), { region: 2 });
      }
    }
    return b.finish({ domain: 'arch', evoTier: tier, detail });
  }

  if (tier === 3) {
    // Tier 3: Stepped stone ziggurat + standing monolith ring
    b.cylinder(0, 0, 0, 1.6 * scale, 1.35 * scale, 0.35 * scale, 4, { region: 0 });
    b.cylinder(0, 0.35 * scale, 0, 1.15 * scale, 0.95 * scale, 0.4 * scale, 4, { region: 1 });
    b.cylinder(0, 0.75 * scale, 0, 0.65 * scale, 0.18 * scale, 1.35 * scale, 4, { region: 2 });
    const pillars = 5 + Math.floor(rng() * 3);
    for (let i = 0; i < pillars; i++) {
      const a = (i / pillars) * Math.PI * 2;
      const r = 1.95 * scale;
      const h = (0.9 + rng() * 0.6) * scale;
      b.box(Math.cos(a) * r, h * 0.5, Math.sin(a) * r, 0.28 * scale, h, 0.22 * scale, { rotY: -a, region: 0 });
    }
    return b.finish({ domain: 'arch', evoTier: 3, detail });
  }

  if (tier === 4) {
    // Tier 4: Fortified hive / citadel keep with radial bastions & curtain wall
    b.cylinder(0, 0, 0, 1.1 * scale, 0.92 * scale, 2.2 * scale, Math.max(6, Math.min(10, segs)), { region: 1 });
    b.cylinder(0, 2.2 * scale, 0, 1.05 * scale, 0.32 * scale, 0.85 * scale, Math.max(6, Math.min(10, segs)), { region: 2 });
    const bastions = 4 + (seed % 3);
    for (let i = 0; i < bastions; i++) {
      const a = (i / bastions) * Math.PI * 2;
      const r = 1.75 * scale;
      const bx = Math.cos(a) * r, bz = Math.sin(a) * r;
      b.cylinder(bx, 0, bz, 0.45 * scale, 0.38 * scale, 1.45 * scale, Math.max(5, segs >> 1), { region: 0 });
      b.cylinder(bx, 1.45 * scale, bz, 0.42 * scale, 0.08 * scale, 0.5 * scale, Math.max(5, segs >> 1), { region: 2 });
      // Curtain wall linking to next bastion
      const a2 = ((i + 1) / bastions) * Math.PI * 2;
      const mx = (bx + Math.cos(a2) * r) * 0.5, mz = (bz + Math.sin(a2) * r) * 0.5;
      const len = Math.hypot(Math.cos(a2) * r - bx, Math.sin(a2) * r - bz);
      b.box(mx, 0.45 * scale, mz, len, 0.9 * scale, 0.22 * scale, { rotY: -Math.atan2(Math.sin(a2) * r - bz, Math.cos(a2) * r - bx), region: 0 });
    }
    return b.finish({ domain: 'arch', evoTier: 4, detail });
  }

  // Tier 5: Futuristic needle spires, geodesic dome & floating orbital halo rings
  b.dome(0, 0, 0, 1.35 * scale, 0.95 * scale, 1.35 * scale, segs, rings, { region: 1 });
  b.cylinder(0, 0.6 * scale, 0, 0.42 * scale, 0.05 * scale, 3.1 * scale, segs, { region: 1, twist: 0.4 });
  const subSpires = 3 + (seed % 3);
  for (let i = 0; i < subSpires; i++) {
    const a = (i / subSpires) * Math.PI * 2;
    const r = 1.65 * scale;
    b.cylinder(Math.cos(a) * r, 0, Math.sin(a) * r, 0.28 * scale, 0.04 * scale, (1.6 + rng() * 0.7) * scale, Math.max(6, segs >> 1), { region: 0 });
  }
  b.torus(0, 2.25 * scale, 0, 1.35 * scale, 0.075 * scale, Math.max(10, segs), Math.max(5, rings), { tiltX: 0.28, tiltZ: -0.18, region: 2 });
  b.torus(0, 2.85 * scale, 0, 0.85 * scale, 0.055 * scale, Math.max(8, segs - 2), Math.max(4, rings - 1), { tiltX: -0.35, tiltZ: 0.24, region: 2 });
  return b.finish({ domain: 'arch', evoTier: 5, detail });
}

// Built-in Domain 2: `geology` — craters, crystal outcrops, hydrothermal vents
export function compileGeology(genome = {}, opts = {}) {
  const detail = Math.max(0, Math.min(1, opts.detail ?? 0.5));
  const seed = Number.isFinite(genome.seed) ? genome.seed : hash32(String(genome.seed ?? genome.family ?? 'geo'));
  const rng = mulberry32(seed);
  const family = genome.family || 'crystal';
  const scale = Number(genome.scale ?? genome.params?.[0] ?? 1.0) || 1.0;
  const segs = Math.round(5 + detail * 10);
  const b = new MeshBuilder();

  if (family === 'crater') {
    b.torus(0, 0.12 * scale, 0, 1.4 * scale, 0.28 * scale, Math.max(10, segs + 4), Math.max(5, segs >> 1), { region: 0 });
    return b.finish({ domain: 'geology', family, detail });
  }
  if (family === 'vent') {
    b.cylinder(0, 0, 0, 0.75 * scale, 0.32 * scale, 1.5 * scale, segs, { region: 0, capTop: false });
    b.cylinder(0, 1.25 * scale, 0, 0.28 * scale, 0.22 * scale, 0.3 * scale, segs, { region: 2 });
    return b.finish({ domain: 'geology', family, detail });
  }
  // Default: crystal outcrop cluster
  const shards = 4 + Math.floor(rng() * 4);
  for (let i = 0; i < shards; i++) {
    const a = (i / shards) * Math.PI * 2 + rng() * 0.5;
    const dist = (i === 0 ? 0 : 0.35 + rng() * 0.55) * scale;
    const h = (i === 0 ? 1.8 : 0.7 + rng() * 1.0) * scale;
    const r = (i === 0 ? 0.35 : 0.16 + rng() * 0.16) * scale;
    b.cylinder(Math.cos(a) * dist, 0, Math.sin(a) * dist, r, r * 0.08, h, 5 + (i % 2), { region: i === 0 ? 2 : 1 });
  }
  return b.finish({ domain: 'geology', family: 'crystal', detail });
}

// Built-in Domain 3: `fx` — parametric energy bolts, plasma rings, spore ribbons
export function compileFx(genome = {}, opts = {}) {
  const detail = Math.max(0, Math.min(1, opts.detail ?? 0.5));
  const family = genome.family || 'ring';
  const scale = Number(genome.scale ?? genome.params?.[0] ?? 1.0) || 1.0;
  const segs = Math.round(8 + detail * 14);
  const b = new MeshBuilder();
  if (family === 'bolt') {
    const steps = Math.max(3, Math.round(3 + detail * 5));
    for (let i = 0; i < steps; i++) {
      const y = (i / steps) * 2.4 * scale;
      const ox = (i % 2 === 0 ? -0.14 : 0.14) * scale;
      b.cylinder(ox, y, 0, 0.09 * scale, 0.06 * scale, (2.4 / steps) * scale, 5, { region: 2 });
    }
  } else {
    b.torus(0, 0.5 * scale, 0, 1.0 * scale, 0.06 * scale, segs, 6, { region: 2 });
  }
  return b.finish({ domain: 'fx', family, detail });
}

export function createGenomeRegistry({ cacheSize = 128 } = {}) {
  const compilers = new Map([
    ['arch', compileArch],
    ['geology', compileGeology],
    ['fx', compileFx],
  ]);
  const cache = new Map();

  function registerDomain(domain, compilerFn) {
    if (!domain || typeof domain !== 'string') throw new TypeError('domain must be a non-empty string');
    if (typeof compilerFn !== 'function') throw new TypeError('compilerFn must be a function');
    compilers.set(domain, compilerFn);
    // Invalidate cached meshes for this domain
    for (const k of cache.keys()) {
      if (k.startsWith(domain + ':')) cache.delete(k);
    }
  }

  function hasDomain(domain) {
    return compilers.has(domain);
  }

  function listDomains() {
    return [...compilers.keys()];
  }

  function bake(domain, genome = {}, opts = {}) {
    const fn = compilers.get(domain);
    if (!fn) throw new Error(`Unknown genome domain: "${domain}". Registered: ${listDomains().join(', ')}`);
    const detail = Math.max(0, Math.min(1, opts.detail ?? 0.5));
    const key = domain + ':' + genomeHash(domain, genome, detail);
    if (!opts.noCache && cache.has(key)) {
      const hit = cache.get(key);
      cache.delete(key);
      cache.set(key, hit);
      return hit;
    }
    let mesh = fn(genome, { ...opts, detail });
    // Enforce maxTris by retrying at lower detail if requested
    if (opts.maxTris && mesh.indices && mesh.indices.length / 3 > opts.maxTris && detail > 0.05) {
      const ratio = Math.max(0.05, detail * Math.sqrt(opts.maxTris / (mesh.indices.length / 3)) * 0.85);
      mesh = fn(genome, { ...opts, detail: ratio });
    }
    if (!mesh.meta) mesh.meta = {};
    mesh.meta.domain = domain;
    mesh.meta.hash = key;
    mesh.meta.tris = mesh.indices ? Math.floor(mesh.indices.length / 3) : 0;
    mesh.meta.verts = mesh.positions ? Math.floor(mesh.positions.length / 3) : 0;
    if (!opts.noCache) {
      if (cache.size >= cacheSize) cache.delete(cache.keys().next().value);
      cache.set(key, mesh);
    }
    return mesh;
  }

  function clearCache() {
    cache.clear();
  }

  return { registerDomain, hasDomain, listDomains, bake, clearCache };
}

// Default global registry singleton
export const defaultRegistry = createGenomeRegistry();
export const registerDomain = defaultRegistry.registerDomain;
export const hasDomain = defaultRegistry.hasDomain;
export const listDomains = defaultRegistry.listDomains;
export const bake = defaultRegistry.bake;
export const clearCache = defaultRegistry.clearCache;

export default {
  DOMAINS,
  MeshBuilder,
  createGenomeRegistry,
  registerDomain,
  hasDomain,
  listDomains,
  bake,
  clearCache,
  genomeHash,
  hash32,
  mulberry32,
  compileArch,
  compileGeology,
  compileFx,
};
