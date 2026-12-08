import type { Browser, BrowserContext, Page } from '@playwright/test';
import { expect } from '@playwright/test';
import { baseURL, freshUser, newUser, signInViaHarness, type NewUser } from './support/auth';
import { waitForHydration } from './support/hydration';
import { serverAction, withSlowAllowance } from './support/server-action';

// Every test here is signed in as a user of its own (`me`, the sender A).
const test = freshUser.extend<{ signedInAsMe: void }>({
  signedInAsMe: [
    async ({ me }, use) => {
      void me;
      await use();
    },
    { auto: true },
  ],
});
const box = (page: Page) => page.getByRole('textbox', { name: 'メッセージ' });
const log = (page: Page) => page.getByRole('log', { name: 'メッセージの一覧' });
const LIVE = { timeout: withSlowAllowance(5_000) };

/** The receiver B in a context of their own, 1280px wide (the list stays on the left). */
async function receiver(
  browser: Browser,
): Promise<{ user: NewUser; context: BrowserContext; page: Page }> {
  const context = await browser.newContext({
    baseURL: baseURL(),
    viewport: { width: 1280, height: 800 },
  });
  const user = await signInViaHarness(context, { ...newUser(), displayName: '受け取る人' });
  return { user, context, page: await context.newPage() };
}

/** A opens a conversation with `peer` from their profile; B then opens it by its URL. */
async function openBoth(page: Page, peer: { user: NewUser; page: Page }): Promise<string> {
  await page.goto(`/${peer.user.username}`);
  await waitForHydration(page);
  await page.getByRole('button', { name: 'メッセージ' }).click();
  await expect(page).toHaveURL(/\/direct\/[0-9a-f-]{36}$/);
  await waitForHydration(page);
  const id = new URL(page.url()).pathname.split('/').pop()!;
  await peer.page.goto(`/direct/${id}`);
  await waitForHydration(peer.page);
  return id;
}

async function send(page: Page, text: string) {
  await box(page).fill(text);
  const done = serverAction(page, text);
  await page.getByRole('button', { name: '送信' }).click();
  await done;
}

test('A が送ったメッセージが 5 秒以内に B の会話画面と一覧に出る', async ({ page, browser }) => {
  const b = await receiver(browser);
  await openBoth(page, b);
  await expect(b.page.getByText('メッセージはまだありません')).toBeVisible();

  await send(page, 'こんにちは');
  await expect(log(b.page).getByText('こんにちは')).toBeVisible(LIVE);
  await expect(b.page.getByRole('list').getByRole('link').first()).toContainText(
    'こんにちは',
    LIVE,
  );
  await expect(log(b.page).getByText('こんにちは')).toHaveCount(1);
  await b.context.close();
});

test('接続が切れている間のメッセージが、復帰後に重複なく出る', async ({ page, browser }) => {
  const b = await receiver(browser);
  await openBoth(page, b);
  await send(page, 'はじめ');
  await expect(log(b.page).getByText('はじめ')).toBeVisible(LIVE);

  await b.context.setOffline(true);
  await send(page, 'いち');
  await expect(log(page).getByText('いち')).toHaveCount(1);
  await send(page, 'に');
  await expect(log(page).getByText('に', { exact: true })).toHaveCount(1);
  await expect(page.getByText('送信中')).toHaveCount(0);
  await expect(log(b.page).getByText('いち')).toHaveCount(0);

  await b.context.setOffline(false);
  await expect(log(b.page).getByText('に', { exact: true })).toBeVisible(LIVE);
  await expect(log(b.page).getByText('いち')).toBeVisible();
  await expect(log(b.page).getByText('いち')).toHaveCount(1);
  await expect(log(b.page).getByText('に', { exact: true })).toHaveCount(1);
  const texts = await log(b.page).getByRole('listitem').allInnerTexts();
  const order = ['はじめ', 'いち', 'に'].map((t) => texts.findIndex((x) => x.includes(t)));
  expect(order).toEqual([0, 1, 2]);
  await b.context.close();
});

test('自分の送信がストリームで二重に出ない', async ({ page, browser }) => {
  const b = await receiver(browser);
  const id = await openBoth(page, b);
  // Count the server actions (the send, then the catch-up the stream's event causes).
  let posts = 0;
  page.on('response', (r) => {
    if (r.request().method() === 'POST' && new URL(r.url()).pathname === `/direct/${id}`)
      posts += 1;
  });
  await send(page, 'ひとつだけ');
  await expect.poll(() => posts, LIVE).toBeGreaterThanOrEqual(2);
  await expect(page.getByText('送信中')).toHaveCount(0);
  await expect(log(page).getByText('ひとつだけ')).toHaveCount(1);
  await b.context.close();
});
