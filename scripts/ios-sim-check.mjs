#!/usr/bin/env bun
/**
 * Repeatable iOS Simulator MCP App check for Cosmic (ui://cosmic/app).
 * Compiles a minimal Swift WKWebView host (non-persistent store, real safe areas,
 * MCP Apps postMessage bridge), boots iOS Simulator(s) headlessly (never opens Simulator.app),
 * tests both renderers (kumo + canvas) and themes (dark + light), checks iOS invariants
 * (0 JS errors, 0 horizontal overflow, >=16px input font-size, verified ui/message submit,
 * clean human toast), saves screenshots, and shuts down every simulator cleanly.
 *
 * Usage:
 *   bun scripts/ios-sim-check.mjs               # iPhone 17e + iPhone 18 Pro (dark + light)
 *   bun scripts/ios-sim-check.mjs --quick       # iPhone 18 Pro only (dark + light)
 *   bun scripts/ios-sim-check.mjs --out /tmp/x  # custom output dir
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { handleMcp } from '../src/mcp.js';

const args = process.argv.slice(2);
const quick = args.includes('--quick');
const outIdx = args.indexOf('--out');
const OUT_DIR = outIdx >= 0 && args[outIdx + 1] ? resolve(args[outIdx + 1]) : '/tmp/cosmic-ios-check';
const SHOTS_DIR = `${OUT_DIR}/shots`;
const APP_PATH = `${OUT_DIR}/CosmicHost.app`;
const BUNDLE_ID = 'dev.customer0.cosmichost';
const PORT = 18798;

mkdirSync(`${APP_PATH}`, { recursive: true });
mkdirSync(SHOTS_DIR, { recursive: true });

// 1. Discover available iPhone simulators
function discoverDevices() {
  const raw = execFileSync('xcrun', ['simctl', 'list', 'devices', 'available', '-j'], { encoding: 'utf8' });
  const parsed = JSON.parse(raw);
  const all = [];
  for (const [runtime, list] of Object.entries(parsed.devices || {})) {
    if (!runtime.includes('iOS')) continue;
    for (const d of list) {
      if (d.isAvailable && /^iPhone/.test(d.name)) all.push({ name: d.name.replace(/\s+/g, '-'), rawName: d.name, udid: d.udid, runtime });
    }
  }
  const pick = (patterns) => patterns.map((re) => all.find((d) => re.test(d.rawName))).filter(Boolean);
  const chosen = quick ? pick([/iPhone 18 Pro$/i, /iPhone 17 Pro$/i, /iPhone/i]).slice(0, 1) : pick([/iPhone 17e$/i, /iPhone 18 Pro$/i]);
  return chosen.length ? chosen : all.slice(0, quick ? 1 : 2);
}

// 2. Build tiny 99 KB Swift WKWebView host app (zero Xcode project)
function buildHostApp() {
  writeFileSync(
    `${APP_PATH}/Info.plist`,
    `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>CFBundleDevelopmentRegion</key><string>en</string>
  <key>CFBundleExecutable</key><string>CosmicHost</string>
  <key>CFBundleIdentifier</key><string>${BUNDLE_ID}</string>
  <key>CFBundleInfoDictionaryVersion</key><string>6.0</string>
  <key>CFBundleName</key><string>CosmicHost</string>
  <key>CFBundlePackageType</key><string>APPL</string>
  <key>CFBundleShortVersionString</key><string>1.0</string>
  <key>CFBundleVersion</key><string>1</string>
  <key>LSRequiresIPhoneOS</key><true/>
  <key>UIApplicationSupportsIndirectInputEvents</key><true/>
  <key>UILaunchScreen</key><dict/>
  <key>UIApplicationSceneManifest</key><dict>
    <key>UIApplicationSupportsMultipleScenes</key><false/>
    <key>UISceneConfigurations</key><dict>
      <key>UIWindowSceneSessionRoleApplication</key><array><dict>
        <key>UISceneConfigurationName</key><string>Default Configuration</string>
        <key>UISceneDelegateClassName</key><string>CosmicHost_SceneDelegate</string>
      </dict></array>
    </dict>
  </dict>
  <key>NSAppTransportSecurity</key><dict><key>NSAllowsLocalNetworking</key><true/></dict>
</dict></plist>`,
  );
  const swiftSrc = `${OUT_DIR}/CosmicHost.swift`;
  writeFileSync(
    swiftSrc,
    `import UIKit
import WebKit

class HostViewController: UIViewController {
  var webView: WKWebView!
  override func viewDidLoad() {
    super.viewDidLoad()
    view.backgroundColor = UIColor(red: 0.078, green: 0.075, blue: 0.071, alpha: 1.0)
    let cfg = WKWebViewConfiguration()
    cfg.websiteDataStore = .nonPersistent()
    cfg.allowsInlineMediaPlayback = true
    webView = WKWebView(frame: view.bounds, configuration: cfg)
    webView.autoresizingMask = [.flexibleWidth, .flexibleHeight]
    webView.isOpaque = false
    webView.backgroundColor = view.backgroundColor
    webView.scrollView.contentInsetAdjustmentBehavior = .never
    view.addSubview(webView)
    webView.load(URLRequest(url: URL(string: "http://127.0.0.1:${PORT}/host")!))
  }
  override var preferredStatusBarStyle: UIStatusBarStyle { .lightContent }
}

@objc(CosmicHost_SceneDelegate)
class SceneDelegate: UIResponder, UIWindowSceneDelegate {
  var window: UIWindow?
  func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options: UIScene.ConnectionOptions) {
    guard let ws = scene as? UIWindowScene else { return }
    let win = UIWindow(windowScene: ws)
    win.rootViewController = HostViewController()
    win.makeKeyAndVisible()
    self.window = win
  }
}

@main
class AppDelegate: UIResponder, UIApplicationDelegate {
  func application(_ app: UIApplication, configurationForConnecting s: UISceneSession, options: UIScene.ConnectionOptions) -> UISceneConfiguration {
    let cfg = UISceneConfiguration(name: "Default Configuration", sessionRole: s.role)
    cfg.delegateClass = SceneDelegate.self
    return cfg
  }
}
`,
  );
  const sdk = execFileSync('xcrun', ['--sdk', 'iphonesimulator', '--show-sdk-path'], { encoding: 'utf8' }).trim();
  execFileSync('xcrun', ['swiftc', '-sdk', sdk, '-target', 'arm64-apple-ios17.0-simulator', '-module-name', 'CosmicHost', '-parse-as-library', swiftSrc, '-o', `${APP_PATH}/CosmicHost`], { stdio: 'pipe' });
  execFileSync('codesign', ['--force', '--sign', '-', APP_PATH], { stdio: 'pipe' });
}

const SPEC = {
  type: 'col',
  gap: 12,
  children: [
    { type: 'heading', text: 'Edge Deploy Check' },
    { type: 'field', id: 'q', label: 'Filter regions', placeholder: 'Type a city...', filterTable: 't' },
    {
      type: 'table',
      id: 't',
      columns: ['Region', 'RPS', 'Status'],
      rows: [
        ['SFO', 1240, 'ok'],
        ['LHR', 980, 'ok'],
        ['NRT', 710, 'warn'],
        ['FRA', 1105, 'ok'],
      ],
      h: 170,
    },
    { type: 'slider', id: 'cap', label: 'Traffic cap %', min: 10, max: 100, step: 10, value: 40 },
    { type: 'toggle', id: 'canary', label: 'Canary only', value: false },
    { type: 'button', id: 'apply', label: 'Apply rollout', variant: 'primary', submit: ['q', 'cap', 'canary'] },
  ],
};

async function mcpCall(body) {
  const req = new Request(`http://127.0.0.1:${PORT}/mcp`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify(body),
  });
  return (await handleMcp(req, `http://127.0.0.1:${PORT}`)).json();
}

buildHostApp();
const devices = discoverDevices();
if (!devices.length) throw new Error('No available iOS iPhone simulators found');

const APP_HTML = (await mcpCall({ jsonrpc: '2.0', id: 1, method: 'resources/read', params: { uri: 'ui://cosmic/app' } })).result.contents[0].text;
const payloads = {};
let reqId = 2;
for (const renderer of ['kumo', 'canvas']) {
  for (const theme of ['dark', 'light']) {
    const r = await mcpCall({
      jsonrpc: '2.0',
      id: reqId++,
      method: 'tools/call',
      params: { name: 'cosmic_render', arguments: { title: 'Edge Deploy Check', renderer, theme, spec: SPEC } },
    });
    payloads[`${renderer}:${theme}`] = r.result;
  }
}

const HOST_HTML = `<!doctype html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<style>
  *{box-sizing:border-box} html,body{margin:0;padding:0;width:100%;min-height:100%;background:#141312;color:#f5f2ed;font-family:-apple-system,sans-serif;overflow-x:hidden}
  body.light{background:#faf9f7;color:#1c1a18}
  .shell{padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px);display:flex;flex-direction:column;min-height:100vh}
  .bar{height:44px;padding:0 14px;display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid #2b2926;font-size:14px;font-weight:600}
  body.light .bar{border-bottom-color:#e6e1da}
  .badge{font-size:11px;opacity:.7;font-weight:500} .chat{padding:12px;flex:1}
  .card{border:1px solid #2e2c29;border-radius:14px;overflow:hidden;width:100%}
  body.light .card{border-color:#e6e1da}
  iframe{display:block;width:100%;border:0;height:520px}
</style></head><body>
<div class="shell"><div class="bar"><span>iOS MCP Host</span><span class="badge" id="meta">loading…</span></div>
<div class="chat"><div class="card"><iframe id="app" src="/app"></iframe></div></div></div>
<script>
const iframe = document.getElementById('app');
const metaEl = document.getElementById('meta');
const state = { initialized: false, sizeChanges: [], messages: [], errors: [] };
let pendingPayload = null;
window.addEventListener('error', (e) => state.errors.push('host:' + e.message));
iframe.addEventListener('load', () => {
  try {
    iframe.contentWindow.addEventListener('error', (e) => state.errors.push('app:' + e.message));
    iframe.contentWindow.addEventListener('unhandledrejection', (e) => state.errors.push('app-rej:' + String(e.reason)));
  } catch (e) { state.errors.push('attach:' + e.message); }
});
function sendToolResult(p){ iframe.contentWindow.postMessage({ jsonrpc:'2.0', method:'ui/notifications/tool-result', params:p }, '*'); }
window.addEventListener('message', (ev) => {
  const m = ev.data; if (!m || m.jsonrpc !== '2.0') return;
  if (m.method === 'ui/initialize' && m.id != null) {
    iframe.contentWindow.postMessage({ jsonrpc:'2.0', id:m.id, result:{ protocolVersion:'2025-11-21', hostInfo:{name:'cosmic-ios-check',version:'0.1.0'}, hostCapabilities:{message:true,serverTools:true}, hostContext:{theme:'dark',displayMode:'inline'} } }, '*');
  } else if (m.method === 'ui/notifications/initialized') {
    state.initialized = true;
    if (pendingPayload) { const p = pendingPayload; pendingPayload = null; sendToolResult(p); }
  } else if (m.method === 'ui/notifications/size-changed') {
    const p = m.params || {}; state.sizeChanges.push(p);
    if (p.height && p.height > 40) iframe.style.height = Math.ceil(p.height) + 'px';
  } else if (m.method === 'ui/message') {
    state.messages.push(m.params);
    if (m.id != null) iframe.contentWindow.postMessage({ jsonrpc:'2.0', id:m.id, result:{ ok:true } }, '*');
  }
});
const ws = new WebSocket('ws://127.0.0.1:${PORT}/ws');
ws.addEventListener('open', () => ws.send(JSON.stringify({ type: 'ready' })));
ws.addEventListener('message', async (ev) => {
  const cmd = JSON.parse(ev.data);
  try {
    if (cmd.op === 'render') {
      document.body.classList.toggle('light', cmd.theme === 'light');
      metaEl.textContent = cmd.renderer + ' · ' + cmd.theme + ' · ' + window.innerWidth + 'x' + window.innerHeight + '@' + window.devicePixelRatio + 'x';
      state.sizeChanges = []; state.messages = []; state.errors = [];
      if (state.initialized) sendToolResult(cmd.payload);
      else pendingPayload = cmd.payload;
      ws.send(JSON.stringify({ id: cmd.id, ok: true }));
    } else if (cmd.op === 'measure') {
      const doc = iframe.contentDocument;
      const cs = getComputedStyle(document.querySelector('.shell'));
      const toastEl = doc && doc.querySelector('[data-cosmic-toast]');
      ws.send(JSON.stringify({ id: cmd.id, ok: true, data: {
        viewport: { w: window.innerWidth, h: window.innerHeight, dpr: window.devicePixelRatio },
        safeArea: { top: parseFloat(cs.paddingTop) || 0, bottom: parseFloat(cs.paddingBottom) || 0 },
        hostOverflowX: document.documentElement.scrollWidth > window.innerWidth,
        iframe: { w: Math.round(iframe.getBoundingClientRect().width), h: Math.round(iframe.getBoundingClientRect().height), overflowX: doc ? doc.documentElement.scrollWidth > doc.documentElement.clientWidth + 1 : false, textLen: doc ? (doc.body?.innerText || '').trim().length : 0 },
        kumoToast: toastEl ? toastEl.textContent : '',
        state,
      } }));
    } else if (cmd.op === 'evalApp') {
      const fn = iframe.contentWindow.eval('(' + cmd.code + ')');
      const res = await fn(iframe.contentWindow, iframe.contentDocument);
      ws.send(JSON.stringify({ id: cmd.id, ok: true, data: res }));
    }
  } catch (e) { ws.send(JSON.stringify({ id: cmd.id, ok: false, error: String(e && e.stack || e) })); }
});
</script></body></html>`;

let activeWs = null;
let readyResolve = null;
let nextId = 1;
const pending = new Map();

const server = Bun.serve({
  port: PORT,
  hostname: '127.0.0.1',
  fetch(req, srv) {
    const url = new URL(req.url);
    if (url.pathname === '/ws') { if (srv.upgrade(req)) return; return new Response('bad', { status: 400 }); }
    if (url.pathname === '/host') return new Response(HOST_HTML, { headers: { 'content-type': 'text/html; charset=utf-8' } });
    if (url.pathname === '/app') return new Response(APP_HTML, { headers: { 'content-type': 'text/html; charset=utf-8' } });
    return new Response('404', { status: 404 });
  },
  websocket: {
    open(ws) { activeWs = ws; },
    message(ws, raw) {
      const msg = JSON.parse(String(raw));
      if (msg.type === 'ready') { activeWs = ws; if (readyResolve) { readyResolve(); readyResolve = null; } return; }
      const p = pending.get(msg.id);
      if (p) { pending.delete(msg.id); msg.ok ? p.resolve(msg.data) : p.reject(new Error(msg.error)); }
    },
    close(ws) { if (activeWs === ws) activeWs = null; },
  },
});

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const simctl = (a) => execFileSync('xcrun', ['simctl', ...a], { encoding: 'utf8', timeout: 60_000 });
const rpc = (op, extra = {}) =>
  new Promise((resolve, reject) => {
    if (!activeWs) return reject(new Error('no ws'));
    const id = nextId++;
    pending.set(id, { resolve, reject });
    activeWs.send(JSON.stringify({ id, op, ...extra }));
    setTimeout(() => { if (pending.has(id)) { pending.delete(id); reject(new Error(`timeout ${op}`)); } }, 15_000);
  });
const waitReady = () =>
  activeWs ? Promise.resolve() : new Promise((resolve, reject) => { readyResolve = resolve; setTimeout(() => reject(new Error('ws ready timeout')), 30_000); });

async function waitMounted(renderer) {
  for (let i = 0; i < 40; i++) {
    const ok = await rpc('evalApp', {
      code: renderer === 'kumo'
        ? `(_w, d) => !!d.querySelector('#kumo-root button') && /Apply rollout/i.test(d.body?.innerText || '')`
        : `(_w, d) => { const c = d.querySelector('canvas'); return !!c && c.getBoundingClientRect().height > 300 && /Apply rollout/i.test(d.body?.innerText || ''); }`,
    }).catch(() => false);
    if (ok) return rpc('measure');
    await sleep(200);
  }
  return rpc('measure');
}

async function exercise(renderer) {
  if (renderer === 'kumo') {
    return rpc('evalApp', {
      code: `async (win, doc) => {
        const wait = (ms) => new Promise((r) => setTimeout(r, ms));
        const input = doc.querySelector('#kumo-root input[type="text"], #kumo-root input:not([type])');
        const range = doc.querySelector('#kumo-root input[type="range"]');
        const toggle = doc.querySelector('#kumo-root [role="switch"]');
        const submitBtn = [...doc.querySelectorAll('#kumo-root button')].find((b) => /apply rollout/i.test(b.textContent || ''));
        if (!input || !submitBtn) return { ok: false };
        const inputFont = parseFloat(win.getComputedStyle(input).fontSize) || 0;
        const proto = Object.getOwnPropertyDescriptor(win.HTMLInputElement.prototype, 'value');
        proto.set.call(input, 'LHR');
        input.dispatchEvent(new win.Event('input', { bubbles: true }));
        if (range) { proto.set.call(range, '80'); range.dispatchEvent(new win.Event('input', { bubbles: true })); range.dispatchEvent(new win.Event('change', { bubbles: true })); }
        if (toggle) toggle.click();
        await wait(80);
        submitBtn.click();
        await wait(120);
        const toastEl = doc.querySelector('[data-cosmic-toast]');
        return { ok: true, inputFont, toast: toastEl ? toastEl.textContent : '' };
      }`,
    });
  }
  return rpc('evalApp', {
    code: `async (win, doc) => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const cv = doc.querySelector('canvas');
      if (!cv) return { ok: false };
      const r = cv.getBoundingClientRect();
      const tap = (x, y) => {
        const opts = { bubbles: true, cancelable: true, clientX: r.left + x, clientY: r.top + y, pointerId: 1, pointerType: 'touch', isPrimary: true };
        cv.dispatchEvent(new win.PointerEvent('pointerdown', opts));
        cv.dispatchEvent(new win.PointerEvent('pointerup', opts));
      };
      let promoted = null;
      for (let y = 40; y < Math.min(r.height, 260); y += 16) {
        tap(r.width * 0.45, y);
        await wait(35);
        const inp = doc.querySelector('input');
        if (inp && win.getComputedStyle(inp).display !== 'none') { promoted = inp; break; }
      }
      let inputFont = 0;
      if (promoted) {
        inputFont = parseFloat(win.getComputedStyle(promoted).fontSize) || 0;
        const proto = Object.getOwnPropertyDescriptor(win.HTMLInputElement.prototype, 'value');
        proto.set.call(promoted, 'LHR');
        promoted.dispatchEvent(new win.Event('input', { bubbles: true }));
        promoted.blur();
        await wait(80);
      }
      tap(r.width * 0.5, r.height - 28);
      await wait(140);
      return { ok: !!promoted, inputFont };
    }`,
  });
}

const results = [];
let failed = 0;

try {
  for (const dev of devices) {
    spawnSync('xcrun', ['simctl', 'shutdown', dev.udid]);
    simctl(['boot', dev.udid]);
    simctl(['bootstatus', dev.udid, '-b']);
    simctl(['install', dev.udid, APP_PATH]);
    activeWs = null;
    simctl(['launch', dev.udid, BUNDLE_ID]);
    await waitReady();
    await sleep(300);

    for (const renderer of ['kumo', 'canvas']) {
      for (const theme of ['dark', 'light']) {
        await rpc('render', { renderer, theme, payload: payloads[`${renderer}:${theme}`] });
        await waitMounted(renderer);
        const ex = await exercise(renderer);
        await sleep(150);
        const m = await rpc('measure');
        const shotPath = `${SHOTS_DIR}/${dev.name}-${renderer}-${theme}.png`;
        simctl(['io', dev.udid, 'screenshot', shotPath]);

        const submitMsg = m.state.messages.find((msg) => {
          const txt = msg?.content?.[0]?.text || '';
          try { const j = JSON.parse(txt); return j.cosmic === 'submit' && j.values?.q === 'LHR'; } catch { return false; }
        });

        const checks = {
          noJsErrors: m.state.errors.length === 0,
          noOverflowX: !m.hostOverflowX && !m.iframe.overflowX,
          inputFont16Plus: (ex.inputFont || 0) >= 16,
          submitVerified: !!submitMsg,
          kumoToastClean: renderer !== 'kumo' || (typeof ex.toast === 'string' && ex.toast.includes('Sent: Apply rollout') && !ex.toast.includes('{')),
        };
        const pass = Object.values(checks).every(Boolean);
        if (!pass) failed++;
        const row = { device: dev.name, renderer, theme, viewport: m.viewport, safeArea: m.safeArea, iframe: m.iframe, inputFont: ex.inputFont, kumoToast: ex.toast || '', checks, pass, shot: shotPath };
        results.push(row);
        console.log(`${pass ? 'PASS' : 'FAIL'} ${dev.name} [${renderer}/${theme}] vp=${m.viewport.w}x${m.viewport.h} font=${ex.inputFont}px overflowX=${m.iframe.overflowX} submit=${checks.submitVerified} toast=${JSON.stringify(ex.toast || '')}`);
      }
    }

    simctl(['terminate', dev.udid, BUNDLE_ID]);
    simctl(['shutdown', dev.udid]);
  }
} finally {
  server.stop(true);
}

writeFileSync(`${OUT_DIR}/results.json`, JSON.stringify(results, null, 2));
console.log(`\n${results.length - failed}/${results.length} PASS -> ${OUT_DIR}/results.json`);
process.exit(failed === 0 ? 0 : 1);
