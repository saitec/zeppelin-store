// Puts the 3D shoe on the page. The page is complete without it: the server sends a photo,
// and this swaps in the 3D version once everything else has loaded.
import { CONFIG } from './bag.js';

const root = document.documentElement;
let shown = null, time = 'Noon', viewer = null, booting = null;
export const colours = () => {
  const [field, ink] = time === 'Night' ? ['#17233b', '#f4efe6'] : [shown.field, shown.ink];
  root.style.setProperty('--field', field); root.style.setProperty('--ink', ink); root.dataset.time = time;
  document.querySelector('meta[name=theme-color]').content = field; viewer?.setField(field);
};

const webgl = () => { try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; } };
const quiet = () => new Promise((ok) => { const go = () => (window.requestIdleCallback || ((f) => setTimeout(f, 200)))(ok, { timeout: 1500 }); document.readyState === 'complete' ? go() : addEventListener('load', go, { once: true }); });
const near = (el) => new Promise((ok) => { const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { io.disconnect(); ok(); } }, { rootMargin: '200px' }); io.observe(el); });

// The home page has other shoes to pick from: have them ready.
const prepare = (v) => v.prepare([...document.querySelectorAll('[data-pick]')].map((b) => JSON.parse(b.dataset.shoe)).filter((s) => s.id !== shown.id && s.image));

export function mountStage(host) {
  shown = JSON.parse(host.dataset.stage); viewer = null; time = 'Noon';
  const flat = host.querySelector('.flat'), lite = !CONFIG.show3d || navigator.connection?.saveData || !shown.image || !webgl();
  if (lite) { host.closest('section,article').classList.add('no-3d'); return; }
  booting = (async () => {
    await near(host); await quiet();
    const { Viewer } = await import(CONFIG.viewer);
    const v = new Viewer(flat); if (!v.r) return;
    v.setField(shown.field); v.mount(host); viewer = v; const s = shown; await v.show(s, true); prepare(v); if (time !== 'Noon') v.setLight(time); colours();
  })().catch((e) => { viewer = null; console.warn('3D off:', e.message); host.closest('section,article').classList.add('no-3d'); });
}
export function showShoe(shoe, photo) {
  shown = shoe; colours();
  const flat = document.querySelector('.stage .flat');
  if (flat && photo) { flat.srcset = photo.srcset; flat.src = photo.src; flat.alt = shoe.alt; }
  viewer?.show(shoe).catch(() => {});
}
export const setLight = (t) => { time = t; colours(); viewer?.setLight(t); };
export const hop = (v) => viewer?.hop(v);
export const stageEl = () => document.querySelector('[data-stage]');
