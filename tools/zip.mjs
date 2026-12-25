// npm run zip: dist/zeppelin-theme.zip, for Online Store > Themes > Upload zip file.
import { execFileSync } from 'node:child_process';
execFileSync('zip', ['-qr', '../zeppelin-theme.zip', '.'], { cwd: new URL('../dist/theme', import.meta.url).pathname, stdio: 'inherit' });
console.log('dist/zeppelin-theme.zip');
