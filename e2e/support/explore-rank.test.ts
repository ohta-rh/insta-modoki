import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import config from '../../playwright.config';

const e2eDir = join(__dirname, '..');
const specs = readdirSync(e2eDir).filter((name) => name.endsWith('.spec.ts'));
const RANK = '.explore-rank.spec.ts';

describe('explore-rank の project (#157, ADR-0093)', () => {
  it('maxExploreLikeCount を使う spec は全部 explore-rank の project にある', () => {
    const users = specs.filter((name) =>
      readFileSync(join(e2eDir, name), 'utf8').includes('maxExploreLikeCount('),
    );
    expect(users.length).toBeGreaterThan(0);
    expect(users.filter((name) => !name.endsWith(RANK))).toEqual([]);
  });

  it('explore-rank の project は chromium の後に、1 本の worker で流れ、ほかの project は読まない', () => {
    const projects = config.projects ?? [];
    const rank = projects.find((p) => p.name === 'explore-rank');
    expect(rank).toBeDefined();
    expect(rank?.testMatch).toBe('**/*' + RANK);
    expect(rank?.dependencies).toContain('chromium');
    expect(rank?.fullyParallel).toBe(false);
    expect(rank?.workers).toBe(1);
    for (const name of ['chromium', 'seed']) {
      const ignore = projects.find((p) => p.name === name)?.testIgnore;
      expect([ignore].flat()).toContain('**/*' + RANK);
    }
  });
});
