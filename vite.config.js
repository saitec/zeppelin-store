import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// `npm run build` -> normal site in dist/.
// `npm run build:single` -> one self-contained HTML file for sharing a preview.
const single = !!process.env.SINGLE;
export default defineConfig({
  base: './',
  plugins: single ? [viteSingleFile()] : [],
  build: { assetsInlineLimit: single ? 1e8 : 4096, copyPublicDir: !single, chunkSizeWarningLimit: 900 },
});
