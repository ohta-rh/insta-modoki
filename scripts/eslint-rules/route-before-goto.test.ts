import { ESLint, Linter } from 'eslint';
import { describe, expect, it } from 'vitest';
import rule from './route-before-goto.mjs';

const linter = new Linter();
const lint = (code: string) =>
  linter.verify(code, {
    plugins: { insta: { rules: { 'route-before-goto': rule } } },
    rules: { 'insta/route-before-goto': 'error' },
    languageOptions: { ecmaVersion: 2024, sourceType: 'module' },
  });

describe('insta/route-before-goto', () => {
  it('goto の後の page.route を報告する', () => {
    const messages = lint(`
      test('x', async ({ page }) => {
        await page.goto('/');
        await page.route('**/a', (route) => route.abort());
        await page.getByRole('button').click();
      });
    `);
    expect(messages.map((m) => [m.ruleId, m.line])).toEqual([['insta/route-before-goto', 4]]);
  });

  it('goto の前の page.route は報告しない', () => {
    const messages = lint(`
      test('x', async ({ page }) => {
        await page.route('**/a', (route) => route.abort());
        await page.goto('/');
        await page.getByRole('button').click();
      });
    `);
    expect(messages).toEqual([]);
  });

  it('別のテストの goto は数えない', () => {
    const messages = lint(`
      test('a', async ({ page }) => { await page.goto('/'); });
      test('b', async ({ page }) => {
        await page.route('**/a', (route) => route.abort());
        await page.goto('/');
      });
    `);
    expect(messages).toEqual([]);
  });

  it('別の page の goto は数えない', () => {
    const messages = lint(`
      test('x', async ({ page, other }) => {
        await other.goto('/');
        await page.route('**/a', (route) => route.abort());
      });
    `);
    expect(messages).toEqual([]);
  });

  it('理由つきの eslint-disable-next-line で止められる', () => {
    const messages = lint(`
      test('x', async ({ page }) => {
        await page.goto('/');
        // eslint-disable-next-line insta/route-before-goto -- the route must start after sign-in
        await page.route('**/a', (route) => route.abort());
      });
    `);
    expect(messages).toEqual([]);
  });

  it('理由のない eslint-disable-next-line を報告する', () => {
    const messages = lint(`
      test('x', async ({ page }) => {
        await page.goto('/');
        // eslint-disable-next-line insta/route-before-goto
        await page.route('**/a', (route) => route.abort());
      });
    `);
    expect(messages.map((m) => [m.ruleId, m.line])).toEqual([['insta/route-before-goto', 4]]);
  });
});

describe('eslint config', () => {
  it('e2e の spec に insta/route-before-goto がかかる', async () => {
    const config = (await new ESLint().calculateConfigForFile('e2e/x.spec.ts')) as {
      rules: Record<string, unknown>;
    };
    expect(config.rules['insta/route-before-goto']).toEqual([2]);
  });
});
