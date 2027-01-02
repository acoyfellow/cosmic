// COSM/2 Inverted Model Floor Gym — 8 canonical UI generation & patching tasks.
// Designed to measure how small, cheap, and fast a model can go while still writing 100% valid COSM/2.

export const COSM_SYSTEM_PROMPT = `Output ONLY valid COSM/2 plain-text UI syntax (2-space indent, NO markdown fences, NO prose, NO HTML, NO JSON).
Grammar:
- Containers: col [gap=N] [card=true], row [gap=N] [card=true]
- Heading:    h "Title"
- Text:       t [#id] "Body" [tone=mut|good|warn|bad]
- Metric:     m #id "Label" <value> [unit] [delta]   OR   m #id "Label" expr="fixed($x * 0.12, 2)" unit="USD"
- Badge:      b #id "Label" good|warn|bad|brand
- Button:     btn #id "Label" [primary|ghost|danger] [submit=[a,b]]
- Field:      fld #id "Label" "placeholder" [filterTable=<tblId>]
- Textarea:   ta #id "Label" "placeholder" [h=86]
- Slider:     sld #id "Label" <min>..<max> <val> [unit=%]
- Toggle:     tgl #id "Label" on|off
- Select:     sel #id "Label" | Opt A | Opt B | Opt C
- Progress:   prog #id "Label" <0..100>
- Bar chart:  bar  (followed by 2-space indented lines: "Label" <number>)
- Key-value:  kv   (followed by 2-space indented lines: Key: Value)
- Table:      tbl #id | Col1 | Col2 | Col3  (followed by 2-space indented pipe rows: a | b | c)
- Tabs:       tabs #id  (followed by 2-space indented: tab <tabId> "Label", then 4-space indented child)
- Delta patch mode (when asked for PATCH ONLY): 1 op per line: set #<id> key=val ...  OR  del #<id>  OR  add <cosm-line>`;

export const PATCH_BASE_SPEC = {
  type: 'col',
  children: [
    { type: 'heading', text: 'Edge Status' },
    { type: 'metric', id: 'rps', label: 'RPS', value: 1420, unit: 'req/s' },
    { type: 'badge', id: 'status', text: 'DEGRADED', tone: 'bad' },
    { type: 'text', id: 'warn', text: 'Queue spike in EWR', tone: 'bad' },
  ],
};

export const TASKS = [
  {
    id: 'T1_KPI_DASH',
    name: '3-KPI Edge Dashboard',
    mode: 'spec',
    prompt: 'Write a COSM/2 dashboard: col with heading "Edge Telemetry", a row of 3 metrics (#rps "RPS" 1420 req/s +8.4%, #p99 "p99" 11.2 ms -4.1%, #err "Errors" 0.02 % -12%), and a badge #status "HEALTHY" good.',
    check(spec, all) {
      const hasH = all.some((n) => n.type === 'heading');
      const ms = all.filter((n) => n.type === 'metric');
      const ids = new Set(all.map((n) => n.id).filter(Boolean));
      const b = all.find((n) => n.type === 'badge' && n.id === 'status');
      return hasH && ms.length >= 3 && ids.has('rps') && ids.has('p99') && ids.has('err') && !!b;
    },
  },
  {
    id: 'T2_FORM_SUBMIT',
    name: 'Deploy Form + Submit',
    mode: 'spec',
    prompt: 'Write a COSM/2 deploy form: col with fld #slug "Worker slug" "e.g. api", sel #region "Region" | US | EU | APAC, tgl #strict "Strict CSP" on, and btn #deploy "Deploy" primary submit=[slug,region,strict].',
    check(spec, all) {
      const f = all.find((n) => n.type === 'field' && n.id === 'slug');
      const s = all.find((n) => n.type === 'select' && n.id === 'region' && Array.isArray(n.options) && n.options.length >= 3);
      const t = all.find((n) => n.type === 'toggle' && n.id === 'strict');
      const b = all.find((n) => n.type === 'button' && n.id === 'deploy' && Array.isArray(n.submit) && n.submit.includes('slug') && n.submit.includes('region'));
      return !!(f && s && t && b);
    },
  },
  {
    id: 'T3_FILTER_TABLE',
    name: 'Searchable Service Table',
    mode: 'spec',
    prompt: 'Write a COSM/2 service browser: col with fld #q "Search" "Filter services..." filterTable=svc and tbl #svc | Service | p95 ms | Status with at least 3 data rows.',
    check(spec, all) {
      const f = all.find((n) => n.type === 'field' && n.id === 'q' && n.filterTable === 'svc');
      const tb = all.find((n) => n.type === 'table' && n.id === 'svc' && Array.isArray(n.columns) && n.columns.length >= 3 && Array.isArray(n.rows) && n.rows.length >= 3);
      return !!(f && tb);
    },
  },
  {
    id: 'T4_REACTIVE_CALC',
    name: 'Reactive Cost Calculator',
    mode: 'spec',
    prompt: 'Write a COSM/2 reactive cost calculator: col with sld #req "Requests" 1..100 25 and m #cost "Est Cost" expr="fixed($req * 0.12, 2)" unit="USD".',
    check(spec, all) {
      const sl = all.find((n) => n.type === 'slider' && n.id === 'req' && n.min === 1 && n.max === 100);
      const m = all.find((n) => n.type === 'metric' && n.id === 'cost' && typeof n.expr === 'string' && n.expr.includes('$req'));
      return !!(sl && m);
    },
  },
  {
    id: 'T5_TABS_LAYOUT',
    name: 'Multi-Tab Workspace',
    mode: 'spec',
    prompt: 'Write a COSM/2 tabbed view: tabs #nav with two tabs: tab overview "Overview" containing a heading and text, and tab metrics "Metrics" containing a progress bar prog #cpu "CPU" 64.',
    check(spec, all) {
      const tabs = all.find((n) => n.type === 'tabs' && n.id === 'nav' && Array.isArray(n.tabs) && n.tabs.length >= 2);
      const prog = all.find((n) => n.type === 'progress' && n.id === 'cpu');
      return !!(tabs && prog);
    },
  },
  {
    id: 'T6_TEXTAREA_NOTES',
    name: 'Release Notes Composer',
    mode: 'spec',
    prompt: 'Write a COSM/2 notes composer: col gap=8 with ta #note "Release notes" "Write notes..." h=86 and btn #send "Submit" primary submit=[note].',
    check(spec, all) {
      const ta = all.find((n) => n.type === 'textarea' && n.id === 'note');
      const btn = all.find((n) => n.type === 'button' && n.id === 'send' && Array.isArray(n.submit) && n.submit.includes('note'));
      return !!(ta && btn);
    },
  },
  {
    id: 'T7_DELTA_PATCH',
    name: 'Multi-Turn Delta Patch',
    mode: 'patch',
    prompt: 'PATCH ONLY (do not re-emit the full UI). Output 3 COSM/2 patch ops to: (1) set #rps value=2100, (2) set #status text="HEALTHY" tone=good, (3) delete #warn.',
    check(patched, all) {
      const rps = all.find((n) => n.id === 'rps');
      const st = all.find((n) => n.id === 'status');
      const warn = all.find((n) => n.id === 'warn');
      return rps && Number(rps.value) === 2100 && st && (st.text === 'HEALTHY' || st.label === 'HEALTHY') && st.tone === 'good' && !warn;
    },
  },
  {
    id: 'T8_NESTED_CARDS',
    name: '2-Card Bar + KV Status',
    mode: 'spec',
    prompt: 'Write a COSM/2 2-card row: row with two col card=true children — left card has heading "Latency" and a bar chart with 3 items ("COSM" 18, "JSON" 42, "HTML" 190); right card has heading "Meta" and a kv block with 2 entries (Region: YYZ, Runtime: Workers).',
    check(spec, all) {
      const cards = all.filter((n) => (n.type === 'col' || n.type === 'row') && n.card);
      const bar = all.find((n) => n.type === 'bar' && Array.isArray(n.items) && n.items.length >= 3);
      const kv = all.find((n) => n.type === 'kv' && Array.isArray(n.items) && n.items.length >= 2);
      return cards.length >= 2 && !!bar && !!kv;
    },
  },
];
