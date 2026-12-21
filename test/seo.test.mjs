import test from 'node:test';
import assert from 'node:assert/strict';
import { compileMetaTags, compileSSRHtml, compileSitemap, compileMerchantFeed, auditSEO } from '../src/cosmic.js';

test('cosmic core SEO + A11y compiler produces 100/100 HTML from a declarative spec', () => {
  const meta = compileMetaTags({
    origin: 'https://cosmic.customer0.dev',
    canonical: 'https://cosmic.customer0.dev/realm/item/pocket-sound-modem',
    title: 'Pocket Sound Modem M1 ($79.00) — cosmic',
    description: 'Transfers files with audible chirps, zero Wi-Fi.',
    ogImage: 'https://cosmic.customer0.dev/realm/og/pocket-sound-modem.svg',
    org: { name: 'cosmic' },
    site: { name: 'cosmic', searchTarget: 'https://cosmic.customer0.dev/?q={search_term_string}' },
    breadcrumbs: [{ name: 'Home', url: 'https://cosmic.customer0.dev/' }],
    product: {
      name: 'Pocket Sound Modem M1',
      sku: 'RLM-HW-001',
      gtin13: '0194253000018',
      brand: 'REALM Labs',
      price: 79,
      description: 'Transfers files with audible chirps.',
      returnDays: 30,
      rating: { value: 4.9, count: 142 },
      reviews: [{ author: 'Maya Chen', rating: 5, body: 'Works great.' }],
    },
  });

  const ssr = compileSSRHtml({
    type: 'col',
    children: [
      { type: 'heading', text: 'Pocket Sound Modem M1' },
      { type: 'text', text: 'Transfers files with audible chirps, zero Wi-Fi.' },
      { type: 'metric', label: 'Price', value: '$79.00' },
      { type: 'button', label: 'Buy now', href: '/realm/item/pocket-sound-modem' },
    ],
  });

  const html = `<!doctype html><html lang="en"><head>${meta}</head><body>${ssr}</body></html>`;
  const report = auditSEO(html);
  assert.equal(report.score, 100);
  assert.match(ssr, /Skip to main content/);
  assert.match(ssr, /<h1>Pocket Sound Modem M1<\/h1>/);

  const sm = compileSitemap(['https://cosmic.customer0.dev/realm']);
  assert.match(sm, /<urlset/);

  const feed = compileMerchantFeed(
    { title: 'cosmic', link: 'https://cosmic.customer0.dev/realm' },
    [{ sku: 'RLM-HW-001', name: 'Pocket Sound Modem M1', url: 'https://cosmic.customer0.dev/realm/item/pocket-sound-modem', image: 'https://cosmic.customer0.dev/realm/og/pocket-sound-modem.svg', price: 79, gtin13: '0194253000018' }]
  );
  assert.match(feed, /<g:price>79\.00 USD<\/g:price>/);
});
