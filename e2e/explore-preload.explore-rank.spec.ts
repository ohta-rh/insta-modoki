import type { Browser, Page } from '@playwright/test';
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

// #156: after /p/<id> loaded that photo's w640, the browser picked the cached w640 for the tile while
// React's automatic preload (made for the first six grid <img>) fetched w320. The grid wraps its <img>
// in a <picture>, for which React emits no preload (react-dom-server: no preload inside <picture>).
const gridPreloads = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll<HTMLLinkElement>('link[rel="preload"][as="image"]')]
      .map((link) => link.imageSrcset)
      .filter((set) => /\/w(320|640)\.webp/.test(set)),
  );

/** Nine posts of a fresh author, with real files, ranked first on /explore (newest = last inserted). */
async function seedTopPosts(page: Page) {
  const author = `e2e_q${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  seedUser(author, `${author}@example.com`);
  const top = maxExploreLikeCount();
  await page.goto('/accounts/login');
  const ids: string[] = [];
  for (let i = 0; i < 9; i++) {
    const post = insertPost({
      authorUsername: author,
      createdAt: Date.now() - 3 * HOUR + i * 1000,
    });
    await putPostFiles(page, post);
    seedLikers(post.id, top + 100 - i);
    ids.push(post.id);
  }
  return ids;
}

async function visitorAt1280(browser: Browser) {
  const context = await browser.newContext({
    baseURL: baseURL(),
    viewport: { width: 1280, height: 800 },
    deviceScaleFactor: 2,
  });
  await signInViaHarness(context, newUser());
  return { context, page: await context.newPage() };
}

test('投稿を開いてから発見に戻っても、グリッドは先読みのリンクを作らず警告も出ない', async ({
  page,
  browser,
}) => {
  test.setTimeout(90_000);
  const ids = await seedTopPosts(page);
  const { context, page: visitor } = await visitorAt1280(browser);
  const messages: string[] = [];
  visitor.on('console', (m) => {
    if (m.type() === 'warning') messages.push(m.text());
  });

  await visitor.goto(`/p/${ids[0]}`);
  await visitor.waitForLoadState('load');
  await expect(visitor.getByRole('img').first()).toBeVisible();
  await visitor.goto('/explore');
  await waitForHydration(visitor);
  await expect(grid(visitor).getByRole('link').first()).toBeVisible();

  expect(await gridPreloads(visitor)).toEqual([]);

  // Bounded observation window for the console (not a wait for app state).
  await visitor.waitForTimeout(OBSERVE_MS);
  expect(preloadWarnings(messages)).toEqual([]);
  await context.close();
});

test('グリッドの最初の 6 枚はすぐ読み込み、それより後は遅れて読み込む', async ({
  page,
  browser,
}) => {
  test.setTimeout(90_000);
  await seedTopPosts(page);
  const { context, page: visitor } = await visitorAt1280(browser);
  await visitor.goto('/explore');
  await waitForHydration(visitor);
  await expect(grid(visitor).getByRole('link').first()).toBeVisible();

  const attrs = await visitor.evaluate(() =>
    [...document.querySelectorAll<HTMLImageElement>('[data-testid="post-grid"] img')].map(
      (img) => ({
        loading: img.getAttribute('loading'),
        fetchPriority: img.getAttribute('fetchpriority'),
      }),
    ),
  );
  expect(attrs.length).toBeGreaterThanOrEqual(7);
  for (const a of attrs.slice(0, 6)) {
    expect(a.loading).toBeNull();
    expect(a.fetchPriority).not.toBe('low');
  }
  expect(attrs[6]?.loading).toBe('lazy');
  await context.close();
});

test('投稿の画面の写真は今のまま先読みする', async ({ page, browser }) => {
  test.setTimeout(90_000);
  const ids = await seedTopPosts(page);
  const { context, page: visitor } = await visitorAt1280(browser);
  await visitor.goto(`/p/${ids[0]}`);
  await visitor.waitForLoadState('load');
  const links = await visitor.evaluate(
    () => document.querySelectorAll('link[rel="preload"][as="image"]').length,
  );
  expect(links).toBe(1);
  await context.close();
});
