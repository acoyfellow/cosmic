// cosmic world3d-gltf: zero-dependency glTF 2.0 binary (.glb) loader returning world.createMesh()-compatible data.
//
//   import { parseGlb, loadGlb } from './world3d-gltf.js';
//   const meshData = await loadGlb('/model.glb');
//   const mesh = world.createMesh({ ...meshData, solid: true });

const GLB_MAGIC = 0x46546c67; // 'glTF'
const CHUNK_JSON = 0x4e4f534a; // 'JSON'
const CHUNK_BIN = 0x004e4942; // 'BIN\0'

const TYPE_COUNTS = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT2: 4, MAT3: 9, MAT4: 16 };
const COMP_BYTES = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 };

const IDENTITY = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);

function mulMat4(a, b) {
  const out = new Float32Array(16);
  for (let col = 0; col < 4; col++) {
    for (let row = 0; row < 4; row++) {
      let sum = 0;
      for (let k = 0; k < 4; k++) sum += a[k * 4 + row] * b[col * 4 + k];
      out[col * 4 + row] = sum;
    }
  }
  return out;
}

function nodeMatrix(node) {
  if (node.matrix && node.matrix.length === 16) return new Float32Array(node.matrix);
  const t = node.translation || [0, 0, 0];
  const r = node.rotation || [0, 0, 0, 1];
  const s = node.scale || [1, 1, 1];
  const [x, y, z, w] = r;
  const x2 = x + x, y2 = y + y, z2 = z + z;
  const xx = x * x2, xy = x * y2, xz = x * z2;
  const yy = y * y2, yz = y * z2, zz = z * z2;
  const wx = w * x2, wy = w * y2, wz = w * z2;
  return new Float32Array([
    (1 - (yy + zz)) * s[0], (xy + wz) * s[0], (xz - wy) * s[0], 0,
    (xy - wz) * s[1], (1 - (xx + zz)) * s[1], (yz + wx) * s[1], 0,
    (xz + wy) * s[2], (yz - wx) * s[2], (1 - (xx + yy)) * s[2], 0,
    t[0], t[1], t[2], 1,
  ]);
}

function normalMat3(m) {
  const a00 = m[0], a01 = m[1], a02 = m[2];
  const a10 = m[4], a11 = m[5], a12 = m[6];
  const a20 = m[8], a21 = m[9], a22 = m[10];
  const b00 = a11 * a22 - a12 * a21, b01 = a12 * a20 - a10 * a22, b02 = a10 * a21 - a11 * a20;
  const det = a00 * b00 + a01 * b01 + a02 * b02;
  if (Math.abs(det) < 1e-12) return { mat: [a00, a01, a02, a10, a11, a12, a20, a21, a22], det: 1 };
  const inv = 1 / det;
  return {
    det,
    mat: [
      b00 * inv, b01 * inv, b02 * inv,
      (a21 * a02 - a22 * a01) * inv, (a22 * a00 - a20 * a02) * inv, (a20 * a01 - a21 * a00) * inv,
      (a01 * a12 - a02 * a11) * inv, (a02 * a10 - a00 * a12) * inv, (a00 * a11 - a01 * a10) * inv,
    ],
  };
}

function readComponent(dv, offset, compType, normalized) {
  let v;
  switch (compType) {
    case 5120: v = dv.getInt8(offset); return normalized ? Math.max(-1, v / 127) : v;
    case 5121: v = dv.getUint8(offset); return normalized ? v / 255 : v;
    case 5122: v = dv.getInt16(offset, true); return normalized ? Math.max(-1, v / 32767) : v;
    case 5123: v = dv.getUint16(offset, true); return normalized ? v / 65535 : v;
    case 5125: return dv.getUint32(offset, true);
    case 5126: return dv.getFloat32(offset, true);
    default: throw new Error(`world3d-gltf: unsupported componentType ${compType}`);
  }
}

function readAccessor(gltf, bin, index, asInt = false) {
  const acc = gltf.accessors?.[index];
  if (!acc) throw new Error(`world3d-gltf: missing accessor ${index}`);
  const numComps = TYPE_COUNTS[acc.type];
  const compBytes = COMP_BYTES[acc.componentType];
  if (!numComps || !compBytes) throw new Error(`world3d-gltf: invalid accessor ${index}`);
  const count = acc.count >>> 0;
  const out = asInt ? new Uint32Array(count * numComps) : new Float32Array(count * numComps);
  if (acc.bufferView === undefined) return { data: out, numComps, count };
  const bv = gltf.bufferViews?.[acc.bufferView];
  if (!bv || !bin) throw new Error(`world3d-gltf: missing bufferView ${acc.bufferView}`);
  const baseOffset = (bv.byteOffset || 0) + (acc.byteOffset || 0);
  const stride = bv.byteStride || (numComps * compBytes);
  const needed = count > 0 ? baseOffset + (count - 1) * stride + numComps * compBytes : baseOffset;
  if (needed > bin.byteLength) throw new Error('world3d-gltf: accessor out of BIN bounds');
  const dv = new DataView(bin.buffer, bin.byteOffset, bin.byteLength);
  const norm = Boolean(acc.normalized) && !asInt;
  for (let i = 0; i < count; i++) {
    const row = baseOffset + i * stride;
    for (let c = 0; c < numComps; c++) {
      out[i * numComps + c] = readComponent(dv, row + c * compBytes, acc.componentType, norm);
    }
  }
  return { data: out, numComps, count };
}

function computeNormals(pos, idx) {
  const nrm = new Float32Array(pos.length);
  for (let i = 0; i + 2 < idx.length; i += 3) {
    const i0 = idx[i] * 3, i1 = idx[i + 1] * 3, i2 = idx[i + 2] * 3;
    const ax = pos[i1] - pos[i0], ay = pos[i1 + 1] - pos[i0 + 1], az = pos[i1 + 2] - pos[i0 + 2];
    const bx = pos[i2] - pos[i0], by = pos[i2 + 1] - pos[i0 + 1], bz = pos[i2 + 2] - pos[i0 + 2];
    const nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
    nrm[i0] += nx; nrm[i0 + 1] += ny; nrm[i0 + 2] += nz;
    nrm[i1] += nx; nrm[i1 + 1] += ny; nrm[i1 + 2] += nz;
    nrm[i2] += nx; nrm[i2 + 1] += ny; nrm[i2 + 2] += nz;
  }
  for (let i = 0; i < nrm.length; i += 3) {
    const len = Math.hypot(nrm[i], nrm[i + 1], nrm[i + 2]);
    if (len > 1e-8) { nrm[i] /= len; nrm[i + 1] /= len; nrm[i + 2] /= len; }
    else { nrm[i] = 0; nrm[i + 1] = 1; nrm[i + 2] = 0; }
  }
  return nrm;
}

/**
 * Parse a glTF 2.0 binary (.glb) ArrayBuffer or Uint8Array into world.createMesh()-compatible buffers.
 * Returns { positions, normals, indices, colors, parts, bounds }.
 */
export function parseGlb(input) {
  const bytes = input instanceof Uint8Array
    ? input
    : ArrayBuffer.isView(input)
      ? new Uint8Array(input.buffer, input.byteOffset, input.byteLength)
      : new Uint8Array(input);
  if (bytes.byteLength < 12) throw new Error('world3d-gltf: buffer too short for GLB header');
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (dv.getUint32(0, true) !== GLB_MAGIC) throw new Error('world3d-gltf: invalid GLB magic');
  const version = dv.getUint32(4, true);
  if (version !== 2) throw new Error(`world3d-gltf: unsupported glTF version ${version}`);
  const totalLen = dv.getUint32(8, true);
  if (totalLen > bytes.byteLength) throw new Error('world3d-gltf: truncated GLB buffer');

  let gltf = null, bin = null, off = 12;
  while (off + 8 <= totalLen) {
    const chunkLen = dv.getUint32(off, true);
    const chunkType = dv.getUint32(off + 4, true);
    off += 8;
    if (off + chunkLen > totalLen) throw new Error('world3d-gltf: truncated GLB chunk');
    if (chunkType === CHUNK_JSON && !gltf) {
      gltf = JSON.parse(new TextDecoder().decode(bytes.subarray(off, off + chunkLen)));
    } else if (chunkType === CHUNK_BIN && !bin) {
      bin = bytes.subarray(off, off + chunkLen);
    }
    off += chunkLen;
  }
  if (!gltf) throw new Error('world3d-gltf: missing JSON chunk');

  const posOut = [], nrmOut = [], idxOut = [], colOut = [];
  let vertBase = 0;

  const emitMesh = (meshIndex, worldMat) => {
    const mesh = gltf.meshes?.[meshIndex];
    if (!mesh?.primitives) return;
    const { mat: nMat, det } = normalMat3(worldMat);
    const flip = det < 0;
    for (const prim of mesh.primitives) {
      const mode = prim.mode ?? 4;
      if (mode !== 4) continue;
      if (prim.attributes?.POSITION === undefined) continue;
      const posAcc = readAccessor(gltf, bin, prim.attributes.POSITION);
      const vCount = posAcc.count;
      const rawPos = posAcc.data;
      const tPos = new Float32Array(vCount * 3);
      for (let i = 0; i < vCount; i++) {
        const j = i * 3, x = rawPos[j], y = rawPos[j + 1], z = rawPos[j + 2];
        tPos[j] = worldMat[0] * x + worldMat[4] * y + worldMat[8] * z + worldMat[12];
        tPos[j + 1] = worldMat[1] * x + worldMat[5] * y + worldMat[9] * z + worldMat[13];
        tPos[j + 2] = worldMat[2] * x + worldMat[6] * y + worldMat[10] * z + worldMat[14];
      }

      let localIdx;
      if (prim.indices !== undefined) {
        localIdx = readAccessor(gltf, bin, prim.indices, true).data;
      } else {
        localIdx = new Uint32Array(vCount);
        for (let i = 0; i < vCount; i++) localIdx[i] = i;
      }
      if (flip) {
        for (let i = 0; i + 2 < localIdx.length; i += 3) {
          const tmp = localIdx[i + 1];
          localIdx[i + 1] = localIdx[i + 2];
          localIdx[i + 2] = tmp;
        }
      }

      let tNrm;
      if (prim.attributes.NORMAL !== undefined) {
        const rawNrm = readAccessor(gltf, bin, prim.attributes.NORMAL).data;
        tNrm = new Float32Array(vCount * 3);
        for (let i = 0; i < vCount; i++) {
          const j = i * 3, x = rawNrm[j], y = rawNrm[j + 1], z = rawNrm[j + 2];
          const nx = nMat[0] * x + nMat[3] * y + nMat[6] * z;
          const ny = nMat[1] * x + nMat[4] * y + nMat[7] * z;
          const nz = nMat[2] * x + nMat[5] * y + nMat[8] * z;
          const len = Math.hypot(nx, ny, nz) || 1;
          tNrm[j] = nx / len; tNrm[j + 1] = ny / len; tNrm[j + 2] = nz / len;
        }
      } else {
        tNrm = computeNormals(tPos, localIdx);
      }

      const mat = prim.material !== undefined ? gltf.materials?.[prim.material] : null;
      const bf = mat?.pbrMetallicRoughness?.baseColorFactor || [1, 1, 1, 1];
      const cAcc = prim.attributes.COLOR_0 !== undefined ? readAccessor(gltf, bin, prim.attributes.COLOR_0) : null;
      const tCol = new Float32Array(vCount * 4);
      for (let i = 0; i < vCount; i++) {
        const j4 = i * 4;
        if (cAcc) {
          const jc = i * cAcc.numComps;
          tCol[j4] = cAcc.data[jc] * bf[0];
          tCol[j4 + 1] = cAcc.data[jc + 1] * bf[1];
          tCol[j4 + 2] = cAcc.data[jc + 2] * bf[2];
          tCol[j4 + 3] = (cAcc.numComps >= 4 ? cAcc.data[jc + 3] : 1) * (bf[3] ?? 1);
        } else {
          tCol[j4] = bf[0]; tCol[j4 + 1] = bf[1]; tCol[j4 + 2] = bf[2]; tCol[j4 + 3] = bf[3] ?? 1;
        }
      }

      posOut.push(tPos);
      nrmOut.push(tNrm);
      colOut.push(tCol);
      const offsetIdx = new Uint32Array(localIdx.length);
      for (let i = 0; i < localIdx.length; i++) offsetIdx[i] = localIdx[i] + vertBase;
      idxOut.push(offsetIdx);
      vertBase += vCount;
    }
  };

  const visited = new Set();
  const walkNode = (nodeIdx, parentMat) => {
    if (visited.has(nodeIdx)) return;
    const node = gltf.nodes?.[nodeIdx];
    if (!node) return;
    visited.add(nodeIdx);
    const worldMat = mulMat4(parentMat, nodeMatrix(node));
    if (node.mesh !== undefined) emitMesh(node.mesh, worldMat);
    if (node.children) {
      for (let i = 0; i < node.children.length; i++) walkNode(node.children[i], worldMat);
    }
    visited.delete(nodeIdx);
  };

  const scene = gltf.scenes?.[gltf.scene ?? 0];
  if (scene?.nodes?.length) {
    for (let i = 0; i < scene.nodes.length; i++) walkNode(scene.nodes[i], IDENTITY);
  } else if (gltf.nodes?.length) {
    const childSet = new Set();
    for (const n of gltf.nodes) if (n.children) for (const c of n.children) childSet.add(c);
    for (let i = 0; i < gltf.nodes.length; i++) if (!childSet.has(i)) walkNode(i, IDENTITY);
  } else if (gltf.meshes?.length) {
    for (let i = 0; i < gltf.meshes.length; i++) emitMesh(i, IDENTITY);
  }

  const positions = new Float32Array(vertBase * 3);
  const normals = new Float32Array(vertBase * 3);
  const colors = new Float32Array(vertBase * 4);
  const parts = new Float32Array(vertBase * 4);
  let totalIdx = 0;
  for (let i = 0; i < idxOut.length; i++) totalIdx += idxOut[i].length;
  const indices = vertBase > 65535 ? new Uint32Array(totalIdx) : new Uint16Array(totalIdx);

  let pOff = 0, cOff = 0, iOff = 0;
  for (let i = 0; i < posOut.length; i++) {
    positions.set(posOut[i], pOff);
    normals.set(nrmOut[i], pOff);
    pOff += posOut[i].length;
    colors.set(colOut[i], cOff);
    cOff += colOut[i].length;
    indices.set(idxOut[i], iOff);
    iOff += idxOut[i].length;
  }

  let bounds;
  if (vertBase === 0) {
    bounds = { min: [0, 0, 0], max: [0, 0, 0], center: [0, 0, 0], radius: 0 };
  } else {
    let minX = Infinity, minY = Infinity, minZ = Infinity;
    let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
    for (let i = 0; i < positions.length; i += 3) {
      const x = positions[i], y = positions[i + 1], z = positions[i + 2];
      if (x < minX) minX = x; if (x > maxX) maxX = x;
      if (y < minY) minY = y; if (y > maxY) maxY = y;
      if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
    }
    const cx = (minX + maxX) * 0.5, cy = (minY + maxY) * 0.5, cz = (minZ + maxZ) * 0.5;
    let maxR2 = 0;
    for (let i = 0; i < positions.length; i += 3) {
      const dx = positions[i] - cx, dy = positions[i + 1] - cy, dz = positions[i + 2] - cz;
      const r2 = dx * dx + dy * dy + dz * dz;
      if (r2 > maxR2) maxR2 = r2;
    }
    bounds = { min: [minX, minY, minZ], max: [maxX, maxY, maxZ], center: [cx, cy, cz], radius: Math.sqrt(maxR2) };
  }

  return { positions, normals, indices, colors, parts, bounds };
}

/** Fetch a .glb URL and parse it into world.createMesh()-compatible buffers. */
export async function loadGlb(url, init) {
  const res = await fetch(url, init);
  if (!res.ok) throw new Error(`world3d-gltf: HTTP ${res.status} loading ${url}`);
  return parseGlb(await res.arrayBuffer());
}
