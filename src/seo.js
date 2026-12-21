// cosmic/seo — First-class SEO & Accessibility compiler for cosmic canvas/3D apps.
// Zero dependencies. Emits semantic zero-JS SSR HTML, Schema.org JSON-LD,
// OpenGraph/Twitter meta tags, sitemap.xml, Google Merchant feed.xml, and a 0-100 auditor.

export function escHtml(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function compileJsonLd(meta = {}) {
  const origin = (meta.origin || '').replace(/\/+$/, '');
  const graph = [];

  if (meta.org) {
    graph.push({
      '@type': 'Organization',
      '@id': `${origin}/#org`,
      name: meta.org.name,
      url: meta.org.url || origin,
      ...(meta.org.logo ? { logo: meta.org.logo } : {}),
    });
  }

  if (meta.site) {
    graph.push({
      '@type': 'WebSite',
      '@id': `${origin}/#website`,
      name: meta.site.name,
      url: meta.site.url || origin,
      ...(meta.org ? { publisher: { '@id': `${origin}/#org` } } : {}),
      ...(meta.site.searchTarget ? {
        potentialAction: {
          '@type': 'SearchAction',
          target: meta.site.searchTarget,
          'query-input': 'required name=search_term_string',
        },
      } : {}),
    });
  }

  if (Array.isArray(meta.breadcrumbs) && meta.breadcrumbs.length) {
    graph.push({
      '@type': 'BreadcrumbList',
      itemListElement: meta.breadcrumbs.map((b, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        name: b.name,
        item: b.url,
      })),
    });
  }

  if (meta.product) {
    const p = meta.product;
    graph.push({
      '@type': 'Product',
      '@id': `${p.url || meta.canonical}#product`,
      name: p.name,
      sku: p.sku,
      ...(p.gtin13 ? { gtin13: p.gtin13 } : {}),
      description: p.description,
      ...(p.category ? { category: p.category } : {}),
      ...(p.image ? { image: Array.isArray(p.image) ? p.image : [p.image] } : {}),
      ...(p.brand ? { brand: { '@type': 'Brand', name: p.brand } } : {}),
      offers: {
        '@type': 'Offer',
        url: p.url || meta.canonical,
        priceCurrency: p.currency || 'USD',
        price: Number(p.price).toFixed(2),
        priceValidUntil: p.priceValidUntil || '2027-12-31',
        availability: `https://schema.org/${p.availability || 'InStock'}`,
        itemCondition: 'https://schema.org/NewCondition',
        ...(p.freeShipping !== false ? {
          shippingDetails: {
            '@type': 'OfferShippingDetails',
            shippingRate: { '@type': 'MonetaryAmount', value: '0.00', currency: p.currency || 'USD' },
            shippingDestination: { '@type': 'DefinedRegion', addressCountry: 'US' },
          },
        } : {}),
        ...(p.returnDays ? {
          hasMerchantReturnPolicy: {
            '@type': 'MerchantReturnPolicy',
            applicableCountry: 'US',
            returnPolicyCategory: 'https://schema.org/MerchantReturnFiniteReturnWindow',
            merchantReturnDays: p.returnDays,
            returnMethod: 'https://schema.org/ReturnByMail',
            returnFees: 'https://schema.org/FreeReturn',
          },
        } : {}),
      },
      ...(p.rating ? {
        aggregateRating: {
          '@type': 'AggregateRating',
          ratingValue: p.rating.value,
          reviewCount: p.rating.count,
          bestRating: 5,
          worstRating: 1,
        },
      } : {}),
      ...(Array.isArray(p.reviews) && p.reviews.length ? {
        review: p.reviews.map(r => ({
          '@type': 'Review',
          author: { '@type': 'Person', name: r.author },
          datePublished: r.date || new Date().toISOString().slice(0, 10),
          reviewBody: r.body,
          reviewRating: { '@type': 'Rating', ratingValue: r.rating || 5, bestRating: 5, worstRating: 1 },
        })),
      } : {}),
    });
  }

  if (Array.isArray(meta.faqs) && meta.faqs.length) {
    graph.push({
      '@type': 'FAQPage',
      mainEntity: meta.faqs.map(f => ({
        '@type': 'Question',
        name: f.q,
        acceptedAnswer: { '@type': 'Answer', text: f.a },
      })),
    });
  }

  if (Array.isArray(meta.itemList) && meta.itemList.length) {
    graph.push({
      '@type': 'ItemList',
      name: meta.itemListName || meta.title || 'Items',
      numberOfItems: meta.itemList.length,
      itemListElement: meta.itemList.map((it, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        name: it.name,
        url: it.url,
      })),
    });
  }

  return { '@context': 'https://schema.org', '@graph': graph };
}

export function compileMetaTags(meta = {}) {
  const title = escHtml(meta.title || 'cosmic');
  const desc = escHtml(meta.description || '');
  const canonical = escHtml(meta.canonical || '');
  const ogImage = escHtml(meta.ogImage || '');
  const ogType = escHtml(meta.product ? 'product' : (meta.ogType || 'website'));
  const jsonLd = compileJsonLd(meta);

  const lines = [
    `<title>${title}</title>`,
    desc ? `<meta name="description" content="${desc}">` : '',
    `<meta name="robots" content="${escHtml(meta.robots || 'index,follow,max-image-preview:large,max-snippet:-1')}">`,
    canonical ? `<link rel="canonical" href="${canonical}">` : '',
    meta.feedUrl ? `<link rel="alternate" type="application/rss+xml" title="${title} Feed" href="${escHtml(meta.feedUrl)}">` : '',
    `<meta property="og:type" content="${ogType}">`,
    `<meta property="og:title" content="${title}">`,
    desc ? `<meta property="og:description" content="${desc}">` : '',
    canonical ? `<meta property="og:url" content="${canonical}">` : '',
    ogImage ? `<meta property="og:image" content="${ogImage}">` : '',
    ogImage ? `<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">` : '',
    meta.product ? `<meta property="product:price:amount" content="${Number(meta.product.price).toFixed(2)}"><meta property="product:price:currency" content="${escHtml(meta.product.currency || 'USD')}"><meta property="product:availability" content="in stock">` : '',
    `<meta name="twitter:card" content="${ogImage ? 'summary_large_image' : 'summary'}">`,
    `<meta name="twitter:title" content="${title}">`,
    desc ? `<meta name="twitter:description" content="${desc}">` : '',
    ogImage ? `<meta name="twitter:image" content="${ogImage}">` : '',
    jsonLd['@graph'].length ? `<script type="application/ld+json">${JSON.stringify(jsonLd)}</script>` : '',
  ];
  return lines.filter(Boolean).join('\n');
}

// Compile any cosmic declarative spec tree into semantic, zero-JS accessible HTML
export function compileSSRHtml(node, opts = {}) {
  let headingUsed = false;
  function walk(n) {
    if (!n || typeof n !== 'object') return '';
    switch (n.type) {
      case 'col':
      case 'row': {
        const inner = (n.children || []).map(walk).join('');
        return n.card ? `<section class="c-ssr-card">${inner}</section>` : `<div class="c-ssr-${n.type}">${inner}</div>`;
      }
      case 'heading': {
        const tag = !headingUsed ? (headingUsed = true, 'h1') : 'h2';
        return `<${tag}>${escHtml(n.text)}</${tag}>`;
      }
      case 'text':
        return `<p>${escHtml(n.text)}</p>`;
      case 'metric':
        return `<div class="c-ssr-metric"><span>${escHtml(n.label)}</span><strong>${escHtml(n.value)}${n.unit ? escHtml(n.unit) : ''}</strong></div>`;
      case 'kv':
        return `<dl>${(n.items || []).map(it => `<dt>${escHtml(it.k)}</dt><dd>${escHtml(it.v)}</dd>`).join('')}</dl>`;
      case 'table':
        return `<table><thead><tr>${(n.columns || []).map(c => `<th>${escHtml(c)}</th>`).join('')}</tr></thead><tbody>${(n.rows || []).map(r => `<tr>${r.map(v => `<td>${escHtml(v)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
      case 'button':
        return n.href
          ? `<a href="${escHtml(n.href)}" role="button">${escHtml(n.label)}</a>`
          : `<button type="button">${escHtml(n.label)}</button>`;
      case 'code':
        return `<pre><code>${escHtml(n.code)}</code></pre>`;
      case 'tabs':
        return `<div role="tablist">${(n.tabs || []).map(t => `<section aria-label="${escHtml(t.label)}"><h3>${escHtml(t.label)}</h3>${walk(t.child)}</section>`).join('')}</div>`;
      default:
        return n.label ? `<p>${escHtml(n.label)}</p>` : '';
    }
  }
  const body = walk(node);
  const skip = opts.skipLink !== false ? `<a class="c-skip" href="#c-main">Skip to main content</a>` : '';
  return `${skip}<main id="c-main">${body}</main>`;
}

export function compileSitemap(urls = [], lastmod = new Date().toISOString().slice(0, 10)) {
  const rows = urls.map(u => {
    const loc = typeof u === 'string' ? u : u.loc;
    const lm = (typeof u === 'object' && u.lastmod) || lastmod;
    const pr = (typeof u === 'object' && u.priority) || '0.8';
    return `  <url><loc>${escHtml(loc)}</loc><lastmod>${escHtml(lm)}</lastmod><priority>${escHtml(pr)}</priority></url>`;
  }).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${rows}\n</urlset>`;
}

export function compileMerchantFeed(channel = {}, products = []) {
  const items = products.map(p => `  <item>
    <g:id>${escHtml(p.sku)}</g:id>
    <g:title>${escHtml(p.name)}</g:title>
    <g:description>${escHtml(p.description || p.short || '')}</g:description>
    <g:link>${escHtml(p.url)}</g:link>
    <g:image_link>${escHtml(p.image)}</g:image_link>
    <g:availability>${escHtml(p.availability || 'in_stock')}</g:availability>
    <g:price>${Number(p.price).toFixed(2)} ${escHtml(p.currency || 'USD')}</g:price>
    <g:brand>${escHtml(p.brand || channel.title || 'cosmic')}</g:brand>
    ${p.gtin13 ? `<g:gtin>${escHtml(p.gtin13)}</g:gtin>` : ''}
    <g:condition>new</g:condition>
  </item>`).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">\n<channel>\n  <title>${escHtml(channel.title || 'cosmic Store')}</title>\n  <link>${escHtml(channel.link || '')}</link>\n  <description>${escHtml(channel.description || '')}</description>\n${items}\n</channel>\n</rss>`;
}

export function auditSEO(html = '') {
  const checks = [
    ['title', 15, /<title>[^<]+<\/title>/i.test(html)],
    ['meta_description', 15, /<meta\s+name="description"\s+content="[^"]+"/i.test(html)],
    ['canonical', 15, /<link\s+rel="canonical"\s+href="https?:\/\/[^"]+"/i.test(html)],
    ['json_ld', 20, /<script\s+type="application\/ld\+json">[\s\S]+?<\/script>/i.test(html)],
    ['semantic_main_h1', 20, /<main[\s>]/i.test(html) && /<h1[\s>]/i.test(html)],
    ['open_graph', 15, /property="og:title"/i.test(html) && /property="og:image"/i.test(html)],
  ];
  let score = 0;
  const details = checks.map(([name, pts, pass]) => {
    if (pass) score += pts;
    return { name, pts: pass ? pts : 0, max: pts, pass };
  });
  return { score, max: 100, details };
}
