// npm run build
//   dist/theme  the Shopify theme, ready to upload or connect
//   dist/site   the same theme rendered to plain pages, for the hosted preview
import { build } from 'esbuild';
import { cpSync, rmSync, mkdirSync, readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createEngine } from './engine.mjs';
import { makeStore } from './store.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..'), at = (...p) => join(root, ...p);
const BASE = process.env.BASE ?? '', ORIGIN = process.env.ORIGIN ?? 'http://localhost:4173';
rmSync(at('dist'), { recursive: true, force: true }); cpSync(at('theme'), at('dist/theme'), { recursive: true });

const js = { bundle: true, minify: true, format: 'esm', target: ['es2022', 'safari16'], legalComments: 'none', logLevel: 'warning' };
await Promise.all([
  build({ ...js, entryPoints: [at('src/js/main.js')], outfile: at('dist/theme/assets/zeppelin.js') }),
  build({ ...js, entryPoints: [at('src/js/viewer.js')], outfile: at('dist/theme/assets/viewer.js') }),
  build({ ...js, entryPoints: [at('src/js/search.js')], outfile: at('dist/theme/assets/search.js') }),
  build({ ...js, entryPoints: [at('src/js/checkout.js')], outfile: at('dist/theme/assets/checkout.js') }),
  build({ entryPoints: [at('src/css/zeppelin.css')], outfile: at('dist/theme/assets/zeppelin.css'), minify: true, target: ['safari16.4', 'chrome111'], logLevel: 'warning' }),
]);

const files = {}; for (const d of ['layout', 'sections', 'snippets', 'templates', 'config', 'locales']) for (const f of readdirSync(at('theme', d))) files[`${d}/${f}`] = readFileSync(at('theme', d, f), 'utf8');
const [feed, reviews] = ['products', 'reviews'].map((f) => JSON.parse(readFileSync(at('shop', `${f}.json`), 'utf8')));
// GitHub Pages lets browsers keep a file for ten minutes. If the names stayed the same, a visitor
// could get a new page with old styles or old 3D. So each build's files get a folder of their own.
const mark = createHash('sha256'); for (const f of readdirSync(at('dist/theme/assets')).sort()) mark.update(f).update(readFileSync(at('dist/theme/assets', f)));
mark.update(JSON.stringify([files, feed, reviews])); for (const f of ['demo.js', 'engine.mjs', 'store.mjs']) mark.update(readFileSync(at('tools', f)));
const ASSETS = `assets/${mark.digest('hex').slice(0, 10)}`;
// The preview shows our own checkout page too. In the theme it is off until a page is chosen.
const PREVIEW = { checkout_page: `${BASE}/pages/checkout/` };
const store = makeStore(feed, BASE, reviews), engine = createEngine({ files, base: BASE, origin: ORIGIN, store, assets: ASSETS, settings: PREVIEW });
cpSync(at('dist/theme/assets'), at('dist/site', ASSETS), { recursive: true }); cpSync(at('shop/photos'), at('dist/site/photos'), { recursive: true });
const need = ['layout', 'sections/cart-drawer.liquid', 'sections/main-cart.liquid', 'sections/checkout.liquid', 'snippets', 'config', 'locales'];
await build({ ...js, entryPoints: [at('tools/demo.js')], outfile: at('dist/site', ASSETS, 'demo.js'), platform: 'browser', plugins: [{ name: 'theme', setup(b) {
  b.onResolve({ filter: /^virtual:theme$/ }, () => ({ path: 'theme', namespace: 'v' }));
  b.onLoad({ filter: /.*/, namespace: 'v' }, () => { const pick = Object.fromEntries(Object.entries(files).filter(([k]) => need.some((n) => k.startsWith(n)))); return { contents: `export const BASE=${JSON.stringify(BASE)};export const ASSETS=${JSON.stringify(ASSETS)};export const PREVIEW=${JSON.stringify(PREVIEW)};export const FEED=${JSON.stringify(feed)};export const REVIEWS=${JSON.stringify(reviews)};export const FILES=${JSON.stringify(pick)};`, loader: 'js' }; });
} }] });

const put = (path, html) => { const f = at('dist/site', path); mkdirSync(dirname(f), { recursive: true }); html = html.replaceAll('https:https:', 'https:').replace(/"https:\/(?!\/)/g, `"${ORIGIN}/`); writeFileSync(f, (BASE ? html.replaceAll('href="/', `href="${BASE}/`).replaceAll(`href="${BASE}${BASE}/`, `href="${BASE}/`) : html).replace('</head>', `<meta name="robots" content="noindex"><meta name="build" content="${process.env.GITHUB_SHA || 'local'}"><script type="module" src="${BASE}/${ASSETS}/demo.js"></script></head>`)); };
const S = store.shop.name;
put('index.html', engine.page('index', '/', { page_title: 'Zeppelin: sneakers handmade in India' }));
for (const p of store.products) put(`products/${p.handle}/index.html`, engine.page(p.handle === 'voyager' ? 'product.voyager' : 'product', `/products/${p.handle}`, { product: p, page_title: `${p.title}`, page_description: p.description, page_image: null }));
// The first addresses of the two suede shoes still work.
for (const [was, now] of [['altitude-mustard-rust', 'altitude'], ['altitude-forest-olive', 'sage']]) put(`products/${was}/index.html`, `<!doctype html><html lang="en"><head><title>Moved</title><meta http-equiv="refresh" content="0;url=${BASE}/products/${now}/"></head><body><a href="${BASE}/products/${now}/">This page has moved</a></body></html>`);
put('collections/all/index.html', engine.page('collection', '/collections/all', { collection: store.all, page_title: 'Products' }));
put('collections/index.html', engine.page('list-collections', '/collections', { page_title: 'Collections' }));
put('search/index.html', engine.page('search', '/search', { search: { performed: false }, page_title: 'Search' }));
put('cart/index.html', engine.page('cart', '/cart', { page_title: 'Your bag' }));
put('pages/checkout/index.html', engine.page('page.checkout', '/pages/checkout', { page: { title: 'Check out' }, page_title: 'Check out' }));
put('pages/contact/index.html', engine.page('page.contact', '/pages/contact', { page: { title: 'Contact us', content: '<p>Write to us about an order, a size or a return.</p>' }, page_title: 'Contact us' }));
put('404.html', engine.page('404', '/404', { page_title: 'Page not found' }));
put('password/index.html', engine.page('password', '/password', {}));
writeFileSync(at('dist/site/.nojekyll'), ''); writeFileSync(at('dist/base'), BASE);
const kb = (f) => (statSync(at('dist/theme/assets', f)).size / 1024).toFixed(0) + ' KB';
console.log('built: zeppelin.css', kb('zeppelin.css'), ' zeppelin.js', kb('zeppelin.js'), ' viewer.js', kb('viewer.js'), '(loaded later)');
