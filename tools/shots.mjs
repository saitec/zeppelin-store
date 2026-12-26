// npm run shots: takes every picture in docs/screens from the built site (dist/site).
// Add 3d or flat to take only half of them, or "all bag,home" for some by name. The 3D ones go one at a time: they are heavy.
import { chromium } from 'playwright';
import { existsSync, mkdirSync } from 'node:fs';
import { serve } from './server.mjs';
const mode = process.argv[2] || 'all', { url, close } = await serve(), out = new URL('../docs/screens/', import.meta.url).pathname; mkdirSync(out, { recursive: true });
const start = (gl) => chromium.launch({ ...(existsSync('/opt/pw-browsers/chromium') ? { executablePath: '/opt/pw-browsers/chromium' } : {}), args: gl ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] : [], ...(process.env.HTTPS_PROXY ? { proxy: { server: process.env.HTTPS_PROXY, bypass: 'localhost' } } : {}) });
const plain = await start(false), gl = await start(true);
const to = (sel) => async (p) => { await p.locator(sel).first().evaluate((e) => scrollTo(0, e.getBoundingClientRect().top + scrollY - 60)); }, click = (...s) => async (p) => { for (const x of s) { await p.click(x); await p.waitForTimeout(700); } };
const step = (n) => async (p) => { await p.locator('[data-step]').nth(n).evaluate((e) => e.scrollIntoView({ block: innerWidth < 821 ? 'start' : 'center' })); if (await p.locator('[data-walk]').first().getAttribute('data-walk')) await p.waitForSelector('[data-walk-view] .viewer.live', { timeout: 40000 }); };
const SHOTS = [
  ['home', '/'], ['home-altitude', '/', click('[data-pick="2"]')], ['home-sage', '/', click('[data-pick="3"]')], ['home-night', '/', click('[data-pick="3"]', '[data-light=Night]')],
  ['shoes', '/', to('.promises')], ['for-women', '/', to('#women')], ['week', '/', step(0)], ['week-night', '/', step(3)], ['reviews', '/', to('.reviews')], ['story', '/', to('.say')], ['materials', '/', to('.layers')], ['size', '/', to('.fit')], ['questions', '/', to('.help')],
  ['voyager', '/products/voyager/', click('label:has([value="UK 8"])')], ['voyager-photos', '/products/voyager/', to('.shots')], ['voyager-story', '/products/voyager/', to('.story')], ['home-closer', '/', click('[data-pick="2"]', '[data-closer]')], ['stitches', '/products/voyager/', step(1)], ['stitches-sage', '/products/sage/', step(1)], ['closer', '/products/voyager/', step(3)], ['size-chart', '/products/voyager/', click('[data-size-open]', 'label:has([name=usually][value="9"])')], ['care', '/products/voyager/', to('.care')], ['altitude', '/products/altitude/'], ['altitude-photos', '/products/altitude/', to('.shots')], ['altitude-story', '/products/altitude/', to('.story')], ['sage', '/products/sage/'], ['sage-story', '/products/sage/', to('.beat:nth-of-type(3)')], ['women', '/products/voyager-women/'], ['women-sole', '/products/voyager-women/', step(3)], ['care-kit', '/products/zeppelin-clean-sneaker-cleaning-kit/'],
  ['bag', '/products/voyager/', click('label:has([value="UK 8"])', '[data-submit]')], ['checkout', '/products/voyager/', async (p) => { await click('label:has([value="UK 8"])', '[data-now]')(p); await p.waitForURL('**/checkout/'); await p.waitForSelector('html[data-preview]'); }], ['reserve', '/', async (p) => { await to('.tiles')(p); await p.click('.tile [data-reserve][data-size="9"]'); }], ['products', '/collections/all/'], ['search', '/', click('[data-search]')], ['not-found', '/nope/'],
];
const IN3D = /^(home|voyager$|week|closer|stitches|altitude$|sage$)/;
async function shot(n, path, act, d, o) {
  const live = IN3D.test(n), c = await (live ? gl : plain).newContext({ ...o, deviceScaleFactor: d === 'phone' ? 2 : 1, reducedMotion: 'reduce' }), p = await c.newPage();
  if (!live) await p.route('**/viewer.js', (r) => r.abort());
  await p.goto(url + path); if (live) await p.waitForSelector('.viewer.live', { timeout: 40000 });
  if (act) await act(p); if (path === '/' && /^home/.test(n)) await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(live ? 4500 : 1200);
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
