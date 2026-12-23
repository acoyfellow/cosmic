# Twin

A native Blood host for Transfusion ABI v1.1 patches. It runs the same `.wasm` bytes the browser runs
and produces the same draw list, byte for byte.

| File | What it is |
| --- | --- |
| `../../blood/cosm-native-ui/twin.blood` | Native decoder, validator, interpreter and verifier gate |
| `../../blood/cosm-native-ui/twin_tests.blood` | Blood tests and the `--fuzz` target |
| `host.mjs` | The same gate for Node and the browser, on real WebAssembly |
| `patches.mjs` | Good patches from Scalpel, Heart and Twin's own emitter, plus the broken kinds |
| `fuzz-parity.mjs` | Runs one event trace through Node, Chrome and Blood and compares every line |
| `receipts.json` | Results of the last recorded runs |

## Run it

```sh
export BLOOD=/path/to/blood   # if it is not on PATH
node transfusion/twin/fuzz-parity.mjs --cases 10000 --fuzz 1000

cd blood/cosm-native-ui
blood test
blood test --fuzz 1000 -k 'twin fuzz'
blood build --release -o /tmp/twin && /tmp/twin live.cosm patch.wasm   # swaps the patch when the file changes
```

## The draw list

ABI v1.1 is Heart's format: a `u32` op count of 5, then five 16-byte ops, 84 bytes in all.

| Op | Fields |
| --- | --- |
| 1 SCENE | mode, `state.w_slice` + slice, breath amplitude |
| 2 ANGLE | `state` xw, yw, zw |
| 3 SPIN | xw, yw, zw in rad/s |
| 4 COLOR | r, g, b from 0 to 1 |
| 5 LIVE | breath now, counter as `f32`, 0 |

The gate checks the count, length, op order and finite fields. It does not check that the values are
what an edit asked for; the harness does that with a separate model.

## The gate

A patch is rejected at the first check it fails:

| Verdict | Reason |
| --- | --- |
| `stale` | Its rev is not newer than the current one |
| `static` | Not valid WebAssembly, or outside the patch profile |
| `layout` | `layout_hash()` is not `0x5452414e` |
| `slot` | `slot_id()` is not 0, the only slot the ABI assigns |
| `trap` | It trapped or read out of bounds |
| `state_write` | It wrote outside the draw-list buffer |
| `shape` | The draw list is not the five v1.1 ops |
| `non_finite` | A draw value is NaN or infinite |

A rejection leaves the slot, rev and state as they were. Patches never write live memory. If an
accepted patch fails later, on a state the gate did not see, the host goes back to the previous patch.

The profile is stricter than the ABI: imports are exactly `env.mem` and `env.tbl`, code is
straight-line i32 and f32 with no loops or calls, and there is no data section. A patch that only
exports `apply()` is legal under `ABI.md` but is rejected here as `static`.

## Limits

- Parity covers draw-list bytes, not pixels. The native window shows the counter, verdict, op count and
  hash. It does not rasterize the draw list.
- `layout_hash` mismatches are always rejected. `migrate()` is not implemented.
- Blood's edge count includes the test's own generators and the standard library. `receipts.json` has a
  control run that measures those alone.
- The Blood fuzz target runs only the native host. Parity comes from `fuzz-parity.mjs`.
