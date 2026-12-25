// Serves dist/site the way GitHub Pages does: gzip, folder indexes, a 404 page, any sub-path.
import { createServer } from 'node:http';
import { gzipSync } from 'node:zlib';
import { readFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
const DIR = fileURLToPath(new URL('../dist/site', import.meta.url));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff2': 'font/woff2' };
// The build notes which sub-path it was made for, so it is always served where it expects to be.
export const serve = (port = 0, base = readFileSync(join(DIR, '../base'), 'utf8')) => new Promise((ok) => {
  const s = createServer(async (q, r) => {
    let p = decodeURIComponent(q.url.split('?')[0]); if (!p.startsWith(base)) { r.writeHead(404); return r.end(); }
    p = normalize(p.slice(base.length) || '/'); if (p.includes('..')) { r.writeHead(400); return r.end(); }
    let file = join(DIR, p.endsWith('/') ? p + 'index.html' : p), code = 200, body;
    try { body = await readFile(extname(file) ? file : join(file, 'index.html')); if (!extname(file)) file += '.html'; } catch { code = 404; file = '404.html'; body = await readFile(join(DIR, '404.html')).catch(() => 'Not found'); }
    const type = TYPES[extname(file)] || 'application/octet-stream', text = /text|svg/.test(type);
    r.writeHead(code, { 'content-type': type, 'cache-control': 'no-store', ...(text ? { 'content-encoding': 'gzip' } : {}) }); r.end(text ? gzipSync(body) : body);
  }).listen(port, '127.0.0.1', () => ok({ url: `http://localhost:${s.address().port}${base}`, close: () => s.close() }));
});
