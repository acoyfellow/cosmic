# cosmic

**One compact JSON spec. Two renderers: real `@cloudflare/kumo` DOM or 60 FPS Canvas2D + WebGL2.**

- **Live:** https://cosmic.customer0.dev
- **MCP Server:** `https://cosmic.customer0.dev/mcp` (`cosmic_render`, `cosmic_emit_event`, `ui://cosmic/app`)
- **Zero-iframe Web Component:** `https://cosmic.customer0.dev/embed.js` (`<cosmic-app>`)
- **JSON Schema (Draft 2020-12):** `https://cosmic.customer0.dev/schema.json`

## Drop it in

### 1. Any MCP host (Claude, ChatGPT, Codex, my-ax)
Add `https://cosmic.customer0.dev/mcp` and call `cosmic_render`:
- `renderer: "kumo"` — compiles the spec to real `@cloudflare/kumo` 2.19.0 DOM components.
- `renderer: "canvas"` — paints the exact same spec at 60 FPS on Canvas2D + WebGL2 (default).

### 2. Your own web app (zero iframe)
```html
<script type="module" src="https://cosmic.customer0.dev/embed.js"></script>
<cosmic-app renderer="kumo" spec='{"type":"col","children":[{"type":"heading","text":"Live"}]}'></cosmic-app>
```

## Verify locally

```bash
bun test        # 170 unit + runtime tests
bun run bench   # reproducible token + layout benchmark (cosmic vs React/Kumo JSX vs ArrowJS)
```

## Security

Zero `eval`, zero `new Function`, zero untrusted JS, zero WASM VM. See [SECURITY.md](./SECURITY.md).
