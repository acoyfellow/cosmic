# cosmic

**One compact wire (`COSM` or JSON). Two renderers: 60 FPS Canvas2D + WebGL2 or real `@cloudflare/kumo` DOM. `400 / 400` Google Lighthouse.**

<p align="center">
  <a href="https://cosmic.customer0.dev/cosm">
    <img src="./assets/cosm-bench.gif" alt="COSM vs Cosmic JSON vs TOON vs Raw HTML — live streaming race on Claude Sonnet 5.6 & Opus 5.6" width="800" />
  </a>
</p>

<p align="center">
  <a href="https://cosmic.customer0.dev"><strong>Live Site</strong></a> ·
  <a href="https://cosmic.customer0.dev/cosm"><strong>Interactive COSM Lab</strong></a> ·
  <a href="https://cosmic.customer0.dev/cosm-bench.mp4"><strong>Watch 1280×720 MP4</strong></a> ·
  <a href="https://cosmic.customer0.dev/drag-filter"><strong>20k Falling-Sand Demo</strong></a> ·
  <a href="https://cosmic.customer0.dev/mcp"><strong>MCP Endpoint</strong></a>
</p>

---

## Why `COSM`? (Measured on `claude-opus-5-6` & `claude-sonnet-5-6`)

`COSM` is a 2-space-indented, brace-free wire format that compiles losslessly to Cosmic JSON, streams **line-by-line** to live `<canvas>` widgets (first paint at **11% of the stream / `0.30 s`**), and sits at the measured **BPE Pareto floor**:

| Format | Opus 5.6 Output Tok | Wall Time | Output Cost | vs `COSM` |
|---|---:|---:|---:|---:|
| **`COSM` (Winner)** | **`271 tok`** | **`3.83 s`** | **`$0.0068`** | **`1.0×`** |
| `COSM-ASM` (1-letter opcodes, fewer bytes!) | `399 tok` | `5.63 s` | `$0.0100` | `1.47×` *(unfamiliar-syntax tax)* |
| `TOON` | `407 tok` | `4.89 s` | `$0.0102` | `1.50×` |
| `Cosmic JSON` | `446 tok` | `4.47 s` | `$0.0112` | `1.65×` |
| `Raw HTML + CSS + JS` | `2,204 tok` | `15.59 s` | `$0.0551` | **`8.13×`** |

### Multi-turn edits in 23–41 tokens (`set` / `add` / `del`)

On follow-up turns, send `patch` instead of re-emitting the whole UI (`4.4×–9.8×` fewer tokens than full `COSM`, `6.7×` fewer than RFC 6902 JSON Patch):

```cosm
set #rps value=1890 delta=+12.4%
del #warn
add t #ok "Recovered" good
```

---

## Drop it in

- **Live:** https://cosmic.customer0.dev
- **MCP Server:** `https://cosmic.customer0.dev/mcp` (`cosmic_render`, `cosmic_emit_event`, `ui://cosmic/app`)
- **Zero-iframe Web Component:** `https://cosmic.customer0.dev/embed.js` (`<cosmic-app>`)
- **JSON Schema (Draft 2020-12):** `https://cosmic.customer0.dev/schema.json`

### 1. Any MCP host (Claude, ChatGPT, Codex, my-ax)
Add `https://cosmic.customer0.dev/mcp` and call `cosmic_render`:
- `cosm: "..."` — agent-native wire format, streamed line-by-line into `ui://cosmic/app`.
- `patch: "set #id ..."` — live multi-turn delta updates without tearing down WebGL2 scenes or form state.
- `renderer: "canvas"` (default, 60 FPS Canvas2D + WebGL2) or `renderer: "kumo"` (real `@cloudflare/kumo` 2.19.0 DOM).

### 2. Your own web app (zero iframe)
```html
<script type="module" src="https://cosmic.customer0.dev/embed.js"></script>
<cosmic-app renderer="kumo" spec='{"type":"col","children":[{"type":"heading","text":"Live"}]}'></cosmic-app>
```

### 3. 3D worlds
`https://cosmic.customer0.dev/world3d.js` is a 3D engine in one file: shadows, bloom, day and night, terrain, sea, grass, lights and particles, on WebGL2 or WebGL1. [See it running](https://cosmic.customer0.dev/world3d).
```js
import { createWorld3D } from 'https://cosmic.customer0.dev/world3d.js';

const world = createWorld3D(canvas, { terrain: { heightFn: (x, z) => 4 - (x * x + z * z) / 300, radius: 60 }, sea: true });
world.setSun({ time: 0.35 }).setCamera([9, 8, 9], [0, 5, 0]);
world.begin().box([0, 5, 0], [1, 1, 1], '#e07b2c').render(0);
```

## Verify locally

```bash
node --test test/cosm.test.mjs test/seo.test.mjs   # COSM compiler, patch, streaming & SEO/A11y tests
node bench/cosmic-bpe-probe.mjs --model claude-opus-5-6
node bench/cosmic-meter.mjs --model claude-opus-5-6
```

## Security

Zero `eval`, zero `new Function`, zero untrusted JS, zero WASM VM. See [SECURITY.md](./SECURITY.md).
