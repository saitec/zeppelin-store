// Opens the built site like a visitor would and fails with one plain sentence per problem.
// Run after a build. The build knows its own address, so this also covers the one GitHub Pages uses.
import { chromium } from 'playwright';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { serve } from './server.mjs';

const { url, close } = await serve(), fails = [], notes = [];
const fail = (m) => { fails.push(m); console.log('FAIL  ' + m); }, ok = (m) => console.log('ok    ' + m), want = (yes, good, bad) => (yes ? ok(good) : fail(bad));
const PAGES = ['/', '/products/voyager/', '/products/voyager-women/', '/products/altitude/', '/products/sage/', '/products/zeppelin-clean-sneaker-cleaning-kit/', '/collections/all/', '/collections/', '/search/', '/cart/', '/pages/contact/', '/pages/checkout/', '/nope/'];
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

// The site is built with or without the shop's offer, depending on the day. Once it is over, what it promises can't be tested.
const { presets } = JSON.parse(readFileSync('theme/config/settings_data.json', 'utf8')), ENDS = Object.values(presets)[0].offer_ends, DEAL = Date.now() < Date.parse(`${ENDS}T23:59:59+05:30`);
const dealJob = (name, f) => (DEAL ? job(name, f) : notes.push(`“${name}” was not checked: the offer ended on ${ENDS}`));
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

const DAY = (d) => `{ const D = Date; Date.now = () => D.parse('${d}'); }`, RUNNING = DAY('2026-12-28T12:00:00+05:30');
dealJob('buying', async () => {
  const p = await open('/products/voyager/', {}, RUNNING); await p.click('[data-submit]');
  want(!(await p.$eval('#bag', (d) => d.open)), 'no size, no sale', 'the bag opened without a size being chosen');
  await p.click('[data-size-open]'); await p.click('label:has([name=usually][value="9"])'); await p.click('[data-size-use]');
  want(await p.isChecked('[data-option][value="UK 8"]') && /Add to bag/.test(await p.textContent('[data-submit]')), 'usually UK 9: the size chart picks UK 8 and readies the button', 'the size chart did not pick UK 8');
  want(p.url().includes('variant=46779789967617'), 'the address remembers the size', 'the chosen size is not in the address');
  await p.click('[data-submit]'); await p.waitForSelector('#bag[open] li'); const sum = async () => (await p.textContent('#bag .total:not(.small)')).replace(/\s+/g, ' ');
  want(/₹6,149 ?₹4,950/.test(await sum()) && /1,199/.test(await p.textContent('#bag .saved')), 'a pair and its free kit come to ₹4,950, saving ₹1,199, as the real shop charges', `the bag says ${await sum()}`);
  await p.selectOption('#bag [data-swap]', { label: 'UK 9' }); await p.waitForFunction(() => document.querySelector('#bag [data-swap]')?.selectedOptions[0].text === 'UK 9' && document.querySelectorAll('#bag .bag-in li').length === 2, null, { timeout: 8000 }); ok('the size can be changed in the bag');
  await p.selectOption('#bag [data-swap]', { label: 'UK 8' }); await p.waitForFunction(() => document.querySelector('#bag [data-swap]')?.selectedOptions[0].text === 'UK 8' && document.querySelectorAll('#bag .bag-in li').length === 2, null, { timeout: 8000 });
  await p.locator('#bag footer .btn').click(); await p.waitForURL('**/pages/checkout/'); await p.waitForSelector('form[data-checkout]');
  await p.click('.checkout form .btn'); want(await p.locator('.err:visible').count() === 8, 'missing details are pointed out, each beside its box', `${await p.locator('.err:visible').count()} of 8 missing details were pointed out`);
  for (const [k, v] of [['email', 'someone@example.com'], ['phone', '98765 43210'], ['first_name', 'Asha'], ['last_name', 'Rao'], ['address1', '12 Church Street'], ['zip', '560001'], ['city', 'Bengaluru']]) await p.fill(`[name=${k}]`, v);
  want((await p.inputValue('[name=province]')) === 'Karnataka', 'the PIN code fills in the state', 'the PIN code did not fill in the state');
  await p.selectOption('[name=province]', 'Kerala'); await p.click('.checkout form .btn'); want(/Karnataka/.test(await p.textContent('#co-province-e')) && /checkout/.test(p.url()), 'a PIN from another state is questioned once', 'a PIN code and a state that don’t match went through unquestioned'); await p.selectOption('[name=province]', 'Karnataka');
  await p.reload(); await p.waitForSelector('html[data-preview]'); want((await p.inputValue('[name=city]')) === 'Bengaluru', 'a reload keeps what was typed', 'a reload lost what was typed');
  let went = ''; p.on('request', (q) => { if (q.isNavigationRequest()) went = q.url(); }); await p.click('.checkout form .btn').catch(() => {}); await p.waitForTimeout(600);
  const u = new URL(went || 'http://nowhere'), g = (k) => u.searchParams.get(k), a = (k) => g(`checkout[shipping_address][${k}]`);
  want(u.origin + u.pathname === 'https://thezeppelin.in/cart/46779789967617:1,50158871576833:1' && g('discount') === 'NEWYEAR10' && g('checkout[email]') === 'someone@example.com' && a('first_name') === 'Asha' && a('province') === 'Karnataka' && a('zip') === '560001' && a('phone') === '+919876543210', 'payment opens on the real shop with the pair, the kit, the code and the address', `payment went to ${went || 'nowhere'}`); await done(p);
});
dealJob('buy it now', async () => {
  const p = await open('/products/voyager/', {}, RUNNING); await p.click('label:has([data-option][value="UK 7"])'); await p.click('summary:has-text("gift")'); await p.check('[name="properties[Gift wrap]"]'); await p.fill('[name="properties[Gift note]"]', 'Happy birthday'); await p.click('[data-now]'); await p.waitForURL('**/pages/checkout/'); await p.waitForSelector('.checkout aside li');
  want(/Happy birthday/.test(await p.textContent('.checkout aside')), '“Buy it now” goes straight to checkout, gift note and all', 'the gift note got lost on the way to checkout'); await done(p);
});
dealJob('widths', async () => { // the widths where a bar or a hint once pushed the page sideways
  const wide = []; for (const [w, u] of [[390, '/'], [393, '/products/voyager/'], [390, '/products/altitude/'], [821, '/products/altitude/'], [1024, '/products/voyager/']]) {
    const p = await open(u, { viewport: { width: w, height: 800 } }); await p.evaluate(() => document.querySelectorAll('.jump').forEach((e) => e.classList.add('past')));
    if (await p.evaluate(() => Math.max(document.documentElement.scrollWidth, ...[...document.querySelectorAll('.hero-foot, .jump .bagbtn')].filter((e) => e.checkVisibility()).map((e) => e.getBoundingClientRect().right))) > w) wide.push(`${u} at ${w}`); await done(p);
  }
  want(!wide.length, 'nothing sticks out at 390, 393, 821 or 1024 pixels', `too wide: ${wide.join(', ')}`);
});
dealJob('women', async () => { // the women's page shows one colour at a time, and every pair brings its own free kit
  const p = await open('/products/voyager-women/', {}, RUNNING), shown = () => p.$$eval('.pic', (l) => l.filter((e) => !e.hidden).map((e) => e.dataset.group)); const before = await shown();
  await p.click('.options label:has([value="White"])'); const after = await shown(); want(before.length > 3 && after.length > 3 && new Set(before).size === 1 && new Set(after).size === 1 && before[0] !== after[0], 'choosing a colour shows only that colour', `the photos mix colours (${before} then ${after})`);
  await p.click('.options label:has([value="UK 5"])'); await p.click('[data-submit]'); await p.waitForSelector('#bag[open] li'); await p.click('#bag [aria-label^="One more Zeppelin Voyager"]'); await p.waitForFunction(() => document.querySelector('#bag [data-kit]')?.dataset.many === '2', null, { timeout: 5000 }).catch(() => {});
  want((await p.getAttribute('#bag [data-kit]', 'data-many')) === '2' && /White/.test(await p.textContent('#bag li')), 'two pairs bring two free kits', 'a second pair did not bring its free kit');
  // An extra kit is paid for. Take a pair out with the space bar, and its free kit goes too: the extra one stays at one.
  await p.locator('#bag [data-kit] [data-line]').last().click(); await p.waitForFunction(() => document.querySelector('#bag [data-kit]').dataset.many === '3'); await p.locator('#bag li:not([data-kit]) [data-line]').first().focus(); await p.keyboard.press('Space');
  want(await p.waitForFunction(() => document.querySelector('#bag [data-kit]').dataset.many === '2', null, { timeout: 4000 }).then(() => true, () => false) && /1 free, 1 at/.test(await p.textContent('#bag [data-kit]')), 'a pair takes its free kit along, and an extra kit stays the only paid one', 'taking a pair out turned a free kit into a paid one'); await done(p);
});
job('scrolling scene', async () => {
  for (const [path, last] of [['/', 'Night'], ['/products/voyager/', 'Noon'], ['/products/altitude/', 'Noon'], ['/products/sage/', 'Noon']]) {
    const p = await open(path), n = await p.locator('[data-walk]').count(), dots = p.locator('[data-go]'), many = await dots.count(); await dots.last().evaluate((e) => e.click()); await p.waitForTimeout(500);
    want(n === 1 && many >= 4 && (await dots.last().getAttribute('aria-current')) === 'step' && (await p.getAttribute('[data-walk]', 'data-time')) === last, `${path} walks round the shoe in ${many} steps`, `${path}: the scrolling scene is stuck (${n} scenes, ${many} steps)`); await done(p);
  }
});
job('photos', async () => {
  const p = await open('/products/voyager/'); await p.locator('[data-shot]').nth(1).click(); await p.waitForTimeout(200); const a = await p.textContent('#look [data-at]'); await p.keyboard.press('ArrowRight'); await p.waitForTimeout(600); const b = await p.textContent('#look [data-at]'); await p.keyboard.press('Escape');
  want(/^2 /.test(a) && /^3 /.test(b) && !(await p.$eval('#look', (d) => d.open)), 'photos open full screen, turn with the arrow keys and close', `full-screen photos went ${a} then ${b}`); await done(p);
});
job('search', async () => {
  const p = await open('/'); await p.click('[data-search]'); await p.fill('#find', 'suede'); const n = await p.locator('#search [data-find]:visible').count(); await p.fill('#find', 'zzz');
  want(n === 2 && await p.locator('#search [data-none]').isVisible(), 'searching “suede” finds the Altitude and the Sage', `searching “suede” found ${n}`);
  const WANT = { mustard: 'Altitude', green: 'Sage', womens: 'Women', voyger: 'Voyager', shoelace: 'Kit', size: 'size', return: 'Returns', delivry: 'Delivery', 'leather shoes': 'Voyager', 'shoes for women': 'Women', 'size 9': 'size', 'cash on delivery': 'not cash' }, missed = [];
  for (const [q, a] of Object.entries(WANT)) { await p.fill('#find', q); const got = await p.locator('#search [data-find]:visible, #search [data-help]:visible').allTextContents(); if (!got.length || !got.some((t) => t.includes(a)) || got.length > 2) missed.push(q); }
  for (const [q, n] of [['shoes for men', 3], ['running shoes under 5000', 4]]) { await p.fill('#find', q); if (await p.locator('#search [data-find]:visible').count() !== n || await p.locator('#search [data-none]').isVisible()) missed.push(q); }
  want(!missed.length, 'search understands colours, slips and questions', `search went wrong on: ${missed.join(', ')}`); await done(p);
});
job('review topics', async () => {
  const p = await open('/'), all = await p.locator('.quotes figure:visible').count(); await p.click('[data-topic=Work]'); const n = await p.locator('.quotes figure:visible').count(); want(all === 9 && n > 0 && n < all, `all 9 reviews are there, ${n} of them about work`, `reviews: ${all} in all, ${n} about work`); await done(p);
});
dealJob('bag', async () => {
  const p = await open('/'); await p.click('.tile [data-add="46779789934849"]'); await p.waitForSelector('#bag[open] li'); want(await p.locator('#bag li').count() === 2 && /4,950/.test(await p.textContent('#bag .total:not(.small)')), 'a size tapped on the home page brings its free kit', 'the home page left the free kit out'); await p.click('#bag [data-to="0"]'); await p.waitForSelector('#bag .empty'); ok('taking the pair out takes its free kit along'); await done(p);
});
job('women', async () => {
  const p = await open('/products/voyager-women/'); await p.click('label:has([value="White"])'); await p.click('label:has([value="UK 5"])'); const women = p.inputValue('form[data-buy] [name=id]'); await women;
  await done(p); const q = await open('/products/voyager-women/'); await q.click('[data-submit]'); want(/Pick a size first/.test(await q.textContent('form[data-buy] .err')), 'without a size, the page says so under the sizes', 'nothing says that a size is missing'); await done(q);
  want(await women === '50934160326913', 'two options pick the right pair', 'colour and size picked the wrong pair');
  const s = await open('/'); await s.click('[data-fit=women]'); await s.click('[data-fit-add=women]'); await s.waitForURL(/voyager-women\/?\?variant=/); want(await s.locator('[data-option][value="UK 8"]').isChecked(), 'the women’s size finder carries the size over', 'the women’s size finder lost the size'); await done(s);
  const ld = readFileSync('dist/site/products/voyager/index.html', 'utf8'); want((DEAL ? /"price":4950/ : /"price":5500/).test(ld) && (ld.match(/"@type":"Review"/g) || []).length === 9, 'search engines get the price people pay, and the nine reviews', 'the data for search engines is off');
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
  for (const [shoe, beats] of [['altitude', 3], ['sage', 3], ['voyager', 3], ['voyager-women', 0]]) {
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
dealJob('offer', async () => {
  for (const [d, on] of [['2027-01-07T12:00:00+05:30', true], ['2027-01-08T00:30:00+05:30', false]]) {
    const p = await open('/products/voyager/', {}, DAY(d)), price = (await p.locator('.buy .price').innerText()).replace(/\s+/g, ' ').trim(), gift = await p.locator('.buy .gift').isVisible(), bar = await p.locator('.bar:visible').innerText();
    await p.click('label:has([data-option][value="UK 8"])'); await p.click('[data-submit]'); await p.waitForSelector('#bag[open] li'); const total = (await p.textContent('#bag .total:not(.small)')).replace(/\s+/g, ' ');
    want(on ? /^₹4,950 (Was )?₹5,500$/.test(price) && gift && /NEWYEAR10/.test(bar) && /4,950/.test(total) : price === '₹5,500' && !gift && !/NEWYEAR10/.test(bar) && /₹5,500/.test(total) && !/4,950/.test(total), on ? 'the offer shows on its last day, in the price and in the bag' : 'the day after, the price, kit, banner and bag are back to normal', `on ${d.slice(0, 10)} the page says ${price}, kit ${gift}, banner "${bar}", bag ${total}`); await done(p);
  }
});
job('buying bar', async () => {
  const p = await open('/products/voyager/', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }), bar = p.locator('.stick'), was = await bar.isVisible(); await p.locator('.buy-buttons .btn').first().scrollIntoViewIfNeeded(); await p.waitForTimeout(400); const beside = await bar.isVisible();
  await p.locator('.story').scrollIntoViewIfNeeded(); await p.waitForTimeout(400); const now = await bar.isVisible(); await p.locator('.stick [data-stick-buy]').click(); await p.waitForTimeout(400);
  const asked = await p.locator('.options').evaluate((e) => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }) && !(await p.$eval('#bag', (d) => d.open));
  await p.click('label:has([data-option][value="UK 8"])'); await p.locator('.story').scrollIntoViewIfNeeded(); await p.waitForTimeout(400); await p.locator('.stick [data-stick-buy]').click(); await p.waitForSelector('#bag[open] li');
  want(was && !beside && now && asked, 'on a phone a buy button is always in reach, never twice, asks for a size, then adds the pair', `the buying bar: there at first ${was}, there beside the real button ${beside}, shown later ${now}, asks for a size ${asked}`); await done(p);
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
  // Going closer lights the thread: warm, bright dots where there were none. Going back brings the daylight back.
  const lit = async () => { await p.waitForTimeout(4500); const png = await p.locator('.stage').first().screenshot({ timeout: 60000 }); return p.evaluate(async (b) => { const i = new Image(); i.src = b; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d'); x.drawImage(i, 0, 0); const d = x.getImageData(0, 0, c.width, c.height).data; let n = 0; for (let k = 0; k < d.length; k += 4) if (d[k] > 235 && d[k + 1] > 165 && d[k + 2] < 190 && d[k] - d[k + 2] > 60) n++; return n; }, 'data:image/png;base64,' + png.toString('base64')); };
  const press = () => p.locator('[data-closer]').first().evaluate((b) => b.click()), dull = await lit(); await press(); const bright = await lit(), dark = await p.evaluate(() => document.documentElement.dataset.time); await press(); const time = await p.evaluate(() => document.documentElement.dataset.time);
  want(bright > dull + 300 && dark === 'Night' && time === 'Noon', 'going closer lights the stitches', `going closer didn't light the stitches (${dull} warm dots before, ${bright} after, ${dark} then ${time})`);
  // Turned as far as it goes, on a machine this slow, the shoe must still be there, with the way to its photos.
  const r = await p.locator('.stage').first().boundingBox(), x = r.x + r.width / 2, y = r.y + r.height / 2; await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x - 380, y, { steps: 5 }); await p.mouse.up(); await p.waitForTimeout(3000);
  want(!p.problems.length && await p.locator('.viewer.live').count() === 1 && /#photos$/.test(await p.locator('.hint.every a').getAttribute('href').catch(() => '')), 'turning the shoe all the way keeps it there, and offers the photos', `turning the shoe broke it: ${p.problems[0] || 'no way to the photos'}`);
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
