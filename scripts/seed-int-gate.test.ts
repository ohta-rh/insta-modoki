import { describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const SEED = 'src/shared/db/seed/seed.int.test.ts';

/** The files a `vitest run <dir>` would pick up, listed without running any of them. */
function listedFiles(dir: string, seedInt: string | undefined): string[] {
  const env: NodeJS.ProcessEnv = { ...process.env };
  delete env.SEED_INT;
  if (seedInt !== undefined) env.SEED_INT = seedInt;
  const out = execFileSync('pnpm', ['exec', 'vitest', 'list', '--filesOnly', dir], {
    cwd: root,
    env,
    encoding: 'utf8',
  });
  return out
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.endsWith('.test.ts'));
}

describe('seed.int.test.ts は SEED_INT=1 のときだけ拾われる (ADR-0058)', () => {
  it('SEED_INT が無いとき、ディレクトリを指定した実行にシードのテストが入らない', () => {
    const files = listedFiles('src/shared/db/seed', undefined);
    expect(files).toContain('src/shared/db/seed/seed.test.ts');
    expect(files).not.toContain(SEED);
  }, 60_000);

  it('SEED_INT=1 のとき、シードのテストが実行される', () => {
    expect(listedFiles(SEED, '1')).toEqual([SEED]);
  }, 60_000);
});
