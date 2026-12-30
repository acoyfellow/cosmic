#!/usr/bin/env node
// Usage:
//   bun bin/html2cosm.mjs page.html
//   curl -s https://example.com | bun bin/html2cosm.mjs
//   curl -s https://example.com | bun bin/html2cosm.mjs --json

import { readFileSync } from 'node:fs';
import { htmlToCosm } from '../src/html2cosm.js';

const args = process.argv.slice(2);
const asJson = args.includes('--json');
const file = args.find((a) => !a.startsWith('-'));

const html = file
  ? readFileSync(file, 'utf8')
  : readFileSync(0, 'utf8');

const res = htmlToCosm(html);
if (asJson) {
  console.log(JSON.stringify(res, null, 2));
} else {
  console.log(res.cosm);
  console.error(
    `\n# html2cosm: ${res.stats.htmlBytes} B -> ${res.stats.cosmBytes} B (${res.stats.ratio}x smaller, ${res.stats.nodes} nodes, ${res.stats.droppedTags} stripped, ${res.stats.parseUs} us)`
  );
}
