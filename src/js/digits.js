// The size finder's figures are our own drawing: heavy strokes on a small grid.
const D = ['M13 13H47V87H13Z', 'M10 13H32V97', 'M3 13H47V50H13V87H57', 'M3 13H47V87H3M16 50H47', 'M13 3V56H57M47 3V97', 'M57 13H13V46H47V87H3', 'M52 13H13V87H47V48H13', 'M3 13H45L24 97', 'M16 9H44V45H16ZM10 45H50V91H10Z', 'M47 52H13V13H47V87H8'];
export const digits = (n) => `<span class="sr">${n}</span><span class="digits" aria-hidden="true">${[...String(n)].map((c) => `<svg viewBox="0 0 60 100"><path d="${D[c]}"/></svg>`).join('')}</span>`;
