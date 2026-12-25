// Used by GitHub Actions after the checks pass. Puts each build on its own branch:
//   gh-pages       dist/site, the hosted preview
//   shopify-theme  dist/theme, which Shopify follows once it is connected
//
// Shopify writes back to shopify-theme when someone uses the theme editor. Those pages and
// settings are kept: a file the editor has changed since our last publish is left alone.
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const root = new URL('..', import.meta.url).pathname, remote = process.argv[2] || 'origin';
const run = (cwd, ...a) => execFileSync('git', a, { cwd, encoding: 'utf8', maxBuffer: 1e8 }).trim();
const sha = run(root, 'rev-parse', '--short', 'HEAD');
const OURS = 'Publish ', EDITOR = /^(config\/settings_data\.json|templates\/.+\.json|sections\/.+\.json)$/;

for (const [branch, from] of [['gh-pages', 'dist/site'], ['shopify-theme', 'dist/theme']]) {
  const dir = mkdtempSync(join(tmpdir(), 'publish-')), there = run(root, 'ls-remote', remote, `refs/heads/${branch}`);
  if (there) { run(root, 'fetch', '-q', remote, `+refs/heads/${branch}:refs/publish/${branch}`); run(root, 'worktree', 'add', '-q', '--detach', dir, `refs/publish/${branch}`); }
  else { run(root, 'worktree', 'add', '-q', '--detach', dir, 'HEAD'); run(dir, 'checkout', '-q', '--orphan', `publish-${branch}-${process.pid}`); run(dir, 'rm', '-rfq', '--cached', '.'); }
  let keep = [];
  if (there && branch === 'shopify-theme') {
    const last = run(dir, 'log', '--format=%H', '-1', `--grep=^${OURS}`);
    if (last) keep = [...new Set([...run(dir, 'diff', '--name-only', last, 'HEAD').split('\n'), ...(run(dir, 'log', '--format=%b', '-1', last).match(/^Kept: (.*)$/m)?.[1].split(' ') || [])])].filter((f) => EDITOR.test(f));
  }
  // Someone may still have the page before this one open, so the last three builds' files stay.
  const old = branch === 'gh-pages' && existsSync(join(dir, 'assets')) ? run(dir, 'log', '--format=', '--name-only', '--diff-filter=A', '-12', '--', 'assets/*/zeppelin.css').split('\n').filter(Boolean).map((f) => f.split('/').slice(0, 2).join('/')).slice(0, 3).filter((f) => existsSync(join(dir, f))) : [];
  for (const f of readdirSync(dir)) if (f !== '.git') rmSync(join(dir, f), { recursive: true });
  cpSync(join(root, from), dir, { recursive: true });
  for (const f of old) if (!existsSync(join(dir, f))) run(dir, 'checkout', 'HEAD', '--', f);
  for (const f of keep) { try { run(dir, 'checkout', 'HEAD', '--', f); console.log(`${branch}: kept ${f}, changed in Shopify`); } catch { rmSync(join(dir, f), { force: true }); } }
  run(dir, 'add', '-A');
  if (run(dir, 'status', '--porcelain')) {
    // The list of kept files travels in the message, so the next publish keeps them too.
    run(dir, 'commit', '-qm', `${OURS}${sha}${keep.length ? `\n\nKept: ${keep.join(' ')}` : ''}`); run(dir, 'push', '-q', remote, `HEAD:refs/heads/${branch}`); console.log(`${branch}: published ${sha}`);
  } else console.log(`${branch}: nothing new`);
  run(root, 'worktree', 'remove', '--force', dir); if (existsSync(dir)) rmSync(dir, { recursive: true });
}
