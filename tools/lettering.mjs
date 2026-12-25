// Turns headline words into outline artwork, one shape per letter, so the page can
// animate them. The font itself is never shipped: Barge Black's desktop licence allows
// finished outlined lettering but not embedding the font in a website.
//
//   npm run lettering -- /path/to/Barge-Black.otf
//
// Add a word below, run it, and lt('Your words') in src/lettering.js picks it up.
import opentype from 'opentype.js';
import { readFileSync, writeFileSync } from 'node:fs';

const LINES = [
  'ZEPPELIN', 'ALTITUDE', 'VOYAGER', 'Altitude', 'Voyager',
  // the tagline in src/config.js
  'Rooted in India. Designed for the world.',
  'Look closer at the Altitude', 'What’s in a Voyager', 'Find your Voyager size', 'Before you buy', 'Your bag',
  'Full-grain leather', 'Soft leather', 'Custom EVA', 'Natural rubber',
  ...process.argv.slice(3),
];
const buf = readFileSync(process.argv[2]);
const font = opentype.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
const k = 1000 / font.unitsPerEm, out = {};
for (const word of new Set(LINES.join(' ').split(/\s+/))) {
  const glyphs = font.stringToGlyphs(word), letters = []; let x = 0;
  glyphs.forEach((g, i) => {
    letters.push(g.getPath(x * k, 0, 1000).toPathData(0));
    x += g.advanceWidth + (glyphs[i + 1] ? font.getKerningValue(g, glyphs[i + 1]) : 0);
  });
  out[word] = [Math.round(x * k), letters];
}
writeFileSync(new URL('../src/lettering.json', import.meta.url), JSON.stringify(out));
const H = font.charToGlyph('H').getBoundingBox(), p = font.charToGlyph('g').getBoundingBox(), l = font.charToGlyph('l').getBoundingBox();
console.log(Object.keys(out).length, 'words; cap', H.y2 * k, 'ascender', l.y2 * k, 'descender', p.y1 * k);
