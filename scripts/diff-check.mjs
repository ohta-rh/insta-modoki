// diff-check: the pre-push `git diff --check`, as a verify step (ADR-0088).
// Compares origin/<integration branch> (git config insta.integrationBranch, else main) with HEAD.
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const git = (args) =>
  spawnSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });

/** Returns the exit code: 0 clean, 1 whitespace/conflict marks found or no base to compare. */
export function main(run = git, log = (line) => console.log(line)) {
  const configured = run(['config', 'insta.integrationBranch']);
  const name = (configured.status === 0 && configured.stdout.trim()) || 'main';
  const base = `origin/${name}`;
  if (run(['rev-parse', '--verify', '--quiet', base]).status !== 0) {
    log(`diff-check: 比べる元がありません: ${base}（git fetch origin ${name} で取れます）`);
    return 1;
  }
  const result = run(['diff', '--check', `${base}...HEAD`]);
  const out = `${result.stdout ?? ''}${result.stderr ?? ''}`.trimEnd();
  if (out) log(out);
  return result.status === 0 ? 0 : 1;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  process.exitCode = main();
}
