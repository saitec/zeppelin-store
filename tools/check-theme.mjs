// Shopify's own theme checker, on the theme exactly as it will be uploaded.
import { themeCheckRun } from '@shopify/theme-check-node';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../dist/theme', import.meta.url));
const { offenses } = await themeCheckRun(root);
const errors = offenses.filter((o) => o.severity === 0), rest = offenses.filter((o) => o.severity !== 0);
for (const o of [...errors, ...rest]) console.log(`${o.severity === 0 ? 'ERROR  ' : 'warning'} ${o.uri.split('/dist/theme/')[1]}:${o.start.line + 1}  ${o.check}: ${o.message}`);
console.log(`Theme check: ${errors.length} errors, ${rest.length} warnings`);
process.exit(errors.length ? 1 : 0);
