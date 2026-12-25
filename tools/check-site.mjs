// Opens the built site like a visitor would and fails with one plain sentence per problem.
// Run after a build. The build knows its own address, so this also covers the one GitHub Pages uses.
import { chromium } from 'playwright';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { serve } from './server.mjs';

const { url, close } = await serve(), fails = [], notes = [];
const fail = (m) => { fails.push(m); console.log('FAIL  ' + m); }, ok = (m) => console.log('ok    ' + m), want = (yes, good, bad) => (yes ? ok(good) : fail(bad));
const PAGES = ['/', '/products/voyager/', '/products/voyager-women/', '/products/altitude/', '/products/sage/', '/products/zeppelin-clean-sneaker-cleaning-kit/', '/collections/all/', '/collections/', '/search/', '/cart/', '/pages/contact/', '/nope/'];
const browser = await chromium.launch({ ...(existsSync('/opt/pw-browsers/chromium') ? { executablePath: '/opt/pw-browsers/chromium' } : {}), args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const DOT = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');

// Shop photos live on thezeppelin.in, so they are swapped for a dot: the check should not depend on another site.
// Only a page opened with live: true gets 3D, and that job runs last, alone. Without a graphics
// card, several 3D shoes at once starve the machine and everything else times out.
async function open(path, { live, ...opts } = {}, init) {
  const c = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce', ...opts }), p = await c.newPage(); p.sent = []; p.problems = [];
  await c.route((u) => u.origin !== new URL(url).origin, (r) => (r.request().resourceType() === 'image' ? r.fulfill({ contentType: 'image/png', body: DOT }) : r.abort()));
  if (!live) await p.route('**/viewer.js', (r) => r.abort());
  p.on('pageerror', (e) => p.problems.push(e.message));
  p.on('response', (r) => { if (r.status() >= 400 && !(path === '/nope/' && r.url().endsWith('/nope/'))) p.problems.push(`${r.status()} for ${r.url()}`); r.request().sizes().then((s) => p.sent.push([r.url(), s.responseBodySize, r.request().resourceType()])).catch(() => {}); });
  if (init) await p.addInitScript(init);
  await p.goto(url + path); await p.waitForLoadState('load'); return p;
}
const done = (p) => p.context().close();
const jobs = [];
const job = (name, f) => jobs.push(async () => { try { await f(); } catch (e) { fail(`${name}: ${e.message.split('\n')[0]}`); } });

const links = new Set();
for (const path of PAGES) job(path, async () => {
  const p = await open(path, { viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true });
  const r = await p.evaluate(() => {
    const seen = (e) => e.checkVisibility?.() ?? true, say = (e) => e.textContent.trim().slice(0, 30);
    const scrolls = (e) => { for (; e; e = e.parentElement) if (/auto|scroll/.test(getComputedStyle(e).overflowX)) return true; return false; };
    return { over: document.documentElement.scrollWidth - document.documentElement.clientWidth, cut: [...document.querySelectorAll('h1,h2,h3,p,a,b,span,label,button,li,dt,dd,input,.wd')].filter((e) => seen(e) && !e.closest('.footword,.sr,.skip,dialog:not([open])') && e.getBoundingClientRect().width > 1 && (e.getBoundingClientRect().right > document.documentElement.clientWidth + 1 || e.getBoundingClientRect().left < -1) && !scrolls(e)).map(say), h1: document.querySelectorAll('h1').length,
      tiny: [...document.querySelectorAll('p,a,span,label,button,li,dt,dd')].filter((e) => seen(e) && e.children.length === 0 && e.textContent.trim() && parseFloat(getComputedStyle(e).fontSize) < 12).map(say),
      small: [...document.querySelectorAll('button,.btn,.sizes label')].filter((e) => seen(e) && e.getBoundingClientRect().height && e.getBoundingClientRect().height < 36).map(say),
      noalt: [...document.images].filter((i) => !i.hasAttribute('alt')).length, unnamed: [...document.querySelectorAll('button,a')].filter((e) => seen(e) && !e.textContent.trim() && !e.getAttribute('aria-label')).length,
      liquid: /\{\{|\{%|Liquid error|No words for/.test(document.documentElement.outerHTML), links: [...document.querySelectorAll('a[href]')].map((a) => a.href) };
  });
  r.links.forEach((l) => l.startsWith(url) && !l.includes('/nope/') && links.add(l.split('#')[0].split('?')[0]));
  const bad = [r.cut.length && `is cut off at the edge of a phone: ${r.cut[0] || 'a headline'}`, r.over > 0 && `scrolls sideways by ${r.over}px on a phone`, r.h1 !== 1 && `has ${r.h1} main headings`, r.tiny.length && `has text under 12px: ${r.tiny[0]}`, r.small.length && `has a button too small to tap: ${r.small[0]}`, r.noalt && `has ${r.noalt} images with no alt`, r.unnamed && `has ${r.unnamed} buttons or links with no name`, r.liquid && 'shows raw Liquid', p.problems.length && `broke: ${p.problems[0]}`].filter(Boolean);
  bad.length ? bad.forEach((b) => fail(`${path} ${b}`)) : ok(`${path} is sound on a phone`); await done(p);
});

job('buying', async () => {
  const p = await open('/products/voyager/'); await p.click('[data-submit]');
  want(!(await p.$eval('#bag', (d) => d.open)), 'no size, no sale', 'the bag opened without a size being chosen');
  await p.click('label:has([data-option][value="UK 8"])'); want(/Add to bag/.test(await p.textContent('[data-submit]')), 'choosing a size readies the button', 'choosing a size did not change the button');
  want(p.url().includes('variant=46779789967617'), 'the address remembers the size', 'the chosen size is not in the address');
  await p.click('[data-submit]'); await p.waitForSelector('#bag[open] li');
  want(/₹5,500/.test(await p.textContent('#bag .total')), 'the bag shows ₹5,500', 'the bag total is wrong');
  await p.click('#bag [data-to="2"]'); await p.waitForFunction(() => /11,000/.test(document.querySelector('#bag .total')?.textContent)); ok('two pairs come to ₹11,000');
  let went = ''; p.on('request', (r) => { if (r.isNavigationRequest()) went = r.url(); }); await p.click('#bag [name=checkout]').catch(() => {}); await p.waitForTimeout(500);
  want(went === 'https://thezeppelin.in/cart/46779789967617:2', 'checkout goes to the real shop with 2 × UK 8', `checkout went to ${went || 'nowhere'}`); await done(p);
});
job('bag', async () => {
  const p = await open('/'); await p.click('.tile [data-add="46779789934849"]'); await p.waitForSelector('#bag[open] li'); await p.click('#bag [data-to="0"]'); await p.waitForSelector('#bag .empty'); ok('sizes on the home page add, and the bag empties'); await done(p);
});
job('women', async () => {
  const p = await open('/products/voyager-women/'); await p.click('label:has([value="White"])'); await p.click('label:has([value="UK 5"])');
  want((await p.inputValue('form[data-buy] [name=id]')) === '50934160326913', 'two options pick the right pair', 'colour and size picked the wrong pair'); await done(p);
});
job('size finder', async () => {
  const p = await open('/'); await p.fill('#usual', '10'); await p.waitForFunction(() => document.querySelector('[data-fit-size]').textContent !== '7'); await p.click('[data-fit-add=men]'); await p.waitForSelector('#bag[open] li');
  want(/UK 9/.test(await p.textContent('#bag li')), 'usually UK 10 adds a UK 9', 'the size finder added the wrong size'); await done(p);
});
job('reserving', async () => {
  const p = await open('/'); await p.click('.tile [data-reserve][data-size="9"]'); const v = await p.evaluate(() => [document.querySelector('#reserve').open, document.querySelector('[data-reserve-shoe]').value, document.querySelector('#reserve input[type=radio]:checked')?.value]);
  want(v[0] && v[1] === 'Altitude, Mustard + Rust' && v[2] === '9', 'reserving fills in the shoe and size', `the reserve form opened with ${v}`); await done(p);
});
job('switching shoes', async () => {
  const p = await open('/', { reducedMotion: 'no-preference' }); await p.click('[data-pick="3"]'); await p.waitForTimeout(300);
  want(await p.evaluate(() => !document.querySelector('.word[data-for="3"]').hidden && getComputedStyle(document.documentElement).getPropertyValue('--field') === '#b3c290'), 'choosing the Sage turns the page green', 'the page did not follow the chosen shoe'); await done(p);
});
job('no 3D', async () => {
  const p = await open('/', {}, () => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, ...a) { return /webgl/.test(t) ? null : g.call(this, t, ...a); }; }); await p.waitForTimeout(2500);
  want(await p.evaluate(() => { const i = document.querySelector('.stage .flat'); return i.naturalWidth > 0 && getComputedStyle(i).visibility === 'visible' && document.querySelector('.no-3d'); }) && !p.problems.length && !p.sent.some(([u]) => /viewer\.js/.test(u)), 'without 3D you see the photo', 'without 3D support the shoe is missing'); await done(p);
});
job('no script', async () => {
  const p = await open('/products/voyager/', { javaScriptEnabled: false }); want(await p.isVisible('noscript select, form select[name=id]') && await p.isVisible('.stage .flat'), 'without script you can still choose and buy', 'without script there is no way to choose a size'); await done(p);
});
for (const [shoe, button] of [['voyager', '[data-submit]'], ['altitude', '.buy [data-reserve]'], ['sage', '.buy [data-reserve]']]) job(`${shoe} photos`, async () => {
  const p = await open(`/products/${shoe}/`, {}), all = await p.$$('.shot img[src*="/photos/"]');
  for (const i of all) { await i.scrollIntoViewIfNeeded(); await p.waitForFunction((e) => e.complete && e.naturalWidth > 0, i, { timeout: 8000 }); }
  await p.locator('.shot').nth(2).evaluate((e) => scrollTo(0, e.getBoundingClientRect().top + scrollY - 200));
  const seen = await p.locator(button).evaluate((e) => { const r = e.getBoundingClientRect(); return r.top > 0 && r.bottom < innerHeight; });
  want(all.length >= 4 && seen, `${shoe}: ${all.length} photos load, and the button stays beside them`, `${shoe}: ${all.length} photos, button ${seen ? 'in view' : 'out of view while looking at photos'}`); await done(p);
});
job('pictures', async () => {
  const p = await open('/'); for (const i of await p.$$('.tile img, .say-pic img')) { await i.scrollIntoViewIfNeeded(); await p.waitForFunction((e) => e.complete && e.naturalWidth > 0, i, { timeout: 8000 }); } ok('every shoe picture loads'); await done(p);
});

job('stories', async () => {
  for (const [shoe, beats] of [['altitude', 4], ['sage', 4], ['voyager', 4], ['voyager-women', 0]]) {
    const p = await open(`/products/${shoe}/`), n = await p.locator('.beat').count(), pics = await p.$$('.beat img'); let broken = 0;
    for (const i of pics) { await i.scrollIntoViewIfNeeded(); await p.waitForFunction((e) => e.complete, i, { timeout: 8000 }); if (!(await i.evaluate((e) => e.naturalWidth))) broken++; }
    want(n === beats && pics.length === beats && !broken, `${shoe}: ${beats ? `its story has all ${beats} pictures` : 'no story, as planned'}`, `${shoe}: the story shows ${n} parts and ${pics.length - broken} pictures, expected ${beats}`); await done(p);
  }
});

job('proof', async () => {
  const real = JSON.parse(readFileSync('shop/reviews.json', 'utf8')).voyager, own = '.buy .rating, .hero-buy:not([hidden]) .rating';
  for (const [path, stars] of [['/', 1], ['/products/voyager/', 1], ['/products/altitude/', 0], ['/products/sage/', 0], ['/products/voyager-women/', 0]]) {
    const p = await open(path), n = await p.locator(own).count(), said = n ? await p.locator(own).first().textContent() : '';
    want(n === stars && (!n || (said.includes(real.rating) && said.includes(`${real.count} reviews`))), `${path} ${stars ? 'shows the real rating' : 'claims no stars of its own'}`, `${path} shows "${said || 'no stars'}": only a shoe with reviews may show stars`);
    if (path === '/') want(await p.locator('.quotes figure').count() >= 3 && !/pairs sold/.test(await p.textContent('main')), 'reviews are there, and no sales figure is made up', 'the reviews are missing, or a sales figure has no number behind it');
    await done(p);
  }
});
job('offer', async () => {
  const at = (d) => `{ const D = Date; Date.now = () => D.parse('${d}'); }`;
  for (const [d, on] of [['2027-01-07T12:00:00+05:30', true], ['2027-01-08T00:30:00+05:30', false]]) { const p = await open('/', {}, at(d)); if (!(await p.locator('[data-offer-ends]').count())) { ok('no offer is running'); await done(p); return; } want((await p.locator('[data-offer-ends]').isVisible()) === on && await p.locator('.bar:visible').count() === 1, on ? 'the offer shows on its last day' : 'the offer is gone the day after', 'the offer shows at the wrong time'); await done(p); }
});
job('buying bar', async () => {
  const p = await open('/products/voyager/', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }), bar = p.locator('.stick'), was = await bar.isVisible();
  await p.locator('.story').scrollIntoViewIfNeeded(); await p.waitForTimeout(400); const now = await bar.isVisible(); await p.locator('[data-stick-buy]').click(); await p.waitForTimeout(400);
  const asked = await p.locator('.options').evaluate((e) => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }) && !(await p.$eval('#bag', (d) => d.open));
  await p.click('label:has([data-option][value="UK 8"])'); await p.locator('.story').scrollIntoViewIfNeeded(); await p.waitForTimeout(400); await p.locator('[data-stick-buy]').click(); await p.waitForSelector('#bag[open] li');
  want(!was && now && asked, 'the buying bar follows you down a phone, asks for a size, then adds the pair', `the buying bar: hidden at first ${!was}, shown later ${now}, asks for a size ${asked}`); await done(p);
});
job('old addresses', async () => {
  for (const [a, b] of [['altitude-mustard-rust', 'altitude'], ['altitude-forest-olive', 'sage']]) { const p = await open(`/products/${a}/`); await p.waitForURL(`**/products/${b}/`, { timeout: 5000 }); await done(p); } ok('the first addresses of the Altitude and Sage still work');
});

const speed = async () => {
  const p = await open('/', { live: true, viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true }, () => { window.__cls = 0; new PerformanceObserver((l) => l.getEntries().forEach((e) => { if (!e.hadRecentInput) window.__cls += e.value; })).observe({ type: 'layout-shift', buffered: true }); new PerformanceObserver((l) => { const e = l.getEntries().at(-1); window.__lcp = [e.startTime, e.element?.className?.baseVal ?? e.element?.className, e.url]; }).observe({ type: 'largest-contentful-paint', buffered: true }); });
  const early = await p.evaluate(() => performance.timing.loadEventEnd - performance.timing.navigationStart);
  // Pictures further down load when the browser likes, so only what the first view needs is counted.
  const seen = await p.evaluate(() => [...document.images].filter((i) => i.loading !== 'lazy').map((i) => i.currentSrc));
  const ours = (s) => s.filter(([u, , t]) => (t !== 'image' || seen.includes(u)) && !/demo\.js|viewer\.js|-2000\.webp/.test(u)), sum = (s) => s.reduce((n, [, b]) => n + b, 0) / 1024;
  await p.waitForSelector('.viewer.live', { timeout: 40000 }); const cls = await p.evaluate(() => window.__cls), lcp = await p.evaluate(() => window.__lcp);
  const first = ours(p.sent), js = sum(first.filter(([, , t]) => t === 'script')), all = sum(first);
  notes.push(`home page on a phone: ${all.toFixed(0)} KB before the 3D, ${js.toFixed(1)} KB of it script; loaded in ${early} ms here; layout shift ${cls.toFixed(3)}; largest item ${lcp[1] || lcp[2]}`);
  want(all < 190, `home page needs ${all.toFixed(0)} KB before the 3D`, `home page now needs ${all.toFixed(0)} KB before the 3D, over the 190 KB limit`);
  want(js < 8, `it runs on ${js.toFixed(1)} KB of script`, `first script grew to ${js.toFixed(1)} KB, over the 8 KB limit`);
  want(cls < 0.02, 'nothing jumps while loading', `the page jumps while loading (${cls.toFixed(3)})`);
  want(await p.evaluate(() => getComputedStyle(document.documentElement).colorScheme.includes('only')), 'forced dark mode leaves the colours alone', 'browsers with forced dark mode would repaint the page around the shoe: keep color-scheme "only light"');
  want(!p.problems.length, '3D starts cleanly', `3D page broke: ${p.problems[0]}`);
  // A shoe that isn't built yet shows as its photo, never as the shoe before it.
  await p.locator('[data-pick="3"]').evaluate((e) => e.click()); 
  const right = await p.waitForFunction(() => { const v = document.querySelector('.viewer'); return v.dataset.shoe === '3' || (!v.classList.contains('live') && /sage/.test(v.querySelector('.flat').currentSrc)); }, null, { timeout: 5000 }).then(() => true, () => false);
  want(right, 'a new shoe shows its photo while its 3D is made', 'the page changed name but still shows the old shoe');
  await p.waitForSelector('.viewer.live', { timeout: 40000 });
  // A graphics card can give up at any moment: the photo returns, then the 3D has one more try.
  const lose = () => p.evaluate(() => document.querySelector('.viewer canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext());
  await lose(); await p.waitForTimeout(200); const photo = await p.evaluate(() => !document.querySelector('.viewer.live') && document.querySelector('.stage .flat').getBoundingClientRect().width > 100);
  const back = await p.waitForSelector('.viewer.live', { timeout: 40000 }).then(() => true, () => false);
  want(photo && back, '3D comes back after the graphics card gives up', photo ? '3D never came back after the graphics card gave up' : 'nothing to see after the graphics card gave up'); await done(p);
};

const queue = [...jobs]; await Promise.all(Array.from({ length: 4 }, async () => { while (queue.length) await queue.shift()(); }));
await speed().catch((e) => fail(`3D and speed: ${e.message.split('\n')[0]}`));
const dead = []; for (const l of links) { const r = await fetch(l); if (!r.ok) dead.push(l.slice(url.length)); }
want(!dead.length, `${links.size} links on the site all work`, `dead links: ${dead.join(', ')}`);
const words = ['theme/sections', 'theme/snippets', 'theme/locales', 'theme/templates'].flatMap((d) => readdirSync(d).filter((f) => !f.startsWith('letter')).map((f) => [f, readFileSync(`${d}/${f}`, 'utf8')])).filter(([, s]) => s.includes('—')).map(([f]) => f);
// Every build's files need an address of their own, or a browser mixes old files with a new page.
const html = readFileSync('dist/site/index.html', 'utf8'), plain = html.match(/\/assets\/(?![0-9a-f]{10}\/)[^"& ]+/);
want(!plain, 'old and new files cannot mix', `${plain?.[0]} has no build number, so visitors can get an old copy`);
want(!words.length, 'no em dashes', `em dash in ${words.join(', ')}`);
await browser.close(); close(); notes.forEach((n) => console.log('note  ' + n));
console.log(fails.length ? `\n${fails.length} problem(s)` : '\nAll good'); process.exit(fails.length ? 1 : 0);
