import type { Page } from '@playwright/test';
import { baseURL, expect, freshUser, newUser, signInViaHarness } from './support/auth';
import { maxExploreLikeCount, seedUser } from './support/db';
import { waitForHydration } from './support/hydration';
import { seedLikers } from './support/likers';
import { insertPost, putPostFiles } from './support/posts';

// #155: the EPIC #14 integrated test saw one console warning on /explore, "The resource .../w320.webp
// was preloaded using link preload but not used within a few seconds" (two runs, same step, never alone).
// This spec is the closest reproduction that fits in a spec: a second person, a screen-width change
// 1280 -> 768 -> 375 -> 1280 before the visit, a 2x pixel ratio (a laptop screen), real photo files.
// It did not reproduce the warning (docs/research/explore-preload-warning.md), so it stays as the
// guard that the discover screen's preloads are all used.
const test = freshUser;
const HOUR = 3_600_000;
const UNUSED_PRELOAD = /was preloaded using link preload but not used/;
/** Chrome reports an unused preload a few seconds after the load event; this is the bounded window we collect for. */
const OBSERVE_MS = 5_000;

const preloadWarnings = (messages: string[]) => messages.filter((m) => UNUSED_PRELOAD.test(m));
const grid = (page: Page) => page.getByTestId('post-grid');

test('発見の画像の先読みが使われずに警告が出る条件', async ({ page, browser }) => {
  test.setTimeout(90_000);
  // Posts with real files, more likes than anything in the slot: they fill the first row of the grid.
  const author = `e2e_p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  seedUser(author, `${author}@example.com`);
  const top = maxExploreLikeCount();
  await page.goto('/accounts/login');
  for (let i = 0; i < 9; i++) {
    const post = insertPost({
      authorUsername: author,
      createdAt: Date.now() - 3 * HOUR + i * 1000,
    });
    await putPostFiles(page, post);
    seedLikers(post.id, top + 1 + i);
  }

  const context = await browser.newContext({
    baseURL: baseURL(),
    viewport: { width: 1280, height: 800 },
    deviceScaleFactor: 2,
  });
  await signInViaHarness(context, newUser());
  const visitor = await context.newPage();
  const messages: string[] = [];
  visitor.on('console', (m) => {
    if (m.type() === 'warning') messages.push(m.text());
  });

  await visitor.goto('/');
  for (const width of [768, 375, 1280]) await visitor.setViewportSize({ width, height: 800 });
  await visitor.goto('/explore');
  await waitForHydration(visitor);
  await expect(grid(visitor).getByRole('link').first()).toBeVisible();

  // Every preloaded tile image is the one an <img> of the grid chose.
  const unused = await visitor.evaluate(() => {
    const chosen = new Set(
      [...document.querySelectorAll<HTMLImageElement>('[data-testid="post-grid"] img')].map(
        (img) => img.currentSrc,
      ),
    );
    return [...document.querySelectorAll<HTMLLinkElement>('link[rel="preload"][as="image"]')]
      .map((link) => link.imageSrcset)
      .filter((set) => ![...chosen].some((src) => set.includes(src)));
  });
  expect(unused).toEqual([]);

  // Bounded observation window for the console (not a wait for app state).
  await visitor.waitForTimeout(OBSERVE_MS);
  expect(preloadWarnings(messages)).toEqual([]);
  await context.close();
});
