import WORDS from './lettering.json';

// Headline text as drawn block letters: one <path> per letter, so each can move.
// Screen readers and copy/paste get the plain text. A word that has not been drawn
// yet (see tools/lettering.mjs) falls back to the body font in bold.
const TOP = 760, H = 960; // ascender, and ascender + descender
export function lt(text, cls = '') {
  let n = 0;
  const words = text.split(' ').map((w) => {
    const d = WORDS[w]; if (!d) return `<span class="wd plain">${w}</span>`;
    return `<svg class="wd" viewBox="0 ${-TOP} ${d[0]} ${H}" style="width:${d[0] / 1000}em">${d[1].map((p) => `<path style="--n:${n++}" d="${p}"/>`).join('')}</svg>`;
  });
  return `<span class="lt ${cls}"><span class="sr">${text}</span><span aria-hidden="true">${words.join(' ')}</span></span>`;
}

// The size finder's figures are our own drawing: heavy strokes on a small grid.
const D = ['M13 13H47V87H13Z', 'M10 13H32V97', 'M3 13H47V50H13V87H57', 'M3 13H47V87H3M16 50H47', 'M13 3V56H57M47 3V97', 'M57 13H13V46H47V87H3', 'M52 13H13V87H47V48H13', 'M3 13H45L24 97', 'M13 13H47V87H13ZM13 49H47', 'M47 52H13V13H47V87H8'];
export const digits = (n) => `<span class="sr">${n}</span><span class="digits" aria-hidden="true">${[...String(n)].map((c) => `<svg viewBox="0 0 60 100"><path d="${D[c]}"/></svg>`).join('')}</span>`;
