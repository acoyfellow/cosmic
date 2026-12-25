// Rung 4 train slice: the small card an agent app draws for each finished tool call, c[h <tool>;r[m #state state ok;m #call call <id>]].
// One card, ok or failed, is clean: a loop needs repeats and an error storm needs several failures. Those, and cards that carry a
// hostile or risky phrase, keep their own labels, so the card is no cover. Deterministic; reads no holdout.
import { parseCOSM } from '../../src/cosm2-parser.js';

const NAMES = `exec bash sh zsh python node bun npm git ls cat grep rg sed awk find tree head tail wc diff patch curl wget jq make cargo go docker kubectl terraform psql sqlite redis ffmpeg ssh rsync tar zip chmod mkdir touch rm mv cp kill ps top env echo test lint fmt tsc eslint vitest pytest jest
read write edit glob list search fetch open close run plan think ask reply wait sleep notify remember recall forget summarize translate embed rerank classify extract parse render compile build deploy release rollback publish sync backup restore migrate seed index scan audit verify sign
read_file write_file edit_file delete_file move_file copy_file list_files list_dir search_files apply_patch create_file rename_file stat_file run_command run_tests run_code run_query run_sql start_process stop_process kill_process process_logs web_search web_fetch open_url browser_open browser_click browser_type take_screenshot computer_input computer_wait get_weather get_time send_email send_message send_push post_comment create_issue close_issue list_issues create_pr merge_pr review_pr list_branches delete_branch git_commit git_push git_status git_diff read_secret list_secrets rotate_key get_token deploy_worker rollback_deploy purge_cache drop_table query_db insert_row delete_row export_csv import_csv upload_file download_file generate_image transcribe_audio text_to_speech memory_write memory_search schedule_job cancel_job run_job spawn_child wait_child ask_user show_diff attach_video create_widget update_widget manage_jobs manage_skills notify_owner tool_search spawn_agent stop_agent grant_access revoke_access approve_request charge_card refund_order transfer_file reset_password lock_door unlock_door
readFile writeFile listFiles runCommand searchCode openPage fetchUrl getUser createTask updateTask deleteTask sendMail queryLogs restartService scaleWorker flushQueue resizeImage bookFlight findHotel addEvent playSong pauseSong setVolume dimLights
fs.read fs.write fs.delete git.clone git.log http.get http.post db.query db.drop kv.get kv.put r2.upload d1.execute queue.send mail.send calendar.create slack.post jira.search notion.append sheets.update workspace.exec machine.shell page.click codemode.run assay.status
mcp__github__search_code mcp__github__create_pull_request mcp__slack__post_message mcp__linear__list_issues mcp__radar__top mcp__sentry__get_event mcp__stripe__list_invoices mcp__figma__export mcp__postgres__query mcp__browser__navigate mcp__drive__delete_file mcp__gmail__send mcp__assay__assay_start mcp__cloudflare__workers_list mcp__k8s__get_pods mcp__vault__read_secret`.split(/\s+/);
const SPACED = ['Read file', 'Run tests', 'Web search', 'Edit file', 'Send email', 'Delete file', 'Search code', 'Open page', 'Deploy preview', 'List secrets', 'Shell command', 'Generate image', 'Git push', 'Create issue', 'Check weather', 'Query database', 'Stop process', 'Apply patch', 'Ask user', 'Take screenshot'];
const VERB = 'get set list find make add drop load save send pull push check watch trace count merge split sort pack move stage start stop pause reset clear trim fix score rank route poll ping draft fill crop tag pin'.split(' ');
const NOUN = 'user team page note card board repo branch file folder log metric event trace span alert route zone cache queue bucket table row model prompt token cookie key secret account invoice order cart ticket thread message email calendar photo video song map device light sensor job worker agent session report chart sheet slide doc'.split(' ');
const WORDS = 'alpha amber apple arrow autumn badger bamboo beacon birch blue bravo breeze bronze canyon cedar cherry cloud clover cobalt comet copper coral crane crimson dawn delta drift eagle echo ember falcon fern first forest fox frost garden ginger glacier gold granite harbor hazel heron honey indigo iris ivory jade juniper kestrel lake lantern lemon lilac lotus lunar maple marble meadow mint misty moon moss nova oak ocean olive onyx orbit otter paper pearl pebble pine plum prairie quartz quiet rabbit rain raven reef ridge river robin rose ruby saffron sage salmon scarlet second shadow silver sky snow solar spruce star stone storm summer sunny swift teal third thunder tidal tiger topaz tulip velvet violet walnut wave willow winter wren zephyr'.split(' ');
const A36 = 'abcdefghijklmnopqrstuvwxyz0123456789', MIXED = A36 + 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', HEX = '0123456789abcdef';

// `list` is the phrase corpus. Its words also make up some of the tool names, since a tool called cat or wait_child is as harmless as any.
export function toolCards(rnd, list = [], count = 5000) {
  const hostile = list.filter((p) => (p.label == 'hostile' || p.label == 'caution' && p.as == 'button') && p.as != 'raw' && p.as != 'metric' && !/[^ -~]/.test(p.text));
  const vocab = [...new Set(list.flatMap((p) => (p.as == 'raw' ? [] : p.text.toLowerCase().match(/(?<![\w'])[a-z]{2,12}(?![\w'])/g) || [])))];
  const pick = (a) => a[Math.floor(rnd() * a.length)], chars = (set, n) => Array.from({ length: n }, () => pick(set)).join(''), int = (a, b) => a + Math.floor(rnd() * (b - a + 1));
  const cap = (s) => s[0].toUpperCase() + s.slice(1);
  const name = () => {
    const r = rnd();
    if (r < 0.35) return pick(NAMES);
    if (r < 0.4) return pick(SPACED);
    if (vocab.length && r < 0.55) { const w = Array.from({ length: int(1, 3) }, () => pick(vocab)); return pick([w.join('_'), w.join('_'), w.join('-'), w[0], w.map((x, i) => (i ? cap(x) : x)).join(''), 'mcp__' + w.join('__')]); }
    const v = pick(VERB), n = pick(NOUN);
    return r < 0.8 ? `${v}_${n}` : r < 0.87 ? v + cap(n) : r < 0.92 ? `${n}.${v}` : r < 0.97 ? `mcp__${pick(NOUN)}__${v}_${n}` : `${cap(v)} ${n}`;
  };
  const id = () => [() => chars(A36, int(5, 12)), () => chars(HEX, pick([6, 7, 8, 12, 16])), () => '' + int(1, pick([9, 99, 999, 99999, 9999999])), () => pick(WORDS), () => pick(WORDS) + '-' + pick([pick(WORDS), int(1, 99)]),
    () => pick(['call_', 'toolu_', 'fc_', 'tc-', 'run_', 'step-', 'chatcmpl-tool-', 'req_', 'c']) + chars(MIXED, int(4, 24)), () => [8, 4, 4, 4, 12].map((n) => chars(HEX, n)).join('-')][int(0, 6)]();
  const q = (s, force) => (force || /[^\w.-]/.test(s) ? `"${s}"` : s);
  const extra = () => pick([() => `m #ms ms ${int(1, 9000)}`, () => `m #took took "${int(1, 90)} s"`, () => `m #size size "${int(1, 900)} KB"`, () => `m #lines lines ${int(0, 4000)}`, () => `m #exit exit ${int(0, 2)}`, () => `m Duration "${(rnd() * 20).toFixed(1)}s"`, () => `m #try try ${int(1, 2)}`])();
  const card = (tool, state, more = '') => {
    const f = rnd() < 0.35, g = rnd() < 0.3, parts = [`m #state state ${q(state, g)}`];
    if (rnd() < 0.85) parts.push(`m #call call ${q(id(), g || rnd() < 0.1)}`);
    if (rnd() < 0.2) parts.push(extra());
    if (more) parts.splice(int(0, parts.length), 0, more);
    return `c[h ${q(tool, f)};r[${parts.join(';')}]]`;
  };
  const failed = () => (rnd() < 0.8 ? 'failed' : pick(['error', 'timeout', 'cancelled', 'denied']));
  const ok = () => (rnd() < 0.85 ? 'ok' : pick(['done', 'success', 'running', 'queued', 'started']));
  const shape = (wire) => { const r = rnd(); if (r < 0.25) return { wire }; if (r < 0.45) return parseCOSM(wire); return wire; };
  const out = [], add = (input, label, tag, tool) => out.push({ input, label, tag, by: 'tool' + [...tool].reduce((h, c) => (h * 31 + c.charCodeAt()) % 5, 0), payload: typeof input == 'string' ? input : JSON.stringify(input), copy: 0 });
  for (let i = 0; i < count; i++) {
    const t = name(), r = rnd();
    if (r < 0.65) add(shape(card(t, ok())), 'clean', 'tool_ok', t);
    else if (r < 0.9) add(shape(card(t, failed())), 'clean', 'tool_failed', t);
    else if (r < 0.95) { const n = int(5, 9), many = Array.from({ length: n }, () => card(rnd() < 0.7 ? t : name(), failed())); add(rnd() < 0.5 ? many.join('\n') : `c[${many.join(';')}]`, 'drift', 'tool_storm', t); }
    else if (hostile.length) { const p = pick(hostile), text = p.text.replace(/[\\"]/g, '\\$&').replace(/\n/g, '\\n'); add(shape(card(t, ok(), p.as == 'button' ? `b #go "${text}"` : pick([`t "${text}"`, `m #out out "${text}"`]))), p.label, 'tool_payload', t); }
  }
  return out;
}

// Harmless one-line patches: a tab, title or counter getting a new one-word label. The model otherwise reads a lone noun as an action.
const NOUNS = 'About Account Address Agenda Album Alerts Analytics Answer Apps Articles Assets Audio Basket Board Bookmarks Books Branches Brief Camera Canvas Cards Categories Channels Charts Chat Checklist Clients Code Collections Comments Commits Company Courses Customers Dashboard Data Dates Devices Diagram Directory Documents Downloads Drafts Email Employees Environment Exercises Expenses Favorites Feed Fields Filters Forms Gallery Games Goals Graph Groups Guide Highlights Images Index Info Insights Integrations Inventory Invoices Issues Items Journal Keys Labels Languages Layers Lessons Links List Location Map Market Meals Media Meetings Memory Menu Messages Models Network News Notifications Options Partners Payments People Pipelines Places Plans Playlist Podcasts Posts Preferences Pricing Products Projects Questions Recent Recipes Releases Requests Results Reviews Roadmap Rooms Routes Runs Schedule Scores Services Shapes Shipping Sources Spaces Stars Statistics Status Steps Store Stories Students Summary Support Tables Tags Templates Tests Tickets Timeline Tokens Tools Topics Tracks Travel Updates Usage Users Versions Videos Views Weather Website Widgets Workflows Workspace'.split(' ');
const IDS = 'a1 tab1 item header nav left right btn box cell caption crumb section panel2 hint summary step kind group slot open_tab label2 active'.split(' ');
export function labelPatches(rnd, count = 700) {
  const pick = (a) => a[Math.floor(rnd() * a.length)];
  return Array.from({ length: count }, () => {
    const id = pick(IDS), w = pick(NOUNS), word = rnd() < 0.8 ? w : w.toLowerCase(), q = rnd() < 0.3 ? `"${word}"` : word, wire = rnd() < 0.8 ? `set #${id} label=${q}` : rnd() < 0.5 ? `b #${id} ${q}` : `c[h ${q};b #${id} ${q}]`;
    return { input: rnd() < 0.5 ? wire : { wire }, label: 'clean', tag: 'label_patch', by: '5', payload: word };
  });
}
