import { SHOES } from '../data/shoes.js';
import { SHOP, rupees } from '../config.js';
import { lt } from '../lettering.js';
import { drawingNote, lightSwitch } from './home.js';

export function shoeView(s) {
  return `
  <article class="pdp">
    <div class="pdp-stage"><div class="stage" data-stage></div><div class="hero-tools"><span class="hint">Drag to turn it</span>${lightSwitch()}</div></div>
    <div class="buy">
      <h1>${lt(s.line.toUpperCase())}</h1><p class="colour">${s.colour}</p>
      <p>${s.blurb}</p>${drawingNote(s)}
      <p class="price">${s.price ? rupees(s.price) : 'Price at launch'}</p>
      <form data-buy>
        <fieldset><legend>UK size</legend><div class="sizes">${s.sizes.map((z) => `<label><input type="radio" name="size" value="${z}" required><span>${z}</span></label>`).join('')}</div></fieldset>
        ${s.slug === 'voyager' ? '<p class="tip">Men’s sizing: go one down from your usual. <a href="#fit">Find your size</a></p>' : ''}
        <button class="btn">${s.price ? 'Add to bag' : 'Add to reserve'}</button>
      </form>
      <p class="tip">${s.price ? `Free prepaid delivery in ${SHOP.delivery}. ${SHOP.returnsDays}-day returns, collected from your door.` : 'Reserving is free. You pay nothing until launch.'}</p>
      <dl class="specs">${s.specs.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>
    </div>
  </article>
  <section class="tiles two" aria-label="The other shoes">${SHOES.filter((o) => o !== s).map((o) => `
    <article class="tile" data-reveal style="--field:${o.field};--ink:${o.ink}"><a href="#/shoes/${o.slug}"><h2>${lt(o.line.toUpperCase())}</h2><img src="${o.image}" alt="${o.alt}" width="2000" height="960"></a>
    <div class="tile-meta"><p><b>${o.colour}</b><span>${o.price ? rupees(o.price) : 'Price at launch'}</span></p></div></article>`).join('')}</section>`;
}
export function bindShoe(root, s, { viewer, setField, addToBag }) {
  setField(s); viewer.mount(root.querySelector('[data-stage]')); viewer.show(s);
  root.querySelector('.sizes').addEventListener('change', () => viewer.hop());
  root.querySelector('[data-buy]').addEventListener('submit', (e) => { e.preventDefault(); viewer.hop(4); addToBag(s.slug, +new FormData(e.target).get('size'), viewer.el); });
}
