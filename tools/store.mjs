// The products the preview shows: a copy of the live shop's public feed (shop/products.json),
// plus the two Altitudes, which are not in the shop yet.
export function makeStore(feed, base = '') {
  const clean = (h) => h.replaceAll('https://thezeppelin.in/products/', `${base}/products/`);
  const live = feed.products.map((p) => {
    const media = p.images.map((i) => ({ id: i.id, media_type: 'image', src: i.src.split('?')[0].replace(/^https:\/\/cdn\.shopify\.com\/s\/files\/[\d/]+\/files\//, 'https://thezeppelin.in/cdn/shop/files/'), width: i.width, height: i.height, aspect_ratio: i.width / i.height, alt: p.title }));
    const variants = p.variants.map((v) => { const f = p.images.find((i) => i.variant_ids?.includes(v.id)); return { id: v.id, title: v.title, options: [v.option1, v.option2, v.option3].filter(Boolean), available: v.available, price: Math.round(v.price * 100), compare_at_price: v.compare_at_price ? Math.round(v.compare_at_price * 100) : null, featured_media: f ? { id: f.id } : null }; });
    return product({ id: p.id, handle: p.handle, title: p.title, description: clean(p.body_html), tags: p.tags, options: p.options.map((o) => o.name), options_with_values: p.options, variants, media });
  });
  const soon = [['altitude-mustard-rust', 'Zeppelin Altitude, Mustard + Rust', 'altitude-mustard'], ['altitude-forest-olive', 'Zeppelin Altitude, Forest Green + Olive', 'altitude-forest']].map(([handle, title, file], n) =>
    product({ id: 900 + n, handle, title, description: ALTITUDE, tags: ['reserve'], options: ['Size'], options_with_values: [], media: [{ id: 990 + n, media_type: 'image', src: `${base}/assets/shoe-${file}-1400.webp`, width: 1400, height: 672, aspect_ratio: 2.08, alt: title }],
      variants: [{ id: 910 + n, title: 'Default Title', options: ['Default Title'], available: false, price: 0 }] }));
  function product(p) { const first = p.variants[0]; return { ...p, url: `${base}/products/${p.handle}`, object_type: 'product', price: Math.min(...p.variants.map((v) => v.price)), compare_at_price: first.compare_at_price, price_varies: new Set(p.variants.map((v) => v.price)).size > 1, available: p.variants.some((v) => v.available), has_only_default_variant: p.variants.length === 1, featured_media: p.media[0], featured_image: p.media[0], selected_variant: null }; }
  const products = [...soon, ...live.sort((a, b) => ['voyager', 'voyager-women'].indexOf(b.handle) - ['voyager', 'voyager-women'].indexOf(a.handle))];
  const all = { handle: 'all', title: 'Products', url: `${base}/collections/all`, products, all_products_count: products.length, filters: [], sort_options: [] };
  const link = (title, url) => ({ title, url: base + url });
  return { products, collections: [{ ...all, title: 'Products', featured_image: live[0].media[0] }], all,
    menus: { 'main-menu': { links: [link('Shoes', '/#shoes'), link('Women', '/products/voyager-women'), link('Care kit', '/products/zeppelin-clean-sneaker-cleaning-kit'), link('Size', '/#fit')] }, footer: { links: [link('All products', '/collections/all'), link('Find your size', '/#fit'), link('Delivery and returns', '/#help')] } },
    shop: { name: 'Zeppelin', description: 'Sneakers finished by hand in India: the white leather Voyager and the two-colour suede Altitude.', policies: [], enabled_payment_types: [], customer_accounts_enabled: false } };
}
export const ALTITUDE = '<p>Two tones of suede, cut in curved panels that lock together from heel to toe, on a gum sole.</p><h3>Materials</h3><ul><li>Upper: two tones of suede</li><li>Stitching: contrast thread along every panel edge</li><li>Tongue: tan leather tag, stamped with the Z</li><li>Laces: flat, off-white</li><li>Outsole: gum, with a ribbed edge</li></ul>';
