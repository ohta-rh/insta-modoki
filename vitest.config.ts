import { configDefaults, defineConfig } from 'vitest/config';
import { COVERAGE_LINES } from './scripts/verify.mjs';

export default defineConfig({
  test: {
    include: [
      'src/**/*.test.{ts,tsx}',
      'scripts/**/*.test.ts',
      'tests/**/*.test.ts',
      'e2e/support/**/*.test.ts',
    ],
    // The seed test counts every object in the slot's bucket, so it must not run beside other
    // integration tests: only verify's `integration-seed` step sets SEED_INT=1 (ADR-0058).
    exclude: [
      ...configDefaults.exclude,
      ...(process.env.SEED_INT === '1' ? [] : ['src/shared/db/seed/seed.int.test.ts']),
    ],
    environment: 'node',
    coverage: {
      provider: 'v8',
      include: ['src/**/model/**', 'src/shared/config/**'],
      exclude: ['**/*.test.{ts,tsx}'],
      thresholds: { lines: COVERAGE_LINES },
    },
  },
});
