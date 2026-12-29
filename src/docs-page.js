import { highlightCode, SYNTAX_HTML_CSS } from './syntax.js';
import { FLEX_CSS, FLEX_JS, flexNav } from './flex-nav.js';

export const DOCS_SECTIONS = [
  {
    id: 'quickstart',
    title: '1. Quickstart',
    summary: 'Drop <cosmic-app> into any HTML page with zero build step and zero iframes, or connect the MCP server from any coding agent.',
    blocks: [
      {
        label: 'Web (<cosmic-app>)',
        lang: 'html',
        code: `<script type="module" src="https://cosmic.customer0.dev/embed.js"></script>
<cosmic-app id="panel" renderer="canvas" theme="dark"></cosmic-app>
<script type="module">
  import { cosmToJson } from "https://cosmic.customer0.dev/cosmic.js";
  const el = document.getElementById("panel");
  el.spec = cosmToJson([
    'col gap=10',
    '  m #rps "Requests / s" 12.4k +3.2%',
    '  prog #hp label="Health" value=72 tone=good',
  ].join('\\n'));
  el.patch("set #hp value=92");
</script>`,
      },
      {
        label: 'MCP Server',
        lang: 'text',
        code: `MCP URL: https://cosmic.customer0.dev/mcp
Tool:    cosmic_render({ cosm, renderer: "canvas" | "kumo", theme: "dark" | "light" })`,
      },
    ],
  },
  {
    id: 'syntax',
    title: '2. COSM/2 Syntax & Live Patches',
    summary: 'Indentation-based plain text (~2.1x smaller than JSON, ~6-8x smaller than HTML). Patch any node by #id without re-sending the whole tree.',
    blocks: [
      {
        label: 'All 23 Primitives',
        lang: 'text',
        code: `Layout:   col, row, tabs / tab, hr (divider)
Data:     m (metric), spk (sparkline), bar, prog (progress), b (badge), kv, table
Controls: btn (button), sld (slider), tgl (toggle), chk (checkbox), sel (select), fld (field), ta (textarea)
Content:  h (heading), t (text), code
3D:       swarm, s3d (scene3d: galaxy | terrain | boids | sdf)`,
      },
      {
        label: 'Reactive Expressions & Delta Patches',
        lang: 'text',
        code: `# Reactive expressions run locally at 60 FPS (no JS eval):
sld #rate "Sample rate" 0..100 35 unit=%
m #est "Estimated cost" expr="fixed($rate * 0.12, 2)" unit="USD/mo"

# Stream delta patches to any node by #id:
set #hp value=92 tone=good
set #svc 0.2=11 0.3="48%"
set #w3d mode=terrain`,
      },
    ],
  },
  {
    id: 'renderers',
    title: '3. Renderers & Targets',
    summary: 'One syntax tree compiles deterministically to 60 FPS Canvas 2D, real @cloudflare/kumo DOM components, WebGL2 World3D, or native/terminal backends.',
    blocks: [
      {
        label: 'Modules served from cosmic.customer0.dev',
        lang: 'text',
        code: `/embed.js         <cosmic-app> custom element (Shadow DOM, Canvas + Kumo)
/cosmic.js        Core flex layout solver, Canvas 2D renderer, cosmToJson()
/cosm2-parser.js  Standalone COSM/2 parser + delta patch compiler
/world3d.js       WebGL2 instanced 3D renderer (terrain, grass, lighting, glTF)
/cosm-reflex.js   Zero-dependency sub-millisecond UI safety classifier`,
      },
    ],
  },
  {
    id: 'security',
    title: '4. Security (Reflex)',
    summary: 'Untrusted agents stream UI as plain text — zero DOM injection, zero inline JS, and sub-millisecond prompt-injection / spoofed-action gating via cosm-reflex.js.',
    blocks: [
      {
        label: 'Classify untrusted COSM before rendering',
        lang: 'js',
        code: `import { classifyReflex } from "https://cosmic.customer0.dev/cosm-reflex.js";
const verdict = classifyReflex(untrustedCosmText);
// verdict.kind: "normal" | "caution" | "security" | "verified"
// verdict.quarantined: boolean
if (verdict.quarantined) {
  console.warn("Blocked hostile UI:", verdict.reason);
}`,
      },
    ],
  },
];

export function renderDocsMarkdown(origin = 'https://cosmic.customer0.dev') {
  const lines = [
    '# Cosmic Documentation',
    '',
    `Canonical URL: ${origin}/docs`,
    `Components Catalog: ${origin}/components`,
    `Open Hillclimb Benchmarks: ${origin}/bench (${origin}/bench.json)`,
    '',
  ];
  for (const s of DOCS_SECTIONS) {
    lines.push(`## ${s.title}`, '', s.summary, '');
    for (const b of s.blocks) {
      lines.push(`### ${b.label}`, '', '```' + b.lang, b.code, '```', '');
    }
  }
  return lines.join('\n');
}

export function renderDocsCss() {
  return `${FLEX_CSS}
  :root {
    --canvas: #141312; --surface: #1b1a18; --recessed: #100f0e; --elevated: #23211e;
    --line: #2c2925; --fg: #f3efe8; --fg-mut: #a69e94; --fg-dim: #91897f; --control-line: #6b655d; --brand-ink: #141312;
    --brand: #f38020; --brand-soft: rgba(243, 128, 32, 0.14);
    --sans: "Google Sans Flex", ui-sans-serif, system-ui, -apple-system, sans-serif;
    --mono: "Google Sans Code", ui-monospace, SFMono-Regular, Menlo, monospace;
    --radius: 14px;
  }
  html[data-theme="light"] {
    --canvas: #faf9f7; --surface: #ffffff; --recessed: #f2efe9; --elevated: #f6f4ef;
    --line: #e5e0d8; --fg: #181715; --fg-mut: #5c564e; --fg-dim: #6b645c; --control-line: #857e75; --brand-ink: #ffffff;
    --brand: #b55206; --brand-soft: rgba(181, 82, 6, 0.10);
  }
  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; background: var(--canvas); color: var(--fg); font-family: var(--sans); overflow-x: hidden; -webkit-font-smoothing: antialiased; }
  a { color: var(--brand); text-decoration: none; }
  a:hover { text-decoration: underline; }
  a:focus-visible, button:focus-visible { outline: 2px solid var(--brand); outline-offset: 2px; }
  .dc-shell { padding-left: var(--fx-l, 0px); padding-top: var(--fx-t, 0px); min-height: 100vh; }
  .dc-wrap { max-width: var(--page-max, 1080px); margin: 0 auto; padding: 28px 20px 72px; display: grid; grid-template-columns: minmax(0, 1fr); gap: 28px; }
${SYNTAX_HTML_CSS}
  .dc-hero { display: grid; grid-template-columns: minmax(0, 1fr); gap: 12px; }
  .dc-hero h1 { margin: 0; font-size: clamp(28px, 4vw, 40px); letter-spacing: -0.03em; line-height: 1.08; font-weight: 600; }
  .dc-hero p { margin: 0; color: var(--fg-mut); font-size: 15px; max-width: 64ch; line-height: 1.55; }
  .dc-pills { display: flex; flex-wrap: wrap; gap: 8px; }
  .dc-pill { border: 1px solid var(--control-line); background: var(--surface); color: var(--fg-mut); border-radius: 999px; padding: 6px 12px; font-size: 12.5px; font-weight: 500; }
  .dc-pill:hover { border-color: var(--brand); color: var(--fg); text-decoration: none; }
  .dc-sec { background: var(--surface); border: 1px solid var(--line); border-radius: var(--radius); padding: 20px; display: grid; grid-template-columns: minmax(0, 1fr); gap: 14px; }
  .dc-sec h2 { margin: 0; font-size: 18px; letter-spacing: -0.015em; font-weight: 600; }
  .dc-sec p { margin: 0; color: var(--fg-mut); font-size: 14px; line-height: 1.55; }
  .dc-blk { display: grid; grid-template-columns: minmax(0, 1fr); gap: 8px; }
  .dc-blk-bar { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
  .dc-blk-lbl { font-size: 12px; font-weight: 600; color: var(--fg-mut); font-family: var(--mono); }
  .dc-copy { border: 1px solid var(--control-line); background: var(--elevated); color: var(--fg); border-radius: 8px; padding: 4px 10px; font-size: 12px; font-weight: 500; cursor: pointer; font-family: inherit; }
  .dc-copy:hover { border-color: var(--brand); }
  @media (max-width: 780px) { .dc-pill, .dc-copy { min-height: 44px; display: inline-flex; align-items: center; } }
  .dc-pre { margin: 0; padding: 14px; background: var(--recessed); border: 1px solid var(--line); border-radius: 10px; font-family: var(--mono); font-size: 12px; line-height: 1.55; overflow-x: auto; white-space: pre; color: var(--fg); }
`;
}

export function renderDocsJs() {
  return `${FLEX_JS}
document.querySelectorAll('.dc-copy').forEach((btn) => {
  btn.addEventListener('click', async () => {
    const pre = btn.closest('.dc-blk')?.querySelector('pre');
    if (!pre) return;
    try { await navigator.clipboard.writeText(pre.textContent || ''); } catch {}
    btn.textContent = 'Copied';
    setTimeout(() => { btn.textContent = 'Copy'; }, 1200);
  });
});
`;
}

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

export function renderDocsPage({ origin = 'https://cosmic.customer0.dev' } = {}) {
  const sectionsHtml = DOCS_SECTIONS.map((s) => `
    <section class="dc-sec" id="${s.id}">
      <h2>${esc(s.title)}</h2>
      <p>${esc(s.summary)}</p>
      ${s.blocks.map((b) => `
        <div class="dc-blk">
          <div class="dc-blk-bar">
            <span class="dc-blk-lbl">${esc(b.label)}</span>
            <button type="button" class="dc-copy">Copy</button>
          </div>
          <pre class="dc-pre">${highlightCode(b.code, b.lang)}</pre>
        </div>
      `).join('')}
    </section>
  `).join('');

  return `<!doctype html>
<html lang="en" data-theme="dark">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Docs · cosmic</title>
<meta name="description" content="Quickstart, COSM/2 syntax, renderers, and Reflex security reference. Exact same source as /docs.md and /llms.txt.">
<link rel="icon" type="image/svg+xml" href="/favicon.svg">
<link rel="canonical" href="${origin}/docs">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Google+Sans+Code:wght@400;500;600&family=Google+Sans+Flex:wght@400;500;600;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/docs.css">
</head>
<body>
${flexNav({ path: '/docs', theme: true })}
<div class="dc-shell">
  <main class="dc-wrap">
    <header class="dc-hero">
      <h1>Docs</h1>
      <p>One concise reference for humans and coding agents. Generated from the exact same source as <a href="/docs.md">/docs.md</a> and <a href="/llms.txt">/llms.txt</a>.</p>
      <div class="dc-pills">
        ${DOCS_SECTIONS.map((s) => `<a class="dc-pill" href="#${s.id}">${esc(s.title)}</a>`).join('')}
        <a class="dc-pill" href="/docs.md">Plain Markdown</a>
        <a class="dc-pill" href="/components">Live 23 Components</a>
      </div>
    </header>
    ${sectionsHtml}
  </main>
</div>
<script type="module" src="/docs.js"></script>
</body>
</html>`;
}
