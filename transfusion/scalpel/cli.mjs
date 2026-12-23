// node cli.mjs OUT_DIR            compile every corpus edit to OUT_DIR/<id>.wasm
// node cli.mjs OUT.wasm 'scene4d #hyper mode=hopf color=#ef4444'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { emitPatch } from './emit.mjs';

const [out, line] = process.argv.slice(2);
if (!out) { console.error("usage: node cli.mjs OUT_DIR | node cli.mjs OUT.wasm 'scene4d ...'"); process.exit(2); }
if (line) writeFileSync(out, emitPatch(line));
else {
  mkdirSync(out, { recursive: true });
  const { edits } = JSON.parse(readFileSync(new URL('../corpus/edits.json', import.meta.url)));
  for (const e of edits) writeFileSync(join(out, `${e.id}.wasm`), emitPatch(e.cosm));
  console.log(`${edits.length} patches in ${out}`);
}
