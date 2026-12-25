import { bySlug } from './data/shoes.js';
import { lt } from './lettering.js';
import { SHOP, VARIANTS, rupees } from './config.js';

const KEY = 'zeppelin-bag';
let items = [];
try { items = JSON.parse(localStorage.getItem(KEY)) || []; } catch { items = []; }
items = items.filter((i) => bySlug(i.slug));

const dialog = document.getElementById('bag');
const count = () => items.reduce((n, i) => n + i.qty, 0);

function save() {
  try { localStorage.setItem(KEY, JSON.stringify(items)); } catch { /* private mode: bag lasts for this visit */ }
  render();
}

export function addToBag(slug, size) {
  const hit = items.find((i) => i.slug === slug && i.size === size);
  if (hit) hit.qty += 1; else items.push({ slug, size, qty: 1 });
  save(); openBag();
}
export function openBag() { if (!dialog.open) dialog.showModal(); }

function checkoutLinks() {
  const variant = (i) => VARIANTS[i.slug]?.[i.size];
  const cart = items.filter(variant);
  const reserve = items.filter((i) => !variant(i) && !bySlug(i.slug).buyUrl);
  const live = items.filter((i) => !variant(i) && bySlug(i.slug).buyUrl);
  const out = [];
  if (cart.length) out.push(`<a class="btn" href="${SHOP.site}/cart/${cart.map((i) => `${variant(i)}:${i.qty}`).join(',')}">Check out</a>`);
  for (const slug of new Set(live.map((i) => i.slug))) {
    const s = bySlug(slug);
    out.push(`<a class="btn" href="${s.buyUrl}" target="_blank" rel="noopener">Buy the ${s.line} on thezeppelin.in</a>`);
  }
  if (reserve.length) {
    const body = 'Please reserve:\n' + reserve.map((i) => { const s = bySlug(i.slug); return `${i.qty} x ${s.line}, ${s.colour}, UK ${i.size}`; }).join('\n');
    out.push(`<a class="btn ${out.length ? 'line' : ''}" href="mailto:${SHOP.email}?subject=${encodeURIComponent('Reserve my Altitude')}&body=${encodeURIComponent(body)}">Reserve the Altitude by email</a>`);
  }
  return out.join('');
}

function render() {
  const n = count();
  document.querySelectorAll('[data-count]').forEach((el) => { if (el.textContent !== String(n)) { el.textContent = n; el.classList.remove('bump'); void el.offsetWidth; if (n) el.classList.add('bump'); } });
  const total = items.reduce((t, i) => t + (bySlug(i.slug).price || 0) * i.qty, 0);
  dialog.innerHTML = `
    <div class="bag-in">
      <header><h2>${lt('Your bag')}</h2><button class="x" data-close aria-label="Close bag">Close</button></header>
      ${n ? `<ul>${items.map((i, k) => { const s = bySlug(i.slug); return `
        <li style="--field:${s.field};--ink:${s.ink}">
          <img src="${s.image}" alt="" width="140" height="67">
          <div><b>${s.line}</b><span>${s.colour}, UK ${i.size}</span><span>${s.price ? rupees(s.price * i.qty) : 'Price at launch'}</span></div>
          <div class="qty"><button data-q="${k},-1" aria-label="One fewer ${s.line} ${s.colour}, UK ${i.size}">−</button><span>${i.qty}</span><button data-q="${k},1" aria-label="One more ${s.line} ${s.colour}, UK ${i.size}">+</button></div>
        </li>`; }).join('')}</ul>
      <footer>${total ? `<p class="total"><span>Total today</span><b>${rupees(total)}</b></p>` : ''}${checkoutLinks()}</footer>`
      : `<div class="empty"><p>Nothing here yet.</p><a class="btn" href="#shoes" data-close>See the three shoes</a></div>`}
    </div>`;
}

dialog.addEventListener('click', (e) => {
  if (e.target === dialog || e.target.closest('[data-close]')) return dialog.close();
  const q = e.target.closest('[data-q]');
  if (!q) return;
  const [k, d] = q.dataset.q.split(',').map(Number);
  items[k].qty += d;
  if (items[k].qty < 1) items.splice(k, 1);
  save();
  (dialog.querySelector(`[data-q="${q.dataset.q}"]`) || dialog.querySelector('[data-close]')).focus();
});
export const initBag = render;
