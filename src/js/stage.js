// Puts the 3D shoe on the page. The page is complete without it: the server sends a photo,
// and this swaps in the 3D version once everything else has loaded.
import { CONFIG } from './config.js';

const root = document.documentElement;
let shown = null, time = 'Noon', viewer = null, home = null, guest = null, wake = null;
export const colours = () => {
  const [field, ink] = time === 'Night' ? ['#17233b', '#f4efe6'] : [shown.field, shown.ink];
  root.style.setProperty('--field', field); root.style.setProperty('--ink', ink); root.dataset.time = time;
  document.querySelector('meta[name=theme-color]').content = field; if (!guest) viewer?.setField(field);
};

const webgl = () => { try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; } };
const quiet = () => new Promise((ok) => { const go = () => (window.requestIdleCallback || ((f) => setTimeout(f, 200)))(ok, { timeout: 1500 }); document.readyState === 'complete' ? go() : addEventListener('load', go, { once: true }); });
const near = (el) => new Promise((ok) => { wake = ok; const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { io.disconnect(); ok(); } }, { rootMargin: '200px' }); io.observe(el); });

// The home page has other shoes to pick from: have them ready.
const prepare = (v) => v.prepare([...document.querySelectorAll('[data-pick]')].map((b) => JSON.parse(b.dataset.shoe)).filter((s) => s.id !== shown.id && s.image));

const off = (host, why) => { viewer = null; console.warn('3D off:', why); host.closest('section,article').classList.add('no-3d'); };

export function mountStage(host, again) {
  if (!again) { shown = JSON.parse(host.dataset.stage); time = 'Noon'; } viewer = null; home = host;
  const flat = host.querySelector('.flat'), lite = !CONFIG.show3d || navigator.connection?.saveData || !shown.image || !webgl();
  if (lite) { host.closest('section,article').classList.add('no-3d'); return; }
  (async () => {
    await near(host); await quiet();
    const { Viewer } = await import(CONFIG.viewer);
    const v = new Viewer(flat); if (!v.r) throw new Error('no graphics');
    // If the graphics card gives up, the photo comes back. Try once more, then leave it at the photo.
    v.el.addEventListener('quit', (e) => { viewer = null; host.append(flat); v.el.remove(); v.r.dispose(); if (again) off(host, e.detail); else setTimeout(() => host.isConnected && mountStage(host, true), 1500); });
    v.setField(shown.field); v.mount(host); viewer = v; const s = shown; await v.show(s, true); if (v.dead) return; prepare(v).catch(() => {}); if (guest) place(); else { if (time !== 'Noon') v.setLight(time); colours(); }
  })().catch((e) => off(host, e.message));
}
// There is one 3D shoe on a page, because each one costs memory. A scene further down borrows
// it, and gives it back when the first one returns to the screen.
const place = () => { const g = guest; viewer.mount(g.host); viewer.onframe = g.frame; viewer.show(g.shoe).catch(() => {}); viewer.look(g.part); viewer.setField(g.field); viewer.setLight(g.light); };
export function lend(host, view) { guest = { host, ...view }; wake?.(); if (viewer) place(); }
export function giveBack() { if (!guest) return; guest = null; if (!viewer) return; viewer.onframe = null; viewer.look(null); viewer.mount(home); viewer.show(shown).catch(() => {}); viewer.setLight(time); colours(); }
export const spot = () => viewer?.el.classList.contains('live') && viewer.spot();
export function showShoe(shoe, photo) {
  shown = shoe; colours();
  const flat = document.querySelector('.stage .flat');
  if (flat && photo) { flat.srcset = photo.srcset; flat.src = photo.src; flat.alt = shoe.alt; }
  viewer?.show(shoe).catch(() => {});
}
export const setLight = (t) => { time = t; colours(); viewer?.setLight(t); };
export const hop = (v) => viewer?.hop(v);
export const stageEl = () => document.querySelector('[data-stage]');
