// Only in the hosted preview, never in the Shopify theme. There is no Shopify behind the
// preview, so this answers the bag's requests in the browser, using the theme's own Liquid.
// Checking out goes to the real shop, with the real sizes filled in.
import { createEngine } from './engine.mjs';
import { makeStore } from './store.mjs';
import { FILES, FEED, REVIEWS, BASE, ASSETS } from 'virtual:theme';

const store = makeStore(FEED, BASE, REVIEWS), engine = createEngine({ files: FILES, base: BASE, origin: location.origin, store, assets: ASSETS }), KEY = 'zeppelin-preview-bag';
let lines = []; try { lines = JSON.parse(localStorage.getItem(KEY)) || []; } catch { /* a private window */ }
const find = (id) => { for (const product of store.products) for (const variant of product.variants) if (variant.id === id) return { product, variant }; };
lines = lines.filter((l) => find(l.id));
const cart = () => {
  const items = lines.map((l) => { const { product, variant } = find(l.id), t = variant.price * l.quantity; return { product, variant, product_id: product.id, title: `${product.title}, ${variant.title}`, url: product.url, image: product.featured_media, quantity: l.quantity, original_line_price: t, final_line_price: t }; });
  return { items, item_count: items.reduce((n, i) => n + i.quantity, 0), total_price: items.reduce((n, i) => n + i.final_line_price, 0), currency: { iso_code: 'INR' }, cart_level_discount_applications: [] };
};
const reply = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json' } });
const real = window.fetch;
window.fetch = async (url, o) => {
  const m = String(url).match(/\/cart\/(add|change)$/); if (!m) return real(url, o);
  const b = JSON.parse(o.body);
  if (m[1] === 'add') for (const i of b.items) { const f = find(i.id); if (!f?.variant.available) return reply({ status: 422, description: 'That size is sold out.' }, 422); const hit = lines.find((l) => l.id === i.id); if (hit) hit.quantity += i.quantity; else lines.unshift({ id: i.id, quantity: i.quantity }); }
  else if (b.quantity > 0) lines[b.line - 1].quantity = b.quantity; else lines.splice(b.line - 1, 1);
  try { localStorage.setItem(KEY, JSON.stringify(lines)); } catch { /* a private window */ }
  return reply({ ...cart(), sections: { 'cart-drawer': engine.section('cart-drawer', { cart: cart() }) } });
};
if (lines.length) {
  const html = engine.section('cart-drawer', { cart: cart() });
  document.querySelector('#bag').innerHTML = html; document.querySelectorAll('[data-count]').forEach((e) => { e.textContent = cart().item_count; });
}
document.querySelectorAll('.bagbtn').forEach((a) => a.removeAttribute('href'));
document.addEventListener('submit', (e) => {
  const kind = e.target.querySelector('[name=form_type]')?.value;
  if (e.submitter?.name === 'checkout') { e.preventDefault(); location.href = `https://thezeppelin.in/cart/${lines.map((l) => `${l.id}:${l.quantity}`).join(',')}`; }
  if (kind === 'contact') {
    e.preventDefault(); const d = new FormData(e.target), get = (k) => d.get(`contact[${k}]`) || '';
    location.href = `mailto:operations@thezeppelin.in?subject=${encodeURIComponent('Reserve: ' + get('Shoe'))}&body=${encodeURIComponent(`Shoe: ${get('Shoe')}\nUK size: ${get('UK size')}\nName: ${get('name')}\nEmail: ${get('email')}`)}`;
  }
  if (e.target.matches('.find')) e.preventDefault();
});
