// Turns headline words into outline artwork (one shape per letter) and writes them into
// theme/snippets/lettering.liquid. The font is never shipped: Barge Black's desktop licence
// allows finished outlined lettering but not embedding the font in a website.
//
//   npm run lettering -- /path/to/Barge-Black.otf
//
// Add a word below and run it. A word that isn't here shows in bold Instrument Sans.
import opentype from 'opentype.js';
import { readFileSync, writeFileSync } from 'node:fs';

const LINES = [
  'ZEPPELIN ALTITUDE VOYAGER WOMEN KIT CLEAN', 'Zeppelin Altitude Voyager (Women)',
  'Rooted in India. Designed for the world.', 'Look closer at the Altitude', 'What’s in a Voyager', 'Find your Voyager size', 'Before you buy',
  'Full-grain leather', 'Soft leather', 'Custom EVA', 'Natural rubber',
  'Your bag', 'Reserve your pair', 'All shoes', 'Shoes', 'Products', 'More from Zeppelin', 'Clean Sneaker Cleaning Kit',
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
  whens.push(`    {%- when '${word}' -%}{%- assign w = ${Math.round(x * k)} -%}{%- assign d = '${letters.join('|')}' -%}`);
}
writeFileSync(new URL('../theme/snippets/lettering.liquid', import.meta.url), `{%- comment -%}
  Made by tools/lettering.mjs. Do not edit by hand.
  Headline text as drawn block letters, one path per letter so each can move.
  Screen readers and copy/paste get the plain text. Accepts: text
{%- endcomment -%}
{%- assign n = 0 -%}
{%- assign words = text | strip | replace: "'", '’' | split: ' ' -%}
<span class="lt"><span class="sr">{{ text | escape }}</span><span aria-hidden="true">
{%- for word in words -%}
  {%- assign d = '' -%}
  {%- case word -%}
${whens.join('\n')}
  {%- endcase -%}
  {%- if d == '' -%}<span class="wd plain">{{ word | escape }}</span>
  {%- else -%}
    {%- assign shapes = d | split: '|' -%}
    <svg class="wd" viewBox="0 -760 {{ w }} 960" style="--w:{{ w | divided_by: 1000.0 }}">
    {%- for p in shapes -%}<path style="--n:{{ n }}" d="{{ p }}"/>{%- assign n = n | plus: 1 -%}{%- endfor -%}
    </svg>
  {%- endif -%}{{ ' ' }}
{%- endfor -%}
</span></span>
`);
console.log(whens.length, 'words drawn');
