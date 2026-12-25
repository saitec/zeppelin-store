import { SHOES, bySlug } from '../data/shoes.js';
import { SHOP, rupees } from '../config.js';
import { LIGHTS } from '../viewer.js';
import { lt, digits } from '../lettering.js';
import { letters } from '../motion.js';

const price = (s) => (s.price ? rupees(s.price) : 'Price at launch');
export const drawingNote = (s) => (s.drawing ? '<small class="note">Drawing. Photograph to follow.</small>' : '');
export const lightSwitch = () => `<div class="lights" role="group" aria-label="Lighting">${Object.keys(LIGHTS).map((l, i) => `<button data-light="${l}" aria-pressed="${!i}">${l}</button>`).join('')}</div>`;

// x, y: where to look on the photo (0 to 1). z: how close to get.
const DETAILS = [
  ['The panels', 'Two tones, cut in long curves that lock together from heel to toe.', 0.5, 0.6, 1.4],
  ['The thread', 'Pale stitching follows every edge, so the curves read from across the street.', 0.25, 0.47, 2.1],
  ['The tag', 'Tan leather on the tongue, with the Z stamped in. The only logo on this side.', 0.46, 0.2, 2.2],
  ['The laces', 'Flat and off-white, wide enough to sit neatly over the tongue.', 0.62, 0.36, 2],
  ['The sole', 'Gum, textured along the wall and ribbed at the edge where it meets the road.', 0.36, 0.86, 1.9],
];

const LAYERS = [
  ['Upper', 'Full-grain leather', 'Netherlands'],
  ['Lining', 'Soft leather', 'India'],
  ['Footbed', 'Custom EVA', ''],
  ['Outsole', 'Natural rubber', ''],
];

export function homeView() {
  return `
  <section class="hero" aria-label="The shoes">
    <h1 class="word" data-word aria-live="polite"></h1>
    <div class="stage" data-stage></div>
    <div class="hero-foot">
      <div class="pick" role="group" aria-label="Choose a shoe">${SHOES.map((s) => `
        <button data-pick="${s.slug}" aria-pressed="false" aria-label="${s.line}, ${s.colour}"><img src="${s.image}" alt="" width="120" height="58"></button>`).join('')}</div>
      <div class="hero-buy"><p data-herotext></p><a class="btn" data-herolink></a></div>
      <div class="hero-tools"><span class="hint">Drag to turn it</span>${lightSwitch()}</div>
    </div>
  </section>

  <section class="say">
    <p class="big" data-reveal>${SHOP.tagline.map((t) => lt(t)).join('<br>')}</p>
    <svg class="stitch" viewBox="0 0 1200 60" preserveAspectRatio="none" aria-hidden="true" data-reveal><mask id="sew"><path class="sew" pathLength="1" d="M0 40C200 40 240 8 420 8S640 52 820 52 1040 20 1200 20"/></mask><path mask="url(#sew)" d="M0 40C200 40 240 8 420 8S640 52 820 52 1040 20 1200 20"/></svg>
    <p>Zeppelin makes sneakers finished by hand in India. There are three of them. One is white leather and goes with everything. Two are suede and don’t try to.</p>
  </section>

  <section id="shoes" class="tiles" aria-label="All three shoes">
    ${SHOES.map((s) => `
    <article class="tile" data-reveal style="--field:${s.field};--ink:${s.ink}">
      <a href="#/shoes/${s.slug}" aria-label="${s.line}, ${s.colour}">
        <h2>${lt(s.line.toUpperCase())}</h2>
        <img src="${s.image}" alt="${s.alt}" width="2000" height="960" loading="lazy">
      </a>
      <div class="tile-meta"><p><b>${s.colour}</b><span>${price(s)}</span></p>${drawingNote(s)}
        <div class="sizes" role="group" aria-label="Add ${s.line} ${s.colour} to bag, UK size">${s.sizes.map((z) => `<button data-add="${s.slug},${z}" aria-label="Add UK ${z}">${z}</button>`).join('')}</div>
        <span class="tap">Choose a UK size to add it to your bag</span>
      </div>
    </article>`).join('')}
  </section>

  <section class="closer" id="craft">
    <div class="closer-head"><h2 data-reveal>${lt('Look closer at the Altitude')}</h2>
      <div class="lights" role="group" aria-label="Colour">${['altitude-forest', 'altitude-mustard'].map((k, i) => `<button data-macro="${k}" aria-pressed="${!i}">${bySlug(k).colour}</button>`).join('')}</div></div>
    <div class="macro"><img data-macroimg src="${bySlug('altitude-forest').image}" alt="Close view of the Altitude" width="2000" height="960"></div>
    <div class="details">${DETAILS.map((d, i) => `<button data-detail="${d[2]},${d[3]},${d[4]}" aria-pressed="${!i}"><b>${d[0]}</b><span>${d[1]}</span></button>`).join('')}</div>
  </section>

  <section class="layers">
    <h2 data-reveal>${lt('What’s in a Voyager')}</h2>
    <dl data-reveal>${LAYERS.map(([a, b, c]) => `<div><dt>${a}</dt><dd>${lt(b)}</dd><dd class="from">${c}</dd></div>`).join('')}</dl>
    <div class="layers-foot"><p>Both leathers come from tanneries certified LWG Gold, the Leather Working Group’s top audit grade. The hides keep their full grain, so the upper creases and softens to the way you walk.</p><a class="btn" href="#/shoes/voyager">See the Voyager, ${rupees(bySlug('voyager').price)}</a></div>
  </section>

  <section class="fit" id="fit">
    <h2 data-reveal>${lt('Find your Voyager size')}</h2>
    <div class="fit-in">
      <div class="lights" role="group" aria-label="Fit"><button data-fit="men" aria-pressed="true">Men’s</button><button data-fit="women" aria-pressed="false">Women’s</button></div>
      <label for="usual">The UK size you usually wear</label>
      <input id="usual" type="range" min="7" max="13" value="8" step="1">
      <div class="fit-out" aria-live="polite"><p>Usually <b data-usual></b></p><p>Order <b data-order></b></p></div>
      <p data-fitnote></p>
    </div>
  </section>

  <section class="help" id="help">
    <h2 data-reveal>${lt('Before you buy')}</h2>
    <div>
      <details open><summary>Delivery</summary><p>Free on every prepaid order. ${SHOP.delivery}, anywhere in India. We don’t ship abroad yet.</p></details>
      <details><summary>Returns</summary><p>You have ${SHOP.returnsDays} days from delivery. Keep the shoes unworn, the seal intact and everything in its box, then write to <a href="mailto:${SHOP.email}">${SHOP.email}</a> with your order ID, the reason and your unboxing video. A courier collects from your door. Refunds take 2 to 3 working days.</p></details>
      <details><summary>Cleaning white leather</summary><p>Brush off dry dirt. Clean with a little Zeppelin Clean in water. Let the pair dry in the air, away from direct sun. The cleaning kit is ${rupees(SHOP.kitPrice)}: 100 ml of cleaner, a wooden brush and a microfibre cloth.</p></details>
      <details><summary>When the Altitude arrives</summary><p>The Altitude isn’t on sale yet. Add your colour and size to the bag and reserve it by email. You pay nothing now.</p></details>
    </div>
  </section>`;
}

export function bindHome(root, { viewer, setField }) {
  const q = (s) => root.querySelector(s), all = (s) => [...root.querySelectorAll(s)];
  const word = q('[data-word]');
  const press = (list, on) => list.forEach((b) => b.setAttribute('aria-pressed', b === on));

  const fitWord = () => {
    word.style.fontSize = '100px';
    const el = word.querySelector('.wd'); if (!el) return;
    // As wide as the page, unless that would leave no room for the shoe.
    word.style.fontSize = `${Math.min((100 * innerWidth * 0.955) / el.getBoundingClientRect().width, q('.hero').clientHeight * 0.72)}px`;
  };
  const pick = (slug) => {
    const s = bySlug(slug);
    word.innerHTML = lt(s.line.toUpperCase()); fitWord();
    press(all('[data-pick]'), q(`[data-pick="${slug}"]`));
    q('[data-herotext]').innerHTML = `<b>${s.colour}</b>${s.blurb}${drawingNote(s)}`;
    const a = q('[data-herolink]'); a.href = `#/shoes/${slug}`; a.textContent = s.price ? `Choose your size, ${rupees(s.price)}` : 'Reserve your size';
    setField(s); viewer.show(s);
  };
  viewer.mount(q('[data-stage]'));
  pick(SHOES[0].slug);
  addEventListener('resize', fitWord);

  letters(q('.hero'), word);

  const img = q('[data-macroimg]'), box = q('.macro');
  const look = (b) => {
    const [x, y, z] = b.dataset.detail.split(',').map(Number);
    press(all('[data-detail]'), b);
    const W = box.clientWidth, H = box.clientHeight, iw = img.offsetWidth, ih = img.offsetHeight;
    const s = Math.max(z, H / ih), clamp = (v, lo) => Math.min(0, Math.max(lo, v));
    img.style.transform = `translate(${clamp(W / 2 - x * iw * s, W - iw * s)}px,${H / 2 - y * ih * s}px) scale(${s})`;
  };
  const again = () => look(q('[data-detail][aria-pressed="true"]'));
  img.complete ? again() : img.addEventListener('load', again, { once: true });
  const ro = new ResizeObserver(again); ro.observe(box);

  let women = false, was = null;
  const size = () => {
    const r = q('#usual'); r.min = women ? 3 : 7; r.max = women ? 8 : 13;
    const u = +r.value; const roll = (el, n) => { if (el.dataset.n === String(n)) return; el.dataset.n = n; el.dataset.roll = was === null ? '' : u > was ? 'up' : 'down'; el.innerHTML = digits(n); };
    roll(q('[data-usual]'), u); roll(q('[data-order]'), women ? u : u - 1); was = u;
    r.style.setProperty('--at', (u - r.min) / (r.max - r.min));
    q('[data-fitnote]').textContent = women ? 'The women’s Voyager is true to size.' : 'The men’s Voyager runs roomy and a little wide. Go one size down.';
  };
  size(); q('#usual').addEventListener('input', size);

  root.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.pick) pick(b.dataset.pick);
    if (b.dataset.detail) look(b);
    if (b.dataset.macro) { press(all('[data-macro]'), b); img.src = bySlug(b.dataset.macro).image; box.parentElement.dataset.tone = b.dataset.macro; }
    if (b.dataset.fit) { women = b.dataset.fit === 'women'; press(all('[data-fit]'), b); size(); }
  });
  return () => { removeEventListener('resize', fitWord); ro.disconnect(); };
}
