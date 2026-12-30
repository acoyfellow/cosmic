// mcp2cosm.js — deterministic, zero-dependency MCP tools/list -> interactive COSM/2 cockpit.

function q(s) {
  return '"' + String(s ?? '').replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\r?\n/g, ' ') + '"';
}

function slug(raw, used, prefix = 'f') {
  const base = String(raw || '')
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 26) || prefix;
  let id = /^[a-z]/.test(base) ? base : `${prefix}-${base}`;
  let n = 2;
  while (used.has(id)) id = `${base.slice(0, 20)}-${n++}`;
  used.add(id);
  return id;
}

function humanize(name) {
  return String(name || '')
    .replace(/^mcp__[^_]+__/, '')
    .replace(/[_-]+/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .trim() || 'Tool';
}

/**
 * Compile an MCP `tools/list` array into an interactive COSM/2 cockpit.
 * @param {Array<{ name: string, description?: string, inputSchema?: object }>} tools
 * @param {{ title?: string, maxTools?: number }} [opts]
 */
export function mcpToolsToCosm(tools, opts = {}) {
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const list = Array.isArray(tools) ? tools.slice(0, opts.maxTools ?? 12) : [];
  const usedIds = new Set();
  const lines = ['col gap=12'];

  if (opts.title) {
    lines.push(`  h ${q(opts.title)} size=22`);
  }

  for (const tool of list) {
    const tName = String(tool?.name || 'tool');
    const tTitle = humanize(tName);
    const desc = String(tool?.description || '').trim().slice(0, 140);
    const schema = tool?.inputSchema || {};
    const props = schema.properties && typeof schema.properties === 'object' ? schema.properties : {};
    const req = new Set(Array.isArray(schema.required) ? schema.required : []);

    lines.push('  col card pad=14 gap=10');
    lines.push(`    row gap=8`);
    lines.push(`      h ${q(tTitle)} size=16`);
    lines.push(`      b ${q(tName)} mut`);
    if (desc) lines.push(`    t ${q(desc)} mut`);

    const fieldIds = [];
    for (const [key, prop] of Object.entries(props)) {
      if (!prop || typeof prop !== 'object') continue;
      const fid = slug(`${tName}-${key}`, usedIds, 'f');
      fieldIds.push(fid);
      const label = humanize(key) + (req.has(key) ? ' *' : '');
      const type = String(prop.type || 'string').toLowerCase();
      const ph = prop.description ? String(prop.description).slice(0, 64) : '';

      if (type === 'boolean') {
        const on = prop.default === true ? ' on' : '';
        lines.push(`    tgl #${fid} ${q(label)}${on}`);
      } else if (Array.isArray(prop.enum) && prop.enum.length >= 2 && prop.enum.length <= 8) {
        const optsStr = prop.enum.map((v) => String(v).replace(/\|/g, '/')).join('|');
        const val = prop.default != null ? ` value=${q(String(prop.default))}` : '';
        lines.push(`    sel #${fid} ${q(label)} ${q(optsStr)}${val}`);
      } else if ((type === 'number' || type === 'integer') && Number.isFinite(prop.minimum) && Number.isFinite(prop.maximum)) {
        const def = Number.isFinite(prop.default) ? prop.default : Math.round((prop.minimum + prop.maximum) / 2);
        lines.push(`    sld #${fid} ${q(label)} ${prop.minimum}..${prop.maximum} ${def}`);
      } else if (type === 'string' && ((prop.maxLength && prop.maxLength > 200) || /body|code|prompt|content|source|query|sql/i.test(key))) {
        const phAttr = ph ? ` placeholder=${q(ph)}` : '';
        lines.push(`    ta #${fid} ${q(label)}${phAttr}`);
      } else {
        const phAttr = ph ? ` placeholder=${q(ph)}` : '';
        const valAttr = prop.default != null ? ` value=${q(String(prop.default))}` : '';
        lines.push(`    in #${fid} ${q(label)}${phAttr}${valAttr}`);
      }
    }

    const btnId = slug(`run-${tName}`, usedIds, 'run');
    const sub = fieldIds.length ? ` submit=[${fieldIds.join(',')}]` : '';
    lines.push(`    btn #${btnId} ${q('Run ' + tTitle)} primary${sub}`);
  }

  const cosm = lines.join('\n');
  const schemaBytes = new TextEncoder().encode(JSON.stringify(list)).length;
  const cosmBytes = new TextEncoder().encode(cosm).length;
  const parseUs = Math.round(((typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0) * 1000);

  return {
    cosm,
    stats: {
      tools: list.length,
      schemaBytes,
      cosmBytes,
      ratio: cosmBytes > 0 ? Number((schemaBytes / cosmBytes).toFixed(1)) : 0,
      parseUs,
    },
  };
}
