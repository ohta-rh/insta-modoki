import type { Page } from '@playwright/test';
import { expect } from '@playwright/test';
import { baseURL, newUser, signInViaHarness, test } from './support/auth';
import { expectNoSeriousViolations } from './support/axe';
import { waitForHydration } from './support/hydration';
import { serverAction } from './support/server-action';
import { insertStory, putStoryFiles } from './support/stories';

const HOUR = 3_600_000;

/** The username of the signed-in user, read from the profile link in the navigation. */
async function ownUsername(page: Page): Promise<string> {
  await page.goto('/');
  await page.getByRole('main').waitFor();
  const href = await page.getByRole('link', { name: 'プロフィール' }).first().getAttribute('href');
  return href!.slice(1);
}

const position = (page: Page) =>
  page.locator('[aria-live="polite"]', { hasText: /ストーリー \d+ \/ \d+/ });
const replyBox = (page: Page) => page.getByRole('textbox', { name: 'ストーリーに返信' });

/** `count` stories of the author, files stored, oldest first. */
async function storiesOf(page: Page, authorUsername: string, count: number) {
  for (let i = 0; i < count; i += 1) {
    const story = insertStory({
      authorUsername,
      createdAt: Date.now() - 3 * HOUR + i * 1000,
    });
    await putStoryFiles(page, story);
  }
}

/** The author A in a context of their own (a session, so A can read their DM). */
async function author(page: Page, displayName = '投稿する人') {
  const context = await page
    .context()
    .browser()!
    .newContext({
      baseURL: baseURL(),
      viewport: { width: 1280, height: 800 },
    });
  const user = await signInViaHarness(context, { ...newUser(), displayName });
  return { user, context, page: await context.newPage() };
}

async function openStory(page: Page, username: string) {
  await page.goto(`/stories/${username}`);
  await waitForHydration(page);
  await expect(page.getByRole('dialog', { name: `${username}のストーリー` })).toBeVisible();
}

test('ストーリーに返信すると、投稿者の DM に届く', async ({ page }) => {
  const a = await author(page);
  await storiesOf(page, a.user.username, 1);
  await openStory(page, a.user.username);

  await replyBox(page).fill('いいね！');
  const sent = serverAction(page, 'いいね！');
  await page.getByRole('button', { name: '送信' }).click();
  await sent;
  await expect(page.getByRole('status').filter({ hasText: '送信しました' })).toBeVisible();
  await expect(replyBox(page)).toHaveValue('');

  // A finds it in their DM: the list shows the body, the conversation the sentence and the body.
  await a.page.goto('/direct');
  await waitForHydration(a.page);
  await expect(a.page.getByRole('link', { name: /いいね！/ })).toBeVisible();
  await a.page.getByRole('link', { name: /いいね！/ }).click();
  await waitForHydration(a.page);
  const log = a.page.getByRole('log', { name: 'メッセージの一覧' });
  await expect(log.getByText('E2E 利用者 さんがストーリーに返信しました')).toBeVisible();
  await expect(log.getByText('いいね！', { exact: true })).toBeVisible();
  await a.context.close();
});

test('返信欄の入力中は移動と自動進行が止まる', async ({ page }) => {
  const a = await author(page);
  await storiesOf(page, a.user.username, 2);
  await openStory(page, a.user.username);
  await expect(position(page)).toHaveText('ストーリー 1 / 2');

  await replyBox(page).focus();
  await replyBox(page).fill('abc');
  // ← / → move the caret in the text, not the story.
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  expect(await replyBox(page).evaluate((el: HTMLInputElement) => el.selectionStart)).toBe(1);
  await page.keyboard.press('ArrowRight');
  expect(await replyBox(page).evaluate((el: HTMLInputElement) => el.selectionStart)).toBe(2);
  await expect(position(page)).toHaveText('ストーリー 1 / 2');
  // While typing the clock stands still: past the 5 s of a photo, still the first story.
  await page.waitForTimeout(6_000);
  await expect(position(page)).toHaveText('ストーリー 1 / 2');

  // The first Esc only leaves the box; the viewer stays and the clock runs again.
  await page.keyboard.press('Escape');
  await expect(replyBox(page)).not.toBeFocused();
  await expect(page.getByRole('dialog', { name: `${a.user.username}のストーリー` })).toBeVisible();
  await expect(position(page)).toHaveText('ストーリー 2 / 2', { timeout: 8_000 });
  // The second Esc closes it.
  await page.keyboard.press('Escape');
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await a.context.close();
});

test('自分のストーリーには返信欄が出ない', async ({ page }) => {
  const me = await ownUsername(page);
  await storiesOf(page, me, 1);
  await openStory(page, me);
  await expect(page.getByRole('button', { name: '閉じる' })).toBeVisible();
  await expect(replyBox(page)).toHaveCount(0);
  await expect(page.locator('[data-story-reply]')).toHaveCount(0);
});

test('返信欄のあるビューアで axe の重大な違反が無い', async ({ page }) => {
  const a = await author(page);
  await storiesOf(page, a.user.username, 1);
  for (const width of [375, 1024, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    await openStory(page, a.user.username);
    await expect(replyBox(page)).toBeVisible();
    await expectNoSeriousViolations(page, `返信欄のあるビューア（${width}px）`);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      width,
    );
  }
  await a.context.close();
});
