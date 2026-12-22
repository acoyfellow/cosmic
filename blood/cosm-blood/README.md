# cosm-blood

Experimental Blood (`v0.0.19`) implementation of the `COSM` wire tokenizer, `@def`/`@use` expander, depth-12 cycle guard, and coverage-guided property fuzz suite — targeting both native ARM64 and `wasm32-unknown-unknown`.

## Run, Test & Build WASM

```sh
blood check
blood test
blood test --fuzz 100
blood build --release -o /tmp/cosm-blood-bin && /tmp/cosm-blood-bin

# WebAssembly (--release requires LLD 23 wasm-ld)
BLOOD_WASM_LD=/opt/homebrew/opt/lld/bin/wasm-ld \
  blood build cosm_blood --target wasm32-unknown-unknown --emit cdylib --release --opt z -o /tmp/cosm-blood.wasm
```

## Verified Receipts (Apple Silicon, Blood `v0.0.19`, LLD `23.1.8`)

| Target | Size | 10,000× dashboard parse (median of 3) | Per parse |
|---|---|---|---|
| **Blood Native ARM64 (`--release`)** | `198 KB` binary | **`19.87 ms`** (incl. process spawn) | `1.99 µs` |
| **Blood WASM (`--release --opt z`)** | **`39.0 KB` raw / `16.2 KB` gzip** | **`33.83 ms`** (in Node V8 WebAssembly) | `3.38 µs` |
| **`src/cosm.js` (Node v26.15 V8 JIT)** | `~14 KB` JS source | `55.36 ms` (full JS AST) | `5.54 µs` |

- **Tests & Fuzzing:** `4/4` tests pass + `blood test --fuzz 100` (`100` cases, `25` corpus, `451` edges, `0` crashes).
- **Note:** `--dev` WASM hits an upstream `v0.0.19` `std.rt.str_block_take` codegen bug in V8; `--release --opt z` with LLD 23 compiles, validates, and runs cleanly.
