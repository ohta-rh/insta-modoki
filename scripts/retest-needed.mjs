// retest-needed: tells whether product code changed between two commits, i.e. whether an EPIC's
// integrated test must be rerun (ADR-0097). Exit: 0 no product change, 1 changed (files listed), 2 bad arguments.
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

/** The shape of "product code": a file matching any of these (and none of TEST_FILE) needs a retest. */
export const PRODUCT_PATTERNS = [
  /^src\//,
  /^public\//,
  /^migrations\//,
  /^next\.config\.ts$/,
  /^open-next\.config\.ts$/,
  /^wrangler\.jsonc$/,
  /^package\.json$/,
  /^pnpm-lock\.yaml$/,
];
const TEST_FILE = /\.(test\.tsx?|int\.test\.ts)$/;

const defaultDeps = {
  git: (args) => {
    const r = spawnSync('git', args, { encoding: 'utf8' });
    return {
      status: r.status ?? 1,
      stdout: r.stdout ?? '',
      stderr: r.error ? String(r.error.message) : (r.stderr ?? ''),
    };
  },
  log: (line) => console.log(line),
};

export function isProductFile(path) {
  return PRODUCT_PATTERNS.some((p) => p.test(path)) && !TEST_FILE.test(path);
}

export function main(argv, deps = defaultDeps) {
  const { git, log } = deps;
  const usage =
    'retest-needed: 使い方: node scripts/retest-needed.mjs <前の PASS の sha> <今の sha>';
  if (argv.length !== 2) {
    log(usage);
    return 2;
  }
  for (const sha of argv) {
    if (
      sha.startsWith('-') ||
      git(['rev-parse', '--verify', '--quiet', `${sha}^{commit}`]).status !== 0
    ) {
      log(`retest-needed: commit が見つかりません: ${sha}`);
      log(usage);
      return 2;
    }
  }
  const diff = git(['diff', '--name-only', argv[0], argv[1], '--']);
  if (diff.status !== 0) {
    log(`retest-needed: git diff が失敗しました: ${diff.stderr.trim().split('\n')[0]}`);
    return 2;
  }
  const changed = diff.stdout.split('\n').filter(Boolean).filter(isProductFile);
  if (changed.length === 0) {
    log('retest-needed: なし');
    return 0;
  }
  log(`retest-needed: ${changed.length} 個の製品のファイルが変わりました`);
  for (const path of changed) log(`  ${path}`);
  return 1;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  process.exitCode = main(process.argv.slice(2));
}
