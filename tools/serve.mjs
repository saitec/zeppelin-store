// npm run dev: builds, serves on http://localhost:4173 and builds again when a file changes.
import { watch } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { serve } from './server.mjs';
const at = (p) => new URL('../' + p, import.meta.url).pathname, build = () => spawnSync(process.execPath, [at('tools/build.mjs')], { stdio: 'inherit' });
build(); const { url } = await serve(4173); console.log(`Open ${url}`);
let t; for (const d of ['theme', 'src', 'shop', 'tools']) watch(at(d), { recursive: true }, () => { clearTimeout(t); t = setTimeout(build, 150); });
