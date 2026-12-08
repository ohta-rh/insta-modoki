import { defineConfig, devices } from '@playwright/test';

const port = Number(process.env.PORT ?? 3100);
const EXCLUSIVE = '**/*.exclusive.spec.ts';
// Specs that put posts above the global like maximum (maxExploreLikeCount) push each other off /explore's first page (#157, ADR-0093).
const EXPLORE_RANK = '**/*.explore-rank.spec.ts';
// Reproduction tool (#148, ADR-0089): E2E_SLOW_ACTION_MS delays every Server Action (e2e/support/server-action.ts).
// Next runs a page's actions one after another, so each assertion and each test gets that much time more;
// a step that reads before the write is saved still fails. Unset, the budgets are the usual ones.
const slowMs =
  Number(process.env.E2E_SLOW_ACTION_MS ?? 0) > 0 ? Number(process.env.E2E_SLOW_ACTION_MS) : 0;

export default defineConfig({
  testDir: 'e2e',
  // e2e/support/**/*.test.ts are vitest unit tests of the helpers, not browser scenarios.
  testMatch: '**/*.spec.ts',
  timeout: 30_000 + slowMs * 20,
  expect: { timeout: 5_000 + slowMs * 4 },
  fullyParallel: true,
  // CI keeps an HTML report so a failed run can upload it (ADR-0027).
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  // A failed test keeps its trace, locally under test-results/<test>/trace.zip and in CI inside the
  // HTML report; a passing test leaves none (ADR-0027, ADR-0070).
  use: { baseURL: `http://localhost:${port}`, trace: 'retain-on-failure' },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
      testIgnore: ['**/seed.spec.ts', EXCLUSIVE, EXPLORE_RANK],
    },
    // Seeding holds the slot's database busy for about 20 seconds, so it runs after everything else.
    {
      name: 'seed',
      use: { ...devices['Desktop Chrome'] },
      testMatch: '**/seed.spec.ts',
      testIgnore: [EXCLUSIVE, EXPLORE_RANK],
      dependencies: ['chromium'],
    },
    // Specs that rank their posts on /explore run after chromium, one test at a time (#157, ADR-0093).
    // seed holds the database, so this runs after it (#164).
    {
      name: 'explore-rank',
      use: { ...devices['Desktop Chrome'] },
      testMatch: EXPLORE_RANK,
      dependencies: ['chromium', 'seed'],
      fullyParallel: false,
      workers: 1,
    },
    // A test that writes the whole database (rows other workers just made) runs last, alone (ADR-0073).
    {
      name: 'exclusive',
      use: { ...devices['Desktop Chrome'] },
      testMatch: EXCLUSIVE,
      dependencies: ['chromium', 'seed', 'explore-rank'],
    },
  ],
  webServer: {
    // E2E_HARNESS reaches the Worker only as a wrangler --var (a shell variable does not), and only here.
    // --test-scheduled makes wrangler serve /__scheduled?cron=<expr>, which runs the Worker's `scheduled` (ADR-0049).
    command: 'pnpm start --test-scheduled --var E2E_HARNESS:1 --var APP_ENV:local',
    // `/` redirects to the login screen for a visitor; a public screen answers 200 once the app is up.
    url: `http://localhost:${port}/accounts/signup`,
    reuseExistingServer: false,
    timeout: 120_000,
    env: { PORT: String(port) },
  },
});
