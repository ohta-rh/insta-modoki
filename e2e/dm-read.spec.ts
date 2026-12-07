import type { Browser, BrowserContext, Page } from '@playwright/test';
import { expect } from '@playwright/test';
import { baseURL, newUser, signInViaHarness, test, type NewUser } from './support/auth';
import { expectNoSeriousViolations } from './support/axe';
import { waitForHydration } from './support/hydration';
import { serverAction, withSlowAllowance } from './support/server-action';

const box = (page: Page) => page.getByRole('textbox', { name: 'メッセージ' });
const log = (page: Page) => page.getByRole('log', { name: 'メッセージの一覧' });
const READ = (page: Page) => log(page).getByText('既読', { exact: true });
const LIVE = { timeout: withSlowAllowance(5_000) };

/** The receiver B in a context of their own, 1280px wide (the list stays on the left). */
async function receiver(
  browser: Browser,
): Promise<{ user: NewUser; context: BrowserContext; page: Page }> {
  const context = await browser.newContext({
    baseURL: baseURL(),
    viewport: { width: 1280, height: 800 },
  });
  const user = await signInViaHarness(context, { ...newUser(), displayName: '読む人' });
  return { user, context, page: await context.newPage() };
}

/** A (the signed-in `page`) starts the conversation with B from B's profile; B has not opened it. */
async function startFromA(page: Page, b: { user: NewUser }): Promise<string> {
  await page.goto(`/${b.user.username}`);
  await waitForHydration(page);
  await page.getByRole('button', { name: 'メッセージ' }).click();
  await expect(page).toHaveURL(/\/direct\/[0-9a-f-]{36}$/);
  await waitForHydration(page);
  return new URL(page.url()).pathname.split('/').pop()!;
}

async function send(page: Page, text: string) {
  await box(page).fill(text);
  const done = serverAction(page, text);
  await page.getByRole('button', { name: '送信' }).click();
  await done;
  await expect(log(page).getByText(text, { exact: true })).toBeVisible();
}

test('B が会話を開くと、5 秒以内に A の画面に既読が出る', async ({ page, browser }) => {
  const b = await receiver(browser);
  const id = await startFromA(page, b);
  await send(page, 'こんにちは');
  // B has not opened it: no 既読.
  await expect(READ(page)).toHaveCount(0);

  await b.page.goto(`/direct/${id}`);
  await waitForHydration(b.page);
  await expect(READ(page)).toBeVisible(LIVE);
  // It sits under my last message.
  const last = log(page).getByRole('listitem').last();
  await expect(last).toContainText('こんにちは');
  await expect(last.getByText('既読', { exact: true })).toBeVisible();
  await b.context.close();
});

test('新しく送ると既読が消え、既読は最後のメッセージの下に 1 つだけ出る', async ({
  page,
  browser,
}) => {
  const b = await receiver(browser);
  const id = await startFromA(page, b);
  await send(page, 'いち');
  await send(page, 'に');
  await b.page.goto(`/direct/${id}`);
  await waitForHydration(b.page);
  await expect(READ(page)).toHaveCount(1, LIVE);
  await expect(
    log(page).getByRole('listitem').last().getByText('既読', { exact: true }),
  ).toBeVisible();

  // B leaves for the list; A sends again: 既読 goes and stays away while B has not read it.
  await b.page.goto('/direct');
  await waitForHydration(b.page);
  await send(page, 'さん');
  await expect(READ(page)).toHaveCount(0);
  await page.waitForTimeout(3_500);
  await expect(READ(page)).toHaveCount(0);

  // B reads it: one 既読, under the newest message only.
  await b.page.goto(`/direct/${id}`);
  await waitForHydration(b.page);
  await expect(READ(page)).toHaveCount(1, LIVE);
  const items = log(page).getByRole('listitem');
  await expect(items.last()).toContainText('さん');
  await expect(items.last().getByText('既読', { exact: true })).toBeVisible();
  await expect(items.nth(0).getByText('既読', { exact: true })).toHaveCount(0);
  await b.context.close();
});

test('未読の数が一覧に出て、会話を開くと消える', async ({ page, browser }) => {
  const b = await receiver(browser);
  const id = await startFromA(page, b);
  await send(page, 'いち');
  await send(page, 'に');
  await send(page, 'さん');

  await b.page.goto('/direct');
  await waitForHydration(b.page);
  const entry = b.page.getByRole('link', { name: /未読 3 件/ });
  await expect(entry).toBeVisible();
  await expect(b.page.getByText('未読 3 件', { exact: true })).toBeVisible();
  // The name is bold: it does not rest on colour alone.
  const weight = await entry
    .getByText('E2E 利用者', { exact: true })
    .evaluate((el) => Number(getComputedStyle(el).fontWeight));
  expect(weight).toBeGreaterThanOrEqual(700);

  await entry.click();
  await expect(b.page).toHaveURL(new RegExp(`/direct/${id}$`));
  await waitForHydration(b.page);
  // A sees 既読: B's read was recorded. Then B is back at the list: nothing is unread.
  await expect(READ(page)).toBeVisible(LIVE);
  await b.page.goto('/direct');
  await waitForHydration(b.page);
  await expect(b.page.getByText(/未読 \d+/)).toHaveCount(0);
  await b.context.close();
});

test('既読の出た会話画面で axe の重大な違反が無い', async ({ page, browser }) => {
  const b = await receiver(browser);
  const id = await startFromA(page, b);
  await send(page, 'こんにちは');
  await b.page.goto(`/direct/${id}`);
  await waitForHydration(b.page);
  await expect(READ(page)).toBeVisible(LIVE);
  for (const width of [375, 1024, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    await expect(READ(page)).toBeVisible();
    await expectNoSeriousViolations(page, `既読の出た会話画面（${width}px）`);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      width,
    );
  }
  await b.context.close();
});
