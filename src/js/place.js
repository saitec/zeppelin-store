// Small facts worked out on the visitor's own device: dates, sizes, and which state a PIN is in.
import { CONFIG } from './config.js';

const DAY = 864e5;
export const arrives = (days) => new Intl.DateTimeFormat('en-IN', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Asia/Kolkata' }).format(Date.now() + days * DAY);
export const dates = (root) => root.querySelectorAll('[data-by]').forEach((el) => { const s = arrives(+el.dataset.by); if (el.textContent !== s) el.textContent = s; });

// The first two or three figures of a PIN say which state it is in.
const PIN = [[110, 'Delhi'], [121, 'Haryana', 136], [140, 'Punjab', 159], [160, 'Chandigarh'], [171, 'Himachal Pradesh', 177], [180, 'Jammu and Kashmir', 193], [194, 'Ladakh'], [201, 'Uttar Pradesh', 285], [244, 'Uttar Pradesh'], [246, 'Uttarakhand', 249], [263, 'Uttarakhand'], [301, 'Rajasthan', 345], [360, 'Gujarat', 396], [400, 'Maharashtra', 445], [403, 'Goa'], [450, 'Madhya Pradesh', 488], [490, 'Chhattisgarh', 497], [500, 'Telangana', 509], [515, 'Andhra Pradesh', 535], [560, 'Karnataka', 591], [600, 'Tamil Nadu', 643], [605, 'Puducherry'], [670, 'Kerala', 695], [682, 'Kerala'], [700, 'West Bengal', 743], [737, 'Sikkim'], [744, 'Andaman and Nicobar Islands'], [751, 'Odisha', 770], [781, 'Assam', 788], [790, 'Arunachal Pradesh', 792], [793, 'Meghalaya', 794], [795, 'Manipur'], [796, 'Mizoram'], [797, 'Nagaland', 798], [799, 'Tripura'], [800, 'Bihar', 855], [814, 'Jharkhand', 816], [825, 'Jharkhand', 835]];
export const stateOf = (pin) => { if (!/^[1-8]\d{5}$/.test(pin)) return ''; const n = +pin.slice(0, 3); return PIN.filter(([a, , b = a]) => n >= a && n <= b).sort((x, y) => (x[2] || x[0]) - x[0] - ((y[2] || y[0]) - y[0]))[0]?.[1] || ''; };

// The size you usually wear is remembered on this device only.
const KEY = 'zeppelin-usual';
export const usual = (n) => { try { if (n) localStorage.setItem(KEY, n); return +localStorage.getItem(KEY) || 0; } catch { return 0; } };
export const offerOn = () => !!CONFIG.offer?.code && Date.now() <= Date.parse(`${CONFIG.offer.ends}T23:59:59+05:30`);
