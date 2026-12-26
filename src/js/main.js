import { reveal, letters } from './motion.js';
import { CONFIG } from './config.js';
import { add, openBag } from './bag.js';
import { mountStage, showShoe, setLight, hop, stageEl } from './stage.js';
import { digits } from './digits.js';
import { walk } from './walk.js';
import { look } from './look.js';
import { dates, usual, offerOn } from './place.js';

const press = (list, on) => list.forEach((b) => b.setAttribute('aria-pressed', b === on));
const once = (root, sel, f) => root.querySelectorAll(sel).forEach((el) => { if (el.dataset.ready) return; el.dataset.ready = 1; f(el); });

function hero(root) {
  const all = (s) => [...root.querySelectorAll(s)];
  letters(root);
  root.addEventListener('click', (e) => {
    const b = e.target.closest('[data-pick]'); if (!b || b.getAttribute('aria-pressed') === 'true') return;
    press(all('[data-pick]'), b);
    all('[data-for]').forEach((x) => { x.hidden = x.dataset.for !== b.dataset.pick; });
    showShoe(JSON.parse(b.dataset.shoe), b.querySelector('img'));
  });
}

function sizeFinder(root) {
  const q = (s) => root.querySelector(s), all = (s) => [...root.querySelectorAll(s)], stock = JSON.parse(q('[data-fit-variants]').textContent);
  let women = false, was = null;
  const range = q('#usual'), saved = usual(); if (saved >= 7 && saved <= 13) range.value = saved;
  range.addEventListener('change', () => { if (!women) usual(+range.value); });
  const buy = q('[data-fit-add=men]'), see = q('[data-fit-add=women]');
  const size = () => {
    range.min = women ? 3 : 7; range.max = women ? 8 : 13;
    const u = +range.value, order = women ? u : u - 1;
    const roll = (el, n) => { if (el.dataset.n === String(n)) return; el.dataset.n = n; el.dataset.roll = was === null ? '' : u > was ? 'up' : 'down'; el.innerHTML = digits(n); };
    roll(q('[data-usual]'), u); roll(q('[data-order]'), order); was = u;
    range.style.setProperty('--at', (u - range.min) / (range.max - range.min));
    if (buy) { const v = stock[order]; q('[data-fit-size]').textContent = order; buy.disabled = !v?.[1]; buy.dataset.add = v?.[0] || ''; }
    if (see && women) { const id = see.dataset.fitWomen.split(',').find((x) => x.startsWith(`${order}:`))?.split(':')[1]; see.textContent = see.dataset.text.replace('[uk]', order); see.href = see.href.split('?')[0] + (id ? `?variant=${id}` : ''); }
  };
  size(); range.addEventListener('input', size);
  root.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-fit]'); if (!b) return;
    women = b.dataset.fit === 'women'; press(all('button[data-fit]'), b); size();
    all('[data-note]').forEach((n) => { n.hidden = n.dataset.note !== b.dataset.fit; });
    all('[data-fit-add]').forEach((n) => { n.hidden = n.dataset.fitAdd !== b.dataset.fit; });
  });
}

// The size chart on the product page: say what you usually wear, and it picks the pair to order.
function sizeHelp(root, pick) {
  const d = root.querySelector('[data-size-help]'); if (!d) return () => {};
  const out = d.querySelector('[data-size-out]'), use = d.querySelector('[data-size-use]'), radios = [...d.querySelectorAll('[name=usually]')];
  const show = (n) => {
    const uk = n - d.dataset.down, size = `UK ${uk}`, row = d.querySelector(`tr[data-size="${size}"]`); if (!row) return;
    d.querySelectorAll('tr').forEach((t) => t.classList.toggle('on', t === row)); const [, eu, us] = [...row.children].map((c) => c.textContent);
    out.textContent = out.dataset.text.replace('[uk]', uk).replace('[eu]', eu).replace('[us]', us); use.hidden = false; use.textContent = use.dataset.text.replace('[uk]', uk); use.value = size;
  };
  const men = +d.dataset.down, known = men && usual(); radios.forEach((r) => { if (+r.value === known) { r.checked = true; show(known); } });
  d.addEventListener('change', (e) => { if (e.target.name === 'usually') { if (men) usual(+e.target.value); show(+e.target.value); } });
  use.addEventListener('click', () => { pick(use.value); d.close(); root.querySelector('.buy-buttons .btn').focus(); });
  root.querySelector('[data-size-open]')?.addEventListener('click', () => d.showModal());
  return () => (known ? `UK ${known - 1}` : '');
}

function product(root) {
  // A buying column taller than the screen scrolls to its end before it stops.
  const col = root.querySelector('.buy'); if (col) new ResizeObserver(() => { const at = col.querySelector('.price')?.getBoundingClientRect().top - col.getBoundingClientRect().top || 0; col.style.setProperty('--fit', `${Math.max(innerHeight - col.offsetHeight, at ? 8 - at : -9e3)}px`); }).observe(col); // a tall panel stops with the price at the top
  // On a phone, a small bar takes over once the real button has scrolled away.
  const stick = root.querySelector('[data-stick]'), real = root.querySelector('.buy-buttons .btn'), bars = document.querySelectorAll('[data-stick-buy]');
  if (stick && real) new IntersectionObserver(([e]) => { stick.hidden = e.isIntersecting; }).observe(real);
  // The row of links under the photos carries a buy button once the real one is gone.
  const jump = document.querySelector('[data-jump]');
  if (jump) {
    if (real) new IntersectionObserver(([e]) => jump.classList.toggle('past', !e.isIntersecting), { rootMargin: '0px 0px 99999px 0px' }).observe(real);
    const ls = [...jump.querySelectorAll('a[href^="#"]')], to = ls.map((a) => document.querySelector(a.hash));
    const io = new IntersectionObserver((es) => es.forEach((e) => { const a = ls[to.indexOf(e.target)]; if (e.isIntersecting) { ls.forEach((x) => x.removeAttribute('aria-current')); a.setAttribute('aria-current', 'true'); } else a.removeAttribute('aria-current'); }), { rootMargin: '-30% 0px -65%' });
    ls.forEach((a, i) => (to[i] ? io.observe(to[i]) : a.remove()));
  }
  const form = root.querySelector('form[data-buy]'), id = form?.querySelector('[name=id]'), btn = form?.querySelector('[data-submit]'), now = form?.querySelector('[data-now]'), gift = form?.querySelector('[data-gift]'); if (!btn) return;
  const variants = JSON.parse(root.querySelector('[data-variants]').textContent), picks = [...form.querySelectorAll('[data-option]')], groups = new Set(picks.map((p) => p.dataset.option)).size;
  const update = (first) => {
    const want = []; picks.forEach((p) => { if (p.checked) want[+p.dataset.option] = p.value; });
    // Cross out sizes that are gone, given what else is chosen.
    picks.forEach((p) => { const w = [...want]; w[+p.dataset.option] = p.value; p.closest('label').classList.toggle('gone', !variants.some((v) => v.available && w.every((x, i) => x === undefined || v.options[i] === x))); });
    const full = want.filter(Boolean).length === groups, v = groups ? full && variants.find((x) => x.options.every((o, i) => o === want[i])) : variants[0];
    const t = btn.dataset;
    btn.textContent = !full && groups ? t.pickText : !v ? t.noneText : v.available ? t.addText : t.outText;
    bars.forEach((b) => { b.textContent = btn.textContent; b.disabled = !!(full && !v?.available); });
    if (now) now.disabled = !!(full && !v?.available);
    btn.disabled = !!(full && !v?.available); id.disabled = !v; id.value = v?.id || '';
    if (v && !first) {
      const price = root.querySelector('[data-price]'); if (price) { const cut = v.deal && offerOn(); price.textContent = cut ? v.deal : v.price; if (cut) { const s = document.createElement('s'); s.textContent = v.price; price.append(' ', s); } else if (v.was) { const s = document.createElement('s'); s.textContent = v.was; price.prepend(s, ' '); } }
      const u = new URL(location); u.searchParams.set('variant', v.id); history.replaceState(history.state, '', u);
    }
    if (full) form.querySelectorAll('.options .err').forEach((e) => e.remove());
    // Show only the photos of the colour on show, as soon as the colour alone decides them.
    const like = variants.find((x) => want.every((w, i) => w === undefined || x.options[i] === w) && x.media), pics = root.querySelector('[data-pics]');
    if (like && pics?.querySelector(`[data-group="${like.media}"]`)) { const was = pics.dataset.on; pics.dataset.on = like.media; pics.querySelectorAll('[data-group]').forEach((p) => { p.hidden = !!p.dataset.group && p.dataset.group !== String(like.media); }); if (was !== pics.dataset.on) pics.scrollLeft = 0; }
  };
  const pick = (size) => { const p = picks.find((x) => x.value === size); if (p) { p.checked = true; update(); hop(); } };
  const mine = sizeHelp(root, pick)(), hint = root.querySelector('[data-size-hint]'), own = mine && !picks.some((p) => p.checked) && picks.find((p) => p.value === mine);
  if (own && hint) { own.checked = true; hint.hidden = false; }
  const asked = variants.find((v) => String(v.id) === new URLSearchParams(location.search).get('variant')); if (asked) picks.forEach((p) => { if (asked.options[+p.dataset.option] === p.value) p.checked = true; });
  update(true);
  bars.forEach((b) => b.addEventListener('click', () => form.requestSubmit(btn)));
  form.addEventListener('change', (e) => { if (e.target.matches('[data-option]')) { if (hint) hint.hidden = true; update(); hop(); } });
  form.addEventListener('submit', (e) => {
    e.preventDefault(); if (id.disabled) return;
    const from = stageEl() || root.querySelector('.pic img'); hop(4);
    const props = {}; new FormData(form).forEach((v, k) => { const m = k.match(/^properties\[(.+)\]$/); if (m && v) props[m[1]] = v; });
    const extra = gift?.checked && gift.checkVisibility() ? [{ id: +gift.value, quantity: 1 }] : [];
    add([{ id: +id.value, quantity: +(form.quantity?.value || 1), ...(form.selling_plan?.value ? { selling_plan: +form.selling_plan.value } : {}), ...(Object.keys(props).length ? { properties: props } : {}) }, ...extra], { buy: e.submitter === now && !!now, image: root.querySelector('.stage img, .pic img')?.currentSrc, from, where: form });
  });
}

// Show the reviews that talk about one thing.
function reviews(root) {
  const all = [...root.querySelectorAll('[data-topics]')], tabs = [...root.querySelectorAll('[data-topic]')], box = root.querySelector('.quotes');
  root.addEventListener('click', (e) => { const b = e.target.closest('[data-topic]'); if (!b) return; press(tabs, b); all.forEach((q) => { q.hidden = !!b.dataset.topic && !q.dataset.topics.split(',').map((t) => t.trim()).includes(b.dataset.topic); }); box.scrollLeft = 0; });
}

// Say what is missing right under it, in place of the browser's own bubble.
document.addEventListener('invalid', (e) => {
  const el = e.target; e.preventDefault(); if (el.type === 'hidden') return;
  const box = el.type === 'radio' ? el.closest('fieldset') : el.closest('label') || el, id = `need-${el.name.replace(/\W+/g, '-')}`; let p = document.getElementById(id);
  if (!p) { p = document.createElement('small'); p.id = id; p.className = 'err'; p.setAttribute('role', 'alert'); box.append(p); el.setAttribute('aria-describedby', id); el.addEventListener('input', () => p.remove()); if (el.type === 'radio') box.addEventListener('change', () => p.remove(), { once: true }); }
  p.textContent = el.type === 'radio' ? CONFIG.pick : el.dataset.need || el.validationMessage;
  if (el.form.querySelector(':is(input,select,textarea):invalid') === el) { box.scrollIntoView({ block: 'center' }); el.focus({ preventScroll: true }); }
}, true);

function start(root) {
  once(root, '[data-stage]', mountStage); once(root, '[data-hero]', hero);
  once(root, '[data-fit-finder]', sizeFinder); once(root, '[data-product]', product);
  once(root, '[data-walk]', walk); once(root, '[data-shots]', look); once(root, '[data-reviews]', reviews); dates(root);
  once(root, 'form[data-auto]', (f) => f.addEventListener('change', () => f.requestSubmit()));
  reveal(root);
}
start(document);
// On a phone the menu row tucks away once you scroll, and the bag stays in reach.
const head = document.createElement('i'); head.style.cssText = 'position:absolute;top:0;height:140px;width:1px'; document.body.prepend(head);
new IntersectionObserver(([e]) => document.documentElement.classList.toggle('scrolled', !e.isIntersecting)).observe(head);
let y = 0; addEventListener('scroll', () => { const d = scrollY - y; if (Math.abs(d) > 9) { y = scrollY; document.documentElement.classList.toggle('up', d < 0); } }, { passive: true }); // on a phone the menu comes back as you scroll up
const paying = () => { if (document.querySelector('form[data-checkout]')) import(CONFIG.checkoutJs); dates(document); };
paying(); document.addEventListener('preview:ready', paying);

document.addEventListener('click', (e) => {
  const t = e.target, find = document.getElementById('search');
  if (find && t.closest('[data-search]') && !e.metaKey && !e.ctrlKey) { e.preventDefault(); import(CONFIG.searchJs); find.showModal(); return find.querySelector('input').focus(); }
  if (t.matches('dialog.drawer') || t.closest('[data-close]')) return t.closest('dialog').close();
  const b = t.closest('button'); if (!b) return;
  if (b.dataset.light) { press([...b.parentElement.children], b); setLight(b.dataset.light); }
  if (b.dataset.add) { const img = b.closest('.tile')?.querySelector('img'); const kit = 'pair' in b.dataset && offerOn() && CONFIG.offer.gift; add([{ id: +b.dataset.add, quantity: 1 }, ...(kit ? [{ id: kit, quantity: 1 }] : [])], { image: img?.currentSrc, from: img }); }
  if ('fold' in b.dataset) b.ariaExpanded = b.ariaExpanded !== 'true';
  if (b.dataset.usual) usual(+b.dataset.usual);
  if (b.dataset.reserve) {
    const d = document.getElementById('reserve'); d.querySelector('[data-reserve-shoe]').value = b.dataset.reserve;
    const r = d.querySelector(`input[type=radio][value="${b.dataset.size}"]`); if (r) r.checked = true; hop(3); d.showModal();
  }
});
if (document.querySelector('#reserve [data-posted]')) document.getElementById('reserve').showModal();

// The theme editor swaps sections in and out without reloading the page.
document.addEventListener('shopify:section:load', (e) => { start(e.target); if (e.target.querySelector('.bag-in')) openBag(); });
document.addEventListener('shopify:section:select', (e) => { if (e.target.closest('#bag')) openBag(); });
document.addEventListener('shopify:section:deselect', (e) => { if (e.target.closest('#bag')) document.getElementById('bag').close(); });
