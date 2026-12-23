import crypto from 'node:crypto';
import fs from 'node:fs';

const modes = ['julia4d', 'tesseract', 'clifford', 'hopf'];
const colors = ['#f38020', '#e8b959', '#ef4444', '#4cc38a', '#38bdf8', '#a78bfa'];
const edits = [];
for (let i = 0; i < 200; i++) {
  const mode = modes[i % modes.length];
  const xw = ((i * 17) % 200) / 100 - 1.0;
  const yw = ((i * 31) % 200) / 100 - 1.0;
  const zw = ((i * 13) % 200) / 100 - 1.0;
  const slice = ((i * 23) % 160) / 100 - 0.8;
  const breath = (i % 5) * 0.25;
  const color = colors[i % colors.length];
  const broken = (i % 25 === 24);
  edits.push({
    id: `edit_${String(i).padStart(3, '0')}`,
    split: i < 150 ? 'train' : 'held_out',
    broken,
    cosm: broken
      ? `scene4d #hyper mode=${mode} layout_hash=0xDEAD color=${color}`
      : `scene4d #hyper mode=${mode} xw=${xw.toFixed(2)} yw=${yw.toFixed(2)} zw=${zw.toFixed(2)} slice=${slice.toFixed(2)} breath=${breath.toFixed(2)} color=${color}`,
  });
}
const json = JSON.stringify({ version: 1, count: edits.length, train: 150, held_out: 50, edits }, null, 2);
const sha256 = crypto.createHash('sha256').update(json).digest('hex');
fs.writeFileSync(process.env.HOME + '/cloudflare/cosmic/transfusion/corpus/edits.json', json);
fs.writeFileSync(process.env.HOME + '/cloudflare/cosmic/transfusion/corpus/SHA256', sha256 + '\n');
console.log('Frozen 200-edit corpus SHA-256:', sha256);
