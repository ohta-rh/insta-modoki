import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const brandDir = fileURLToPath(new URL('../public/brand/', import.meta.url));

describe('public/brand', () => {
  it('public/brand の全ファイルに出どころの記載がある', () => {
    const names = readdirSync(brandDir).filter((n) => n !== 'README.txt');
    expect(names.length).toBeGreaterThan(0);
    const readme = readFileSync(join(brandDir, 'README.txt'), 'utf8');
    const missing = names.filter((n) => !readme.includes(n));
    expect(missing).toEqual([]);
  });
});
