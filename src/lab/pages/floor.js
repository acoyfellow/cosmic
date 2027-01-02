// /lab/floor — COSM/2 Inverted Model Floor Benchmark (SOTA -> 135M Local).
// Rendered with cosmicApp() itself (strict CSP, external /lab/floor/hydrate.js, zero inline scripts).
import { cosmToJson, cosmicApp } from '../../cosm.js';
import { page } from '../shell.js';

export const FLOOR_RESULTS = {
  generatedAt: '2027-01-02T16:56:00.000Z',
  suite: 'cosm2-model-floor-v1',
  grader: 'deterministic (cosmToJson + applyCosmPatch + lintCosm + normalizeRenderArgs)',
  tasks: [
    'T1_KPI_DASH', 'T2_FORM_SUBMIT', 'T3_FILTER_TABLE', 'T4_REACTIVE_CALC',
    'T5_TABS_LAYOUT', 'T6_TEXTAREA_NOTES', 'T7_DELTA_PATCH', 'T8_NESTED_CARDS',
  ],
  results: [
    { tier: 'SOTA',   model: 'claude-sonnet-5-6',                        params: 'frontier',     pass: 8, total: 8, clean: 8, msPerUi: 559,  outTok: 736,  avgBytes: 134, runCostUsd: 0.0828, notes: '100% 0-shot' },
    { tier: 'Mid',    model: 'gemini-4-neon',                            params: 'frontier-mid', pass: 8, total: 8, clean: 8, msPerUi: 1220, outTok: 1658, avgBytes: 137, runCostUsd: 0.0862, notes: '100% 0-shot' },
    { tier: 'Fast',   model: 'gpt-6-luna',                               params: 'fast',         pass: 8, total: 8, clean: 8, msPerUi: 301,  outTok: 480,  avgBytes: 133, runCostUsd: 0.0022, notes: 'Fastest & cheapest 8/8 (37x cheaper than Sonnet)' },
    { tier: 'Fast',   model: 'claude-haiku-5-5',                         params: 'fast',         pass: 8, total: 8, clean: 8, msPerUi: 678,  outTok: 1553, avgBytes: 133, runCostUsd: 0.0046, notes: '100% 0-shot' },
    { tier: 'Edge',   model: '@cf/deepseek-ai/deepseek-v4.1-flash-1214', params: 'edge-flash',   pass: 8, total: 8, clean: 8, msPerUi: 422,  outTok: 549,  avgBytes: 143, runCostUsd: 0.0059, notes: '100% 0-shot on Workers AI' },
    { tier: 'Edge',   model: '@cf/qwen/qwen3.8-27b',                     params: '27B',          pass: 8, total: 8, clean: 8, msPerUi: 5672, outTok: 2095, avgBytes: 139, runCostUsd: 0.0044, notes: '100% 0-shot' },
    { tier: '4B-Act', model: '@cf/google/gemma-4-26b-a4b-it',            params: '4B active',    pass: 8, total: 8, clean: 8, msPerUi: 3906, outTok: 3596, avgBytes: 131, runCostUsd: 0.0034, notes: 'Smallest 8/8 (4B active MoE)' },
    { tier: '1-Bit',  model: 'ollama:bonsai-2:9b (3.2 GB local)',        params: '9B 1-bit',     pass: 7, total: 8, clean: 8, msPerUi: 1722, outTok: 577,  avgBytes: 150, runCostUsd: 0.0000, notes: 'First crack: missed T8 nested card' },
    { tier: 'Local',  model: 'ollama:qwen2.5:1.5b (986 MB local)',       params: '1.5B',         pass: 2, total: 8, clean: 8, msPerUi: 1183, outTok: 629,  avgBytes: 210, runCostUsd: 0.0000, notes: 'Passed T5 tabs + T6 textarea; lint caught missing_ref' },
    { tier: 'Local',  model: 'ollama:qwen2.5:0.5b (397 MB local)',       params: '0.5B',         pass: 2, total: 8, clean: 7, msPerUi: 537,  outTok: 672,  avgBytes: 216, runCostUsd: 0.0000, notes: 'Passed T2 deploy form + T6 textarea in 221-300ms' },
    { tier: 'Local',  model: 'ollama:llama3.2:1b (1.3 GB local)',        params: '1.0B',         pass: 1, total: 8, clean: 8, msPerUi: 788,  outTok: 627,  avgBytes: 173, runCostUsd: 0.0000, notes: 'Passed T6 textarea (263ms); failed #id refs' },
    { tier: 'Cliff',  model: 'ollama:smollm2:135m (270 MB local)',       params: '135M',         pass: 0, total: 8, clean: 6, msPerUi: 1338, outTok: 2080, avgBytes: 536, runCostUsd: 0.0000, notes: 'True failure cliff (output loops)' },
  ],
};

const FLOOR_COSM = `col gap=14
  h "COSM/2 Inverted Model Floor"
  t "How small, cheap, and fast can a model get while still writing 100% valid COSM/2 UIs? Graded deterministically across 8 canonical tasks using cosmToJson(), applyCosmPatch(), lintCosm(), and normalizeRenderArgs() — zero LLM judges." tone=mut
  row gap=10
    m #fastest "Fastest 8/8" 301 "ms/UI"
    m #cheapest "Cheapest 8/8" "$0.0022" "8 UIs"
    m #active "Smallest 8/8" "4B" "active MoE"
    m #local "1-Bit Local 9B" "7/8" "3.2 GB · $0"
  tabs #views
    tab #matrix "Model Matrix (12 models)"
      col gap=10
        fld #filter "Filter models" "Search by tier, model, or size (e.g. local, 4B, flash)..." filterTable=floor-tbl
        tbl #floor-tbl | Tier | Model | Pass | Clean | ms/UI | Out Tok | Avg B | Cost (8 UIs) | Notes
          SOTA | claude-sonnet-5-6 | 8/8 | 8/8 | 559 | 736 | 134 | $0.0828 | 100% 0-shot
          Mid | gemini-4-neon | 8/8 | 8/8 | 1220 | 1658 | 137 | $0.0862 | 100% 0-shot
          Fast | gpt-6-luna | 8/8 | 8/8 | 301 | 480 | 133 | $0.0022 | Fastest & cheapest 8/8 (37x cheaper than Sonnet)
          Fast | claude-haiku-5-5 | 8/8 | 8/8 | 678 | 1553 | 133 | $0.0046 | 100% 0-shot
          Edge | @cf/deepseek-ai/deepseek-v4.1-flash-1214 | 8/8 | 8/8 | 422 | 549 | 143 | $0.0059 | 100% 0-shot on Workers AI
          Edge | @cf/qwen/qwen3.8-27b | 8/8 | 8/8 | 5672 | 2095 | 139 | $0.0044 | 100% 0-shot
          4B-Act | @cf/google/gemma-4-26b-a4b-it | 8/8 | 8/8 | 3906 | 3596 | 131 | $0.0034 | Smallest 8/8 (4B active MoE)
          1-Bit | ollama:bonsai-2:9b (3.2 GB local) | 7/8 | 8/8 | 1722 | 577 | 150 | $0.0000 | First crack: missed T8 nested card
          Local | ollama:qwen2.5:1.5b (986 MB local) | 2/8 | 8/8 | 1183 | 629 | 210 | $0.0000 | Passed T5 tabs + T6 textarea; lint caught missing_ref
          Local | ollama:qwen2.5:0.5b (397 MB local) | 2/8 | 7/8 | 537 | 672 | 216 | $0.0000 | Passed T2 deploy form + T6 textarea in 221-300ms
          Local | ollama:llama3.2:1b (1.3 GB local) | 1/8 | 8/8 | 788 | 627 | 173 | $0.0000 | Passed T6 textarea (263ms); failed #id refs
          Cliff | ollama:smollm2:135m (270 MB local) | 0/8 | 6/8 | 1338 | 2080 | 536 | $0.0000 | True failure cliff (output loops)
    tab #curve "Pass Rate Curve"
      col gap=10
        bar
          "SOTA -> 4B-Active (7 cloud models)" 100
          "bonsai-2:9b (3.2 GB 1-bit local)" 88
          "qwen2.5:1.5b (986 MB local)" 25
          "qwen2.5:0.5b (397 MB local)" 25
          "llama3.2:1b (1.3 GB local)" 13
          "smollm2:135m (270 MB local)" 0
        kv
          Sweet Spot: gpt-6-luna (8/8, 301 ms/UI, $0.0022/8 UIs — 37x cheaper than Sonnet)
          Workers AI Winner: @cf/deepseek-ai/deepseek-v4.1-flash-1214 (8/8, 422 ms/UI, 69 tok/UI)
          Smallest 100% Model: @cf/google/gemma-4-26b-a4b-it (4B active params, 131 B avg UI)
          First Crack: ollama:bonsai-2:9b (1-bit 9B local, 7/8 — only missed nested card in row)
          True Cliff: ollama:smollm2:135m (0/8 — loops at 536 B avg)
    tab #tasks "8-Task Gym"
      tbl #tasks-tbl | ID | Task | What It Proves
        T1_KPI_DASH | 3-KPI Edge Dashboard | Heading + row of 3 metrics (#rps, #p99, #err) + status badge
        T2_FORM_SUBMIT | Deploy Form + Submit | Field + select + toggle + button submit=[slug,region,strict]
        T3_FILTER_TABLE | Searchable Table | Field filterTable=svc + pipe table with 3+ data rows
        T4_REACTIVE_CALC | Reactive Calculator | Slider 1..100 + metric expr="fixed($req * 0.12, 2)"
        T5_TABS_LAYOUT | Multi-Tab Workspace | tabs #nav with 2 tabs, nested col, and progress bar
        T6_TEXTAREA_NOTES | Notes Composer | Textarea h=86 + primary submit=[note] button
        T7_DELTA_PATCH | Multi-Turn Delta Patch | 3-op patch only (set, set, del) verified via applyCosmPatch()
        T8_NESTED_CARDS | 2-Card Bar + KV | Row of two col card=true with bar chart + kv strip
    tab #repro "Reproduce Locally"
      col gap=10
        t "Every number on this page comes from bench/model-floor/ in acoyfellow/cosmic. Run the deterministic grader or bench your own Ollama / cloud models:" tone=mut
        code lang=text
          # Clone & run the full SOTA -> Local ladder
          git clone https://github.com/acoyfellow/cosmic
          cd cosmic
          node bench/model-floor/run.mjs --out bench/model-floor/results.json

          # Inspect the live JSON results from this worker
          curl -s https://cosmic.customer0.dev/lab/floor/results.json | jq .
        kv
          Suite: bench/model-floor/tasks.mjs (8 tasks)
          Grader: bench/model-floor/grade.mjs (cosmToJson + lintCosm + normalizeRenderArgs)
          JSON Feed: /lab/floor/results.json
  row gap=10
    m #vol "Daily UI Cost (gpt-6-luna)" expr="fixed($screens * 0.000275, 2)" unit="USD/day"
    sld #screens "Daily UIs generated" 100..50000 10000 step=100`;

const FLOOR_CSS = `
:root, [data-mode="light"] {
  --fl-card: #ffffff;
  --fl-panel: #f5f3ef;
  --fl-line: rgba(20, 19, 18, .12);
  --fl-fg: #181716;
  --fl-mut: #5c5752;
  --fl-brand: #e36f14;
  --fl-good: #15803d;
}
[data-mode="dark"] {
  --fl-card: #1a1917;
  --fl-panel: #141312;
  --fl-line: rgba(255, 255, 255, .10);
  --fl-fg: #f3efe9;
  --fl-mut: #9e968d;
  --fl-brand: #f6821f;
  --fl-good: #34d399;
}
.floor-wrap { max-width: 1080px; margin: 0 auto; padding: 28px 20px 64px; color: var(--fl-fg); }
.floor-kicker { font: 600 11px/1 var(--mono); letter-spacing: .12em; text-transform: uppercase; color: var(--fl-brand); margin-bottom: 10px; }
.floor-shell { border: 1px solid var(--fl-line); border-radius: 14px; padding: 22px; background: var(--fl-card); }
.floor-shell [hidden] { display: none !important; }
.floor-shell .c-col { display: flex; flex-direction: column; gap: 14px; }
.floor-shell .c-row { display: grid; grid-template-columns: repeat(auto-fit, minmax(175px, 1fr)); gap: 12px; }
.floor-shell h1.c-h { margin: 0; font-size: clamp(24px, 3.2vw, 32px); line-height: 1.15; letter-spacing: -.02em; font-weight: 600; color: var(--fl-fg); }
.floor-shell h2.c-h { margin: 0; font-size: 18px; line-height: 1.25; font-weight: 600; color: var(--fl-fg); }
.floor-shell .c-t { margin: 0; font-size: 14.5px; line-height: 1.55; color: var(--fl-fg); }
.floor-shell .c-tone-mut { color: var(--fl-mut); }
.floor-shell .c-metric { background: var(--fl-panel); border: 1px solid var(--fl-line); border-radius: 10px; padding: 12px 14px; display: flex; flex-direction: column; gap: 3px; }
.floor-shell .c-metric span { font-size: 11.5px; color: var(--fl-mut); }
.floor-shell .c-metric strong { font: 700 22px/1.15 var(--mono); color: var(--fl-fg); }
.floor-shell .c-metric small { font-size: 12px; color: var(--fl-mut); font-weight: 500; }
.floor-shell .c-tabs { display: flex; flex-direction: column; gap: 12px; }
.floor-shell .c-tab-bar { display: flex; gap: 6px; flex-wrap: wrap; border-bottom: 1px solid var(--fl-line); padding-bottom: 8px; }
.floor-shell .c-tab-bar [role="tab"] { background: transparent; color: var(--fl-mut); border: 1px solid transparent; border-radius: 8px; padding: 6px 12px; font: 600 13px/1 inherit; cursor: pointer; }
.floor-shell .c-tab-bar [role="tab"][aria-selected="true"] { background: var(--fl-brand); color: #141312; }
.floor-shell .c-field { display: flex; flex-direction: column; gap: 5px; font-size: 12.5px; color: var(--fl-mut); }
.floor-shell .c-field input:not([type="range"]) { background: var(--fl-panel); color: var(--fl-fg); border: 1px solid var(--fl-line); border-radius: 8px; padding: 9px 11px; font: 400 14px/1.3 inherit; }
.floor-shell .c-field input[type="range"] { accent-color: var(--fl-brand); width: 100%; }
.floor-shell .c-field output { font-family: var(--mono); color: var(--fl-fg); margin-left: 6px; }
.floor-shell .c-tbl-wrap { overflow-x: auto; -webkit-overflow-scrolling: touch; }
.floor-shell .c-tbl { width: 100%; border-collapse: collapse; font-size: 13px; }
.floor-shell .c-tbl th, .floor-shell .c-tbl td { text-align: left; padding: 8px 9px; border-bottom: 1px solid var(--fl-line); color: var(--fl-fg); }
.floor-shell .c-tbl th { color: var(--fl-mut); font-size: 11.5px; font-weight: 600; cursor: pointer; user-select: none; white-space: nowrap; }
.floor-shell .c-tbl tr.hl td { background: rgba(246, 130, 31, .10); font-weight: 600; }
.floor-shell .c-bars { display: flex; flex-direction: column; gap: 10px; }
.floor-shell .c-bl { display: flex; justify-content: space-between; font-size: 13px; margin-bottom: 4px; color: var(--fl-fg); }
.floor-shell .c-bl span { font-family: var(--mono); color: var(--fl-mut); }
.floor-shell .c-bar-prog { width: 100%; height: 9px; border: 0; border-radius: 99px; overflow: hidden; appearance: none; background: var(--fl-panel); accent-color: var(--fl-brand); }
.floor-shell .c-bar-prog::-webkit-progress-bar { background: var(--fl-panel); border-radius: 99px; }
.floor-shell .c-bar-prog::-webkit-progress-value { background: var(--fl-brand); border-radius: 99px; }
.floor-shell .c-kv { margin: 0; display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 10px; }
.floor-shell .c-kv > div { background: var(--fl-panel); border: 1px solid var(--fl-line); border-radius: 9px; padding: 10px 12px; }
.floor-shell .c-kv dt { font-size: 11px; color: var(--fl-brand); font-weight: 700; text-transform: uppercase; letter-spacing: .06em; margin-bottom: 3px; }
.floor-shell .c-kv dd { margin: 0; font-size: 13px; color: var(--fl-fg); }
.floor-shell .c-code { margin: 0; background: var(--fl-panel); border: 1px solid var(--fl-line); border-radius: 9px; padding: 12px; font: 400 12.5px/1.55 var(--mono); overflow: auto; color: var(--fl-fg); }
.floor-foot { margin-top: 16px; display: flex; flex-wrap: wrap; gap: 16px; font: 500 12px/1.5 var(--mono); color: var(--fl-mut); }
.floor-foot a { color: var(--fl-brand); text-decoration: none; }
.floor-foot a:hover { text-decoration: underline; }
`;

let _floorApp = null;

function getFloorApp(version = '') {
  if (!_floorApp) {
    const spec = cosmToJson(FLOOR_COSM);
    _floorApp = cosmicApp(spec, {
      title: 'COSM/2 Inverted Model Floor',
      hydrationScriptUrl: '/lab/floor/hydrate.js',
      pageShell: (bodyHtml, meta) => {
        const body = `
<div class="floor-wrap">
  <div class="floor-kicker">BENCHMARK · INVERTED MODEL FLOOR (SOTA -> 135M)</div>
  <main id="app" class="floor-shell">${bodyHtml}</main>
  <script src="${meta.hydrationScriptUrl}" defer></script>
  <div class="floor-foot">
    <a href="/lab/floor/results.json">results.json</a>
    <a href="/lab/cosm">COSM/2 syntax</a>
    <a href="/components">components</a>
    <a href="/lab">all lab demos</a>
  </div>
</div>`;
        return page({
          title: 'COSM/2 Inverted Model Floor',
          path: '/lab/floor',
          body,
          css: FLOOR_CSS,
          version,
        });
      },
    });
  }
  return _floorApp;
}

export async function handleFloorApp(request, env, ctx) {
  const url = new URL(request.url);
  if (url.pathname === '/lab/floor/results.json') {
    return new Response(JSON.stringify(FLOOR_RESULTS, null, 2), {
      headers: {
        'content-type': 'application/json; charset=utf-8',
        'cache-control': 'public, max-age=300',
        'access-control-allow-origin': '*',
      },
    });
  }
  return getFloorApp(env?.BUILD_VERSION || '').fetch(request, env, ctx);
}
