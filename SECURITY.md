# Security Model

`cosmic` is a **pure-data UI protocol**. Agents emit a schema-validated JSON tree — never executable code.

## Core Guarantees

1. **Zero untrusted code execution:**
   - No `eval()`, no `new Function()`, no dynamic `<script>` injection, and no WASM JS VM.
   - Reactive `expr` fields (`metric`, `progress`, `text`, `badge`) run through a bounded, pure recursive-descent parser with an explicit allowlist of math/comparison operators and `$id` control lookups — zero prototype or global access.

2. **Schema-enforced bounds (`GET /schema.json`):**
   - `normalizeRenderArgs()` enforces node count caps, string length caps, table row/column/cell limits, and up to 4 WebGL2 viewports before rendering.

3. **Isolation:**
   - **MCP Apps (`/mcp` → `ui://cosmic/app`):** runs inside the host's sandboxed iframe with zero external network dependencies.
   - **Zero-iframe embed (`/embed.js` → `<cosmic-app>`):** isolates styles and DOM inside an open Shadow Root by default; communicates outward only via `cosmic:action` `CustomEvent`s.

4. **SSRF-guarded webhooks (`cosmic_emit_event`):**
   - HTTPS on port 443 only.
   - Rejects loopback, RFC1918 private, link-local, CGNAT, IPv6 ULA, credentials-in-URL, and non-allowlisted hosts before any `fetch()`.
   - Redirects are never followed (`redirect: 'manual'`).
   - Optional HMAC-SHA256 request signing (`X-MCP-Event-Signature`); secrets are never sent in bodies or logs.
