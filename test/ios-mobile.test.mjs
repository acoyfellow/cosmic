import { describe, expect, test } from 'bun:test';
import { handleMcp, KUMO_THEME_CSS } from '../src/mcp.js';

describe('iOS WebKit & mobile MCP App ergonomics', () => {
  test('Kumo inputs and textareas use >= 16px font-size to prevent iOS auto-zoom', () => {
    expect(KUMO_THEME_CSS).toContain('#kumo-root input,#kumo-root textarea{font-size:16px}');
  });

  test('ui://cosmic/app renders human submit toast at top-right and Kumo status pill', async () => {
    const req = new Request('http://127.0.0.1/mcp', {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'resources/read', params: { uri: 'ui://cosmic/app' } }),
    });
    const res = await handleMcp(req, 'http://127.0.0.1');
    const json = await res.json();
    const html = json.result.contents[0].text;
    expect(html).toContain('Sent: ');
    expect(html).toContain('ty = Math.max(10, st.h - 38)');
    expect(html).toContain('data-cosmic-toast');
    expect(html).toMatch(/setAttribute\(["']role["'],\s*["']status["']\)/);
  });
});
