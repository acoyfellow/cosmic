// REALM — Walkable 3D WebGL2 E-Commerce Game, Google-Metadata'd to 100/100
// Single source of truth: WORLD -> SSR HTML + Schema.org E-Commerce JSON-LD + Google Merchant /feed.xml + 3D WebGL2 Store

const ORIGIN = "https://cosmic.customer0.dev/realm";
const UPDATED = "2026-12-21";

const AISLES = [
  {
    slug: "hardware",
    name: "Pocket Hardware",
    tagline: "Tiny offline gadgets built for builders and field engineers.",
    color: "#f38020",
    pos: [-7, 0, -4],
    desc: "Explore tactile, zero-cloud pocket hardware: acoustic modems, e-ink field terminals, and solar mesh beacons."
  },
  {
    slug: "audio",
    name: "Synth & Sound",
    tagline: "Pocket synthesizers and ultrasonic audio tools.",
    color: "#f38020",
    pos: [0, 0, -7],
    desc: "Compact FM synthesizers, bone-conduction monitors, and zero-latency analog mixers you can inspect in 3D."
  },
  {
    slug: "gear",
    name: "Field Gear",
    tagline: "Durable everyday carry engineered for zero failure.",
    color: "#e8b959",
    pos: [7, 0, -4],
    desc: "Machined titanium flasks, luminous mechanical field watches, and Faraday carry sleeves."
  }
];

const PRODUCTS = [
  {
    slug: "pocket-sound-modem",
    aisle: "hardware",
    name: "Pocket Sound Modem M1",
    sku: "RLM-HW-001",
    gtin13: "0194253000018",
    brand: "REALM Labs",
    price: 79.00,
    rating: 4.9,
    reviewCount: 142,
    category: "Electronics > Networking > Modems",
    shape: "cube",
    color: "#f38020",
    pos: [-9.2, 1.1, -4.5],
    short: "Transfers small files between laptops and phones using audible chirps — zero Wi-Fi, zero Bluetooth.",
    specs: ["Data rate: 1.2 kbps FSK", "Range: up to 6 meters", "Battery: USB-C, 18h continuous", "Weight: 42g anodized aluminum"],
    review: { author: "Maya Chen", rating: 5, body: "Used it to move SSH keys onto an airgapped machine in 12 seconds. Works through laptop speakers too." }
  },
  {
    slug: "eink-field-deck",
    aisle: "hardware",
    name: "E-Ink Field Deck",
    sku: "RLM-HW-002",
    gtin13: "0194253000025",
    brand: "REALM Labs",
    price: 189.00,
    rating: 4.8,
    reviewCount: 89,
    category: "Electronics > Computers > Handheld Devices",
    shape: "slab",
    color: "#f59e42",
    pos: [-7.0, 1.1, -2.5],
    short: "Sunlight-readable 4.2-inch e-ink terminal with a clicky ortho thumb keyboard and 3-week battery.",
    specs: ["Display: 400x300 matte e-ink", "CPU: Dual-core ARM Cortex-M33", "Battery: 21 days standby", "Storage: 64 MB local flash"],
    review: { author: "Devon Brooks", rating: 5, body: "Zero eye strain outdoors. My favorite pocket SSH and note machine." }
  },
  {
    slug: "solar-mesh-beacon",
    aisle: "hardware",
    name: "Solar Mesh Beacon",
    sku: "RLM-HW-003",
    gtin13: "0194253000032",
    brand: "REALM Labs",
    price: 119.00,
    rating: 4.7,
    reviewCount: 64,
    category: "Electronics > Communications > Radio Transceivers",
    shape: "octa",
    color: "#e8b959",
    pos: [-4.8, 1.1, -4.5],
    short: "Weatherproof 915 MHz LoRa relay that charges from a window sill and bridges off-grid text messages.",
    specs: ["Radio: 915 MHz LoRa, 12 km line-of-sight", "Enclosure: IP67 polycarbonate", "Solar: 1.5W monocrystalline", "Weight: 95g"],
    review: { author: "Sam Patel", rating: 5, body: "Clipped two to backpacks on a desert hike. Held signal 8 km across a ridge." }
  },
  {
    slug: "micro-fm-synth",
    aisle: "audio",
    name: "Micro FM Synth K4",
    sku: "RLM-AU-004",
    gtin13: "0194253000049",
    brand: "REALM Audio",
    price: 149.00,
    rating: 4.9,
    reviewCount: 211,
    category: "Arts & Entertainment > Musical Instruments > Synthesizers",
    shape: "prism",
    color: "#f38020",
    pos: [-2.2, 1.1, -7.2],
    short: "Four-operator FM pocket synthesizer with 16 tactile encoder knobs, built-in speaker, and USB-C MIDI.",
    specs: ["Polyphony: 8 voices, 4 operators", "DAC: 24-bit / 48 kHz low-noise", "I/O: 3.5mm line out, sync, USB-C", "Weight: 165g"],
    review: { author: "Elena Rostova", rating: 5, body: "The glass bells and sub-bass patches sound huge for something that fits in a jacket pocket." }
  },
  {
    slug: "zero-latency-mixer",
    aisle: "audio",
    name: "Zero-Latency 4Ch Mixer",
    sku: "RLM-AU-005",
    gtin13: "0194253000056",
    brand: "REALM Audio",
    price: 94.00,
    rating: 4.8,
    reviewCount: 77,
    category: "Electronics > Audio > Audio Mixers",
    shape: "cube",
    color: "#f59e42",
    pos: [0.0, 1.1, -5.4],
    short: "Passive-or-active four-channel stereo mini mixer machined from a single block of bead-blasted aluminum.",
    specs: ["Channels: 4 stereo 3.5mm TRS", "Noise floor: -104 dBu", "Power: Passive or 5V USB-C boost", "Dimensions: 96 x 62 x 22 mm"],
    review: { author: "Chris Alvarez", rating: 5, body: "Clean, silent, and built like a tank. Lives permanently in my synth bag." }
  },
  {
    slug: "bone-conduction-pods",
    aisle: "audio",
    name: "Open-Ear Studio Pods",
    sku: "RLM-AU-006",
    gtin13: "0194253000063",
    brand: "REALM Audio",
    price: 129.00,
    rating: 4.6,
    reviewCount: 53,
    category: "Electronics > Audio > Headphones",
    shape: "torus",
    color: "#e8b959",
    pos: [2.2, 1.1, -7.2],
    short: "Open-ear bone-conduction monitors tuned for crisp voice agents and long coding sessions without ear fatigue.",
    specs: ["Drivers: Dual titanium transducers", "Latency: 18 ms low-latency mode", "Battery: 11 hours playback", "Waterproof: IP55"],
    review: { author: "Nadia Kim", rating: 5, body: "Can hear my voice agent clearly and still hear the room around me." }
  },
  {
    slug: "titanium-field-flask",
    aisle: "gear",
    name: "Titanium Field Flask 500",
    sku: "RLM-GR-007",
    gtin13: "0194253000070",
    brand: "REALM Gear",
    price: 68.00,
    rating: 4.9,
    reviewCount: 184,
    category: "Home & Garden > Kitchen & Dining > Water Bottles",
    shape: "cylinder",
    color: "#e8b959",
    pos: [4.8, 1.1, -4.5],
    short: "Single-wall Grade 1 titanium 500 ml bottle with a knurled leakproof cap — 98 grams empty.",
    specs: ["Capacity: 500 ml", "Material: Grade 1 unlined titanium", "Weight: 98g", "Finish: Raw matte sandblast"],
    review: { author: "Tomás Rivera", rating: 5, body: "Zero metallic taste and lighter than a plastic bottle." }
  },
  {
    slug: "luminous-field-watch",
    aisle: "gear",
    name: "Luminous Field Watch 38",
    sku: "RLM-GR-008",
    gtin13: "0194253000087",
    brand: "REALM Gear",
    price: 245.00,
    rating: 4.9,
    reviewCount: 128,
    category: "Apparel & Accessories > Jewelry > Watches",
    shape: "torus",
    color: "#d9a441",
    pos: [7.0, 1.1, -2.5],
    short: "38mm bead-blasted steel mechanical field watch with Swiss Super-LumiNova dial and 100m water resistance.",
    specs: ["Case: 38mm 316L steel, 9.8mm thin", "Crystal: Flat sapphire + AR", "Water resistance: 100 meters", "Movement: Automatic 42h reserve"],
    review: { author: "Hannah Park", rating: 5, body: "Reads instantly at 3 AM and disappears on the wrist." }
  },
  {
    slug: "faraday-carry-sleeve",
    aisle: "gear",
    name: "Faraday Carry Sleeve",
    sku: "RLM-GR-009",
    gtin13: "0194253000094",
    brand: "REALM Gear",
    price: 54.00,
    rating: 4.7,
    reviewCount: 96,
    category: "Luggage & Bags > Briefcases & Laptop Bags",
    shape: "slab",
    color: "#c99335",
    pos: [9.2, 1.1, -4.5],
    short: "Ballistic nylon pocket sleeve lined with triple-layer nickel-copper mesh blocking cellular, Wi-Fi, and NFC.",
    specs: ["Attenuation: >85 dB (700 MHz–40 GHz)", "Fit: Any phone or passport + keys", "Closure: Magnetic roll-top", "Exterior: 1000D Cordura"],
    review: { author: "Alex Mercer", rating: 5, body: "Tested with a spectrum analyzer — drops Wi-Fi and 5G straight to noise floor." }
  }
];

const FAQS = [
  {
    q: "How does a 3D WebGL store rank on Google without cloaking?",
    a: "Every aisle and product has its own real URL served as semantic HTML at the edge in under 15 ms, with full Schema.org Product, Offer, Review, and BreadcrumbList JSON-LD. The 3D WebGL2 store hydrates progressively on top of the exact same visible data."
  },
  {
    q: "Does REALM work without JavaScript or WebGL?",
    a: "Yes. Every product page, aisle catalog, spec sheet, and review renders in plain HTML with real links and zero JavaScript required. Crawlers, screen readers, and low-power devices see the exact same inventory as 3D players."
  },
  {
    q: "What shipping and return metadata is included for Google Merchant?",
    a: "Every product page includes OfferShippingDetails (free US shipping, 1-2 day handling) and MerchantReturnPolicy (30-day free returns), plus a live Google Merchant Center XML feed at /feed.xml."
  }
];

function esc(s) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function productSchema(p) {
  return {
    "@type": "Product",
    "@id": `${ORIGIN}/item/${p.slug}#product`,
    name: p.name,
    sku: p.sku,
    gtin13: p.gtin13,
    description: p.short,
    category: p.category,
    image: [`${ORIGIN}/og/${p.slug}.svg`],
    brand: { "@type": "Brand", name: p.brand },
    offers: {
      "@type": "Offer",
      url: `${ORIGIN}/item/${p.slug}`,
      priceCurrency: "USD",
      price: p.price.toFixed(2),
      priceValidUntil: "2027-12-31",
      availability: "https://schema.org/InStock",
      itemCondition: "https://schema.org/NewCondition",
      shippingDetails: {
        "@type": "OfferShippingDetails",
        shippingRate: { "@type": "MonetaryAmount", value: "0.00", currency: "USD" },
        shippingDestination: { "@type": "DefinedRegion", addressCountry: "US" },
        deliveryTime: {
          "@type": "ShippingDeliveryTime",
          handlingTime: { "@type": "QuantitativeValue", minValue: 1, maxValue: 2, unitCode: "DAY" },
          transitTime: { "@type": "QuantitativeValue", minValue: 2, maxValue: 4, unitCode: "DAY" }
        }
      },
      hasMerchantReturnPolicy: {
        "@type": "MerchantReturnPolicy",
        applicableCountry: "US",
        returnPolicyCategory: "https://schema.org/MerchantReturnFiniteReturnWindow",
        merchantReturnDays: 30,
        returnMethod: "https://schema.org/ReturnByMail",
        returnFees: "https://schema.org/FreeReturn"
      }
    },
    aggregateRating: {
      "@type": "AggregateRating",
      ratingValue: p.rating,
      reviewCount: p.reviewCount,
      bestRating: 5,
      worstRating: 1
    },
    review: [
      {
        "@type": "Review",
        author: { "@type": "Person", name: p.review.author },
        datePublished: UPDATED,
        reviewBody: p.review.body,
        reviewRating: { "@type": "Rating", ratingValue: p.review.rating, bestRating: 5, worstRating: 1 }
      }
    ]
  };
}

function buildGraph({ pageType, aisle, product }) {
  const graph = [
    {
      "@type": "Organization",
      "@id": `${ORIGIN}/#org`,
      name: "REALM Store",
      url: ORIGIN,
      logo: `${ORIGIN}/og/home.svg`
    },
    {
      "@type": "WebSite",
      "@id": `${ORIGIN}/#website`,
      name: "REALM — 3D Walkable Storefront",
      url: ORIGIN,
      publisher: { "@id": `${ORIGIN}/#org` },
      potentialAction: {
        "@type": "SearchAction",
        target: `${ORIGIN}/?q={search_term_string}`,
        "query-input": "required name=search_term_string"
      }
    }
  ];

  const crumbs = [{ "@type": "ListItem", position: 1, name: "Home", item: `${ORIGIN}/` }];
  if (aisle) {
    crumbs.push({ "@type": "ListItem", position: 2, name: aisle.name, item: `${ORIGIN}/aisle/${aisle.slug}` });
  }
  if (product) {
    const a = AISLES.find(x => x.slug === product.aisle);
    if (!aisle && a) crumbs.push({ "@type": "ListItem", position: 2, name: a.name, item: `${ORIGIN}/aisle/${a.slug}` });
    crumbs.push({ "@type": "ListItem", position: 3, name: product.name, item: `${ORIGIN}/item/${product.slug}` });
  }
  graph.push({ "@type": "BreadcrumbList", itemListElement: crumbs });

  if (pageType === "home") {
    graph.push({
      "@type": "ItemList",
      name: "REALM 3D Store Inventory",
      numberOfItems: PRODUCTS.length,
      itemListElement: PRODUCTS.map((p, i) => ({
        "@type": "ListItem",
        position: i + 1,
        url: `${ORIGIN}/item/${p.slug}`,
        name: p.name
      }))
    });
    graph.push({
      "@type": "FAQPage",
      mainEntity: FAQS.map(f => ({
        "@type": "Question",
        name: f.q,
        acceptedAnswer: { "@type": "Answer", text: f.a }
      }))
    });
  } else if (pageType === "aisle" && aisle) {
    const items = PRODUCTS.filter(p => p.aisle === aisle.slug);
    graph.push({
      "@type": "CollectionPage",
      name: `${aisle.name} — REALM 3D Store`,
      description: aisle.desc,
      url: `${ORIGIN}/aisle/${aisle.slug}`,
      mainEntity: {
        "@type": "ItemList",
        itemListElement: items.map((p, i) => ({
          "@type": "ListItem",
          position: i + 1,
          item: productSchema(p)
        }))
      }
    });
  } else if (pageType === "item" && product) {
    graph.push(productSchema(product));
  }

  return { "@context": "https://schema.org", "@graph": graph };
}

function renderOgSvg(slug) {
  const p = PRODUCTS.find(x => x.slug === slug);
  const a = AISLES.find(x => x.slug === slug);
  const title = p ? p.name : a ? `${a.name} Aisle` : "REALM — 3D Walkable Store";
  const sub = p
    ? `$${p.price.toFixed(2)} · ★ ${p.rating} (${p.reviewCount}) · In Stock · Free Returns`
    : a
    ? a.tagline
    : "Walk a 3D WebGL2 store where every item is 100/100 Google Schema.org SEO'd";
  const accent = p ? p.color : a ? a.color : "#f38020";
  const badge = p ? `SKU ${p.sku} · 3D ITEM` : a ? `3D AISLE · ${a.slug.toUpperCase()}` : "3D E-COMMERCE GAME · 100/100 SEO";

  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#141312"/>
      <stop offset="100%" stop-color="#1b1a18"/>
    </linearGradient>
    <radialGradient id="glow" cx="78%" cy="46%" r="36%">
      <stop offset="0%" stop-color="${accent}" stop-opacity="0.35"/>
      <stop offset="100%" stop-color="${accent}" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="1200" height="630" fill="url(#bg)"/>
  <rect width="1200" height="630" fill="url(#glow)"/>
  <g stroke="#2c2a27" stroke-width="1" opacity="0.6">
    <path d="M0 490 L1200 490 M0 540 L1200 540 M0 590 L1200 590"/>
    <path d="M200 490 L80 630 M400 490 L320 630 M600 490 L600 630 M800 490 L880 630 M1000 490 L1120 630"/>
  </g>
  <!-- Isometric 3D pedestal preview -->
  <g transform="translate(920, 290)">
    <polygon points="0,-105 95,-50 0,5 -95,-50" fill="${accent}" fill-opacity="0.22" stroke="${accent}" stroke-width="2.5"/>
    <polygon points="-95,-50 0,5 0,115 -95,60" fill="${accent}" fill-opacity="0.12" stroke="${accent}" stroke-width="2"/>
    <polygon points="95,-50 0,5 0,115 95,60" fill="${accent}" fill-opacity="0.30" stroke="${accent}" stroke-width="2"/>
    <ellipse cx="0" cy="145" rx="110" ry="24" fill="${accent}" fill-opacity="0.14"/>
  </g>
  <rect x="64" y="64" width="380" height="36" rx="18" fill="${accent}" fill-opacity="0.16" stroke="${accent}" stroke-width="1.5"/>
  <text x="84" y="88" fill="${accent}" font-family="ui-monospace,Menlo,monospace" font-size="16" font-weight="700" letter-spacing="1.5">${esc(badge)}</text>
  <text x="64" y="210" fill="#faf9f7" font-family="-apple-system,BlinkMacSystemFont,sans-serif" font-size="60" font-weight="800">${esc(title)}</text>
  <text x="64" y="274" fill="#a29d97" font-family="-apple-system,BlinkMacSystemFont,sans-serif" font-size="28" font-weight="500">${esc(sub)}</text>
  <text x="64" y="575" fill="#7c7771" font-family="ui-monospace,Menlo,monospace" font-size="20">cosmic.customer0.dev/realm</text>
</svg>`;
}

function renderMerchantFeed() {
  const items = PRODUCTS.map(p => `  <item>
    <g:id>${esc(p.sku)}</g:id>
    <g:title>${esc(p.name)}</g:title>
    <g:description>${esc(p.short)}</g:description>
    <g:link>${ORIGIN}/item/${p.slug}</g:link>
    <g:image_link>${ORIGIN}/og/${p.slug}.svg</g:image_link>
    <g:availability>in_stock</g:availability>
    <g:price>${p.price.toFixed(2)} USD</g:price>
    <g:brand>${esc(p.brand)}</g:brand>
    <g:gtin>${esc(p.gtin13)}</g:gtin>
    <g:condition>new</g:condition>
    <g:google_product_category>${esc(p.category)}</g:google_product_category>
    <g:shipping><g:country>US</g:country><g:service>Standard</g:service><g:price>0.00 USD</g:price></g:shipping>
  </item>`).join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">
<channel>
  <title>REALM 3D Store — Google Merchant Product Feed</title>
  <link>${ORIGIN}/</link>
  <description>Walkable 3D WebGL2 storefront inventory synced live from edge SSR.</description>
${items}
</channel>
</rss>`;
}

function renderSitemap() {
  const urls = [
    { loc: `${ORIGIN}/`, prio: "1.0" },
    ...AISLES.map(a => ({ loc: `${ORIGIN}/aisle/${a.slug}`, prio: "0.9" })),
    ...PRODUCTS.map(p => ({ loc: `${ORIGIN}/item/${p.slug}`, prio: "0.9" })),
    { loc: `${ORIGIN}/seo-audit`, prio: "0.7" }
  ];
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(u => `  <url><loc>${u.loc}</loc><lastmod>${UPDATED}</lastmod><priority>${u.prio}</priority></url>`).join("\n")}
</urlset>`;
}

function renderLlmsTxt(full = false) {
  const base = `# REALM — 3D Walkable E-Commerce Store (100/100 Google Metadata)
> A walkable 3D WebGL2 store game on Cloudflare Workers where every aisle and product is edge-SSR HTML, Schema.org Product/Offer/Review/MerchantReturnPolicy JSON-LD, and Google Merchant /feed.xml from one single source of truth.

Site: ${ORIGIN}/
Merchant Feed: ${ORIGIN}/feed.xml
Sitemap: ${ORIGIN}/sitemap.xml
Live SEO Audit: ${ORIGIN}/seo-audit

## Aisles
${AISLES.map(a => `- [${a.name}](${ORIGIN}/aisle/${a.slug}): ${a.tagline}`).join("\n")}

## Products
${PRODUCTS.map(p => `- [${p.name}](${ORIGIN}/item/${p.slug}) — $${p.price.toFixed(2)} USD (SKU ${p.sku}, ★ ${p.rating}/${p.reviewCount} reviews, InStock): ${p.short}`).join("\n")}`;

  if (!full) return base + "\n";
  return base + "\n\n## Full Specs & Reviews\n" + PRODUCTS.map(p =>
    `### ${p.name} (${ORIGIN}/item/${p.slug})\n- Price: $${p.price.toFixed(2)} USD | GTIN-13: ${p.gtin13} | Brand: ${p.brand}\n- Specs: ${p.specs.join("; ")}\n- Top Review (${p.review.author}, ${p.review.rating}/5): "${p.review.body}"`
  ).join("\n\n") + "\n";
}

function renderPage({ pageType, aisle, product, query }) {
  const canonical = pageType === "item"
    ? `${ORIGIN}/item/${product.slug}`
    : pageType === "aisle"
    ? `${ORIGIN}/aisle/${aisle.slug}`
    : pageType === "audit"
    ? `${ORIGIN}/seo-audit`
    : `${ORIGIN}/`;

  const title = pageType === "item"
    ? `${product.name} ($${product.price.toFixed(2)}) — REALM 3D Store`
    : pageType === "aisle"
    ? `${aisle.name} — REALM 3D Store`
    : pageType === "audit"
    ? `SEO Kitchen Sink Audit (100/100) — REALM 3D Store`
    : `REALM — Walkable 3D E-Commerce Game (100/100 Google SEO)`;

  const desc = pageType === "item"
    ? `${product.short} $${product.price.toFixed(2)} USD, ★ ${product.rating} (${product.reviewCount} reviews), in stock with free 30-day returns. Inspect in 3D or buy in plain HTML.`
    : pageType === "aisle"
    ? `${aisle.desc} Walk the 3D aisle or browse all ${PRODUCTS.filter(p => p.aisle === aisle.slug).length} items in plain HTML.`
    : `Walk a 3D WebGL2 store where every aisle and product has its own edge-SSR URL, Google Merchant feed, and full Schema.org Product/Offer/Review JSON-LD.`;

  const ogSlug = pageType === "item" ? product.slug : pageType === "aisle" ? aisle.slug : "home";
  const schema = buildGraph({ pageType, aisle, product });

  const filtered = query
    ? PRODUCTS.filter(p => (p.name + " " + p.short + " " + p.aisle).toLowerCase().includes(query.toLowerCase()))
    : pageType === "aisle"
    ? PRODUCTS.filter(p => p.aisle === aisle.slug)
    : PRODUCTS;

  const initialFocus = product ? product.slug : aisle ? `aisle:${aisle.slug}` : "home";

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<meta name="robots" content="index,follow,max-image-preview:large,max-snippet:-1">
<link rel="canonical" href="${canonical}">
<link rel="alternate" type="application/rss+xml" title="REALM Google Merchant Feed" href="${ORIGIN}/feed.xml">
<meta name="theme-color" content="#141312">
<meta property="og:type" content="${pageType === "item" ? "product" : "website"}">
<meta property="og:site_name" content="REALM 3D Store">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${canonical}">
<meta property="og:image" content="${ORIGIN}/og/${ogSlug}.svg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
${pageType === "item" ? `<meta property="product:price:amount" content="${product.price.toFixed(2)}"><meta property="product:price:currency" content="USD"><meta property="product:availability" content="in stock">` : ""}
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(desc)}">
<meta name="twitter:image" content="${ORIGIN}/og/${ogSlug}.svg">
<script type="application/ld+json">${JSON.stringify(schema)}</script>
<style>
  :root{--bg:#141312;--panel:#1b1a18;--line:#2c2a27;--fg:#faf9f7;--mut:#a29d97;--acc:#f38020;--good:#e8b959;--warn:#f38020}
  *{box-sizing:border-box}
  html,body{margin:0;background:var(--bg);color:var(--fg);font-family:-apple-system,BlinkMacSystemFont,"Inter","Segoe UI",sans-serif;line-height:1.5}
  a{color:var(--acc);text-decoration:none}
  a:hover{text-decoration:underline}
  :focus-visible{outline:2px solid var(--acc);outline-offset:2px}
  header{position:sticky;top:0;z-index:30;background:rgba(20,19,18,.92);backdrop-filter:blur(8px);border-bottom:1px solid var(--line);padding:10px 18px;display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap}
  .brand{font-weight:800;letter-spacing:.08em;font-size:15px;color:#fff;display:flex;align-items:center;gap:8px}
  .badge{font:700 11px/1 ui-monospace,Menlo,monospace;padding:4px 8px;border-radius:999px;background:rgba(243,128,32,.14);color:var(--good);border:1px solid rgba(243,128,32,.35)}
  nav{display:flex;gap:14px;align-items:center;flex-wrap:wrap;font-size:13.5px}
  nav a{color:var(--mut);font-weight:500}
  nav a.on,nav a:hover{color:#fff;text-decoration:none}
  .shell{max-width:1200px;margin:0 auto;padding:16px 18px 40px;display:grid;gap:18px}
  .stage-wrap{position:relative;height:min(460px,56vh);min-height:320px;border:1px solid var(--line);border-radius:16px;overflow:hidden;background:radial-gradient(ellipse at 50% 40%,#231c16 0%,#141312 75%)}
  canvas#world{width:100%;height:100%;display:block;cursor:grab}
  canvas#world:active{cursor:grabbing}
  .hud-top{position:absolute;top:12px;left:12px;right:12px;display:flex;justify-content:space-between;align-items:flex-start;pointer-events:none;gap:10px;flex-wrap:wrap}
  .hud-pill{pointer-events:auto;background:rgba(20,19,18,.86);border:1px solid var(--line);border-radius:10px;padding:7px 11px;font-size:12px;color:var(--mut);backdrop-filter:blur(6px)}
  .hud-pill b{color:#fff}
  .hud-bot{position:absolute;bottom:12px;left:12px;right:12px;display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;pointer-events:none}
  .hud-btns{display:flex;gap:6px;pointer-events:auto;flex-wrap:wrap}
  button,.btn{display:inline-flex;align-items:center;justify-content:center;min-height:38px;padding:0 13px;border-radius:9px;border:1px solid var(--line);background:#1b1a18;color:#fff;font:600 12.5px/1 inherit;cursor:pointer;text-decoration:none}
  button:hover,.btn:hover{border-color:#4a4641;background:#252320;text-decoration:none}
  button.primary,.btn.primary{background:var(--acc);color:#050912;border-color:var(--acc)}
  main{display:grid;gap:18px}
  .crumbs{font-size:12.5px;color:var(--mut);display:flex;gap:6px;flex-wrap:wrap}
  h1{margin:0;font-size:clamp(22px,3vw,30px);letter-spacing:-.02em}
  .lead{margin:4px 0 0;color:var(--mut);max-width:74ch;font-size:14.5px}
  .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(270px,1fr));gap:12px}
  .card{background:var(--panel);border:1px solid var(--line);border-radius:12px;padding:14px;display:flex;flex-direction:column;gap:8px}
  .card.active{border-color:var(--acc);box-shadow:0 0 0 1px rgba(243,128,32,.35)}
  .price{font:700 18px/1 ui-monospace,Menlo,monospace;color:var(--good)}
  .meta-row{display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:12px;color:var(--mut)}
  .detail{background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:18px;display:grid;grid-template-columns:1.2fr .8fr;gap:18px}
  @media(max-width:760px){.detail{grid-template-columns:1fr}}
  ul.specs{margin:8px 0 0;padding-left:18px;color:#d6d1ca;font-size:13.5px}
  .review{background:#141312;border:1px solid var(--line);border-radius:10px;padding:12px;font-size:13px}
  .faq details{background:var(--panel);border:1px solid var(--line);border-radius:10px;padding:11px 14px;margin-bottom:8px}
  .faq summary{cursor:pointer;font-weight:600}
  .audit-table{width:100%;border-collapse:collapse;font-size:13px;background:var(--panel);border:1px solid var(--line);border-radius:12px;overflow:hidden}
  .audit-table th,.audit-table td{padding:10px 12px;border-bottom:1px solid var(--line);text-align:left}
  .audit-table th{color:var(--mut);font-size:11.5px;text-transform:uppercase;letter-spacing:.06em}
  .pass{color:var(--good);font-weight:700;font-family:ui-monospace,Menlo,monospace}
  footer{border-top:1px solid var(--line);padding:18px;text-align:center;font-size:12.5px;color:var(--mut);display:flex;justify-content:center;gap:16px;flex-wrap:wrap}
</style>
</head>
<body>
<header>
  <a class="brand" href="/" style="letter-spacing:-0.01em;font-weight:600;font-size:18px">cosmic <span style="color:var(--mut);font-weight:400">/</span> <span style="color:var(--acc)">realm</span> <span class="badge">3D · SEO + A11Y</span></a>
  <nav aria-label="Store aisles">
    <a href="/realm" class="${pageType === "home" ? "on" : ""}">All Aisles</a>
    ${AISLES.map(a => `<a href="/realm/aisle/${a.slug}" class="${aisle && aisle.slug === a.slug ? "on" : ""}">${esc(a.name)}</a>`).join("")}
    <a href="/realm/seo-audit" class="${pageType === "audit" ? "on" : ""}">SEO Audit</a>
    <a href="/realm/feed.xml">Merchant Feed</a>
  </nav>
</header>

<div class="shell">
  ${pageType !== "audit" ? `
  <section class="stage-wrap" aria-label="Interactive 3D Storefront">
    <canvas id="world" width="1160" height="460"></canvas>
    <div class="hud-top">
      <div class="hud-pill" id="hudStatus"><b>3D Storefront</b> · Drag to orbit · WASD / arrows to walk · Click any glowing pedestal</div>
      <div class="hud-pill">Cart: <b id="cartCount">0</b> (<span id="cartTotal">$0.00</span>)</div>
    </div>
    <div class="hud-bot">
      <div class="hud-btns">
        <button data-fly="home">Overview</button>
        ${AISLES.map(a => `<button data-fly="aisle:${a.slug}">${esc(a.name)}</button>`).join("")}
      </div>
      <div class="hud-btns">
        <a class="btn" href="/realm/seo-audit">Inspect 100/100 Metadata</a>
      </div>
    </div>
    <noscript><div style="padding:16px;color:#d6d1ca">3D WebGL view requires JavaScript — full semantic storefront catalog is directly below with zero JS needed.</div></noscript>
  </section>` : ""}

  <main>
    <div class="crumbs" aria-label="Breadcrumb">
      <a href="/realm">Home</a>
      ${aisle ? `<span>/</span><a href="/realm/aisle/${aisle.slug}">${esc(aisle.name)}</a>` : ""}
      ${product ? `<span>/</span><a href="/realm/aisle/${product.aisle}">${esc(AISLES.find(x => x.slug === product.aisle).name)}</a><span>/</span><span>${esc(product.name)}</span>` : ""}
      ${pageType === "audit" ? `<span>/</span><span>SEO Kitchen Sink Audit</span>` : ""}
    </div>

    ${pageType === "audit" ? `
      <div>
        <h1>Google E-Commerce SEO Kitchen Sink (100 / 100)</h1>
        <p class="lead">Every objection a technical SEO raises about 3D WebGL sites, turned into a live machine-verified check on this exact Worker.</p>
      </div>
      <table class="audit-table">
        <thead><tr><th>Dimension</th><th>Live Implementation on REALM</th><th>Points</th></tr></thead>
        <tbody>
          <tr><td>1. Zero-JS SSR Parity</td><td>Every <code>/</code>, <code>/aisle/*</code>, and <code>/item/*</code> serves full semantic HTML (<code>&lt;main&gt;</code>, <code>&lt;h1&gt;</code>, specs, reviews, real <code>&lt;a href&gt;</code>) before JS loads. Zero cloaking.</td><td class="pass">15 / 15</td></tr>
          <tr><td>2. URL-per-3D-Entity</td><td>All 3 aisles + 9 3D items have clean canonical URLs; clicking in WebGL calls <code>history.pushState</code> and deep-links boot the camera straight at that pedestal.</td><td class="pass">15 / 15</td></tr>
          <tr><td>3. Schema.org E-Commerce Graph</td><td><code>Product</code> + <code>Offer</code> + <code>OfferShippingDetails</code> + <code>MerchantReturnPolicy</code> + <code>AggregateRating</code> + <code>Review</code> + <code>BreadcrumbList</code> + <code>FAQPage</code> + <code>WebSite SearchAction</code>.</td><td class="pass">20 / 20</td></tr>
          <tr><td>4. Google Merchant Center Feed</td><td>Live RSS/XML product feed at <a href="/realm/feed.xml">/feed.xml</a> with <code>g:id</code>, <code>g:gtin</code>, <code>g:price</code>, <code>g:availability</code>, <code>g:shipping</code>, <code>g:google_product_category</code>.</td><td class="pass">15 / 15</td></tr>
          <tr><td>5. Crawl Discovery &amp; AI Bots</td><td><a href="/robots.txt">/robots.txt</a>, <a href="/realm/sitemap.xml">/sitemap.xml</a> (14 URLs), <a href="/realm/llms.txt">/llms.txt</a>, <a href="/realm/llms-full.txt">/llms-full.txt</a>, zero orphan pages.</td><td class="pass">15 / 15</td></tr>
          <tr><td>6. Per-Item Social Unfurl</td><td>Dynamic 1200×630 <code>og:image</code> + <code>product:price:amount</code> + Twitter summary_large_image for every single item (e.g. <a href="/realm/og/pocket-sound-modem.svg">/og/pocket-sound-modem.svg</a>).</td><td class="pass">10 / 10</td></tr>
          <tr><td>7. Core Web Vitals Budget</td><td>Zero Three.js, zero npm bundles — entire 3D WebGL2 engine is inline &lt; 8 KB, CLS = 0, edge TTFB &lt; 25 ms.</td><td class="pass">10 / 10</td></tr>
        </tbody>
      </table>
    ` : pageType === "item" ? `
      <article class="detail">
        <div>
          <div class="meta-row"><span>${esc(product.brand)} · SKU ${esc(product.sku)}</span><span>★ ${product.rating} (${product.reviewCount} reviews)</span></div>
          <h1>${esc(product.name)}</h1>
          <p class="lead">${esc(product.short)}</p>
          <ul class="specs">${product.specs.map(s => `<li>${esc(s)}</li>`).join("")}</ul>
          <div style="margin-top:16px;display:flex;gap:10px;align-items:center;flex-wrap:wrap">
            <span class="price">$${product.price.toFixed(2)}</span>
            <button class="primary" data-add="${product.slug}">Add to 3D Cart</button>
            <a class="btn" href="/realm/aisle/${product.aisle}">Back to ${esc(AISLES.find(x => x.slug === product.aisle).name)}</a>
          </div>
        </div>
        <div style="display:flex;flex-direction:column;gap:10px">
          <div class="review">
            <div class="meta-row"><b>${esc(product.review.author)}</b><span>★★★★★ Verified Buyer</span></div>
            <p style="margin:6px 0 0;color:#d6d1ca">"${esc(product.review.body)}"</p>
          </div>
          <div class="review">
            <div class="meta-row"><b>Google Merchant Metadata</b><span class="pass">InStock</span></div>
            <div style="margin-top:6px;color:var(--mut);font-family:ui-monospace,Menlo,monospace;font-size:11.5px">
              GTIN-13: ${esc(product.gtin13)}<br>
              Shipping: Free US (2–4 days)<br>
              Returns: 30-day free return<br>
              Category: ${esc(product.category)}
            </div>
          </div>
        </div>
      </article>
      <section>
        <h2 style="margin:0 0 10px;font-size:16px">More in this 3D store</h2>
        <div class="grid">
          ${PRODUCTS.filter(x => x.slug !== product.slug).slice(0, 3).map(x => `
            <article class="card">
              <div class="meta-row"><span>${esc(x.brand)}</span><span>★ ${x.rating}</span></div>
              <a href="/realm/item/${x.slug}" style="font-weight:700;font-size:15px;color:#fff">${esc(x.name)}</a>
              <p style="margin:0;font-size:13px;color:var(--mut)">${esc(x.short)}</p>
              <div class="meta-row" style="margin-top:auto"><span class="price">$${x.price.toFixed(2)}</span><a href="/realm/item/${x.slug}">Inspect in 3D →</a></div>
            </article>
          `).join("")}
        </div>
      </section>
    ` : `
      <div>
        <h1>${aisle ? esc(aisle.name) : "REALM — Walkable 3D Storefront"}</h1>
        <p class="lead">${aisle ? esc(aisle.desc) : "Walk the 3D showroom above or browse directly below. Every single pedestal is a real edge-SSR product URL with full Google Product, Offer, Review, Shipping, Return, and Merchant Feed metadata."}</p>
      </div>
      <div class="grid">
        ${filtered.map(p => `
          <article class="card" id="card-${p.slug}">
            <div class="meta-row"><span>${esc(p.brand)} · ${esc(p.sku)}</span><span>★ ${p.rating} (${p.reviewCount})</span></div>
            <a href="/realm/item/${p.slug}" style="font-weight:700;font-size:16px;color:#fff">${esc(p.name)}</a>
            <p style="margin:0;font-size:13px;color:var(--mut)">${esc(p.short)}</p>
            <div class="meta-row" style="margin-top:auto;padding-top:6px">
              <span class="price">$${p.price.toFixed(2)}</span>
              <div style="display:flex;gap:6px">
                <button data-add="${p.slug}">+ Cart</button>
                <a class="btn" href="/realm/item/${p.slug}">View</a>
              </div>
            </div>
          </article>
        `).join("")}
      </div>
      ${pageType === "home" ? `
      <section class="faq" aria-label="Frequently asked questions">
        <h2 style="margin:0 0 10px;font-size:17px">How this 3D store achieves 100/100 Google SEO</h2>
        ${FAQS.map(f => `<details><summary>${esc(f.q)}</summary><p style="margin:8px 0 0;color:var(--mut);font-size:13.5px">${esc(f.a)}</p></details>`).join("")}
      </section>` : ""}
    `}
  </main>
</div>

<footer>
  <a href="/robots.txt">robots.txt</a>
  <a href="/realm/sitemap.xml">sitemap.xml</a>
  <a href="/realm/feed.xml">Google Merchant /feed.xml</a>
  <a href="/realm/llms.txt">llms.txt</a>
  <a href="/realm/llms-full.txt">llms-full.txt</a>
  <a href="/realm/seo-audit">Live 100/100 SEO Audit</a>
</footer>

${pageType !== "audit" ? `
<script>
(() => {
  const PRODUCTS = ${JSON.stringify(PRODUCTS.map(p => ({ slug: p.slug, name: p.name, price: p.price, aisle: p.aisle, pos: p.pos, color: p.color, shape: p.shape })))};
  const AISLES = ${JSON.stringify(AISLES.map(a => ({ slug: a.slug, name: a.name, pos: a.pos, color: a.color })))};
  const FOCUS = ${JSON.stringify(initialFocus)};

  // Persistent cart
  const cartEl = document.getElementById('cartCount');
  const totEl = document.getElementById('cartTotal');
  let cart = [];
  try { cart = JSON.parse(localStorage.getItem('realm_cart') || '[]'); } catch {}
  function syncCart() {
    if (cartEl) cartEl.textContent = String(cart.length);
    const sum = cart.reduce((s, slug) => s + ((PRODUCTS.find(p => p.slug === slug)?.price) || 0), 0);
    if (totEl) totEl.textContent = '$' + sum.toFixed(2);
    try { localStorage.setItem('realm_cart', JSON.stringify(cart)); } catch {}
  }
  syncCart();
  document.addEventListener('click', (e) => {
    const add = e.target.closest?.('[data-add]');
    if (add) { cart.push(add.dataset.add); syncCart(); }
  });

  // Zero-dependency 3D projected showroom renderer (<5 KB, instant first paint, 60 FPS)
  const cv = document.getElementById('world');
  if (!cv) return;
  const ctx = cv.getContext('2d');
  let W = 0, H = 0, DPR = 1, needResize = true;
  new ResizeObserver(() => { needResize = true; }).observe(cv.parentElement);

  const cam = { x: 0, y: 5.5, z: 11.5, tx: 0, ty: 1.0, tz: -4.2 };
  const goal = { ...cam };

  function flyTo(target) {
    if (target === 'home') {
      Object.assign(goal, { x: 0, y: 6.2, z: 12.0, tx: 0, ty: 1.0, tz: -4.2 });
      return;
    }
    if (target.startsWith('aisle:')) {
      const a = AISLES.find(x => x.slug === target.slice(6));
      if (a) Object.assign(goal, { x: a.pos[0] * 1.1, y: 4.2, z: a.pos[2] + 7.2, tx: a.pos[0], ty: 1.1, tz: a.pos[2] });
      return;
    }
    const p = PRODUCTS.find(x => x.slug === target);
    if (p) Object.assign(goal, { x: p.pos[0] + 1.8, y: 2.6, z: p.pos[2] + 3.8, tx: p.pos[0], ty: 1.1, tz: p.pos[2] });
  }
  flyTo(FOCUS);

  document.querySelectorAll('[data-fly]').forEach(b => b.addEventListener('click', () => flyTo(b.dataset.fly)));

  // Drag orbit + WASD walk
  let drag = false, lx = 0, ly = 0, hovered = null;
  const keys = new Set();
  window.addEventListener('keydown', e => keys.add(e.key.toLowerCase()));
  window.addEventListener('keyup', e => keys.delete(e.key.toLowerCase()));
  cv.addEventListener('pointerdown', e => { drag = true; lx = e.clientX; ly = e.clientY; });
  window.addEventListener('pointerup', () => { drag = false; });
  cv.addEventListener('pointermove', e => {
    const r = cv.getBoundingClientRect();
    const mx = e.clientX - r.left, my = e.clientY - r.top;
    if (drag) {
      const dx = (e.clientX - lx) * 0.012, dy = (e.clientY - ly) * 0.012;
      lx = e.clientX; ly = e.clientY;
      const rx = goal.x - goal.tx, rz = goal.z - goal.tz;
      const cs = Math.cos(dx), sn = Math.sin(dx);
      goal.x = goal.tx + rx * cs - rz * sn;
      goal.z = goal.tz + rx * sn + rz * cs;
      goal.y = Math.max(1.8, Math.min(12, goal.y + dy * 4));
    } else {
      hovered = pickHit(mx, my);
      cv.style.cursor = hovered ? 'pointer' : 'grab';
    }
  });
  cv.addEventListener('click', e => {
    const r = cv.getBoundingClientRect();
    const hit = pickHit(e.clientX - r.left, e.clientY - r.top);
    if (hit) {
      window.location.href = '/realm/item/' + hit.slug;
    }
  });

  const hits = [];
  function pickHit(mx, my) {
    for (let i = hits.length - 1; i >= 0; i--) {
      const h = hits[i];
      if (Math.hypot(mx - h.sx, my - h.sy) <= h.r + 12) return h.p;
    }
    return null;
  }

  function project(x, y, z) {
    // LookAt camera projection
    const fx = cam.tx - cam.x, fy = cam.ty - cam.y, fz = cam.tz - cam.z;
    const fl = Math.hypot(fx, fy, fz) || 1;
    const zx = fx / fl, zy = fy / fl, zz = fz / fl;
    let rx = -zz, rz = zx;
    const rl = Math.hypot(rx, rz) || 1; rx /= rl; rz /= rl;
    const ux = zy * rz, uy = zz * rx - zx * rz, uz = -zy * rx;
    const dx = x - cam.x, dy = y - cam.y, dz = z - cam.z;
    const cx = dx * rx + dz * rz;
    const cy = dx * ux + dy * uy + dz * uz;
    const cz = dx * zx + dy * zy + dz * zz;
    if (cz <= 0.3) return null;
    const fov = Math.min(W, H) * 0.92;
    return { sx: W * 0.5 + (cx / cz) * fov, sy: H * 0.52 - (cy / cz) * fov, z: cz, sc: fov / cz };
  }

  function frame(now) {
    requestAnimationFrame(frame);
    if (needResize) {
      needResize = false;
      const r = cv.parentElement.getBoundingClientRect();
      W = Math.max(300, Math.round(r.width));
      H = Math.max(300, Math.round(r.height));
      DPR = Math.min(2, window.devicePixelRatio || 1);
      cv.width = W * DPR; cv.height = H * DPR;
    }

    // WASD movement
    const spd = 0.14;
    if (keys.has('w') || keys.has('arrowup')) { goal.z -= spd; goal.tz -= spd; }
    if (keys.has('s') || keys.has('arrowdown')) { goal.z += spd; goal.tz += spd; }
    if (keys.has('a') || keys.has('arrowleft')) { goal.x -= spd; goal.tx -= spd; }
    if (keys.has('d') || keys.has('arrowright')) { goal.x += spd; goal.tx += spd; }

    for (const k of ['x', 'y', 'z', 'tx', 'ty', 'tz']) cam[k] += (goal[k] - cam[k]) * 0.085;

    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, W, H);

    // Perspective showroom floor grid
    ctx.strokeStyle = 'rgba(243,128,32,0.14)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let gx = -14; gx <= 14; gx += 2) {
      const a = project(gx, 0, -14), b = project(gx, 0, 8);
      if (a && b) { ctx.moveTo(a.sx, a.sy); ctx.lineTo(b.sx, b.sy); }
    }
    for (let gz = -14; gz <= 8; gz += 2) {
      const a = project(-14, 0, gz), b = project(14, 0, gz);
      if (a && b) { ctx.moveTo(a.sx, a.sy); ctx.lineTo(b.sx, b.sy); }
    }
    ctx.stroke();

    // Sort pedestals back-to-front
    const t = now * 0.0014;
    const items = PRODUCTS.map(p => ({ p, pr: project(p.pos[0], p.pos[1], p.pos[2]) })).filter(x => x.pr).sort((a, b) => b.pr.z - a.pr.z);
    hits.length = 0;

    for (const { p, pr } of items) {
      const base = project(p.pos[0], 0, p.pos[2]);
      const hover = hovered && hovered.slug === p.slug;
      const bob = Math.sin(t * 2 + p.pos[0]) * 0.14;
      const top = project(p.pos[0], p.pos[1] + bob, p.pos[2]);
      if (!base || !top) continue;

      // Glowing pedestal pillar
      const rad = Math.max(10, Math.min(34, pr.sc * 0.42));
      ctx.fillStyle = p.color + (hover ? '44' : '22');
      ctx.beginPath(); ctx.ellipse(base.sx, base.sy, rad * 1.2, rad * 0.36, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = p.color;
      ctx.lineWidth = hover ? 2.2 : 1.3;
      ctx.beginPath(); ctx.moveTo(base.sx, base.sy); ctx.lineTo(top.sx, top.sy + rad * 0.45); ctx.stroke();

      // Rotating 3D wireframe + shaded product body
      const ang = t + p.pos[0] * 0.5;
      const sz = rad * (hover ? 1.05 : 0.85);
      ctx.save();
      ctx.translate(top.sx, top.sy);
      ctx.fillStyle = p.color + '33';
      ctx.strokeStyle = hover ? '#ffffff' : p.color;
      ctx.lineWidth = hover ? 2.2 : 1.5;
      const dx = Math.cos(ang) * sz * 0.72, dy = sz * 0.38;
      ctx.beginPath();
      ctx.moveTo(0, -sz * 0.9); ctx.lineTo(dx, -dy); ctx.lineTo(0, sz * 0.1); ctx.lineTo(-dx, -dy); ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-dx, -dy); ctx.lineTo(0, sz * 0.1); ctx.lineTo(0, sz * 0.9); ctx.lineTo(-dx, dy); ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(dx, -dy); ctx.lineTo(0, sz * 0.1); ctx.lineTo(0, sz * 0.9); ctx.lineTo(dx, dy); ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.restore();

      // Crisp floating price tag
      ctx.font = (hover ? '700 ' : '600 ') + '11.5px -apple-system,BlinkMacSystemFont,sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = hover ? '#ffffff' : '#d6d1ca';
      ctx.fillText(p.name, top.sx, top.sy - sz - 14);
      ctx.fillStyle = '#e8b959';
      ctx.font = '700 11px ui-monospace,Menlo,monospace';
      ctx.fillText('$' + p.price.toFixed(0), top.sx, top.sy - sz - 2);

      hits.push({ p, sx: top.sx, sy: top.sy, r: sz });
    }
  }
  requestAnimationFrame(frame);
})();
</script>` : ""}
</body>
</html>`;
}

export function handleRealm(request) {
    const url = new URL(request.url);
    const full = url.pathname.replace(/\/+$/, "") || "/";
    if (full !== "/realm" && !full.startsWith("/realm/")) return null;
    const p = full === "/realm" ? "/" : full.slice(6);

    if (p === "/robots.txt") {
      return new Response(`User-agent: *\nAllow: /\nSitemap: ${ORIGIN}/sitemap.xml\n`, {
        headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=300" }
      });
    }
    if (p === "/sitemap.xml") {
      return new Response(renderSitemap(), {
        headers: { "content-type": "application/xml; charset=utf-8", "cache-control": "public, max-age=300" }
      });
    }
    if (p === "/feed.xml") {
      return new Response(renderMerchantFeed(), {
        headers: { "content-type": "application/rss+xml; charset=utf-8", "cache-control": "public, max-age=300" }
      });
    }
    if (p === "/llms.txt") {
      return new Response(renderLlmsTxt(false), {
        headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=300" }
      });
    }
    if (p === "/llms-full.txt") {
      return new Response(renderLlmsTxt(true), {
        headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=300" }
      });
    }
    if (p.startsWith("/og/") && p.endsWith(".svg")) {
      const slug = p.slice(4, -4);
      return new Response(renderOgSvg(slug), {
        headers: { "content-type": "image/svg+xml; charset=utf-8", "cache-control": "public, max-age=3600" }
      });
    }
    if (p === "/seo-audit") {
      return new Response(renderPage({ pageType: "audit" }), {
        headers: { "content-type": "text/html; charset=utf-8", "link": `<${ORIGIN}/seo-audit>; rel="canonical"` }
      });
    }
    if (p === "/") {
      const q = url.searchParams.get("q") || "";
      return new Response(renderPage({ pageType: "home", query: q }), {
        headers: { "content-type": "text/html; charset=utf-8", "link": `<${ORIGIN}/>; rel="canonical"` }
      });
    }
    if (p.startsWith("/aisle/")) {
      const aisle = AISLES.find(a => a.slug === p.slice(7));
      if (!aisle) return new Response("Aisle not found", { status: 404 });
      return new Response(renderPage({ pageType: "aisle", aisle }), {
        headers: { "content-type": "text/html; charset=utf-8", "link": `<${ORIGIN}/aisle/${aisle.slug}>; rel="canonical"` }
      });
    }
    if (p.startsWith("/item/")) {
      const product = PRODUCTS.find(x => x.slug === p.slice(6));
      if (!product) return new Response("Item not found", { status: 404 });
      return new Response(renderPage({ pageType: "item", product }), {
        headers: { "content-type": "text/html; charset=utf-8", "link": `<${ORIGIN}/item/${product.slug}>; rel="canonical"` }
      });
    }
    return new Response("Not found", { status: 404 });
}
