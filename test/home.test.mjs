import assert from 'node:assert/strict';
import { test } from 'node:test';
import worker from '../src/index.js';

const get = (p) => worker.fetch(new Request('https://cosmic.customer0.dev' + p), {});

test('GET / serves the decluttered homepage with strict CSP (zero unsafe-inline)', async () => {
  const res = await get('/');
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('content-type'), 'text/html; charset=utf-8');
  const csp = res.headers.get('content-security-policy') || '';
  assert.ok(csp.includes("default-src 'self'"), 'CSP has default-src self');
  assert.ok(csp.includes("script-src 'self'"), 'CSP has script-src self');
  assert.ok(!csp.includes('unsafe-inline'), 'CSP has zero unsafe-inline');

  const html = await res.text();
  // Zero inline executable scripts, zero inline <style>, zero inline event handlers
  assert.doesNotMatch(html, /<style[\s>]/i);
  assert.doesNotMatch(html, /<script(?![^>]*type="application\/ld\+json")(?![^>]*\ssrc=)[^>]*>/i);
  assert.doesNotMatch(html, /\son[a-z]+\s*=/i);
  // Zero emojis
  assert.doesNotMatch(html, /\p{Extended_Pictographic}/u);

  // Brand, fonts, hero, dark/light toggle
  assert.ok(html.includes('Wormhole Shift Mark'));
  assert.ok(html.includes('#07 Turbine Spin'));
  assert.ok(html.includes('Google+Sans+Flex'));
  assert.ok(html.includes('Google+Sans+Code'));
  assert.ok(html.includes('<h1>One syntax. Every screen.</h1>') || html.includes('>One syntax. Every screen.</h1>'));
  assert.ok(html.includes('Plain-ESM canvas layout, native inputs, ARIA mirror, 3D worlds, and MCP Apps from COSM/2 plain text.'));
  assert.ok(html.includes('id="hm-theme"'));
  assert.ok(html.includes('>Light</button>'));

  // Bench tabs, Full COSM OS link, Format/Compact, byte count, OS controls, editor strip
  for (const needle of [
    '>Hello World</button>',
    '>3D World</button>',
    '>COSM OS</button>',
    'href="/browser">Full COSM OS</a>',
    'id="hb-fmt"',
    'id="hb-bytes"',
    'id="hb-tile"',
    'id="hb-apps"',
    'id="hb-dock"',
    'id="hb-code"',
    'id="hb-hl"',
  ]) assert.ok(html.includes(needle), 'missing ' + needle);

  // Sections: Moonclimb (6-rung table), How to use, When to use, Modules
  for (const needle of [
    '>Moonclimb</h2>',
    '>01</td>', '>02</td>', '>03</td>', '>04</td>', '>05</td>', '>06</td>',
    '>How to use</h2>', 'Hello World (COSM/2)', 'Full Cosmic App (/app.js)', '/skill.md', 'World3D + glTF',
    '>When to use</h2>', 'Use cosmic', 'Skip cosmic',
    '>Modules</h2>', '<code>/os</code>', '<code>/ui</code>', '<code>/3d</code>', '<code>/term</code>', '<code>/reflex</code>',
  ]) assert.ok(html.includes(needle), 'missing section content ' + needle);

  // All 7 Ecosystem Ring links
  for (const href of [
    'https://cosmic.customer0.dev/',
    '/browser',
    'https://cosm-ui.customer0.dev/',
    'https://cloudterm.customer0.dev/',
    'https://spore.customer0.dev/',
    'https://coey.dev/cosm',
  ]) assert.ok(html.includes(`href="${href}"`), 'missing ecosystem link ' + href);
});

test('/home.css and /home.js serve cleanly, /home.js parses and enforces per-window ctx.clip()', async () => {
  const cssRes = await get('/home.css');
  assert.equal(cssRes.status, 200);
  assert.equal(cssRes.headers.get('content-type'), 'text/css; charset=utf-8');
  const css = await cssRes.text();
  assert.ok(css.includes('@keyframes hm-turbine'));
  assert.ok(css.includes('[hidden]{display:none!important}'));

  const jsRes = await get('/home.js');
  assert.equal(jsRes.status, 200);
  assert.equal(jsRes.headers.get('content-type'), 'text/javascript; charset=utf-8');
  const js = await jsRes.text();
  assert.doesNotThrow(() => new Function(js));
  assert.ok(js.includes('ctx.clip()'));
  assert.ok(js.includes('w < 540'));
  assert.ok(js.includes("doc.getAttribute('data-theme')"));
});

test('/browser, /reflex, /brand, /world3d.js, /world3d-gltf.js all remain intact', async () => {
  for (const p of ['/browser', '/reflex', '/brand', '/world3d.js', '/world3d-gltf.js']) {
    const res = await get(p);
    assert.equal(res.status, 200, p + ' should return 200');
  }
});

test('how-to snippets are highlighted without changing their text', async () => {
  const { highlightCosmHtml, highlightJs } = await import('../src/home.js');
  const text = (h) => h.replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
  const cosm = 'col\n  btn #go "A <b> & c" primary', js = "import { a } from 'x';\nconst b = a(1 < 2);";
  assert.equal(text(highlightCosmHtml(cosm)), cosm);
  assert.equal(text(highlightJs(js)), js);
  assert.ok(highlightCosmHtml(cosm).includes('class="tk-id">#go<'));
  assert.ok(highlightJs(js).includes('class="tk-kw">import<'));
});
