import type { Browser, BrowserContext, Page } from '@playwright/test';
import { expect } from '@playwright/test';
import { baseURL, freshUser, newUser, signInViaHarness, type NewUser } from './support/auth';
import { expectNoSeriousViolations } from './support/axe';
import { seedUser } from './support/db';
import { harness } from './support/harness';
import { holdScripts, waitForHydration } from './support/hydration';
import { tabTo } from './support/keys';
import { VIEWPORTS } from './support/measure';
import { insertPost, putPostFiles } from './support/posts';
import { serverAction } from './support/server-action';

// Every test here is signed in as a user of its own (`me`).
const test = freshUser.extend<{ signedInAsMe: void }>({
  signedInAsMe: [
    async ({ me }, use) => {
      void me;
      await use();
    },
    { auto: true },
  ],
});

const shareButton = (page: Page) => page.getByRole('button', { name: '共有', exact: true });
const dialogOf = (page: Page) => page.getByRole('dialog', { name: '共有' });
const sendButton = (page: Page) => dialogOf(page).getByRole('button', { name: '送信' });

async function otherPerson(
  browser: Browser,
  displayName = '相手の人',
): Promise<{ user: NewUser; context: BrowserContext; page: Page }> {
  const context = await browser.newContext({ baseURL: baseURL() });
  const user = await signInViaHarness(context, { ...newUser(), displayName });
  return { user, context, page: await context.newPage() };
}

/** Opens a conversation with `peer` from their profile and sends one line, so it is listed. */
async function startWith(page: Page, peer: NewUser): Promise<string> {
  await page.goto(`/${peer.username}`);
  await waitForHydration(page);
  await page.getByRole('button', { name: 'メッセージ' }).click();
  await expect(page).toHaveURL(/\/direct\/[0-9a-f-]{36}$/);
  await waitForHydration(page);
  await page.getByRole('textbox', { name: 'メッセージ' }).fill('こんにちは');
  const done = serverAction(page, 'こんにちは');
  await page.getByRole('button', { name: '送信' }).click();
  await done;
  await expect(
    page.getByRole('log', { name: 'メッセージの一覧' }).getByText('こんにちは'),
  ).toBeVisible();
  return new URL(page.url()).pathname.split('/').pop()!;
}

/** A post by somebody else (a stranger), so the viewer's own post menu is not in the way. */
function strangerPost(caption: string) {
  const username = `e2e_s${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  seedUser(username, `${username}@example.com`);
  return { username, post: insertPost({ authorUsername: username, caption }) };
}

async function share(page: Page, postId: string, to: string) {
  await page.goto(`/p/${postId}`);
  await waitForHydration(page);
  const listed = serverAction(page);
  await shareButton(page).click();
  await expect(dialogOf(page)).toBeVisible();
  await listed;
  await dialogOf(page).getByRole('radio', { name: to }).check();
  const sent = serverAction(page);
  await sendButton(page).click();
  await sent;
}

test('共有から投稿を送ると、相手の会話に投稿のカードが出て、開くと投稿詳細に移る', async ({
  page,
  browser,
}) => {
  const peer = await otherPerson(browser, 'ミオ');
  const conversationId = await startWith(page, peer.user);
  const { username, post } = strangerPost('ひるねのきろく');
  await putPostFiles(page, post);
  await share(page, post.id, 'ミオ');
  await expect(dialogOf(page)).toBeHidden();
  await expect(page.getByRole('status').filter({ hasText: '送信しました' })).toBeVisible();

  await peer.page.goto(`/direct/${conversationId}`);
  await waitForHydration(peer.page);
  const card = peer.page.getByRole('link', { name: `${username} の投稿` });
  await expect(card).toBeVisible({ timeout: 5_000 });
  await expect(card).toContainText('ひるねのきろく');
  await expect(card.getByRole('img')).toBeVisible();
  await card.click();
  await expect(peer.page).toHaveURL(new RegExp(`/p/${post.id}$`));
  await peer.context.close();
});

test('共有された投稿が削除されると、カードが削除済みの表示になる', async ({ page, browser }) => {
  const peer = await otherPerson(browser, 'ミオ');
  const conversationId = await startWith(page, peer.user);
  const { username, post } = strangerPost('すぐ消える');
  await share(page, post.id, 'ミオ');
  await expect(page.getByRole('status').filter({ hasText: '送信しました' })).toBeVisible();

  await peer.page.goto(`/direct/${conversationId}`);
  await expect(peer.page.getByRole('link', { name: `${username} の投稿` })).toBeVisible();
  harness({ op: 'deletePost', postId: post.id });
  await peer.page.reload();
  await expect(peer.page.getByText('この投稿は削除されました')).toBeVisible();
  await expect(peer.page.getByRole('link', { name: `${username} の投稿` })).toHaveCount(0);
  await expect(peer.page.getByText('こんにちは')).toBeVisible();
  await peer.context.close();
});

test('会話が無いとき共有のダイアログが案内を出し、選ぶまで送信できない', async ({
  page,
  browser,
}) => {
  const { post } = strangerPost('');
  await page.goto(`/p/${post.id}`);
  await waitForHydration(page);
  await shareButton(page).click();
  await expect(
    dialogOf(page).getByText('会話がありません。プロフィールの「メッセージ」から始めてください'),
  ).toBeVisible();
  await expect(sendButton(page)).toHaveCount(0);
  await page.keyboard.press('Escape');

  const peer = await otherPerson(browser, 'ミオ');
  await startWith(page, peer.user);
  await page.goto(`/p/${post.id}`);
  await waitForHydration(page);
  const listed = serverAction(page);
  await shareButton(page).click();
  await listed;
  const radio = dialogOf(page).getByRole('radio', { name: 'ミオ' });
  await expect(radio).toBeVisible();
  await expect(sendButton(page)).toBeDisabled();
  await radio.check();
  await expect(sendButton(page)).toBeEnabled();
  await peer.context.close();
});

test('ログインしていないとき共有のボタンが無い', async ({ browser }) => {
  const { post } = strangerPost('');
  const context = await browser.newContext({ baseURL: baseURL() });
  const guest = await context.newPage();
  await guest.goto(`/p/${post.id}`);
  await waitForHydration(guest);
  await expect(guest.getByTestId('like-button')).toBeVisible();
  await expect(shareButton(guest)).toHaveCount(0);
  await context.close();
});

test('共有のダイアログをキーボードだけで操作でき、axe の重大な違反が無い', async ({
  page,
  browser,
}) => {
  test.setTimeout(120_000); // three widths, each with two screens and an axe run
  const peer = await otherPerson(browser, 'ミオ');
  const conversationId = await startWith(page, peer.user);
  const { username, post } = strangerPost('キーボードで共有');

  // Before the scripts load the button still opens the dialog (commandfor).
  const release = await holdScripts(page);
  await page.goto(`/p/${post.id}`, { waitUntil: 'commit' });
  await shareButton(page).waitFor();
  await shareButton(page).focus();
  await page.keyboard.press('Enter');
  await expect(dialogOf(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialogOf(page)).toBeHidden();
  release();
  await waitForHydration(page);

  await tabTo(page, shareButton(page));
  await page.keyboard.press('Enter');
  await expect(dialogOf(page)).toBeVisible();
  await expect(dialogOf(page).getByRole('radiogroup', { name: '送り先' })).toBeVisible();
  const radio = dialogOf(page).getByRole('radio', { name: 'ミオ' });
  await expect(radio).toBeVisible();
  // The focus stays inside while Tab goes round.
  for (let i = 0; i < 6; i++) {
    await page.keyboard.press('Tab');
    expect(await page.evaluate(() => !!document.activeElement?.closest('dialog'))).toBe(true);
  }
  await tabTo(page, radio);
  await page.keyboard.press('Space');
  await expect(sendButton(page)).toBeEnabled();
  await page.keyboard.press('Escape');
  await expect(dialogOf(page)).toBeHidden();
  await expect(shareButton(page)).toBeFocused();

  await shareButton(page).click();
  await dialogOf(page).getByRole('radio', { name: 'ミオ' }).check();
  await sendButton(page).click();
  await expect(page.getByRole('status').filter({ hasText: '送信しました' })).toBeVisible();

  const small = (scope: string) =>
    page.locator(scope).evaluateAll((els) =>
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
  for (const [label, viewport] of Object.entries(VIEWPORTS)) {
    await page.setViewportSize(viewport);
    await page.goto(`/p/${post.id}`);
    await waitForHydration(page);
    await shareButton(page).click();
    await expect(dialogOf(page).getByRole('radio', { name: 'ミオ' })).toBeVisible();
    await expectNoSeriousViolations(page, `${label} 投稿詳細（ダイアログ）`);
    expect(await small('dialog[open] button, dialog[open] input'), `${label} ダイアログ`).toEqual(
      [],
    );
    await page.keyboard.press('Escape');

    await page.goto(`/direct/${conversationId}`);
    await waitForHydration(page);
    await expect(page.getByRole('link', { name: `${username} の投稿` })).toBeVisible();
    await expectNoSeriousViolations(page, `${label} 会話（カード）`);
    expect(await small('main a[href^="/p/"]'), `${label} カード`).toEqual([]);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
      `${label} scrollWidth`,
    ).toBeLessThanOrEqual(viewport.width);
  }
  await peer.context.close();
});
