// The bag. Shopify keeps it and renders it: every change sends one request, and the reply
// carries the drawer's fresh HTML (the Section Rendering API), so there is no second trip.
import { flyToBag } from './motion.js';
export const CONFIG = JSON.parse(document.getElementById('zeppelin')?.textContent || '{}');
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
  old.replaceWith(fresh);
  const n = fresh.dataset.items;
  document.querySelectorAll('[data-count]').forEach((el) => { if (el.textContent !== n) { el.textContent = n; el.classList.remove('bump'); void el.offsetWidth; if (+n) el.classList.add('bump'); } });
}
export const openBag = () => { if (!drawer().open) drawer().showModal(); };
const oops = (where, e) => { const p = where?.querySelector('[data-oops]'); if (p) { p.textContent = e.message; p.hidden = false; } };

// Adds one size. The shoe flies to the bag while Shopify answers.
export async function add(items, { image, from, where } = {}) {
  where?.querySelectorAll('[data-oops]').forEach((p) => { p.hidden = true; });
  try { await Promise.all([send(CONFIG.add, { items }), flyToBag(image, from)]); openBag(); document.dispatchEvent(new CustomEvent('bag:add', { detail: items })); }
  catch (e) { if (where?.querySelector('[data-oops]')) oops(where, e); else { oops(drawer(), e); openBag(); } }
}

document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-bag],[data-line]'); if (!b || e.metaKey || e.ctrlKey) return;
  if ('bag' in b.dataset) { if (document.querySelector('[data-cart-page]')) return; e.preventDefault(); return openBag(); }
  e.preventDefault();
  const page = b.closest('[data-cart-page]'), box = b.closest('.bag-in'), at = b.getAttribute('aria-label'); if (box.ariaBusy === 'true') return;
  box.ariaBusy = 'true';
  try { await send(CONFIG.change, { line: +b.dataset.line, quantity: +b.dataset.to }); if (page) return location.reload(); }
  catch (err) { oops(drawer(), err); box.ariaBusy = 'false'; return; }
  const next = [...drawer().querySelectorAll('[data-line]')].find((x) => x.getAttribute('aria-label') === at);
  (next || drawer().querySelector('[data-close]')).focus();
});
