# cosm-blood

Experimental Blood (`v0.0.19`) implementation of the `COSM` wire tokenizer, `@def`/`@use` expander, depth-12 cycle guard, and coverage-guided property fuzz suite.

## Run & Test

```sh
blood check
blood test
blood test --fuzz 100
blood build --release -o /tmp/cosm-blood-bin && /tmp/cosm-blood-bin
```

## Verified Receipts (Apple Silicon, Blood `v0.0.19`)

- **Native ARM64 (`--release`):** `198 KB` standalone binary · `19.87 ms` for 10,000 dashboard parses including process spawn (`1.99 µs/parse`) vs `59.94 ms` (`5.99 µs/parse`) for `src/cosm.js` full JS AST parse in Node v26.15.
- **Tests & Fuzzing:** `4/4` tests pass + `blood test --fuzz 100` (`100` cases, `25` corpus, `451` edges, `0` crashes).
- **WASM status (`v0.0.19`):**
  - `--release --target wasm32-unknown-unknown --emit cdylib` requires LLVM 23 `wasm-ld` (ThinLTO bitcode).
  - `--dev` links (`138 KB` raw / `64.4 KB` gzip) but fails V8 validation in `blood$std.rt.str_block_take` (`i64.load[0] expected type i32, found i64.load of type i64`).
