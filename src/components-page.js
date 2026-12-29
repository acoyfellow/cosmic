import { SYNTAX_HTML_CSS } from './syntax.js';
import { FLEX_CSS, FLEX_JS, flexNav } from './flex-nav.js';

export function renderComponentsCss() {
  return `${FLEX_CSS}
  :root {
    --canvas: #141312;
    --surface: #1b1a18;
    --recessed: #100f0e;
    --elevated: #23211e;
    --line: #2c2925;
    --line-strong: #3d3832;
    --fg: #f3efe8;
    --fg-mut: #a69e94;
    --fg-dim: #91897f; --control-line: #6b655d; --brand-ink: #141312;
    --brand: #f38020;
    --brand-soft: rgba(243, 128, 32, 0.14);
    --sans: "Google Sans Flex", ui-sans-serif, system-ui, -apple-system, sans-serif;
    --mono: "Google Sans Code", ui-monospace, SFMono-Regular, Menlo, monospace;
    --radius: 14px;
  }
  html[data-theme="light"] {
    --canvas: #faf9f7;
    --surface: #ffffff;
    --recessed: #f2efe9;
    --elevated: #f6f4ef;
    --line: #e5e0d8;
    --line-strong: #d5cec4;
    --fg: #181715;
    --fg-mut: #5c564e;
    --fg-dim: #6b645c; --control-line: #857e75; --brand-ink: #ffffff;
    --brand: #b55206;
    --brand-soft: rgba(181, 82, 6, 0.10);
  }
  * { box-sizing: border-box; }
  html, body {
    margin: 0; padding: 0;
    background: var(--canvas); color: var(--fg);
    font-family: var(--sans);
    -webkit-font-smoothing: antialiased;
    overflow-x: hidden;
  }
  button, input { font-family: inherit; color: inherit; }

  .cp-shell {
    padding-left: var(--fx-l, 0px);
    padding-top: var(--fx-t, 0px);
    min-height: 100vh;
  }
  .cp-bar {
    position: sticky; top: var(--fx-t, 0px); z-index: 20;
    background: var(--canvas);
    border-bottom: 1px solid var(--line);
  }
  .cp-bar-inner {
    max-width: var(--page-max, 1080px); margin: 0 auto;
    padding: 12px 20px;
    display: flex; align-items: center; gap: 12px; flex-wrap: wrap;
    justify-content: space-between;
  }
  .cp-title { font-weight: 600; font-size: 15px; letter-spacing: -0.01em; }
  .cp-controls { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
  .seg {
    display: inline-flex; background: var(--recessed);
    border: 1px solid var(--line); border-radius: 999px; padding: 2px;
  }
  .seg button {
    border: 0; background: transparent; cursor: pointer;
    padding: 5px 11px; border-radius: 999px;
    font-size: 12px; font-weight: 500; color: var(--fg-mut);
  }
  .seg button.active {
    background: var(--surface); color: var(--fg);
    box-shadow: 0 1px 2px rgba(0,0,0,.22);
  }
  a:focus-visible, button:focus-visible, input:focus-visible { outline: 2px solid var(--brand); outline-offset: 2px; }
  .search {
    background: var(--recessed); border: 1px solid var(--control-line);
    border-radius: 999px; padding: 6px 14px;
    font-size: 16px; min-width: 180px;
  }
  .search:focus { border-color: var(--brand); }

  .wrap { max-width: var(--page-max, 1080px); margin: 0 auto; padding: 28px 20px 72px; }
  .hero { display: grid; gap: 12px; margin-bottom: 24px; }
  .hero h1 {
    margin: 0; font-size: clamp(28px, 4vw, 40px);
    letter-spacing: -0.03em; line-height: 1.08; font-weight: 600;
  }
  .hero p { margin: 0; color: var(--fg-mut); font-size: 15px; max-width: 66ch; line-height: 1.5; }
  .hero code { font-family: var(--mono); font-size: 13px; }

  .starter {
    background: var(--surface); border: 1px solid var(--line);
    border-radius: var(--radius); padding: 18px;
    display: grid; grid-template-columns: 230px 1fr; gap: 18px;
    margin-bottom: 26px;
  }
  @media (max-width: 780px) { .starter { grid-template-columns: minmax(0, 1fr); } }
  .starter-left { display: grid; gap: 12px; align-content: start; }
  .field-row { display: flex; align-items: center; justify-content: space-between; gap: 10px; font-size: 13px; color: var(--fg-mut); }
  .starter-right { display: grid; grid-template-columns: minmax(0, 1fr); gap: 10px; min-width: 0; }
  .starter-bar { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; }
  .starter-hint { font-size: 12px; color: var(--fg-mut); }
  .codebox {
    margin: 0; padding: 12px 14px;
    background: var(--recessed); border: 1px solid var(--line);
    border-radius: 10px; font-family: var(--mono); font-size: 12px;
    line-height: 1.55; color: var(--fg); overflow-x: auto; white-space: pre;
  }
  .copy-btn {
    border: 1px solid var(--control-line); background: var(--elevated);
    color: var(--fg); border-radius: 8px; padding: 5px 10px;
    font-size: 12px; font-weight: 500; cursor: pointer;
  }
  .copy-btn:hover { border-color: var(--brand); }

  .cats { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; margin-bottom: 18px; }
  .cat-btn {
    border: 1px solid var(--control-line); background: var(--surface);
    color: var(--fg-mut); border-radius: 999px;
    padding: 6px 13px; font-size: 13px; font-weight: 500; cursor: pointer;
  }
  .cat-btn.active { background: var(--brand-soft); border-color: var(--brand); color: var(--brand); }
  .count { margin-left: auto; font-family: var(--mono); font-size: 12px; color: var(--fg-dim); }

  .grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 18px; align-items: start; }
  @media (max-width: 539px) { .wrap { padding: 20px 16px 56px; } }
${SYNTAX_HTML_CSS}
  @media (max-width: 860px) { .grid { grid-template-columns: minmax(0, 1fr); } }
  @media (max-width: 780px) { .seg button, .cat-btn, .copy-btn, .preset-btn, .foot-tabs button { min-height: 44px; padding-inline: 14px; } .search { width: 100%; min-height: 44px; } }
  .card {
    background: var(--surface); border: 1px solid var(--line);
    border-radius: var(--radius); overflow: hidden;
    display: flex; flex-direction: column; min-width: 0;
  }
  .card.wide { grid-column: 1 / -1; }
  .card-head {
    padding: 13px 16px; border-bottom: 1px solid var(--line);
    display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap;
  }
  .card-title { display: flex; align-items: center; gap: 8px; }
  .card-title h2 { margin: 0; font-size: 15px; font-weight: 600; letter-spacing: -0.01em; }
  .tag {
    font-family: var(--mono); font-size: 11px;
    padding: 2px 7px; border-radius: 6px;
    background: var(--recessed); border: 1px solid var(--line);
    color: var(--fg-mut);
  }
  .cat-pill { font-size: 11px; color: var(--fg-dim); text-transform: uppercase; letter-spacing: 0.05em; }
  .stage { padding: 16px; background: var(--recessed); border-bottom: 1px solid var(--line); min-height: 84px; }
  .presets {
    padding: 9px 16px; border-bottom: 1px solid var(--line);
    display: flex; align-items: center; gap: 6px; flex-wrap: wrap; background: var(--surface);
  }
  .preset-lbl { font-size: 11px; color: var(--fg-dim); margin-right: 4px; }
  .preset-btn {
    border: 1px solid var(--line); background: var(--recessed);
    color: var(--fg-mut); border-radius: 7px;
    padding: 4px 9px; font-size: 11.5px; cursor: pointer;
  }
  .preset-btn:hover { border-color: var(--brand); color: var(--fg); }
  .card-foot { padding: 12px 16px; display: grid; grid-template-columns: minmax(0, 1fr); gap: 8px; background: var(--surface); }
  .foot-bar { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
  .foot-tabs { display: inline-flex; gap: 4px; }
  .foot-tabs button {
    border: 0; background: transparent; cursor: pointer;
    font-size: 11.5px; font-weight: 500; color: var(--fg-mut);
    padding: 3px 7px; border-radius: 6px;
  }
  .foot-tabs button.active { background: var(--recessed); color: var(--fg); }

  .event-bar {
    position: fixed; bottom: 14px; right: 16px; z-index: 40;
    background: var(--surface); border: 1px solid var(--line-strong);
    border-radius: 10px; padding: 8px 12px;
    font-family: var(--mono); font-size: 11.5px; color: var(--fg-mut);
    box-shadow: 0 8px 24px rgba(0,0,0,.35);
    max-width: min(460px, calc(100vw - 32px));
    display: none;
  }
  .event-bar.show { display: block; }
  .event-bar strong { color: var(--brand); font-weight: 600; }
`;
}

export function renderComponentsJs() {
  return `${FLEX_JS}
import '/embed.js';
import { cosmToJson } from '/cosmic.js';

const COMPONENTS = [
  {
    id: 'metric', name: 'Metric', alias: 'm', cat: 'Data',
    cosm: [
      'row gap=10 stackBelow=380',
      '  m #rps "Requests / s" 12.4k +3.2%',
      '  m #p50 "p50 latency" 18 ms -4.1%',
      '  m #err "Error rate" 0.02 % -0.5%',
    ].join('\\n'),
    patches: [
      { label: 'Spike', patch: 'set #rps value=28.9k delta=14.2\\nset #p50 value=42 delta=11.0' },
      { label: 'Calm', patch: 'set #rps value=12.4k delta=3.2\\nset #p50 value=18 delta=-4.1' },
    ],
  },
  {
    id: 'sparkline', name: 'Sparkline', alias: 'spk', cat: 'Data',
    cosm: 'spk #sp "Requests / s — live" 42,48,55,51,63,70,66,74,82,79,88,94 live=true h=92',
  },
  {
    id: 'bar', name: 'Bar Chart', alias: 'bar', cat: 'Data',
    cosm: ['bar #b label="Latency by region (ms)"', '  wnam 18', '  enam 24', '  weur 39', '  apac 61'].join('\\n'),
  },
  {
    id: 'progress', name: 'Progress', alias: 'prog', cat: 'Data',
    cosm: [
      'col gap=10',
      '  prog #hp label="Health" value=72 tone=good',
      '  prog #cpu label="Worker CPU" value=44 tone=brand',
      '  prog #mem label="Memory" value=86 tone=warn',
    ].join('\\n'),
    patches: [
      { label: '25%', patch: 'set #hp value=25 tone=bad' },
      { label: '64%', patch: 'set #hp value=64 tone=warn' },
      { label: '92%', patch: 'set #hp value=92 tone=good' },
    ],
  },
  {
    id: 'badge', name: 'Badge', alias: 'b / bdg', cat: 'Data',
    cosm: ['row gap=8', '  b #b1 "live" good', '  b #b2 "edge" brand', '  b #b3 "caution" warn', '  b #b4 "blocked" bad', '  b #b5 "idle" mut'].join('\\n'),
    patches: [
      { label: 'Degraded', patch: 'set #b1 text="degraded" tone=warn' },
      { label: 'Restore', patch: 'set #b1 text="live" tone=good' },
    ],
  },
  {
    id: 'kv', name: 'Key-Value Strip', alias: 'kv', cat: 'Data',
    cosm: ['kv #meta', '  Worker: cosmic.customer0.dev', '  Region: SJC', '  Startup: 20 ms', '  Status: healthy'].join('\\n'),
  },
  {
    id: 'table', name: 'Table', alias: 'tbl / table', cat: 'Data', wide: true,
    cosm: [
      'col gap=8',
      '  fld #q "Filter services" "Type region or service..." filterTable=svc',
      '  table #svc h=188 Service | Region | p95 ms | Share',
      '    api-gateway | wnam | 18 | 42%',
      '    auth-edge | enam | 12 | 29%',
      '    image-resize | weur | 64 | 16%',
      '    search-index | apac | 37 | 13%',
    ].join('\\n'),
    patches: [
      { label: 'Patch cell 0.2', patch: 'set #svc 0.2=11 0.3="48%"' },
      { label: 'Reset cell', patch: 'set #svc 0.2=18 0.3="42%"' },
    ],
  },
  {
    id: 'button', name: 'Button', alias: 'btn', cat: 'Controls',
    cosm: ['row gap=8 stackBelow=320', '  btn #b_pri "Deploy" primary', '  btn #b_def "Preview"', '  btn #b_gho "Cancel" ghost', '  btn #b_dan "Rollback" danger'].join('\\n'),
  },
  {
    id: 'slider', name: 'Slider', alias: 'sld', cat: 'Controls',
    cosm: ['col gap=8', '  sld #rate "Sample rate" 0..100 35 unit=%', '  m #est "Estimated cost" expr="fixed($rate * 0.12, 2)" unit="USD/mo"'].join('\\n'),
  },
  {
    id: 'toggle', name: 'Toggle', alias: 'tgl', cat: 'Controls',
    cosm: ['col gap=8', '  tgl #t1 "Auto-deploy previews" on', '  tgl #t2 "Strict CSP enforcement" on', '  tgl #t3 "Verbose trace logs" off'].join('\\n'),
  },
  {
    id: 'checkbox', name: 'Checkbox', alias: 'chk', cat: 'Controls',
    cosm: ['col gap=8', '  chk #c1 "Mirror to public Spore" on', '  chk #c2 "Run Playwright E2E gate" on', '  chk #c3 "Notify on failure" off'].join('\\n'),
  },
  {
    id: 'select', name: 'Select', alias: 'sel', cat: 'Controls',
    cosm: 'sel #tier "Model tier" | Fast | Balanced | Deep',
  },
  {
    id: 'field', name: 'Field', alias: 'fld', cat: 'Controls',
    cosm: ['row gap=8 stackBelow=340', '  fld #slug "Worker slug" "e.g. outworld"', '  btn #go "Create" primary submit=[slug]'].join('\\n'),
  },
  {
    id: 'textarea', name: 'Textarea', alias: 'ta', cat: 'Controls',
    cosm: ['col gap=8', '  ta #note "Release notes" "Cmd/Ctrl+Enter to submit..." h=86', '  btn #send "Submit note" primary submit=[note]'].join('\\n'),
  },
  {
    id: 'tabs', name: 'Tabs', alias: 'tabs / tab', cat: 'Layout',
    cosm: [
      'tabs #nav',
      '  tab "Overview"',
      '    m #u "Uptime" 99.98 %',
      '    t "Switching tabs runs locally at 60 FPS with zero round-trips." mut',
      '  tab "Traffic"',
      '    spk #ts "Requests" 18,22,29,34,41,38,49,56 h=74',
      '  tab "Config"',
      '    tgl #tg "Edge cache" on',
    ].join('\\n'),
  },
  {
    id: 'rowcol', name: 'Row & Column', alias: 'row / col', cat: 'Layout',
    cosm: [
      'row gap=10 stackBelow=360',
      '  col card=true pad=12 gap=6',
      '    h "Left card" size=15',
      '    t "Rows auto-stack below stackBelow." mut',
      '  col card=true pad=12 gap=6',
      '    h "Right card" size=15',
      '    t "Same tree solves on canvas and DOM." mut',
    ].join('\\n'),
  },
  {
    id: 'divider', name: 'Divider', alias: 'hr', cat: 'Layout',
    cosm: ['col gap=10', '  t "Section above"', '  hr', '  t "Section below" mut'].join('\\n'),
  },
  {
    id: 'headingtext', name: 'Heading & Text', alias: 'h / t', cat: 'Content',
    cosm: [
      'col gap=6',
      '  h "Deterministic UI" size=20',
      '  t "Primary body copy wraps cleanly to any container width."',
      '  t "Muted secondary caption for metadata and hints." mut',
      '  t "Accent tone highlights active state." acc',
    ].join('\\n'),
  },
  {
    id: 'code', name: 'Code Block', alias: 'code', cat: 'Content',
    spec: {
      type: 'code', id: 'snippet', label: 'worker.js', lang: 'js', h: 112,
      code: 'export default {\\n  async fetch(req) {\\n    return new Response("ok", { headers: { "x-edge": "cosmic" } });\\n  }\\n};',
    },
    cosm: 'code #snippet lang=js label="worker.js" h=112',
  },
  {
    id: 'swarm', name: 'Swarm', alias: 'swarm', cat: '3D',
    cosm: 'swarm #sw "Edge swarm — 330 cities" count=700 h=170',
  },
  {
    id: 'scene3d', name: 'Scene 3D (WebGL2)', alias: 's3d / scene3d', cat: '3D', wide: true,
    cosm: 's3d #w3d mode=galaxy count=16000 h=240',
    patches: [
      { label: 'Galaxy', patch: 'set #w3d mode=galaxy' },
      { label: 'Terrain', patch: 'set #w3d mode=terrain' },
      { label: 'Boids', patch: 'set #w3d mode=boids' },
      { label: 'SDF', patch: 'set #w3d mode=sdf' },
    ],
  },
];

const initialTheme = document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
const state = { renderer: 'canvas', theme: initialTheme, cat: 'All', query: '', starterMode: 'embed' };
const mounted = [];

const grid = document.getElementById('grid');
const catsEl = document.getElementById('cats');
const eventBar = document.getElementById('event-bar');
let evTimer = 0;

function showEvent(msg) {
  eventBar.innerHTML = '<strong>cosmic:action</strong> ' + String(msg).slice(0, 140);
  eventBar.classList.add('show');
  clearTimeout(evTimer);
  evTimer = setTimeout(() => eventBar.classList.remove('show'), 3600);
}

function starterText() {
  if (state.starterMode === 'embed') {
    const q = String.fromCharCode(39);
    const nl = String.fromCharCode(92, 110);
    return [
      '<script type="module" src="https://cosmic.customer0.dev/embed.js"><' + '/script>',
      '<cosmic-app id="panel" renderer="' + state.renderer + '" theme="' + state.theme + '"></cosmic-app>',
      '<script type="module">',
      '  import { cosmToJson } from "https://cosmic.customer0.dev/cosmic.js";',
      '  const el = document.getElementById("panel");',
      '  const src = [',
      '    ' + q + 'col gap=10' + q + ',',
      '    ' + q + '  m #rps "Requests / s" 12.4k +3.2%' + q + ',',
      '    ' + q + '  prog #hp label="Health" value=72 tone=good' + q + ',',
      '  ].join(' + q + nl + q + ');',
      '  el.spec = cosmToJson(src);',
      '  el.patch("set #hp value=92");',
      '<' + '/script>',
    ].join('\\n');
  }
  if (state.starterMode === 'agent') {
    return [
      'Use Cosmic (<cosmic-app>) for live interactive UI in this app.',
      '- Load https://cosmic.customer0.dev/embed.js and https://cosmic.customer0.dev/cosmic.js',
      '- Set renderer="' + state.renderer + '" theme="' + state.theme + '" on <cosmic-app>',
      '- Write COSM syntax and parse with cosmToJson(src), then stream live updates with el.patch("set #id ...")',
      '- Primitives: col, row, tabs, divider, metric, sparkline, bar, progress, table, kv, badge, button, slider, toggle, checkbox, select, field, textarea, heading, text, code, swarm, scene3d.',
    ].join('\\n');
  }
  return [
    '// Connect the Cosmic MCP server in Claude Code, Codex, OpenCode, or Pi:',
    'MCP URL: https://cosmic.customer0.dev/mcp',
    'Tool:    cosmic_render({ cosm, renderer: "' + state.renderer + '", theme: "' + state.theme + '" })',
  ].join('\\n');
}

function escH(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');}
function hlCosm(s){const kw=/^(col|row|h|t|m|b|btn|tgl|sel|chk|in|ta|bar|prog|kv|code|tbl|sp|sw|3d|hr|tabs|tab|win|slot)$/;return String(s).split('\\n').map(l=>{const m=l.match(/^(\\s*)(.*)$/);const ind=m[1],r=m[2];if(!r)return escH(l);if(r.startsWith('#')||r.startsWith('//'))return escH(ind)+'<span class="tk-cm">'+escH(r)+'</span>';let o=escH(ind),i=0,f=true;while(i<r.length){if(r[i]===' '){let j=i;while(j<r.length&&r[j]===' ')j++;o+=r.slice(i,j);i=j;continue;}if(r[i]==='"'){let j=i+1;while(j<r.length&&r[j]!=='"'){if(r[j]==='\\\\')j++;j++;}if(j<r.length)j++;o+='<span class="tk-str">'+escH(r.slice(i,j))+'</span>';i=j;f=false;continue;}let j=i;while(j<r.length&&r[j]!==' ')j++;const tk=r.slice(i,j);if(f&&kw.test(tk))o+='<span class="tk-kw">'+escH(tk)+'</span>';else if(tk.startsWith('#'))o+='<span class="tk-id">'+escH(tk)+'</span>';else if(/^[+-]?\\d[\\d.,%a-z]*$/i.test(tk))o+='<span class="tk-num">'+escH(tk)+'</span>';else if(/^(primary|danger|ghost|good|warn|bad|on|off)$/.test(tk)||tk.includes('='))o+='<span class="tk-pr">'+escH(tk)+'</span>';else o+=escH(tk);i=j;f=false;}return o;}).join('\\n');}
function hlHtml(s){return escH(s).replace(/(&lt;\\/?)([a-zA-Z0-9-]+)([^&]*?)(&gt;)/g,(_,o,tg,at,c)=>o+'<span class="tk-tg">'+tg+'</span>'+at.replace(/([a-zA-Z0-9:-]+)(=)("([^"]*)")/g,'<span class="tk-at">$1</span>$2<span class="tk-str">$3</span>')+c);}
function hlCode(s,mode){return mode==='html'?hlHtml(s):hlCosm(s);}
function updateStarter() {
  document.getElementById('st-renderer').textContent = state.renderer;
  document.getElementById('st-theme').textContent = state.theme;
  const hints = {
    embed: 'Drop into any HTML page (zero build, zero iframe)',
    agent: 'Paste into Claude Code, Codex, OpenCode, or Pi',
    mcp: 'Stream interactive UI directly inside MCP hosts',
  };
  document.getElementById('starter-hint').textContent = hints[state.starterMode];
  document.getElementById('starter-code').innerHTML = hlCode(starterText(), state.starterMode === 'embed' ? 'html' : state.starterMode === 'agent' ? 'cosm' : 'js');
}

function renderCats() {
  const names = ['All', 'Data', 'Controls', 'Layout', 'Content', '3D'];
  catsEl.innerHTML = '';
  for (const c of names) {
    const b = document.createElement('button');
    b.className = 'cat-btn' + (state.cat === c ? ' active' : '');
    b.textContent = c;
    b.onclick = () => { state.cat = c; renderCats(); renderGrid(); };
    catsEl.appendChild(b);
  }
  const cnt = document.createElement('span');
  cnt.className = 'count';
  cnt.id = 'cat-count';
  catsEl.appendChild(cnt);
}

function htmlSnippet(item) {
  return '<cosmic-app renderer="' + state.renderer + '" theme="' + state.theme + '"></cosmic-app>\\n'
    + '// el.spec = cosmToJson(' + JSON.stringify(item.cosm) + ');';
}

function renderGrid() {
  mounted.length = 0;
  grid.innerHTML = '';
  const q = state.query.trim().toLowerCase();
  const list = COMPONENTS.filter((it) => {
    if (state.cat !== 'All' && it.cat !== state.cat) return false;
    if (!q) return true;
    return (it.name + ' ' + it.alias + ' ' + it.cat + ' ' + it.cosm).toLowerCase().includes(q);
  });
  const cnt = document.getElementById('cat-count');
  if (cnt) cnt.textContent = list.length + ' / ' + COMPONENTS.length + ' cards';

  for (const item of list) {
    const card = document.createElement('article');
    card.className = 'card' + (item.wide ? ' wide' : '');

    const head = document.createElement('div');
    head.className = 'card-head';
    head.innerHTML = '<div class="card-title"><h2>' + item.name + '</h2><span class="tag">' + item.alias + '</span></div>'
      + '<span class="cat-pill">' + item.cat + '</span>';
    card.appendChild(head);

    const stage = document.createElement('div');
    stage.className = 'stage';
    const app = document.createElement('cosmic-app');
    app.setAttribute('renderer', state.renderer);
    app.setAttribute('theme', state.theme);
    const spec = item.spec ? structuredClone(item.spec) : cosmToJson(item.cosm);
    app.spec = spec;
    app.addEventListener('cosmic:action', (ev) => {
      const d = ev.detail || {};
      showEvent(item.name + ' -> ' + JSON.stringify(d.params || d));
    });
    stage.appendChild(app);
    card.appendChild(stage);
    mounted.push({ app, item });

    if (item.patches && item.patches.length) {
      const bar = document.createElement('div');
      bar.className = 'presets';
      const lbl = document.createElement('span');
      lbl.className = 'preset-lbl';
      lbl.textContent = 'Live .patch():';
      bar.appendChild(lbl);
      for (const p of item.patches) {
        const pb = document.createElement('button');
        pb.className = 'preset-btn';
        pb.textContent = p.label;
        pb.onclick = () => {
          app.patch(p.patch);
          showEvent('patch(' + p.patch.replace(/\\n/g, ' ; ') + ')');
        };
        bar.appendChild(pb);
      }
      card.appendChild(bar);
    }

    const foot = document.createElement('div');
    foot.className = 'card-foot';
    let codeTab = 'cosm';
    const pre = document.createElement('pre');
    pre.className = 'codebox';
    const getCode = () => codeTab === 'cosm' ? item.cosm : codeTab === 'json' ? JSON.stringify(spec, null, 2) : htmlSnippet(item);
    pre.innerHTML = hlCode(getCode(), codeTab);

    const footBar = document.createElement('div');
    footBar.className = 'foot-bar';
    const tabs = document.createElement('div');
    tabs.className = 'foot-tabs';
    for (const [k, label] of [['cosm', 'COSM'], ['json', 'JSON'], ['html', 'HTML']]) {
      const tb = document.createElement('button');
      tb.textContent = label;
      if (k === 'cosm') tb.className = 'active';
      tb.onclick = () => {
        codeTab = k;
        tabs.querySelectorAll('button').forEach((x) => x.classList.remove('active'));
        tb.classList.add('active');
        pre.innerHTML = hlCode(getCode(), codeTab);
      };
      tabs.appendChild(tb);
    }
    const cp = document.createElement('button');
    cp.className = 'copy-btn';
    cp.textContent = 'Copy';
    cp.onclick = async () => {
      try { await navigator.clipboard.writeText(getCode()); } catch {}
      cp.textContent = 'Copied';
      setTimeout(() => { cp.textContent = 'Copy'; }, 1200);
    };
    footBar.appendChild(tabs);
    footBar.appendChild(cp);
    foot.appendChild(footBar);
    foot.appendChild(pre);
    card.appendChild(foot);

    grid.appendChild(card);
  }
}

function applyTheme(t) {
  state.theme = t === 'light' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', state.theme);
  document.querySelectorAll('[data-theme-btn]').forEach((x) => x.classList.toggle('active', x.dataset.themeBtn === state.theme));
  mounted.forEach(({ app }) => { app.theme = state.theme; });
  updateStarter();
}

document.querySelectorAll('[data-renderer]').forEach((b) => {
  b.onclick = () => {
    state.renderer = b.dataset.renderer;
    document.querySelectorAll('[data-renderer]').forEach((x) => x.classList.toggle('active', x === b));
    mounted.forEach(({ app }) => { app.renderer = state.renderer; });
    updateStarter();
  };
});

document.querySelectorAll('[data-theme-btn]').forEach((b) => {
  b.onclick = () => applyTheme(b.dataset.themeBtn);
});

new MutationObserver(() => {
  const t = document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
  if (t !== state.theme) applyTheme(t);
}).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

document.querySelectorAll('#starter-mode button').forEach((b) => {
  b.onclick = () => {
    state.starterMode = b.dataset.mode;
    document.querySelectorAll('#starter-mode button').forEach((x) => x.classList.toggle('active', x === b));
    updateStarter();
  };
});

document.getElementById('copy-starter').onclick = async (e) => {
  try { await navigator.clipboard.writeText(starterText()); } catch {}
  e.target.textContent = 'Copied';
  setTimeout(() => { e.target.textContent = 'Copy'; }, 1200);
};

document.getElementById('search').addEventListener('input', (e) => {
  state.query = e.target.value;
  renderGrid();
});

renderCats();
updateStarter();
renderGrid();
`;
}

export function renderComponentsPage({ origin = 'https://cosmic.customer0.dev' } = {}) {
  return `<!doctype html>
<html lang="en" data-theme="dark">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Components · cosmic</title>
<meta name="description" content="Explore all 23 live Cosmic primitives in Canvas and Kumo DOM modes, patch props live, and copy COSM syntax or HTML.">
<link rel="icon" type="image/svg+xml" href="/favicon.svg">
<link rel="canonical" href="${origin}/components">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Google+Sans+Code:wght@400;500;600&family=Google+Sans+Flex:wght@400;500;600;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/components.css">
</head>
<body>
${flexNav({ path: '/components', theme: true })}
<div class="cp-shell">
  <header class="cp-bar">
    <div class="cp-bar-inner">
      <div class="cp-title">Components</div>
      <div class="cp-controls">
        <input id="search" class="search" type="search" placeholder="Filter 23 primitives...">
        <div class="seg" role="group" aria-label="Renderer">
          <button data-renderer="canvas" class="active">Canvas</button>
          <button data-renderer="kumo">Kumo</button>
        </div>
        <div class="seg" role="group" aria-label="Theme">
          <button data-theme-btn="dark" class="active">Dark</button>
          <button data-theme-btn="light">Light</button>
        </div>
      </div>
    </div>
  </header>

  <main class="wrap">
    <section class="hero">
      <h1>23 live primitives. One syntax.</h1>
      <p>Every card below runs live via <code>&lt;cosmic-app&gt;</code>. Switch Canvas or Kumo, toggle Dark or Light, patch props, and copy the syntax.</p>
    </section>

    <section class="starter" aria-label="Start using Cosmic">
      <div class="starter-left">
        <div class="field-row"><span>Renderer</span><strong id="st-renderer">canvas</strong></div>
        <div class="field-row"><span>Theme</span><strong id="st-theme">dark</strong></div>
        <div class="field-row">
          <span>Mode</span>
          <div class="seg" id="starter-mode">
            <button data-mode="embed" class="active">Web</button>
            <button data-mode="agent">Agent</button>
            <button data-mode="mcp">MCP</button>
          </div>
        </div>
      </div>
      <div class="starter-right">
        <div class="starter-bar">
          <span class="starter-hint" id="starter-hint">Drop into any HTML page (zero build, zero iframe)</span>
          <button class="copy-btn" id="copy-starter">Copy</button>
        </div>
        <pre class="codebox" id="starter-code"></pre>
      </div>
    </section>

    <nav class="cats" id="cats" aria-label="Categories"></nav>
    <section class="grid" id="grid"></section>
  </main>
</div>
<div id="event-bar" class="event-bar" aria-live="polite"></div>
<script type="module" src="/components.js"></script>
</body>
</html>`;
}
