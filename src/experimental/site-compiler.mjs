// Zero-dependency Whole-Site COSM -> Semantic SSR HTML5 + SEO Compiler
import { performance } from 'node:perf_hooks';

export const SECURITY_HEADERS = Object.freeze({
  'Content-Type': 'text/html; charset=utf-8',
  'Content-Security-Policy':
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; base-uri 'self'; form-action 'self'; frame-ancestors 'none'; object-src 'none'; upgrade-insecure-requests",
  'Strict-Transport-Security': 'max-age=63072000; includeSubDomains; preload',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'X-Frame-Options': 'DENY',
});

export const COSM_SITE_MANIFEST = `COSM/1 site="cosmic" origin="https://cosmic.customer0.dev" lang="en"
nav "Primary navigation"
  link "/" "Home"
  link "/cosm" "COSM"
  link "/drag-filter" "Drag Filter"
  link "/realm" "Realm"
footer "cosmic · compiled from pure COSM wire"
  link "/" "Overview"
  link "/cosm" "Wire Spec"
  link "/drag-filter" "Filter Lab"
  link "/realm" "Realm"
route "/" title="cosmic — Edge-Native COSM Site" desc="Zero-dependency edge SSR compiler turning compact COSM wire into semantic HTML5, ARIA, and JSON-LD." type="WebSite"
  hero "Edge-Native Semantic UI" sub="Author entire multi-route sites in compact COSM wire and compile to accessible HTML5 at the edge." cta="Inspect COSM:/cosm"
  section id="metrics" h="Compiler Telemetry" level=2
    metric label="Routes" val="4"
    metric label="Dependencies" val="0"
    metric label="Accessibility" val="WCAG AA"
  section id="surfaces" h="Core Surfaces" level=2
    card h="COSM Wire" tag="spec" body="Indent-based agent wire format with strict semantic primitives." href="/cosm" cta="Open COSM"
    card h="Drag Filter" tag="lab" body="Accessible filterable facet grid with keyboard and pointer parity." href="/drag-filter" cta="Open Drag Filter"
    card h="Realm" tag="runtime" body="Isolated edge realms with deterministic SSR and strict CSP." href="/realm" cta="Open Realm"
    img src="/img/cosmic-arch.svg" alt="Diagram showing COSM wire compiling into semantic HTML5, JSON-LD, and security headers" w=640 h=320
route "/cosm" title="COSM — Agent-Native Wire Format" desc="Compact line-oriented wire syntax that compiles directly into semantic HTML5, ARIA landmarks, and structured data." type="TechArticle"
  hero "COSM Wire Specification" sub="Minimal bytes on the wire, full semantic HTML5 and SEO metadata on output." cta="Try Drag Filter:/drag-filter"
  section id="syntax" h="Wire Primitives" level=2
    p "Every COSM line declares a semantic tag, optional positional text, and typed attributes."
    code lang="cosm" "route \"/cosm\" title=\"COSM\"\\n  hero \"COSM Wire\" sub=\"Compact SSR\""
    section id="guarantees" h="Compile-Time Guarantees" level=3
      list
        li "Single h1 per route with monotonic heading hierarchy"
        li "Mandatory alt attributes on images and labels on all controls"
        li "Automatic JSON-LD and strict CSP plus HSTS headers"
  section id="bench" h="Wire Efficiency" level=2
    metric label="Wire Format" val="COSM/1"
    metric label="Output" val="HTML5 + LD"
    img src="/img/cosm-bytes.svg" alt="Bar chart comparing compact COSM wire bytes against expanded semantic HTML5 output" w=640 h=300
route "/drag-filter" title="Drag Filter — Accessible Facet Workbench" desc="Server-rendered drag-and-filter workbench compiled from COSM wire with labeled inputs and ARIA landmarks." type="WebApplication"
  hero "Drag Filter Workbench" sub="Filter datasets by facet, priority, or status with zero-JS SSR fallback." cta="Explore Realm:/realm"
  section id="controls" h="Facet Controls" level=2
    form id="facet-form" label="Filter workspace items" action="/drag-filter"
      input name="q" label="Search items" placeholder="Filter by keyword"
      input name="tag" label="Facet tag" placeholder="e.g. edge, ssr, wire"
      btn label="Apply filters" action="submit"
  section id="board" h="Active Lanes" level=2
    card h="Queued" tag="lane" body="Items awaiting triage and semantic verification." href="/realm" cta="Inspect queue"
    card h="Verified" tag="lane" body="Routes passing heading, label, alt, and CSP checks." href="/cosm" cta="View spec"
    img src="/img/drag-filter.svg" alt="Accessible two-lane drag-and-filter board with keyboard focus indicators" w=640 h=320
route "/realm" title="Realm — Isolated Edge Runtime" desc="Deterministic multi-route realm runtime serving COSM-compiled HTML5 with CSP and HSTS enforcement." type="SoftwareApplication"
  hero "Isolated Edge Realm" sub="Each realm compiles COSM routes deterministically with strict transport and content security policies." cta="Back Home:/"
  section id="isolation" h="Security Posture" level=2
    p "Every response ships with strict Content-Security-Policy, HSTS preload, and nosniff headers."
    metric label="HSTS" val="2 years"
    metric label="Frame Ancestors" val="none"
  section id="topology" h="Realm Topology" level=2
    list
      li "Stateless pure-function SSR compiler"
      li "Zero third-party scripts or external font fetches"
      li "Structured JSON-LD per route for crawler indexing"
    img src="/img/realm-topo.svg" alt="Edge realm topology diagram depicting isolated request pipelines and security headers" w=640 h=320`;

const ESC_MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (ch) => ESC_MAP[ch]);
const safeJsonLd = (obj) => JSON.stringify(obj).replace(/</g, '\\u003c');

function tokenizeLine(line) {
  const tokens = []; let i = 0; const n = line.length;
  while (i < n) {
    while (i < n && line[i] === ' ') i++;
    if (i >= n) break;
    if (line[i] === '"') {
      let s = ''; i++;
      while (i < n && line[i] !== '"') {
        if (line[i] === '\\' && i + 1 < n) { const next = line[++i]; s += next === 'n' ? '\n' : next === 't' ? '\t' : next; }
        else s += line[i];
        i++;
      }
      i++; tokens.push({ kind: 'str', value: s });
    } else {
      let start = i;
      while (i < n && line[i] !== ' ') {
        if (line[i] === '=' && line[i + 1] === '"') {
          const key = line.slice(start, i); i += 2; let val = '';
          while (i < n && line[i] !== '"') {
            if (line[i] === '\\' && i + 1 < n) { const next = line[++i]; val += next === 'n' ? '\n' : next === 't' ? '\t' : next; }
            else val += line[i];
            i++;
          }
          i++; tokens.push({ kind: 'attr', key, value: val }); start = -1; break;
        }
        i++;
      }
      if (start !== -1) {
        const raw = line.slice(start, i); const eq = raw.indexOf('=');
        if (eq > 0) tokens.push({ kind: 'attr', key: raw.slice(0, eq), value: raw.slice(eq + 1) });
        else tokens.push({ kind: 'word', value: raw });
      }
    }
  }
  return tokens;
}

export function parseCosmSite(wire) {
  const lines = wire.split(/\r?\n/);
  const site = { version: 'COSM/1', name: 'site', origin: 'https://example.com', lang: 'en' };
  let nav = null; let footer = null; const routes = []; const stack = [];
  for (const raw of lines) {
    if (!raw.trim() || raw.trim().startsWith('#')) continue;
    const indent = raw.length - raw.trimStart().length;
    const tokens = tokenizeLine(raw.trim());
    if (!tokens.length) continue;
    const tag = tokens[0].value; const args = []; const attrs = {};
    for (let t = 1; t < tokens.length; t++) { const tok = tokens[t]; if (tok.kind === 'attr') attrs[tok.key] = tok.value; else args.push(tok.value); }
    if (tag === 'COSM/1') { site.name = attrs.site || site.name; site.origin = (attrs.origin || site.origin).replace(/\/$/, ''); site.lang = attrs.lang || site.lang; continue; }
    const node = { tag, args, attrs, children: [], rawLines: [raw] };
    while (stack.length && stack[stack.length - 1].indent >= indent) stack.pop();
    if (stack.length === 0) { if (tag === 'nav') nav = node; else if (tag === 'footer') footer = node; else if (tag === 'route') routes.push(node); }
    else { stack[stack.length - 1].node.children.push(node); if (stack[0].node.tag === 'route') stack[0].node.rawLines.push(raw); }
    stack.push({ indent, node });
  }
  return { site, nav, footer, routes };
}

function renderNode(node, ctx) {
  const { tag, args, attrs, children } = node;
  switch (tag) {
    case 'hero': {
      const heading = args[0] || ''; const sub = attrs.sub || '';
      let ctaHtml = '';
      if (attrs.cta) { const [label, href] = attrs.cta.split(':'); ctaHtml = `<p><a class="cta" href="${esc(href || '/')}">${esc(label)}</a></p>`; }
      return `<section class="hero" aria-labelledby="page-title"><h1 id="page-title">${esc(heading)}</h1>${sub ? `<p class="sub">${esc(sub)}</p>` : ''}${ctaHtml}</section>`;
    }
    case 'section': {
      const id = attrs.id || `sec-${++ctx.secCount}`; const level = Math.min(6, Math.max(2, Number(attrs.level || 2))); const hId = `${id}-heading`;
      return `<section id="${esc(id)}" aria-labelledby="${esc(hId)}"><h${level} id="${esc(hId)}">${esc(attrs.h || '')}</h${level}>${children.map((c) => renderNode(c, ctx)).join('')}</section>`;
    }
    case 'p': return `<p>${esc(args[0] || '')}</p>`;
    case 'metric': return `<div class="metric" role="group" aria-label="${esc(attrs.label)}"><span class="metric-label">${esc(attrs.label)}</span><strong class="metric-val">${esc(attrs.val)}</strong></div>`;
    case 'card': return `<article class="card">${attrs.tag ? `<span class="tag">${esc(attrs.tag)}</span>` : ''}<h3>${esc(attrs.h || '')}</h3>${attrs.body ? `<p>${esc(attrs.body)}</p>` : ''}${attrs.href ? `<a href="${esc(attrs.href)}">${esc(attrs.cta || attrs.h || '')}</a>` : ''}</article>`;
    case 'img': {
      if (!attrs.alt || !attrs.alt.trim()) throw new Error(`Missing required alt attribute on img (${attrs.src || 'unknown'})`);
      return `<figure><img src="${esc(attrs.src)}" alt="${esc(attrs.alt)}"${attrs.w ? ` width="${esc(attrs.w)}"` : ''}${attrs.h ? ` height="${esc(attrs.h)}"` : ''} loading="lazy" decoding="async" /><figcaption>${esc(attrs.alt)}</figcaption></figure>`;
    }
    case 'code': return `<pre><code class="lang-${esc(attrs.lang || 'text')}">${esc(args[0] || '')}</code></pre>`;
    case 'list': return `<ul>${children.map((c) => `<li>${esc(c.args[0] || '')}</li>`).join('')}</ul>`;
    case 'form': {
      const id = attrs.id || `form-${++ctx.formCount}`;
      if (!attrs.label || !attrs.label.trim()) throw new Error(`Missing required label on form (${id})`);
      return `<form id="${esc(id)}" aria-label="${esc(attrs.label)}" action="${esc(attrs.action || '')}" method="get">${children.map((c) => renderNode(c, ctx)).join('')}</form>`;
    }
    case 'input': {
      const name = attrs.name || `field-${++ctx.fieldCount}`; const id = `field-${name}`;
      if (!attrs.label || !attrs.label.trim()) throw new Error(`Missing required label on input (${name})`);
      return `<div class="field"><label for="${esc(id)}">${esc(attrs.label)}</label><input id="${esc(id)}" name="${esc(name)}" type="text"${attrs.placeholder ? ` placeholder="${esc(attrs.placeholder)}"` : ''} /></div>`;
    }
    case 'btn': {
      const label = attrs.label || args[0] || '';
      if (!label.trim()) throw new Error('Missing required label on btn');
      return `<button type="${attrs.action === 'submit' ? 'submit' : 'button'}">${esc(label)}</button>`;
    }
    default: return '';
  }
}

function buildJsonLd(route, site, nav) {
  const path = route.args[0] || '/';
  const url = `${site.origin}${path === '/' ? '/' : path}`;
  const crumbs = [{ '@type': 'ListItem', position: 1, name: site.name, item: `${site.origin}/` }];
  if (path !== '/') {
    const match = nav?.children.find((l) => l.args[0] === path);
    crumbs.push({ '@type': 'ListItem', position: 2, name: match?.args[1] || route.attrs.title || path, item: url });
  }
  return { '@context': 'https://schema.org', '@type': route.attrs.type || 'WebPage', name: route.attrs.title || site.name, description: route.attrs.desc || '', url, inLanguage: site.lang, isPartOf: { '@type': 'WebSite', name: site.name, url: `${site.origin}/` }, breadcrumb: { '@type': 'BreadcrumbList', itemListElement: crumbs } };
}

export function compileRoute(route, site, nav, footer) {
  const t0 = performance.now();
  const path = route.args[0] || '/'; const title = route.attrs.title || site.name; const desc = route.attrs.desc || '';
  const canonical = `${site.origin}${path === '/' ? '/' : path}`;
  const ctx = { secCount: 0, formCount: 0, fieldCount: 0 };
  const navLinks = (nav?.children || []).map((l) => `<li><a href="${esc(l.args[0])}"${l.args[0] === path ? ' aria-current="page"' : ''}>${esc(l.args[1])}</a></li>`).join('');
  const mainInner = route.children.map((c) => renderNode(c, ctx)).join('');
  const footerLinks = (footer?.children || []).map((l) => `<li><a href="${esc(l.args[0])}">${esc(l.args[1])}</a></li>`).join('');
  const jsonLd = buildJsonLd(route, site, nav);
  const html = `<!doctype html>\n<html lang="${esc(site.lang)}">\n<head>\n<meta charset="utf-8" />\n<meta name="viewport" content="width=device-width, initial-scale=1" />\n<title>${esc(title)}</title>\n<meta name="description" content="${esc(desc)}" />\n<link rel="canonical" href="${esc(canonical)}" />\n<meta property="og:title" content="${esc(title)}" />\n<meta property="og:description" content="${esc(desc)}" />\n<meta property="og:url" content="${esc(canonical)}" />\n<meta property="og:type" content="website" />\n<script type="application/ld+json">${safeJsonLd(jsonLd)}</script>\n</head>\n<body>\n<a class="skip-link" href="#main-content">Skip to main content</a>\n<header role="banner">\n<a class="brand" href="/">${esc(site.name)}</a>\n<nav aria-label="${esc(nav?.args[0] || 'Primary navigation')}"><ul>${navLinks}</ul></nav>\n</header>\n<main id="main-content" tabindex="-1">${mainInner}</main>\n<footer role="contentinfo">\n<p>${esc(footer?.args[0] || site.name)}</p>\n<nav aria-label="Footer navigation"><ul>${footerLinks}</ul></nav>\n</footer>\n</body>\n</html>`;
  return { path, title, html, headers: { ...SECURITY_HEADERS }, jsonLd, cosmBytes: Buffer.byteLength(route.rawLines.join('\n'), 'utf8'), htmlBytes: Buffer.byteLength(html, 'utf8'), compileMs: performance.now() - t0 };
}

export function compileSite(wire = COSM_SITE_MANIFEST) {
  const t0 = performance.now();
  const parsed = parseCosmSite(wire);
  const routes = parsed.routes.map((r) => compileRoute(r, parsed.site, parsed.nav, parsed.footer));
  const totalCosmBytes = Buffer.byteLength(wire, 'utf8');
  const totalHtmlBytes = routes.reduce((sum, r) => sum + r.htmlBytes, 0);
  return { site: parsed.site, routes, metrics: { routeCount: routes.length, totalCompileMs: performance.now() - t0, totalCosmBytes, totalHtmlBytes, cosmToHtmlRatio: totalCosmBytes / totalHtmlBytes, htmlToCosmExpansion: totalHtmlBytes / totalCosmBytes } };
}

export function auditHtml(html) {
  const issues = [];
  const hasHtmlLang = /<html\b[^>]*\blang="en"[^>]*>/i.test(html);
  if (!hasHtmlLang) issues.push('Missing <html lang="en">');
  if ((html.match(/<main\b/gi) || []).length !== 1) issues.push('Expected 1 <main>');
  if (!/<header\b[^>]*\brole="banner"/i.test(html)) issues.push('Missing banner landmark');
  if (!/<footer\b[^>]*\brole="contentinfo"/i.test(html)) issues.push('Missing contentinfo landmark');
  let missingLabels = 0;
  for (const m of html.matchAll(/<nav\b([^>]*)>/gi)) if (!/\baria-label(?:ledby)?="[^"]+"/i.test(m[1])) { missingLabels++; issues.push('Missing aria-label on <nav>'); }
  const headings = [...html.matchAll(/<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1>/gi)].map((m) => ({ level: Number(m[1]), text: m[2].replace(/<[^>]+>/g, '').trim() }));
  const h1Count = headings.filter((h) => h.level === 1).length;
  let validHeadingHierarchy = h1Count === 1 && headings.length > 0 && headings[0].level === 1;
  for (let i = 1; i < headings.length; i++) if (headings[i].level > headings[i - 1].level + 1) { validHeadingHierarchy = false; issues.push('Skipped heading level'); }
  let missingAlt = 0;
  for (const m of html.matchAll(/<img\b([^>]*)>/gi)) { const a = m[1].match(/\balt="([^"]*)"/i); if (!a || !a[1].trim()) { missingAlt++; issues.push('Missing alt'); } }
  const labelForSet = new Set([...html.matchAll(/<label\b[^>]*\bfor="([^"]+)"/gi)].map((m) => m[1]));
  for (const m of html.matchAll(/<(input|select|textarea)\b([^>]*)>/gi)) { const idM = m[2].match(/\bid="([^"]+)"/i); if (!(idM && labelForSet.has(idM[1])) && !/\baria-label(?:ledby)?="[^"]+"/i.test(m[2])) { missingLabels++; issues.push('Control missing label'); } }
  const ldMatch = html.match(/<script\s+type="application\/ld\+json">([\s\S]*?)<\/script>/i);
  let validJsonLd = false;
  if (ldMatch) { try { const p = JSON.parse(ldMatch[1]); validJsonLd = p['@context'] === 'https://schema.org' && Boolean(p['@type']); } catch {} }
  if (!validJsonLd) issues.push('Missing or invalid JSON-LD');
  return { ok: issues.length === 0, hasHtmlLang, h1Count, headingCount: headings.length, validHeadingHierarchy, missingAlt, missingLabels, validJsonLd, issues };
}
