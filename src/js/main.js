import { reveal, letters } from './motion.js';
import { add, openBag } from './bag.js';
import { mountStage, showShoe, setLight, hop, stageEl } from './stage.js';
import { digits } from './digits.js';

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

function closer(root) {
  const box = root.querySelector('.macro'), all = (s) => [...root.querySelectorAll(s)];
  const look = () => {
    const b = root.querySelector('[data-detail][aria-pressed="true"]'); if (!b) return;
    const [x, y, z] = b.dataset.detail.split(',').map(Number), W = box.clientWidth, H = box.clientHeight;
    box.querySelectorAll('img').forEach((img) => {
      const iw = img.offsetWidth, ih = iw * 0.48; if (!iw) return;
      const s = Math.max(z, H / ih), left = Math.min(0, Math.max(W - iw * s, W / 2 - x * iw * s));
      img.style.transform = `translate(${left}px,${H / 2 - y * ih * s}px) scale(${s})`;
    });
  };
  new ResizeObserver(look).observe(box);
  root.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.detail) { press(all('[data-detail]'), b); look(); }
    if (b.dataset.macro) { press(all('[data-macro]'), b); root.dataset.tone = b.dataset.macro; }
  });
}

function sizeFinder(root) {
  const q = (s) => root.querySelector(s), all = (s) => [...root.querySelectorAll(s)], stock = JSON.parse(q('[data-fit-variants]').textContent);
  let women = false, was = null;
  const range = q('#usual'), buy = q('[data-fit-add=men]');
  const size = () => {
    range.min = women ? 3 : 7; range.max = women ? 8 : 13;
    const u = +range.value, order = women ? u : u - 1;
    const roll = (el, n) => { if (el.dataset.n === String(n)) return; el.dataset.n = n; el.dataset.roll = was === null ? '' : u > was ? 'up' : 'down'; el.innerHTML = digits(n); };
    roll(q('[data-usual]'), u); roll(q('[data-order]'), order); was = u;
    range.style.setProperty('--at', (u - range.min) / (range.max - range.min));
    if (buy) { const v = stock[order]; q('[data-fit-size]').textContent = order; buy.disabled = !v?.[1]; buy.dataset.add = v?.[0] || ''; }
  };
  size(); range.addEventListener('input', size);
  root.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-fit]'); if (!b) return;
    women = b.dataset.fit === 'women'; press(all('button[data-fit]'), b); size();
    all('[data-note]').forEach((n) => { n.hidden = n.dataset.note !== b.dataset.fit; });
    all('[data-fit-add]').forEach((n) => { n.hidden = n.dataset.fitAdd !== b.dataset.fit; });
  });
}

function product(root) {
  // A buying column taller than the screen scrolls to its end before it stops.
  const col = root.querySelector('.buy'); if (col) new ResizeObserver(() => col.style.setProperty('--fit', `${innerHeight - col.offsetHeight}px`)).observe(col);
  const form = root.querySelector('form[data-buy]'), id = form?.querySelector('[name=id]'), btn = form?.querySelector('[data-submit]'); if (!btn) return;
  const variants = JSON.parse(root.querySelector('[data-variants]').textContent), picks = [...form.querySelectorAll('[data-option]')], groups = new Set(picks.map((p) => p.dataset.option)).size;
  const update = (first) => {
    const want = []; picks.forEach((p) => { if (p.checked) want[+p.dataset.option] = p.value; });
    // Cross out sizes that are gone, given what else is chosen.
    picks.forEach((p) => { const w = [...want]; w[+p.dataset.option] = p.value; p.closest('label').classList.toggle('gone', !variants.some((v) => v.available && w.every((x, i) => x === undefined || v.options[i] === x))); });
    const full = want.filter(Boolean).length === groups, v = groups ? full && variants.find((x) => x.options.every((o, i) => o === want[i])) : variants[0];
    const t = btn.dataset;
    btn.textContent = !full && groups ? t.pickText : !v ? t.noneText : v.available ? t.addText : t.outText;
    btn.disabled = !!(full && !v?.available); id.disabled = !v; id.value = v?.id || '';
    if (v && !first) {
      const price = root.querySelector('[data-price]'); if (price) { price.textContent = v.price; if (v.was) { const s = document.createElement('s'); s.textContent = v.was; price.prepend(s, ' '); } }
      const u = new URL(location); u.searchParams.set('variant', v.id); history.replaceState(history.state, '', u);
    }
    // Show the photos of the colour on show, as soon as the colour alone decides them.
    const like = variants.find((x) => want.every((w, i) => w === undefined || x.options[i] === w) && x.media), pic = like && root.querySelector(`[data-media="${like.media}"]`);
    if (pic && !first && pic !== pic.parentNode.firstElementChild) { pic.parentNode.prepend(pic); }
  };
  update(true);
  form.addEventListener('change', (e) => { if (e.target.matches('[data-option]')) { update(); hop(); } });
  form.addEventListener('submit', (e) => {
    e.preventDefault(); if (id.disabled) return;
    const from = stageEl() || root.querySelector('.pic img'); hop(4);
    const props = {}; new FormData(form).forEach((v, k) => { const m = k.match(/^properties\[(.+)\]$/); if (m && v) props[m[1]] = v; });
    add([{ id: +id.value, quantity: +(form.quantity?.value || 1), ...(form.selling_plan?.value ? { selling_plan: +form.selling_plan.value } : {}), ...(Object.keys(props).length ? { properties: props } : {}) }], { image: root.querySelector('.stage img, .pic img')?.currentSrc, from, where: form });
  });
}

function start(root) {
  once(root, '[data-stage]', mountStage); once(root, '[data-hero]', hero); once(root, '[data-closer]', closer);
  once(root, '[data-fit-finder]', sizeFinder); once(root, '[data-product]', product);
  once(root, 'form[data-auto]', (f) => f.addEventListener('change', () => f.requestSubmit()));
  reveal(root);
}
start(document);

document.addEventListener('click', (e) => {
  const t = e.target;
  if (t.matches('dialog.drawer') || t.closest('[data-close]')) return t.closest('dialog').close();
  const b = t.closest('button'); if (!b) return;
  if (b.dataset.light) { press([...b.parentElement.children], b); setLight(b.dataset.light); }
  if (b.dataset.add) { const img = b.closest('.tile')?.querySelector('img'); add([{ id: +b.dataset.add, quantity: 1 }], { image: img?.currentSrc, from: img }); }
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
document.addEventListener('shopify:block:select', (e) => { if (e.target.matches('[data-detail]')) e.target.click(); });
