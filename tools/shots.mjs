// npm run shots: takes every picture in docs/screens from the built site (dist/site).
// Add 3d or flat to take only half of them, or "all bag,home" for some by name. The 3D ones go one at a time: they are heavy.
import { chromium } from 'playwright';
import { existsSync, mkdirSync } from 'node:fs';
import { serve } from './server.mjs';
const mode = process.argv[2] || 'all', { url, close } = await serve(), out = new URL('../docs/screens/', import.meta.url).pathname; mkdirSync(out, { recursive: true });
const start = (gl) => chromium.launch({ ...(existsSync('/opt/pw-browsers/chromium') ? { executablePath: '/opt/pw-browsers/chromium' } : {}), args: gl ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] : [], ...(process.env.HTTPS_PROXY ? { proxy: { server: process.env.HTTPS_PROXY, bypass: 'localhost' } } : {}) });
const plain = await start(false), gl = await start(true);
const to = (sel) => async (p) => { await p.locator(sel).first().evaluate((e) => scrollTo(0, e.getBoundingClientRect().top + scrollY - 60)); }, click = (...s) => async (p) => { for (const x of s) { await p.click(x); await p.waitForTimeout(700); } };
const SHOTS = [
  ['home', '/'], ['home-forest-dusk', '/', click('[data-pick="2"]', '[data-light=Dusk]')], ['home-voyager', '/', click('[data-pick="3"]')], ['home-night', '/', click('[data-pick="2"]', '[data-light=Night]')],
  ['statement', '/', to('.say')], ['shoes', '/', to('.tiles')], ['close-up', '/', async (p) => { await p.click('[data-detail]:nth-child(3)'); await to('.closer')(p); }], ['materials', '/', to('.layers')], ['size', '/', to('.fit')], ['questions', '/', to('.help')],
  ['voyager', '/products/voyager/', click('label:has([value="UK 8"])')], ['voyager-photos', '/products/voyager/', to('.shots')], ['altitude', '/products/altitude-forest-olive/'], ['mustard-photos', '/products/altitude-mustard-rust/', to('.shots')], ['mustard-story', '/products/altitude-mustard-rust/', to('.story')], ['voyager-story', '/products/voyager/', to('.beat:nth-of-type(2)')], ['forest-done', '/products/altitude-forest-olive/', to('.done')], ['women', '/products/voyager-women/'], ['care-kit', '/products/zeppelin-clean-sneaker-cleaning-kit/'],
  ['bag', '/products/voyager/', click('label:has([value="UK 8"])', '[data-submit]')], ['reserve', '/', async (p) => { await to('.tiles')(p); await p.click('.tile [data-reserve][data-size="9"]'); }], ['products', '/collections/all/'], ['search', '/search/'], ['not-found', '/nope/'],
];
const IN3D = /^(home|voyager$|altitude)/;
async function shot(n, path, act, d, o) {
  const live = IN3D.test(n), c = await (live ? gl : plain).newContext({ ...o, deviceScaleFactor: d === 'phone' ? 2 : 1, reducedMotion: 'reduce' }), p = await c.newPage();
  if (!live) await p.route('**/viewer.js', (r) => r.abort());
  await p.goto(url + path); if (live) await p.waitForSelector('.viewer.live', { timeout: 40000 });
  if (act) await act(p); await p.waitForTimeout(live ? 4500 : 1200);
  await p.evaluate(() => Promise.race([new Promise((r) => setTimeout(r, 9000)), Promise.all([...document.images].filter((i) => { const r = i.getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0 && i.checkVisibility(); }).map((i) => i.decode().catch(() => {})))]));
  await p.screenshot({ path: `${out}${n}-${d}.jpg`, type: 'jpeg', quality: 84, timeout: 60000 }); await c.close();
}
const LOOKS = [['laptop', { viewport: { width: 1440, height: 900 } }], ['phone', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }]];
let bad = 0; const take = async (list) => { for (const s of list) for (const l of LOOKS) await shot(...[s[0], s[1], s[2]], ...l).catch((e) => { bad++; console.log('FAIL', s[0], l[0], e.message.split('\n')[0]); }); };
const pick = process.argv[3]; if (pick) SHOTS.splice(0, 99, ...SHOTS.filter((s) => pick.split(',').includes(s[0])));
const flat = SHOTS.filter((s) => !IN3D.test(s[0])), deep = SHOTS.filter((s) => IN3D.test(s[0]));
if (mode !== '3d') await Promise.all([take(flat.filter((_, i) => i % 2)), take(flat.filter((_, i) => !(i % 2)))]);
if (mode !== 'flat') await take(deep);
await plain.close(); await gl.close(); close(); process.exit(bad ? 1 : 0);
