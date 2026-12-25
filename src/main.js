import '@fontsource-variable/instrument-sans/index.css';
import './styles.css';
import { Viewer } from './viewer.js';
import { lt } from './lettering.js';
import { flyToBag, reveal } from './motion.js';
import { bySlug } from './data/shoes.js';
import { SHOP } from './config.js';
import { addToBag, initBag, openBag } from './bag.js';
import { homeView, bindHome } from './views/home.js';
import { shoeView, bindShoe } from './views/shoe.js';

const mark = '<svg class="mark" viewBox="0 0 40 40" aria-hidden="true"><path d="M9 3h28v12L20 37H3V9a6 6 0 0 1 6-6Z M37 25v12H28" fill="none" stroke="currentColor" stroke-width="4.5"/><path d="M27 10 13 29" stroke="currentColor" stroke-width="7"/></svg>';
document.getElementById('chrome').innerHTML = `
  <p class="bar">Free prepaid delivery across India. ${SHOP.returnsDays}-day returns, collected from your door.</p>
  <header class="top"><nav aria-label="Main"><a href="#shoes">Shoes</a><a href="#craft">Craft</a><a href="#fit">Size</a></nav>
  <a class="logo" href="#/" aria-label="Zeppelin, home">${mark}${lt('ZEPPELIN')}</a>
  <button class="bagbtn" data-bag>Bag <span data-count>0</span></button></header>`;
document.getElementById('foot').innerHTML = `
  <footer class="foot"><div class="foot-in"><p>${SHOP.tagline.join(' ')}</p>
  <nav aria-label="Footer"><a href="#shoes">Shoes</a><a href="#fit">Find your size</a><a href="#help">Delivery and returns</a><a href="mailto:${SHOP.email}">${SHOP.email}</a></nav></div>
  <div class="footword" aria-hidden="true" data-reveal>${lt('ZEPPELIN')}</div></footer>`;

const view = document.getElementById('view'), viewer = new Viewer();
// The page takes its colours from the shoe on show. At Night it goes dark instead.
let shown = null, time = 'Noon';
const paint = () => {
  const [field, ink] = time === 'Night' ? ['#17233b', '#f4efe6'] : [shown.field, shown.ink], root = document.documentElement;
  root.style.setProperty('--field', field); root.style.setProperty('--ink', ink); root.dataset.time = time;
  document.querySelector('meta[name=theme-color]').content = field; viewer.setField(field);
};
const setField = (s) => { shown = s; paint(); };
let current = null, cleanup = null;

// The shoe you picked goes to the bag first, then the bag opens.
const add = async (slug, size, from) => { await flyToBag(bySlug(slug).image, from); addToBag(slug, size); };

// Routes: #/ is home, #/shoes/<slug> is a shoe, #anything-else is a section of home.
function route(first) {
  const hash = location.hash, shoe = bySlug(hash.match(/^#\/shoes\/([\w-]+)/)?.[1]);
  const key = shoe ? shoe.slug : 'home';
  if (key !== current) {
    cleanup?.(); cleanup = null; current = key;
    const page = document.createElement('div'); // fresh node, so old listeners go with it
    page.innerHTML = shoe ? shoeView(shoe) : homeView(); view.replaceChildren(page);
    const ctx = { viewer, setField, addToBag: add };
    if (shoe) bindShoe(page, shoe, ctx); else cleanup = bindHome(page, ctx);
    time = 'Noon'; paint(); viewer.setLight(time);
    reveal(document);
    document.title = shoe ? `${shoe.line}, ${shoe.colour} | Zeppelin` : 'Zeppelin: sneakers handmade in India';
    scrollTo({ top: 0, behavior: 'instant' });
    if (!first) view.focus({ preventScroll: true });
  } else if (hash === '#/' || !hash) scrollTo({ top: 0 });
  if (!shoe && /^#[\w-]+$/.test(hash)) document.getElementById(hash.slice(1))?.scrollIntoView();
}

document.addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.light) { time = b.dataset.light; paint(); viewer.setLight(time); b.parentElement.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', x === b)); }
  if ('bag' in b.dataset) openBag();
  if (b.dataset.add) { const [slug, z] = b.dataset.add.split(','); add(slug, +z, b.closest('.tile').querySelector('img')); }
});
addEventListener('hashchange', () => route());
route(true); initBag();
