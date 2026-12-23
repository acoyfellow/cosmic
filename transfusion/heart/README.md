# Heart

The browser host for Transfusion patches, live at <https://cosmic.customer0.dev/transfusion>.

- `src/lab/transfusion-runtime.js`: compiler, verifier gate, slot swap and the draw-op meanings. The page, tests and bench all run this file.
- `src/lab/pages/transfusion.js`: the page. Its renderer is fixed; only the function in table slot 0 changes.
- `bench-swaps.mjs`: 1,000 accepted swaps in Node, then twice on the real page in Chrome. Appends to `receipts.json`.

```sh
node transfusion/heart/bench-swaps.mjs --label "what changed"
node transfusion/heart/bench-swaps.mjs --url https://cosmic.customer0.dev --label live
```

Check `blankControl` before reading anything else in a run. On macOS, a bench started by a background daemon inherits a
throttled priority, and then even an empty page misses most frames. Start it from a terminal or an interactive launchd job.

## Limits

- Patches are compiled in the browser. There is no server-side compile, broadcast to other tabs, or shared history yet, and a reload starts over.
- English edits use a small fixed vocabulary, not a model.
- The verifier runs candidates on the main thread against a copy of the state. It catches traps, but a patch with an endless loop would hang the tab. The page only ever loads patches from its own compiler.
- Parity hashes are compared between Chrome and Node here. Both are V8.
