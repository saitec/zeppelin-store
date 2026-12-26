// Small movements shared across the site. All of them are skipped for visitors who ask
// their device for less motion.
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

// Anything marked data-reveal gets the class "in" the first time it scrolls into view.
const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -12% 0px' });
export const reveal = (root) => root.querySelectorAll('[data-reveal]:not(.in)').forEach((el) => io.observe(el));

// The hero letters rise near the mouse, and jump outwards from the shoe when it lands.
export function letters(area) {
  if (calm) return;
  const set = (f) => area.querySelectorAll('.word:not([hidden]) path').forEach((p) => { const b = p.getBoundingClientRect(); p.style.setProperty('--lift', f(b.left + b.width / 2).toFixed(1)); });
  area.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' && !e.buttons) set((x) => 7 * Math.exp(-(((x - e.clientX) / (innerWidth * 0.11)) ** 2))); });
  area.addEventListener('pointerleave', () => set(() => 0));
  area.addEventListener('land', () => { set((x) => 6 * (1 - Math.abs(x / innerWidth - 0.5))); setTimeout(() => set(() => 0), 130); });
}

// A copy of the shoe arcs from where you tapped into the bag button.
export async function flyToBag(src, from) {
  const to = [...document.querySelectorAll('.bagbtn span')].find((x) => { const r = x.getBoundingClientRect(); return r.bottom > 0 && r.width && x.checkVisibility({ visibilityProperty: true }); }) || document.querySelector('.bagbtn span'); if (calm || !src || !from?.getBoundingClientRect || !to || !from.animate) return;
  const a = from.getBoundingClientRect(), b = to.getBoundingClientRect(), w = Math.min(a.width, 620), img = new Image();
  img.src = src; img.alt = ''; img.className = 'fly'; img.style.width = `${w}px`; document.body.append(img);
  const x0 = a.left + (a.width - w) / 2, y0 = a.top + a.height / 2 - w * 0.24, x1 = b.left + b.width / 2 - w / 2, y1 = b.top + b.height / 2 - w * 0.24;
  const at = (x, y, s, r) => `translate(${x}px,${y}px) scale(${s}) rotate(${r}deg)`;
  await img.animate([
    { transform: at(x0, y0, 1, 0), easing: 'cubic-bezier(.3,0,.5,1)' },
    { transform: at(x0 + (x1 - x0) * 0.35, Math.min(y0, y1) + 40, 0.62, -14), offset: 0.45, easing: 'cubic-bezier(.5,0,.8,.6)' },
    { transform: at(x1, y1, 0.04, 20) },
  ], { duration: 620 }).finished.catch(() => {});
  img.remove();
}
