// Turns headline words into outline artwork (one shape per letter) and writes them into
// theme/snippets/letters-*.liquid. The font is never shipped: Barge Black's desktop licence
// allows finished outlined lettering but not embedding the font in a website.
//
//   npm run lettering -- /path/to/Barge-Black.otf
//
// Add a word below and run it. A word that isn't here shows in bold Instrument Sans.
import opentype from 'opentype.js';
import { readFileSync, writeFileSync } from 'node:fs';

const LINES = [
  'For women',
  'ZEPPELIN ALTITUDE SAGE VOYAGER WOMEN KIT CLEAN', 'Zeppelin Altitude Sage Voyager (Women)',
  'Made at home. Worn by the world.', 'What Voyager buyers say', '5.0 4.9 4.8 4.7 4.6 4.5 4.4 4.3 4.2 4.1 4.0', 'What’s in a Voyager', 'Find your Voyager size', 'Before you buy',
  'Full-grain leather', 'Soft leather', 'Custom EVA', 'Natural rubber',
  'Your bag', 'Reserve your pair', 'All shoes', 'Shoes', 'Products', 'More from Zeppelin', 'Clean Sneaker Cleaning Kit',
  'How a Voyager is made', 'Cut from full-grain leather', 'Stitched by hand', 'Leather inside, too', 'One pair, all week', 'Mustard, rust and one line of thread', 'Cut in curves', 'Edged in pale thread', 'Set on gum', 'Be first in it', 'Two greens and one line of thread', 'Forest and olive', 'Stamped with the Z',
  'Made for women', 'Gold on black', 'Four easy steps', 'Take a closer look', 'Follow the thread', 'Padded collar', 'Flat cotton laces', 'A heel that holds', 'Two tones of suede', 'Curved panels', 'Leather tag', 'Gum sole', 'Café run', 'Board meeting', 'The long way back', 'Festive evening', 'Keep them white', 'Check out', 'Your size',
  'Search', 'Page not found', 'Nothing here', 'News', 'Contact us', 'About us', 'Our story', 'Opening soon', 'Gift card',
  'Shipping policy', 'Refund policy', 'Privacy policy', 'Terms of service', 'Men Women Sneakers Collections',
];
const buf = readFileSync(process.argv[2]);
const font = opentype.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
const k = 1000 / font.unitsPerEm, whens = [];
for (const word of new Set(LINES.join(' ').split(/\s+/))) {
  const glyphs = font.stringToGlyphs(word), letters = []; let x = 0;
  if (glyphs.some((g) => !g.index)) { console.log('skipped, letters missing:', word); continue; }
  glyphs.forEach((g, i) => {
    letters.push(g.getPath(x * k, 0, 1000).toPathData(0));
    x += g.advanceWidth + (glyphs[i + 1] ? font.getKerningValue(g, glyphs[i + 1]) : 0);
  });
  whens.push(`  {%- when '${word}' -%}${Math.round(x * k)}|${letters.join('|')}`);
}
// Shopify limits how big and how branched one file may be, so the words are spread over a few.
const PARTS = ['a', 'b', 'c'], size = Math.ceil(whens.length / PARTS.length);
PARTS.forEach((part, i) => writeFileSync(new URL(`../theme/snippets/letters-${part}.liquid`, import.meta.url), `{%- comment -%} Made by tools/lettering.mjs. Do not edit by hand. Width, then the shape of each letter. Accepts: word {%- endcomment -%}
{%- case word -%}
${whens.slice(i * size, (i + 1) * size).join('\n')}
{%- endcase -%}
`));
writeFileSync(new URL('../theme/snippets/lettering.liquid', import.meta.url), `{%- comment -%}
  Made by tools/lettering.mjs. Do not edit by hand.
  Headline text as drawn block letters, one path per letter so each can move.
  Screen readers and copy/paste get the plain text. Accepts: text
{%- endcomment -%}
{%- assign n = 0 -%}
{%- assign words = text | strip | replace: "'", '’' | split: ' ' -%}
<span class="lt"><span class="sr">{{ text | escape }}</span><span aria-hidden="true">
{%- for word in words -%}
  {%- capture d -%}${PARTS.map((p) => `{% render 'letters-${p}', word: word %}`).join('')}{%- endcapture -%}
  {%- assign d = d | strip -%}
  {%- if d == '' -%}<span class="wd plain">{{ word | escape }}</span>
  {%- else -%}
    {%- assign shapes = d | split: '|' -%}
    <svg class="wd" viewBox="0 -760 {{ shapes.first }} 960" style="--w:{{ shapes.first | divided_by: 1000.0 }}">
    {%- for p in shapes offset: 1 -%}<path style="--n:{{ n }}" d="{{ p }}"/>{%- assign n = n | plus: 1 -%}{%- endfor -%}
    </svg>
  {%- endif -%}{{ ' ' }}
{%- endfor -%}
</span></span>
`);
console.log(whens.length, 'words drawn');
