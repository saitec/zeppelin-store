// Renders the theme's Liquid the way Shopify does, for the hosted preview and the checks.
// It covers what this theme uses, not all of Shopify. Runs in Node and in the browser (the
// preview's pretend bag uses it to draw the real drawer).
import { Liquid, Tag, TagToken, Value, Hash, evalToken } from 'liquidjs';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const named = (args) => Object.fromEntries(args.filter(Array.isArray));
const attrs = (o) => Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== false).map(([k, v]) => ` ${k}="${esc(v === true ? '' : v)}"`).join('');
const inr = (c, always) => { const r = c / 100; return '₹' + r.toLocaleString('en-IN', { minimumFractionDigits: always || r % 1 ? 2 : 0, maximumFractionDigits: 2 }); };

// files: { 'sections/hero.liquid': '...' }. base: '' or '/zeppelin-store'. origin: for canonical links.
export function createEngine({ files, base = '', origin = '', store, assets = 'assets', settings: preset = {} }) {
  const asset = (n) => `${base}/${assets}/${n}`, url = (u) => (/^\/(?!\/)/.test(u) ? base + u : u);
  const parse = (s) => JSON.parse(s.replace(/^\s*\/\*[\s\S]*?\*\//, '')); // Shopify's editor adds a comment on top
  const strings = parse(files['locales/en.default.json']);
  const imgUrl = (i, w) => { if (i?.sizes && w) return i.src.replace(/-\d+(?=\.webp$)/, '-' + (i.sizes.find((x) => x >= w) || i.sizes.at(-1))); const s = typeof i === 'string' ? i : i?.src || ''; return s.startsWith('http') && w ? `${s}${s.includes('?') ? '&' : '?'}width=${w}` : s; };

  const L = new Liquid({ relativeReference: false, dynamicPartials: true, templates: Object.fromEntries(Object.entries(files).filter(([k]) => k.startsWith('snippets/')).map(([k, v]) => [k.slice(9, -7), v.replace(/{%-?\s*doc\s*-?%}[\s\S]*?{%-?\s*enddoc\s*-?%}/g, '')])) });
  const F = {
    asset_url: asset,
    stylesheet_tag: (u) => `<link href="${u}" rel="stylesheet" type="text/css" media="all">`,
    preload_tag: (u, ...a) => `<link rel="preload" href="${u}"${attrs(named(a))}>`,
    image_url: (i, ...a) => { const o = named(a); const f = { url: imgUrl(i, o.width), of: typeof i === 'object' ? i : null, toString() { return this.url; } }; return f; },
    image_tag: (u, ...a) => {
      const { widths, preload, ...o } = named(a), i = u.of || {}, w = +(String(u).match(/width=(\d+)/)?.[1] || i.width || 0);
      const set = i.sizes ? i.sizes.map((x) => `${imgUrl(i, x)} ${x}w`).join(', ') : widths && String(u).startsWith('http') && String(widths).split(',').map(Number).filter((x) => x <= (i.width || 1e9)).map((x) => `${imgUrl(i, x)} ${x}w`).join(', ');
      return `<img src="${esc(u)}"${attrs({ alt: i.alt || '', srcset: set || undefined, width: w || undefined, height: i.width ? Math.round((w * i.height) / i.width) : undefined, loading: 'lazy', ...o })}>`;
    },
    money: (c) => inr(c, true), money_with_currency: (c) => inr(c, true) + ' INR', money_without_trailing_zeros: (c) => inr(c), money_without_currency: (c) => (c / 100).toFixed(2),
    t: (k, ...a) => { let s = k.split('.').reduce((o, p) => o?.[p], strings); if (typeof s !== 'string') throw new Error('No words for ' + k); for (const [n, v] of Object.entries(named(a))) s = s.replaceAll(new RegExp(`{{\\s*${n}\\s*}}`, 'g'), () => (k.endsWith('_html') ? v : esc(v))); return s; },
    json: (v) => JSON.stringify(v ?? null)?.replace(/</g, '\\u003c'),
    handleize: (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-'),
    placeholder_svg_tag: () => '<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M20 65c20 0 25-25 35-25s8 15 25 18v12H20z" fill="currentColor" opacity=".3"/></svg>',
    payment_type_svg_tag: (t) => `<span>${t}</span>`, payment_button: () => '', default_errors: () => '', format_code: (c) => c,
    color_darken: (hex, by) => { const n = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255), hi = Math.max(...n), lo = Math.min(...n), l = (hi + lo) / 2, k = Math.max(0, l - by / 100) / l; return '#' + n.map((v) => Math.round(v * k * 255).toString(16).padStart(2, '0')).join(''); },
    structured_data: (p) => JSON.stringify({ '@context': 'http://schema.org/', '@type': 'ProductGroup', name: p.title, url: origin + url(p.url), hasVariant: (p.variants || []).map((v) => ({ '@type': 'Product', name: v.title, offers: { '@type': 'Offer', price: (v.price / 100).toFixed(2), priceCurrency: 'INR', availability: `http://schema.org/${v.available ? 'InStock' : 'OutOfStock'}` } })) }),
    time_tag: (d) => `<time>${esc(d)}</time>`, external_video_tag: () => '', video_tag: () => '', model_viewer_tag: () => '',
  };
  for (const [k, f] of Object.entries(F)) L.registerFilter(k, f);

  // {% form 'type', object, id: 'x' %} and {% paginate x by n %} wrap a block.
  const block = (name, parse, render) => L.registerTag(name, class extends Tag {
    constructor(token, rest, liquid, parser) {
      super(token, rest, liquid); this.templates = []; Object.assign(this, parse(token.args, liquid));
      while (rest.length) { const t = rest.shift(); if (t.kind === 4 && t.name === 'end' + name || t.name === 'end' + name) return; this.templates.push(parser.parseToken(t, rest)); }
      throw new Error(`{% ${name} %} is not closed`);
    }
    * render(ctx, em) { yield* render.call(this, ctx, em, (scope) => (function* (self) { ctx.push(scope); yield self.liquid.renderer.renderTemplates(self.templates, ctx, em); ctx.pop(); })(this)); }
  });
  const FORMS = { product: '/cart/add', contact: '/contact#contact_form', storefront_password: '/password' };
  block('form', (args) => ({ type: args.match(/'([\w]+)'/)[1], extra: Object.fromEntries([...args.matchAll(/([\w-]+):\s*'([^']*)'/g)].map((m) => [m[1], m[2]])) }),
    function* (ctx, em, inside) { em.write(`<form method="post" action="${url(FORMS[this.type])}" accept-charset="UTF-8"${attrs(this.extra)}><input type="hidden" name="form_type" value="${this.type}">`); yield* inside({ form: { errors: null, 'posted_successfully?': false } }); em.write('</form>'); });
  block('paginate', () => ({}), function* (ctx, em, inside) { yield* inside({ paginate: { pages: 1, current_page: 1 } }); });

  const byHandle = (h) => store.products.find((p) => p.handle === h) || null;
  // Turn what the theme editor saves (handles) into what Liquid sees (objects), with defaults filled in.
  const resolve = (defs, saved = {}) => Object.fromEntries((defs || []).filter((d) => d.id).map((d) => { let v = saved[d.id] ?? d.default ?? null; if (d.type === 'product') v = v && byHandle(v); if (d.type === 'link_list') v = store.menus[v] || { links: [] }; return [d.id, v]; }));
  const data = parse(files['config/settings_data.json']), settings = resolve(parse(files['config/settings_schema.json']).flatMap((g) => g.settings || []), { ...(typeof data.current === 'string' ? data.presets[data.current] : data.current), ...preset });
  const compiled = new Map();
  const compile = (path) => {
    if (compiled.has(path)) return compiled.get(path);
    const src = files[path]; if (src === undefined) throw new Error('Missing file ' + path);
    const m = src.match(/{%-?\s*schema\s*-?%}([\s\S]*?){%-?\s*endschema\s*-?%}/), out = { schema: m ? JSON.parse(m[1]) : {}, tpl: L.parse(m ? src.replace(m[0], '') : src) };
    compiled.set(path, out); return out;
  };
  const shopUrl = origin + base;
  const globals = (g = {}) => ({ settings, shop: { ...store.shop, url: shopUrl }, collections: Object.assign([...store.collections], { all: store.all }), routes: { root_url: base + '/', cart_url: `${base}/cart`, cart_add_url: `${base}/cart/add`, cart_change_url: `${base}/cart/change`, cart_update_url: `${base}/cart/update`, search_url: `${base}/search`, all_products_collection_url: `${base}/collections/all`, account_url: `${base}/account` }, cart: { item_count: 0, items: [], total_price: 0, original_total_price: 0, total_discount: 0, cart_level_discount_applications: [], currency: { iso_code: 'INR' } }, content_for_header: '', ...g });
  const run = (tpl, g, scope = {}) => L.renderSync(tpl, scope, { globals: g });

  function section(id, def, g) {
    const { schema, tpl } = compile(`sections/${def.type}.liquid`), types = Object.fromEntries((schema.blocks || []).map((b) => [b.type, b]));
    const blocks = (def.block_order || []).map((k) => ({ id: k, type: def.blocks[k].type, settings: resolve(types[def.blocks[k].type].settings, def.blocks[k].settings), shopify_attributes: '' }));
    return `<div id="shopify-section-${id}" class="shopify-section">${run(tpl, g, { section: { id, settings: resolve(schema.settings, def.settings), blocks } })}</div>`;
  }
  const group = (path, g) => { const t = parse(files[path]); return t.order.map((k) => section(k, t.sections[k], g)).join('\n'); };

  L.registerTag('section', { parse(t) { this.name = t.args.trim().slice(1, -1); }, render(ctx, em) { em.write(section(this.name, { type: this.name }, ctx.globals)); } });
  L.registerTag('sections', { parse(t) { this.name = t.args.trim().slice(1, -1); }, render(ctx, em) { em.write(group(`sections/${this.name}.json`, ctx.globals)); } });
  L.registerTag('layout', { parse() {}, render() {} });

  return {
    settings,
    section: (name, g) => section(name, { type: name }, globals(g)),
    page(template, path, g) {
      const t = parse(files[`templates/${template}.json`]), type = template.split('.')[0];
      const scope = globals({ request: { page_type: type, locale: { iso_code: 'en' }, path }, template: { name: type, suffix: template.split('.')[1] || null }, canonical_url: origin + url(path), page_title: store.shop.name, ...g });
      scope.content_for_layout = t.order.map((k) => section(k, t.sections[k], scope)).join('\n');
      return run(compile(`layout/${t.layout || 'theme'}.liquid`).tpl, scope);
    },
  };
}
