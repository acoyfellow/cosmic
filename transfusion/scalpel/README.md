# Scalpel

Compiles one `scene4d` COSM line into one [Transfusion ABI v1](../ABI.md) patch module. There are two emitters, JavaScript (`emit.mjs`) and Blood (`blood/`), and they produce identical bytes.

```js
import { emitPatch } from './emit.mjs';
import { commit } from './verify.mjs';
commit(emitPatch('scene4d #hyper mode=hopf xw=0.5 color=#ef4444'), { mem, tbl }); // { ok, parity, slot } or { ok: false, code }
```

## Results

All 200 frozen edits, Apple Silicon, Node v26.15. Raw samples and the hillclimb log are in `receipts.json`.

| | Baseline | Final | Held-out, final |
|---|---:|---:|---:|
| Raw bytes p50 / p95 | 262 / 262 | **197 / 197** | 197 / 197 |
| Gzip bytes p50 / p95 | 250 / 253 | **198 / 200** | 198 / 200 |
| Compile µs p50 / p95, warm | 10.3 / 10.9 | **0.32 / 0.45** | 0.31 / 0.49 |
| Valid edits passed | 144/144 | **192/192** | 48/48 |
| Broken edits rejected | 6/6 | **8/8** | 2/2 |

The baseline column is the 150 train edits. Raw size never varies because every edit fills the same holes. Gzip no longer helps at this size, so send patches raw.

"Compile" means COSM text to patch bytes in a warm process. The first compile in a new Node process takes about 107 µs. V8 then needs about 1.6 µs to compile the patch, and the full verifier about 0.76 ms.

| Emitter | Compile µs p50 / p95 (train) | Size |
|---|---:|---:|
| JavaScript | 0.33 / 0.37 | |
| Blood WASM, `--release --opt z` | 0.26 / 0.33 | 7.0 KB raw, 3.3 KB gzip |
| Blood native ARM64 | 0.08 / 0.12 | |

## Hillclimb

Candidates were chosen on train edits only. A pass is kept if one metric improves by 3% and no size metric worsens by 1%. Compile time needs a 10% change to count, because timing noise is larger than 1%.

| Pass | Outcome |
|---|---|
| Drop `apply()`, since the ABI accepts `render_drawlist` instead | kept, 262 to 241 B |
| Replace 12 stores with a passive data segment and `memory.init` | kept, 241 to 198 B |
| Drop import maximums, search all 6 export orders | too small to keep alone (198 to 197 B, gzip 202 to 198) |
| `wasm-opt -Oz` | dropped. It reaches 185 B by deleting the `env.tbl` import that the ABI requires, and the verifier rejects all of its output |
| Prebuilt template with holes, single-scan parser; includes the packing pass | kept, compile time 8.0 to 0.33 µs |

## Draw list

The ABI fixes the 16-byte op size but not the ops. Scalpel uses these, 52 bytes in total:

| Offset | Content |
|---:|---|
| 0 | `u32` op count, always 3 |
| 4 | op 1: mode, slice, breath |
| 20 | op 2: xw, yw, zw |
| 36 | op 3: color as an exact float (`0xRRGGBB`), 0, live counter |

Modes are 0 tesseract, 1 clifford, 2 hopf, 3 julia4d, as in `src/lab/pages/fourd.js`. Props left out of the line become 0, and color becomes white. `mode` is required. Unknown, repeated or malformed props are compile errors.

**Not compatible with the other tracks yet.** Heart (`src/lab/transfusion-runtime.js`) and Twin both use their own 5-op, 84-byte lists and refuse data sections. Heart's verifier rejects all 192 valid Scalpel patches: first for the data segment, and without it for the list length. The check is logged in `receipts.json`.

## Verifier

`verifyPatch` runs a patch in shadow memory and a shadow table. It rejects a wrong layout hash, traps, writes outside the draw list, non-finite values, unknown ops, loops, calls, and anything that would run or write at instantiation. Pass `parity` to also require an exact draw-list hash. Without it, a corrupted but well-formed constant is accepted.

Hosts must supply both `env.mem` and `env.tbl`. A host that passes only `env.mem`, as `bench/gate-zero.mjs` does, gets a LinkError.

## Run

```sh
node gen-blood.mjs     # after changing emit.mjs
cd blood && blood check && blood test
blood build scalpel.main --release -o /tmp/scalpel-native
BLOOD_WASM_LD=/opt/homebrew/opt/lld/bin/wasm-ld \
  blood build scalpel --target wasm32-unknown-unknown --emit cdylib --release --opt z -o /tmp/scalpel.wasm
cd .. && node --test scalpel.test.mjs
node bench.mjs         # appends a run to receipts.json
node cli.mjs /tmp/patches   # writes all 200 .wasm files
```
