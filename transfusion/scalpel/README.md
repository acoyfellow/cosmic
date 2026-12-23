# Scalpel

Compiles one `scene4d` COSM line into one Transfusion patch module, using the ABI v1.1 draw list: Heart's five ops and no data segment. There are two emitters, JavaScript (`emit.mjs`) and Blood (`blood/`), and they produce identical bytes.

```js
import { emitPatch } from './emit.mjs';
import { commit } from './verify.mjs';
commit(emitPatch('scene4d #hyper mode=hopf xw=0.5 color=#ef4444'), { mem, tbl }); // { ok, parity, slot } or { ok: false, code }
```

## Results

All 200 frozen edits, Apple Silicon, Node v26.15. Raw samples and the full log are in the last run in `receipts.json`. Earlier entries there use the retired 3-op format.

| | Heart's `compile()`, train | Scalpel, all 200 | Scalpel, held-out |
|---|---:|---:|---:|
| Raw bytes p50 / p95 | 375 / 375 | **357 / 357** | 357 / 357 |
| Gzip bytes p50 / p95 | 320 / 325 | **315 / 320** | 315 / 320 |
| Compile Âµs p50 / p95, warm | 10.0 / 10.7 | **0.33 / 0.41** | 0.33 / 0.40 |
| Heart's verifier accepts valid edits | 144/144 | **192/192** | 48/48 |
| Heart's verifier rejects broken edits | 6/6 | **8/8** | 2/2 |

Edits with `breath=0` need no pulse code and take 314 bytes. Every accepted patch has the same parity hash as Heart's own patch for that edit. The tests also compare draw lists bit for bit over the full 180-tick pulse.

"Compile" means COSM text to patch bytes in a warm process. The first compile in a new Node process takes about 134 Âµs. V8 then needs about 1.7 Âµs to compile the patch, and Scalpel's verifier about 0.76 ms.

| Emitter | Compile Âµs p50 / p95 (train) |
|---|---:|
| JavaScript | 0.35 / 0.43 |
| Blood WASM, `--release --opt z` | 0.27 / 0.35 |
| Blood native ARM64 | 0.08 / 0.10 |

## Hillclimb

Candidates are chosen on train edits only. A pass is kept if one metric improves by 3% and no size metric worsens by 1%. Compile time needs a 10% change to count, because timing noise is larger than 1%.

| Pass | Outcome |
|---|---|
| Shorter constants, reused locals, simpler pulse arithmetic with the same rounding | 375 to 357 B, but dropped alone: the unoptimized builder is 30% slower than Heart's |
| Zero import minimums, 12 function and export orders | no gain in p50 or p95, dropped alone |
| `wasm-opt -Oz` | dropped. It reaches 353 B by deleting the required `env.tbl` import, and both verifiers reject all of its output |
| Prebuilt templates with holes, carrying the first two passes | kept, 357 B and 10.0 to 0.35 Âµs |

## Draw list

84 bytes: `u32` op count (5), then five 16-byte ops.

| Op | a | b | c |
|---|---|---|---|
| 1 SCENE | mode: 0 tesseract, 1 clifford, 2 hopf, 3 julia4d | `state.w_slice` + slice | breath |
| 2 ANGLE | state xw | state yw | state zw |
| 3 SPIN | xw | yw | zw |
| 4 COLOR | red, 0 to 1 | green | blue |
| 5 LIVE | breath pulse now | counter | 0 |

Props left out of the line take Heart's boot values. Unknown, repeated or malformed props are compile errors. Unlike Heart's parser, Scalpel does not range-check numbers.

## Verifier

`verifyPatch` runs a patch in shadow memory and a shadow table. It rejects a wrong layout hash, traps, writes outside the draw list, non-finite values, wrong ops, loops, calls, and start, element, data or custom sections. Pass `parity` to also require an exact draw-list hash. Without it, a corrupted but well-formed constant is accepted.

Hosts must supply both `env.mem` and `env.tbl`.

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
