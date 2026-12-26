// The bag. Shopify keeps it and renders it: every change sends one request, and the reply
// carries the drawer's fresh HTML (the Section Rendering API), so there is no second trip.
import { flyToBag } from './motion.js';
import { dates, offerOn } from './place.js';
import { CONFIG } from './config.js';
const ID = 'cart-drawer', drawer = () => document.getElementById('bag');

async function send(url, body) {
  const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json' }, body: JSON.stringify({ ...body, sections: ID, sections_url: location.pathname }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.description || j.message || CONFIG.error);
  if (j.sections?.[ID]) paint(j.sections[ID]);
  return j;
}
function paint(html) {
  const fresh = new DOMParser().parseFromString(html, 'text/html').querySelector('.bag-in'), old = drawer().querySelector('.bag-in'); if (!fresh || !old) return;
  dates(fresh); old.replaceWith(fresh);
  const n = fresh.dataset.items;
  document.querySelectorAll('[data-count]').forEach((el) => { if (el.textContent !== n) { el.textContent = n; el.classList.remove('bump'); void el.offsetWidth; if (+n) el.classList.add('bump'); } });
}
export const openBag = () => { if (!drawer().open) drawer().showModal(); };
const oops = (where, e) => { const p = where?.querySelector('[data-oops]'); if (p) { p.textContent = e.message; p.hidden = false; } };

// The shop's offer is put on for you, once, unless another code is already there.
const useOffer = async () => { if (offerOn() && !drawer().querySelector('.bag-in').dataset.codes) await send(CONFIG.update, { discount: CONFIG.offer.code }).catch(() => {}); };

// Adds one size. The shoe flies to the bag while Shopify answers.
export async function add(items, { image, from, where, buy } = {}) {
  where?.querySelectorAll('[data-oops]').forEach((p) => { p.hidden = true; });
  try { await Promise.all([send(CONFIG.add, { items }).then(useOffer), buy || flyToBag(image, from)]);
    if (buy) { location.href = CONFIG.checkout; return true; } openBag(); document.dispatchEvent(new CustomEvent('bag:add', { detail: items })); }
  catch (e) { if (where?.querySelector('[data-oops]')) oops(where, e); else { oops(drawer(), e); openBag(); } }
}

document.addEventListener('click', async (e) => {
  const g = e.target.closest('[data-gift-add]');
  if (g) { g.disabled = true; try { await send(CONFIG.add, { items: [{ id: +g.dataset.giftAdd, quantity: 1 }] }); if (g.closest('[data-cart-page]')) return location.reload(); drawer().querySelector('[data-close]').focus(); } catch (err) { oops(drawer(), err); g.disabled = false; } return; }
  const b = e.target.closest('[data-bag],[data-line]'); if (!b || e.metaKey || e.ctrlKey) return;
  if ('bag' in b.dataset) { if (document.querySelector('[data-cart-page]')) return; e.preventDefault(); return openBag(); }
  e.preventDefault();
  const page = b.closest('[data-cart-page]'), box = b.closest('.bag-in'), at = b.getAttribute('aria-label'); if (box.ariaBusy === 'true') return;
  box.ariaBusy = 'true';
  // One free kit per pair: a new pair brings one, a pair that goes takes its own along.
  const rows = [...box.querySelectorAll('li[data-many]')], many = (r) => +r.dataset.many, kit = rows.find((r) => r.dataset.kit), row = b.closest('li'), pairs = rows.filter((r) => r !== kit).reduce((n, r) => n + many(r), 0), left = pairs - many(row) + +b.dataset.to;
  const drop = kit && row !== kit && offerOn() && (left > pairs ? many(kit) === pairs : many(kit) > left);
  try { await send(CONFIG.change, { line: +b.dataset.line, quantity: +b.dataset.to }); if (drop) await send(CONFIG.change, { id: kit.dataset.kit, quantity: Math.max(left, many(kit) - pairs + left) }); if (page) return location.reload(); }
  catch (err) { oops(drawer(), err); box.ariaBusy = 'false'; return; }
  const next = [...drawer().querySelectorAll('[data-line]')].find((x) => x.getAttribute('aria-label') === at);
  (next || drawer().querySelector('[data-close]')).focus();
});

document.addEventListener('keydown', (e) => { if (e.key === ' ' && e.target.matches('[data-line]')) { e.preventDefault(); e.target.click(); } });

// Another size, without leaving the bag: the new pair goes in first, then the old one comes out.
document.addEventListener('change', async (e) => {
  const s = e.target.closest('[data-swap]'); if (!s) return;
  const box = s.closest('.bag-in'); box.ariaBusy = 'true';
  try { await send(CONFIG.add, { items: [{ id: +s.value, quantity: +s.dataset.many, properties: JSON.parse(s.dataset.props || '{}') }] }); await send(CONFIG.change, { id: s.dataset.swap, quantity: 0 }); if (box.closest('[data-cart-page]')) location.reload(); }
  catch (err) { oops(drawer(), err); box.ariaBusy = 'false'; }
});
