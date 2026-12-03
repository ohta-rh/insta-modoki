import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';
import routeBeforeGoto from './scripts/eslint-rules/route-before-goto.mjs';

export default tseslint.config(
  {
    ignores: [
      '.next/**',
      '.open-next/**',
      '.wrangler/**',
      'coverage/**',
      'node_modules/**',
      'next-env.d.ts',
      'cloudflare-env.d.ts',
      'test-results/**',
      'playwright-report/**',
      'docs/**',
      '.tmp_*/**',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    languageOptions: { globals: { ...globals.node, ...globals.browser } },
  },
  {
    // ADR-0086: a failure is armed from a route registered before page.goto.
    files: ['e2e/**/*.spec.ts'],
    plugins: { insta: { rules: { 'route-before-goto': routeBeforeGoto } } },
    rules: { 'insta/route-before-goto': 'error' },
  },
);
