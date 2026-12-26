// Only in the hosted preview, never in the Shopify theme. There is no Shopify behind the
// preview, so this answers the bag's requests in the browser, using the theme's own Liquid.
// Checking out goes to the real shop, with the real sizes filled in.
import { createEngine } from './engine.mjs';
import { makeStore } from './store.mjs';
import { FILES, FEED, REVIEWS, BASE, ASSETS, PREVIEW } from 'virtual:theme';

const store = makeStore(FEED, BASE, REVIEWS), engine = createEngine({ files: FILES, base: BASE, origin: location.origin, store, assets: ASSETS, settings: PREVIEW }), KEY = 'zeppelin-preview-bag';
let lines = []; try { lines = JSON.parse(localStorage.getItem(KEY)) || []; } catch { /* a private window */ }
const find = (id) => { for (const product of store.products) for (const variant of product.variants) if (variant.id === id) return { product, variant }; };
lines = lines.filter((l) => find(l.id)); let code = null; try { code = localStorage.getItem(KEY + '-code'); } catch { /* a private window */ }
// The shop's two live offers, worked out the way its own bag does it (checked against it): one
// free Clean kit per pair, then 10% off what is left. Both end with the offer.
const S = engine.settings, running = () => Date.now() <= Date.parse(`${S.offer_ends}T23:59:59+05:30`), key = (l) => `${l.id}:${JSON.stringify(l.properties || {})}`;
const cart = () => {
  const gift = S.offer_gift, on = running(); let free = on ? lines.reduce((n, l) => n + (find(l.id).product.id === gift.id ? 0 : l.quantity), 0) : 0;
  const items = lines.map((l) => {
    const { product, variant } = find(l.id), t = variant.price * l.quantity, n = product.id === gift.id ? Math.min(free, l.quantity) : 0, off = n * variant.price; free -= n;
    return { key: key(l), product, variant, product_id: product.id, title: `${product.title}, ${variant.title}`, url: product.url, image: variant.featured_media || product.featured_media, quantity: l.quantity, properties: l.properties || {}, original_line_price: t, final_line_price: t - off, line_level_discount_allocations: off ? [{ amount: off, discount_application: { title: 'Free with your pair' } }] : [] };
  });
  const sum = items.reduce((n, i) => n + i.final_line_price, 0), whole = items.reduce((n, i) => n + i.original_line_price, 0), cut = on && code === S.offer_code ? Math.round((sum * S.offer_percent) / 100) : 0;
  return { items, item_count: items.reduce((n, i) => n + i.quantity, 0), original_total_price: whole, total_price: sum - cut, total_discount: whole - sum + cut, currency: { iso_code: 'INR' }, cart_level_discount_applications: cut ? [{ title: code, value_type: 'percentage', value: S.offer_percent, total_allocated_amount: cut }] : [] };
};
const reply = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json' } });
const real = window.fetch;
window.fetch = async (url, o) => {
  const m = String(url).match(/\/cart\/(add|change|update)$/); if (!m) return real(url, o);
  const b = JSON.parse(o.body);
  if (m[1] === 'add') for (const i of b.items) { const f = find(i.id); if (!f?.variant.available) return reply({ status: 422, description: 'That size is sold out.' }, 422); const hit = lines.find((l) => key(l) === key(i)); if (hit) hit.quantity += i.quantity; else { const l = { id: i.id, quantity: i.quantity, properties: i.properties }; f.product.id === S.offer_gift.id ? lines.push(l) : lines.unshift(l); } }
  else if (m[1] === 'update') code = b.discount || null;
  else { const at = b.line ? b.line - 1 : lines.findIndex((l) => key(l) === b.id); if (b.quantity > 0) lines[at].quantity = b.quantity; else lines.splice(at, 1); }
  try { localStorage.setItem(KEY, JSON.stringify(lines)); localStorage.setItem(KEY + '-code', code || ''); } catch { /* a private window */ }
  return reply({ ...cart(), sections: { 'cart-drawer': engine.section('cart-drawer', { cart: cart() }) } });
};
const count = () => document.querySelectorAll('[data-count]').forEach((e) => { e.textContent = cart().item_count; });
if (lines.length) {
  document.querySelector('#bag').innerHTML = engine.section('cart-drawer', { cart: cart() }); count();
  document.querySelectorAll('main [data-again]').forEach((s) => { s.parentElement.outerHTML = engine.section(s.dataset.again, { cart: cart() }); });
}
document.dispatchEvent(new CustomEvent('preview:ready')); document.documentElement.dataset.preview = 'ready';
// The bag as a link the real shop understands: what's in it, the code, and any gift note.
const bagLink = (q = new URLSearchParams()) => {
  if (running() && code) q.set('discount', code); const gift = lines.find((l) => l.properties?.['Gift wrap'] || l.properties?.['Gift note'])?.properties;
  if (gift) { q.set('attributes[Gift wrap]', 'Yes'); if (gift['Gift note']) q.set('note', gift['Gift note']); }
  return [`https://thezeppelin.in/cart/${lines.map((l) => `${l.id}:${l.quantity}`).join(',')}`, q];
};
document.addEventListener('checkout:go', (e) => { window.zeppelinPay = bagLink(e.detail)[0]; });
document.querySelectorAll('.bagbtn').forEach((a) => a.removeAttribute('href'));
document.addEventListener('submit', (e) => {
  const kind = e.target.querySelector('[name=form_type]')?.value;
  if (e.submitter?.name === 'checkout') { e.preventDefault(); const [u, q] = bagLink(); location.href = `${u}?${q}`; }
  if (kind === 'contact') {
    e.preventDefault(); const d = new FormData(e.target), get = (k) => d.get(`contact[${k}]`) || '';
    location.href = `mailto:operations@thezeppelin.in?subject=${encodeURIComponent('Reserve: ' + get('Shoe'))}&body=${encodeURIComponent(`Shoe: ${get('Shoe')}\nUK size: ${get('UK size')}\nName: ${get('name')}\nEmail: ${get('email')}`)}`;
  }
  if (e.target.matches('.find')) e.preventDefault(); // the products are few: the list under the box is the search
});
