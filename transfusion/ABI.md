# Transfusion Patch ABI v1 (FROZEN)

## 1. Host Linear Memory & Function Table
- `env.mem`: `WebAssembly.Memory({ initial: 2, maximum: 16 })`
  - `0x0000..0x00FF`: App state header (`u32 layout_hash`, `u32 counter`, `f32 xw`, `f32 yw`, `f32 zw`, `f32 w_slice`, `f32 breath`, `u32 color_rgb`, `u32 rev`)
  - `0x1000..0x2FFF`: Deterministic draw-list output buffer (`u32 op_count`, followed by fixed 16-byte draw ops `[u32 op, f32 a, f32 b, f32 c]`)
- `env.tbl`: `WebAssembly.Table({ initial: 16, element: "anyfunc" })`
  - Slot `0`: active `render_drawlist(state_ptr: i32, out_ptr: i32) -> i32` (returns byte length)

## 2. Patch Module Contract
Every `.wasm` patch MUST:
1. Import `env.mem` and `env.tbl`.
2. Export `slot_id() -> i32`, `layout_hash() -> i32`, and `apply()` (writes its new function into `env.tbl[slot_id]`, or exports `render_drawlist` for host `tbl.set(slot, fn)`).
3. Pass **Verifier Gate**:
   - `patch.layout_hash() === host.layout_hash` (otherwise `REJECTED` unless `migrate()` succeeds).
   - Replay on snapshot state produces deterministic draw-list SHA-256 `parity_hash` matching both Browser (WebGL2) and Native (`cosm-native-ui` Metal).
   - Execution traps / OOB / NaN draw-list values → `REJECTED`, host keeps previous slot untouched.
