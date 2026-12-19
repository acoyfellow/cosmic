# cosmic

**Canvas-native layout for the web.** `row()` and `col()` solve into pixels, stack on phones, and stay readable to screen readers and agents. Zero dependencies.

**Live:** https://cosmic.customer0.dev · **Library:** https://cosmic.customer0.dev/cosmic.js · **llms.txt:** https://cosmic.customer0.dev/llms.txt

The whole site is drawn on a single `<canvas>` by the library it documents, served from one Cloudflare Worker.

## Install

```js
// straight from the live site (ESM)
import { row, col, solveLayout, drawTextWrap, createCosmic } from 'https://cosmic.customer0.dev/cosmic.js'
// or copy src/cosmic.js — it has no dependencies
```

## API

| function | what it does |
| --- | --- |
| `row(props?, ...children)` | Horizontal container. `gap`, `pad` (number or `[t, r, b, l]`), `h`, `grow`, `align: 'start'`, `stackBelow` (px — auto-stacks into a column below this width). |
| `col(props?, ...children)` | Vertical container. `gap`, `pad`, `w`, `h`, `grow`, `align: 'center'`. |
| leaves | Plain objects: `{ id, w?, h? (number or (w) => number), grow?, draw?, onTap? }`. |
| `solveLayout(tree, { x, y, w, h? })` | → `{ rects, byId, width, height }`. Each rect is `{ id, x, y, w, h, dir, node }`. |
| `drawTextWrap(ctx, text, x, y, maxW, lineH, { draw?, maxLines? })` | Word-wraps (honours `\n`), paints line by line. → `{ lines, height, width }`. `draw: false` only measures. |
| `createCosmic(canvas, { render, onResize? })` | DPR-aware, resize-aware rAF loop with hit regions. `render(ctx, { w, h, t, dt, pointer }, api)`; call `api.region({ x, y, w, h, onTap })` to make things tappable. |

```js
const tree = row({ gap: 16, stackBelow: 820 },
  col({ grow: 1, gap: 8 }, { id: 'title', h: 48 }, { id: 'copy', h: (w) => measure(w) }),
  { id: 'chart', grow: 2, h: 320 })

createCosmic(canvas, {
  render(ctx, { w }, api) {
    const { byId } = solveLayout(tree, { x: 0, y: 0, w })
    ctx.fillRect(byId.chart.x, byId.chart.y, byId.chart.w, byId.chart.h)
    api.region({ ...byId.chart, onTap: () => console.log('chart') })
  },
})
```

## The site

Sections: **HERO · DEMO · DOCS · BRAND · BOARD**, all canvas.

- **Sentinel-2 hero** — a satellite on a dashed, flowing orbit casts dashed trajectory lines onto a ground footprint that morphs circle → square → triangle → hexagon on a choreographed beat.
- **Limiter demo** — a rate-limit slider that morphs between horizontal and vertical as its box narrows (or on demand).
- **Canvas-native form** — tapping a canvas field focuses a transparent `16px` proxy `<input>` over it, so iOS never zooms and the native keyboard works.
- **2-way ARIA mirror** — a real, semantic `sr-only` DOM (headings, range input, form, live status) is the server-rendered page; it is crawlable, works without JS, and stays in sync with the canvas in both directions.
- **Agent surfaces** — `window.__cosmic` (`state`, `layout()`, `navigate`, `setLimit`, `setTheme`, `toggleMorph`, `fill`, `submit`, `postNote`) and WebMCP tools via `navigator.modelContext` (`cosmic_get_state`, `cosmic_navigate`, `cosmic_set_limit`, `cosmic_toggle_morph`, `cosmic_set_theme`, `cosmic_post_note`).
- **Brand** — Customer0: warm obsidian `#141312`, warm paper `#faf9f7`, signal `#f38020`, Google Sans Flex + Google Sans Mono.

### PWA + indexing

`/manifest.webmanifest` (standalone, maskable icons) · `/sw.js` (network-first, offline fallback) · iOS standalone meta + `viewport-fit=cover` + safe-area insets · canonical URL, OpenGraph, JSON-LD `SoftwareSourceCode` · `/robots.txt` · `/sitemap.xml` · `/llms.txt` · `/status.json`.

## Develop

```sh
bun test          # library + every Worker route
npx wrangler dev  # local
npx wrangler deploy
node scripts/build-icons.mjs  # regenerate src/icons.js
```

Files: `src/cosmic.js` (library) · `src/client.js` (site renderer) · `src/index.js` (Worker) · `src/icons.js` (generated PNG icons).

## License

MIT © Jordan Coeyman
