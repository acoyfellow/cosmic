#!/usr/bin/env node
// Usage:
//   bun bin/cosm-check.mjs lint file.cosm
//   bun bin/cosm-check.mjs diff old.cosm new.cosm

import { readFileSync } from 'node:fs';
import { lintCosm, diffCosm } from '../src/cosm-check.js';

const [cmd, a, b] = process.argv.slice(2);

if (cmd === 'lint' && a) {
  const res = lintCosm(readFileSync(a, 'utf8'));
  console.log(JSON.stringify(res, null, 2));
  if (!res.ok) process.exit(1);
} else if (cmd === 'diff' && a && b) {
  const res = diffCosm(readFileSync(a, 'utf8'), readFileSync(b, 'utf8'));
  console.log(res.patch || '# no keyed changes');
  console.error(`# cosm-diff: ${res.ops.length} ops, ${res.stats.patchBytes} B vs ${res.stats.fullBytes} B full (${res.stats.savedPct}% smaller)`);
} else {
  console.error('Usage: cosm-check.mjs lint <file.cosm> | diff <old.cosm> <new.cosm>');
  process.exit(2);
}
