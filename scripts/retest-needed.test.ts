import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

const SCRIPT = join(import.meta.dirname, 'retest-needed.mjs');

let repo: string;
const git = (...args: string[]) => {
  const r = spawnSync('git', args, { cwd: repo, encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`git ${args.join(' ')}: ${r.stderr}`);
  return r.stdout.trim();
};

/** Commits the given files (path -> content) and returns the new sha. */
function commit(files: Record<string, string>): string {
  for (const [path, body] of Object.entries(files)) {
    mkdirSync(dirname(join(repo, path)), { recursive: true });
    writeFileSync(join(repo, path), body);
  }
  git('add', ...Object.keys(files));
  git('commit', '-q', '-m', 'c');
  return git('rev-parse', 'HEAD');
}

function run(...args: string[]) {
  const r = spawnSync('node', [SCRIPT, ...args], { cwd: repo, encoding: 'utf8' });
  return { code: r.status, out: r.stdout };
}

beforeAll(() => {
  repo = mkdtempSync(join(tmpdir(), 'retest-needed-'));
  git('init', '-q');
  git('config', 'user.email', 't@example.com');
  git('config', 'user.name', 't');
});

afterAll(() => {
  rmSync(repo, { recursive: true, force: true });
});

describe('retest-needed.mjs（ADR-0097）', () => {
  it('製品のコードが変わらなければ、やり直しは要らない', () => {
    const from = commit({ 'src/features/a/a.ts': 'export const a = 1;\n' });
    const to = commit({
      'src/features/a/a.test.ts': 't\n',
      'src/features/a/a.test.tsx': 't\n',
      'src/features/a/a.int.test.ts': 't\n',
      'e2e/a.spec.ts': 't\n',
      'scripts/x.mjs': 't\n',
      'docs/x.md': 't\n',
      '.claude/rules/x.md': 't\n',
      'playwright.config.ts': 't\n',
    });
    const r = run(from, to);
    expect(r.out).toContain('retest-needed: なし');
    expect(r.code).toBe(0);
  });

  it('製品のコードが変われば、そのファイルを出す', () => {
    const from = git('rev-parse', 'HEAD');
    const to = commit({
      'src/features/a/a.ts': 'export const a = 2;\n',
      'public/logo.svg': '<svg/>\n',
      'migrations/0001.sql': 'select 1;\n',
      'next.config.ts': 'x\n',
      'open-next.config.ts': 'x\n',
      'wrangler.jsonc': '{}\n',
      'package.json': '{}\n',
      'pnpm-lock.yaml': 'x\n',
      'src/features/a/a.test.ts': 'changed\n',
    });
    const r = run(from, to);
    expect(r.code).toBe(1);
    expect(r.out).toContain('retest-needed: 8 個の製品のファイルが変わりました');
    for (const p of [
      'src/features/a/a.ts',
      'public/logo.svg',
      'migrations/0001.sql',
      'next.config.ts',
      'open-next.config.ts',
      'wrangler.jsonc',
      'package.json',
      'pnpm-lock.yaml',
    ]) {
      expect(r.out.split('\n')).toContain(`  ${p}`);
    }
    expect(r.out).not.toContain('a.test.ts');
  });

  it('引数がおかしければ 2', () => {
    expect(run().code).toBe(2);
    expect(run('HEAD').code).toBe(2);
    expect(run('HEAD', 'HEAD', 'HEAD').code).toBe(2);
    expect(run('HEAD', '0000000000000000000000000000000000000000').code).toBe(2);
  });
});
