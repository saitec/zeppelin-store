// A scene that moves with your scrolling: the shoe stays put while the words go by, and the
// camera, the light and the colours follow the words. Without 3D the photo does the same.
import { lend, giveBack, spot } from './stage.js';

// Where each part is on the flat photo, for when there is no 3D: across, down, how close.
const FLAT = { stitches: [66, 55, 2.1], upper: [54, 60, 1.8], toe: [82, 68, 1.8], collar: [24, 30, 1.8], laces: [58, 34, 1.9], heel: [10, 52, 1.7], sole: [57, 88, 1.6], tag: [47, 24, 2] };

export function walk(root) {
  const host = root.querySelector('[data-walk-view]'), flat = host.querySelector('.flat'), pin = root.querySelector('[data-pin]'), steps = [...root.querySelectorAll('[data-step]')], dots = [...root.querySelectorAll('[data-go]')];
  const shoe = JSON.parse(root.dataset.walk || 'null'), fulls = [...root.querySelectorAll('[data-full]')]; let at = -1, here = false;
  const frame = () => { const s = at >= 0 && !root.querySelector('.full.on') && spot(); pin.hidden = !s; if (s) { pin.style.left = `${(s[0] * 100).toFixed(2)}%`; pin.style.top = `${(s[1] * 100).toFixed(2)}%`; } };
  // A photo opens only once it has arrived. Until then the picture before it stays.
  const photo = () => { const img = fulls.find((f) => +f.dataset.full === at)?.querySelector('img'); if (img && !img.complete) return img.addEventListener('load', photo, { once: true }); fulls.forEach((f) => f.classList.toggle('on', +f.dataset.full === at)); frame(); };
  const show = () => {
    const d = steps[Math.max(at, 0)].dataset, light = d.light || 'Noon', part = d.part || 'whole', f = FLAT[part];
    root.dataset.time = light; photo(); if (!shoe) return; flat.style.cssText = f ? `--x:${f[0]}%;--y:${f[1]}%;--z:${f[2]}` : '';
    if (here) lend(host, { shoe, part, light, field: getComputedStyle(root).getPropertyValue('--field').trim(), frame });
  };
  const go = (i) => { if (i === at) return; at = i; steps.forEach((s, n) => s.classList.toggle('on', n === i)); dots.forEach((b, n) => (n === i ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current'))); const row = dots[i]?.parentElement; row?.scrollTo({ left: dots[i].offsetLeft - (row.clientWidth - dots[i].offsetWidth) / 2, behavior: 'smooth' }); show(); };
  const mid = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) go(steps.indexOf(e.target)); }), { rootMargin: matchMedia('(max-width: 820px)').matches ? '-74% 0px -26%' : '-50% 0px' });
  steps.forEach((s) => mid.observe(s)); go(0);
  const soon = new IntersectionObserver(([e]) => { if (!e.isIntersecting) return; soon.disconnect(); root.classList.add('soon'); fulls.forEach((f) => { const i = f.querySelector('img'); if (i) i.loading = 'eager'; }); }, { rootMargin: '50% 0px' }); soon.observe(root);
  if (!shoe) return root.addEventListener('click', jump);
  // Borrow the shoe just before the scene arrives, and hand it back once the scene is well past.
  new IntersectionObserver(([e]) => { if (e.isIntersecting === here) return; here = e.isIntersecting; here ? show() : giveBack(); }, { rootMargin: '25% 0px' }).observe(root);
  root.addEventListener('click', jump);
  function jump(e) { const b = e.target.closest('[data-go]'); if (b) steps[dots.indexOf(b)].scrollIntoView({ block: matchMedia('(max-width: 820px)').matches ? 'start' : 'center' }); }
}
