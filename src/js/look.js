// The photos, full screen: swipe or use the arrow keys, and tap to go in closer.
export function look(root) {
  const near = new IntersectionObserver(([e]) => { if (e.isIntersecting) { near.disconnect(); root.classList.add('soon'); } }, { rootMargin: '20% 0px' }); near.observe(root); // a phone waits with these until you get close
  const d = document.getElementById('look'), row = d?.querySelector('[data-row]'); if (!d) return;
  const shots = [...root.querySelectorAll('[data-shot]')], count = d.querySelector('[data-at]');
  const fill = () => { if (!row.children.length) shots.forEach((s) => { const f = document.createElement('div'), i = s.querySelector('img').cloneNode(); i.sizes = '100vw'; i.loading = 'lazy'; i.removeAttribute('style'); f.append(i); row.append(f); }); };
  const at = () => Math.round(row.scrollLeft / row.clientWidth), to = (n, smooth = true) => row.scrollTo({ left: n * row.clientWidth, behavior: smooth ? 'smooth' : 'instant' });
  const flat = () => row.querySelectorAll('.in').forEach((f) => f.classList.remove('in'));
  shots.forEach((s, n) => s.addEventListener('click', () => { fill(); d.showModal(); to(n, false); say(); }));
  const say = () => { count.textContent = `${at() + 1} / ${shots.length}`; };
  row.addEventListener('scroll', say, { passive: true });
  row.addEventListener('click', (e) => { const f = e.target.closest('div'); if (e.target.tagName !== 'IMG') return; const b = e.target.getBoundingClientRect(); e.target.style.transformOrigin = `${((e.clientX - b.left) / b.width) * 100}% ${((e.clientY - b.top) / b.height) * 100}%`; f.classList.toggle('in'); });
  d.addEventListener('click', (e) => { const b = e.target.closest('[data-turn]'); if (b) { flat(); to((at() + +b.dataset.turn + shots.length) % shots.length); } });
  d.addEventListener('keydown', (e) => { const k = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (k) { e.preventDefault(); flat(); to((at() + k + shots.length) % shots.length); } });
  d.addEventListener('close', () => { shots[at()]?.focus({ preventScroll: true }); flat(); });
}
