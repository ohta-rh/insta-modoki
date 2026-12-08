import { randomUUID } from 'node:crypto';
import type { Browser, BrowserContext, Page } from '@playwright/test';
import { expect, test as base } from '@playwright/test';
import { baseURL, freshUser, newUser, signInViaHarness, type NewUser } from './support/auth';
import { expectNoSeriousViolations } from './support/axe';
import { nextFrames, waitForHydration } from './support/hydration';
import { VIEWPORTS } from './support/measure';
import { serverAction } from './support/server-action';

// Every test here is signed in as a user of its own (`me`), also when it does not read `me`.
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

/** A second signed-in person in a context of their own. */
async function otherPerson(
  browser: Browser,
  displayName = '相手の人',
): Promise<{ user: NewUser; context: BrowserContext; page: Page }> {
  const context = await browser.newContext({ baseURL: baseURL() });
  const user = await signInViaHarness(context, { ...newUser(), displayName });
  return { user, context, page: await context.newPage() };
}

/** Opens a conversation with `peer` from their profile, as the real button does. */
async function startWith(page: Page, peer: NewUser): Promise<string> {
  await page.goto(`/${peer.username}`);
  await waitForHydration(page);
  await page.getByRole('button', { name: 'メッセージ' }).click();
  await expect(page).toHaveURL(/\/direct\/[0-9a-f-]{36}$/);
  await waitForHydration(page);
  return new URL(page.url()).pathname.split('/').pop()!;
}

/** Sends and waits for the server's answer, unless the test itself holds or cuts the request (`settled: false`). */
async function send(page: Page, text: string, settled = true) {
  await box(page).fill(text);
  const done = settled ? serverAction(page, text) : null;
  await page.getByRole('button', { name: '送信' }).click();
  await done;
}

test('プロフィールの「メッセージ」から会話を始められる', async ({ page, browser }) => {
  const peer = await otherPerson(browser, 'ミオ');
  await startWith(page, peer.user);
  await expect(page.getByRole('heading', { name: 'ミオ' })).toBeVisible();
  await expect(page.getByText('メッセージはまだありません')).toBeVisible();
  await expect(box(page)).toBeVisible();

  // Your own profile has no メッセージ button (the navigation's link is not a button).
  const me = new URL(page.url()).pathname;
  expect(me).toMatch(/^\/direct\//);
  await page.goto('/accounts/edit');
  const own = (await page
    .getByRole('link', { name: 'プロフィール' })
    .first()
    .getAttribute('href'))!;
  await page.goto(own);
  await expect(page.getByRole('button', { name: 'メッセージ' })).toHaveCount(0);
  await peer.context.close();
});

test('送ったメッセージが、相手の一覧と会話に出る', async ({ page, browser, me }) => {
  const peer = await otherPerson(browser);
  // The route goes in before the page opens (#140); the flag decides when the POST is held.
  let holding = false;
  let release!: () => void;
  const gate = new Promise<void>((resolve) => (release = resolve));
  await page.route(
    (url) => url.pathname.startsWith('/direct/'),
    async (route) => {
      if (holding && route.request().method() === 'POST') await gate;
      await route.continue();
    },
  );
  const id = await startWith(page, peer.user);
  holding = true;
  await send(page, 'こんにちは', false);
  await expect(page.getByText('送信中')).toBeVisible();
  await expect(log(page).getByText('こんにちは')).toBeVisible();
  release();
  await expect(page.getByText('送信中')).toHaveCount(0);
  await expect(log(page).getByText('こんにちは')).toHaveCount(1);

  await peer.page.goto('/direct');
  const first = peer.page.getByRole('list').getByRole('link').first();
  await expect(first).toContainText(me.displayName);
  await expect(first).toContainText('こんにちは');
  await first.click();
  await expect(peer.page).toHaveURL(`/direct/${id}`);
  await expect(log(peer.page).getByText('こんにちは')).toBeVisible();
  await peer.context.close();
});

test('1,001 字は送信できず、理由が出る', async ({ page, browser }) => {
  const peer = await otherPerson(browser);
  await startWith(page, peer.user);
  await box(page).fill('あ'.repeat(1001));
  await expect(page.getByRole('button', { name: '送信' })).toBeDisabled();
  const text = page.getByText('1,000 字までです（1,001 字）');
  await expect(text).toBeVisible();
  const describedBy = await box(page).getAttribute('aria-describedby');
  expect(describedBy).toBeTruthy();
  await expect(page.locator(`#${describedBy}`)).toHaveText('1,000 字までです（1,001 字）');
  await box(page).fill('あ'.repeat(1000));
  await expect(page.getByRole('button', { name: '送信' })).toBeEnabled();
  await peer.context.close();
});

test('参加者でない利用者が会話の URL を開くと、ページが見つからない', async ({ page, browser }) => {
  const peer = await otherPerson(browser);
  const id = await startWith(page, peer.user);
  const stranger = await otherPerson(browser, '通りすがり');
  const response = await stranger.page.goto(`/direct/${id}`);
  expect(response?.status()).toBe(404);
  await expect(stranger.page.getByText('ページが見つかりません')).toBeVisible();
  await stranger.context.close();
  await peer.context.close();
});

base('ログインなしで /direct を開くとログイン画面に移る', async ({ page }) => {
  await page.goto('/direct');
  await expect(page).toHaveURL(/\/accounts\/login/);
  await page.goto(`/direct/${randomUUID()}`);
  await expect(page).toHaveURL(/\/accounts\/login/);
});

test('HTML を含むメッセージは文字としてそのまま表示される', async ({ page, browser }) => {
  const peer = await otherPerson(browser);
  const id = await startWith(page, peer.user);
  const html = '<img src=x onerror=alert(1)>';
  const dialogs: string[] = [];
  peer.page.on('dialog', (d) => {
    dialogs.push(d.message());
    void d.dismiss();
  });
  await send(page, html);
  await expect(log(page).getByText(html)).toBeVisible();
  // The bubble shows at once as 送信中; the other person can read it only once it is saved.
  await expect(page.getByText('送信中')).toHaveCount(0);
  await peer.page.goto(`/direct/${id}`);
  await expect(log(peer.page).getByText(html)).toBeVisible();
  await expect(peer.page.locator('main img[src="x"]')).toHaveCount(0);
  // Let two frames pass so a handler that would have fired by now has.
  await nextFrames(peer.page);
  expect(dialogs).toEqual([]);
  await peer.context.close();
});

test('送信に失敗すると再送の操作が出て、再送しても 1 通だけ届く', async ({ page, browser }) => {
  const peer = await otherPerson(browser);
  // The route goes in before the page opens (#140); the text it cuts is the flag.
  let aborted = false;
  await page.route(
    (url) => url.pathname.startsWith('/direct/'),
    async (route) => {
      // Only the send: the stream's catch-up is a POST too (#102) and must go through.
      const isSend = route.request().postData()?.includes('届くかな') ?? false;
      if (route.request().method() === 'POST' && isSend && !aborted) {
        aborted = true;
        await route.abort('failed');
        return;
      }
      await route.continue();
    },
  );
  const id = await startWith(page, peer.user);
  await send(page, '届くかな', false);
  await expect(page.getByText('送信できませんでした')).toBeVisible();
  await page.getByRole('button', { name: '再送' }).click();
  await expect(page.getByText('送信できませんでした')).toHaveCount(0);
  await expect(page.getByText('送信中')).toHaveCount(0);
  await expect(log(page).getByText('届くかな')).toHaveCount(1);

  await peer.page.goto(`/direct/${id}`);
  await expect(log(peer.page).getByText('届くかな')).toHaveCount(1);
  await peer.context.close();
});

test('キーボードだけでメッセージを送れる', async ({ page, browser }) => {
  const peer = await otherPerson(browser);
  await startWith(page, peer.user);
  await expect(log(page)).toBeAttached();
  await box(page).focus();
  await page.keyboard.type('一行目');
  await page.keyboard.press('Shift+Enter');
  await page.keyboard.type('二行目');
  await expect(log(page).getByText('一行目')).toHaveCount(0);
  await expect(box(page)).toHaveValue('一行目\n二行目');
  await page.keyboard.press('Enter');
  await expect(log(page).getByText(/一行目\s*二行目/)).toBeVisible();
  await expect(box(page)).toHaveValue('');
  await peer.context.close();
});

test('変換中の Enter では送信されない', async ({ page, browser }) => {
  const peer = await otherPerson(browser);
  await startWith(page, peer.user);
  await box(page).focus();
  await box(page).dispatchEvent('compositionstart');
  await page.keyboard.type('かんじ');
  await page.keyboard.press('Enter');
  await expect(log(page).getByText('かんじ')).toHaveCount(0);
  // The synthetic composition does not stop the browser's own line break; the message is not sent.
  await expect(box(page)).toHaveValue(/^かんじ/);
  await box(page).dispatchEvent('compositionend');
  await page.keyboard.press('Enter');
  await expect(log(page).getByText('かんじ')).toBeVisible();
  await peer.context.close();
});

test('DM の画面で axe の重大な違反が無く、操作できる要素は 44px 以上', async ({
  page,
  browser,
}) => {
  const peer = await otherPerson(browser, 'ミオ');
  const id = await startWith(page, peer.user);
  await send(page, 'こんにちは');
  await expect(log(page).getByText('こんにちは')).toBeVisible();
  for (const [label, viewport] of Object.entries(VIEWPORTS)) {
    await page.setViewportSize(viewport);
    for (const path of ['/direct', `/direct/${id}`]) {
      await page.goto(path);
      await waitForHydration(page);
      await expectNoSeriousViolations(page, `${label} ${path}`);
      const small = await page.locator('main a, main button, main textarea').evaluateAll((els) =>
        els
          .filter((el) => {
            const r = el.getBoundingClientRect();
            return r.width > 0 && r.height > 0;
          })
          .map((el) => {
            const r = el.getBoundingClientRect();
            return {
              name: (el.textContent || el.getAttribute('aria-label') || '').trim(),
              w: r.width,
              h: r.height,
            };
          })
          .filter((e) => e.w < 44 || e.h < 44),
      );
      expect(small, `${label} ${path}`).toEqual([]);
      const wide = await page.evaluate(() => document.documentElement.scrollWidth);
      expect(wide, `${label} ${path} scrollWidth`).toBeLessThanOrEqual(viewport.width);
    }
  }
  await peer.context.close();
});
