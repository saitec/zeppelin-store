// Search as you type, over the products already on the page. Names and colours count first, then
// what is written about them. Forgives a slip or two. Enter searches everything.
const tidy = (s) => s.toLowerCase().replace(/[’']/g, '').split(/[^a-z0-9]+/).filter(Boolean);
const slips = (a, b) => { let row = [...Array(b.length + 1).keys()]; for (let i = 1; i <= a.length; i++) { const next = [i]; for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] !== b[j - 1])); row = next; } return row[b.length]; };
const SMALL = new Set('a an the for in on of to and with under below my me is i'.split(' ')); // words that find nothing by themselves
const like = (w, t, loose = true) => t.startsWith(w) || (t.length > 3 && w.startsWith(t)) || (loose && w.length > 3 && slips(w, t) <= (w.length > 6 ? 2 : 1));
document.addEventListener('input', (e) => {
  const d = e.target.closest('#search'); if (!d) return; const typed = tidy(e.target.value), key = typed.filter((w) => !SMALL.has(w)), all = key.length ? key : typed, sizeless = all.filter((w) => !/^\d+$/.test(w)), q = all.length && !sizeless.length ? ['size'] : sizeless, rows = [...d.querySelectorAll('[data-find]')], helps = [...d.querySelectorAll('[data-help]')];
  const by = (els, key, loose) => els.filter((r) => { const t = tidy(r.dataset[key]); return q.every((w) => t.some((x) => like(w, x, loose))); });
  let hit = by(rows, 'name', false), link = q.length ? by(helps, 'help', false) : helps; for (const [key, loose] of [['find', false], ['name', true], ['find', true]]) if (!hit.length && !link.length) { hit = by(rows, key, loose); if (loose && !hit.length) link = by(helps, 'help', true); }
  // Not every word fits? Show what fits the most of them.
  if (!hit.length && !link.length && q.length > 1) { const score = rows.map((r) => { const t = tidy(r.dataset.name); return q.filter((w) => t.some((x) => like(w, x))).length; }), most = Math.max(...score); if (most) hit = rows.filter((_, i) => score[i] === most); }
  const none = !hit.length && !link.length;
  rows.forEach((r) => { r.hidden = !none && !hit.includes(r); }); helps.forEach((h) => { h.hidden = !none && !link.includes(h); }); d.querySelector('[data-none]').hidden = !none;
});
const early = document.querySelector('#search input'); if (early?.value) early.dispatchEvent(new Event('input', { bubbles: true })); // typed before this file arrived
