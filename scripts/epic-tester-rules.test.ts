import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(import.meta.dirname, '..');
const agent = readFileSync(join(ROOT, '.claude/agents/epic-tester.md'), 'utf8');

describe('epic-tester.md の重い手順（ADR-0062 / ADR-0085 / ADR-0094）', () => {
  it('総合試験の重い手順は全部 heavy.mjs を通す', () => {
    expect(agent).toContain('node scripts/heavy.mjs pnpm build');
    expect(agent).toMatch(/node scripts\/heavy\.mjs node \S*\.mjs/);
    expect(agent).toMatch(/node scripts\/heavy\.mjs (pnpm exec )?playwright test/);
  });

  it('ブラウザの操作の手順書はアプリの起動と止めることも 1 つのコマンドで流す', () => {
    expect(agent).toMatch(/starts and stops the app itself/);
  });

  it('総合試験の操作は 60 分より短く分ける', () => {
    expect(agent).toMatch(/under 60 minutes/);
    expect(agent).toMatch(/split/i);
  });
});
