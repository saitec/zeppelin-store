// Our own page before payment: who you are and where it's going. Nothing is sent or kept
// anywhere until you continue. Then Shopify's payment page opens with it all filled in.
import { CONFIG } from './config.js';
import { stateOf } from './place.js';

const form = document.querySelector('form[data-checkout]'), KEY = 'zeppelin-checkout', f = (n) => form.elements[n];
try { const was = JSON.parse(sessionStorage.getItem(KEY) || '{}'); for (const k in was) if (f(k) && !f(k).value) f(k).value = was[k]; } catch { /* a private window */ }

const RULES = {
  email: (v) => /^\S+@\S+\.\S{2,}$/.test(v), phone: (v) => /^[6-9]\d{9}$/.test(v.replace(/\D/g, '').replace(/^(91|0)(?=\d{10}$)/, '')),
  zip: (v) => /^[1-8]\d{5}$/.test(v.replace(/\s/g, '')), first_name: (v) => v.trim(), last_name: (v) => v.trim(), address1: (v) => v.trim().length > 4, city: (v) => v.trim().length > 1, province: (v) => v,
};
const test = (el, quiet) => {
  const rule = RULES[el.name]; if (!rule) return true; const good = !!rule(el.value), p = document.getElementById(`${el.id}-e`);
  if (p.dataset.was) { p.textContent = p.dataset.was; delete p.dataset.was; }
  if (good || !quiet) { el.setAttribute('aria-invalid', String(!good)); p.hidden = good; }
  el.closest('label').classList.toggle('good', good); return good;
};
form.addEventListener('input', (e) => {
  const el = e.target; if (el.name === 'zip') { const s = stateOf(el.value.replace(/\s/g, '')); if (s) { f('province').value = s; test(f('province')); } }
  test(el, true); try { sessionStorage.setItem(KEY, JSON.stringify(Object.fromEntries(new FormData(form)))); } catch { /* a private window */ }
});
form.addEventListener('focusout', (e) => { if (e.target.value && !document.getElementById(`${e.target.id}-e`)?.dataset.was) test(e.target); }); // a question stays put, so the button under it doesn't move as you press it
form.addEventListener('submit', (e) => {
  e.preventDefault(); const bad = Object.keys(RULES).map(f).filter((el) => !test(el)); if (bad.length) return bad[0].focus();
  // A PIN from one state and an address in another: ask once, then take their word for it.
  const s = stateOf(f('zip').value.replace(/\s/g, '')), p = document.getElementById('co-province-e');
  if (s && s !== f('province').value && form.dataset.sure !== f('zip').value + f('province').value) { form.dataset.sure = f('zip').value + f('province').value; p.dataset.was ??= p.textContent; p.textContent = p.dataset.match.replace('[state]', s); p.hidden = false; f('province').closest('label').classList.remove('good'); return f('province').focus(); }
  const q = new URLSearchParams(), v = (n) => f(n).value.trim(); q.set('checkout[email]', v('email'));
  for (const k of ['first_name', 'last_name', 'address1', 'address2', 'city', 'province', 'zip', 'phone']) if (v(k)) q.set(`checkout[shipping_address][${k}]`, k === 'zip' ? v(k).replace(/\s/g, '') : k === 'phone' ? '+91' + v(k).replace(/\D/g, '').slice(-10) : v(k));
  q.set('checkout[shipping_address][country]', 'India');
  form.querySelector('.btn').ariaBusy = 'true'; document.dispatchEvent(new CustomEvent('checkout:go', { detail: q })); // the preview adds the bag here
  location.href = `${window.zeppelinPay || `${CONFIG.root}checkout`}?${q}`;
});
['email', ...Object.keys(RULES)].forEach((k) => f(k).value && test(f(k), true));
addEventListener('pageshow', () => { form.querySelector('.btn').ariaBusy = 'false'; });
