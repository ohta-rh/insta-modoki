import { expect, test as base, type BrowserContext, type Page } from '@playwright/test';
import { baseURL, freshUser, newUser, signInViaHarness, type NewUser } from './support/auth';
import { expectNoSeriousViolations } from './support/axe';
import { seedFollow, seedUser, userRow, withDb } from './support/db';
import { waitForHydration } from './support/hydration';
import { insertPost } from './support/posts';
import { tabTo } from './support/keys';
import { VIEWPORTS } from './support/measure';

const test = freshUser;
const notFound = (page: Page) => page.getByText('ページが見つかりません');
const optionsButton = (page: Page) => page.getByRole('button', { name: 'その他のオプション' });
const dialog = (page: Page) => page.getByRole('alertdialog');

/** Another signed-in person in a browser context of their own. */
async function otherPerson(
  browser: { newContext: (o: { baseURL: string }) => Promise<BrowserContext> },
  user: NewUser = newUser(),
) {
  const context = await browser.newContext({ baseURL: baseURL() });
  await signInViaHarness(context, user);
  const page = await context.newPage();
  return { context, page, user };
}

const blockRows = (blockerUsername: string, blockedUsername: string) =>
  withDb(
    (db) =>
      (
        db
          .prepare(
            'SELECT count(*) AS n FROM blocks WHERE blocker_id = (SELECT id FROM users WHERE username = ?) AND blocked_id = (SELECT id FROM users WHERE username = ?)',
          )
          .get(blockerUsername, blockedUsername) as { n: number }
      ).n,
  );

function seedPerson(displayName: string) {
  const username = `e2e_b${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  seedUser(username, `${username}@example.com`, { displayName });
  return { username, id: userRow(username)!.id as string };
}

/** Blocks `username` through the screen and waits for the blocked list. */
async function blockViaUi(page: Page, username: string, displayName: string) {
  await page.goto(`/${username}`);
  await waitForHydration(page);
  await optionsButton(page).click();
  await page.getByRole('button', { name: 'ブロック', exact: true }).click();
  await expect(dialog(page).getByRole('heading')).toHaveText(
    `${displayName} さんをブロックしますか？`,
  );
  await dialog(page).getByRole('button', { name: 'ブロックする' }).click();
  await expect(page).toHaveURL(/\/accounts\/blocked\?blocked=/);
}

test('ブロックすると、互いのプロフィール・投稿・検索・フィードから見えなくなる', async ({
  page,
  me,
  browser,
}) => {
  const bob = newUser();
  const peer = await otherPerson(browser, bob);
  const bobId = userRow(bob.username)!.id as string;
  const meId = userRow(me.username)!.id as string;
  const bobPost = insertPost({
    authorUsername: bob.username,
    caption: `bob の投稿 ${bob.username}`,
  });
  const myPost = insertPost({ authorUsername: me.username, caption: `me の投稿 ${me.username}` });
  seedFollow(meId, bobId);
  seedFollow(bobId, meId);

  // Before: everything is visible to both.
  await page.goto('/');
  await expect(page.getByText(`bob の投稿 ${bob.username}`)).toBeVisible();
  await page.goto(`/p/${bobPost.id}`);
  await expect(page.getByText(`bob の投稿 ${bob.username}`).first()).toBeVisible();

  await blockViaUi(page, bob.username, bob.displayName);
  expect(blockRows(me.username, bob.username)).toBe(1);
  // The follows are gone in both directions.
  const follows = (a: string, b: string) =>
    withDb(
      (db) =>
        (
          db
            .prepare('SELECT count(*) AS n FROM follows WHERE follower_id = ? AND followee_id = ?')
            .get(a, b) as {
            n: number;
          }
        ).n,
    );
  expect(follows(meId, bobId)).toBe(0);
  expect(follows(bobId, meId)).toBe(0);

  // The blocker no longer sees the blocked: profile, post, feed, search.
  await page.goto(`/${bob.username}`);
  await expect(notFound(page)).toBeVisible();
  await page.goto(`/p/${bobPost.id}`);
  await expect(notFound(page)).toBeVisible();
  await page.goto('/');
  await expect(page.getByText(`me の投稿 ${me.username}`)).toBeVisible();
  await expect(page.getByText(`bob の投稿 ${bob.username}`)).toHaveCount(0);
  await page.goto(`/explore/search?q=${bob.username}`);
  await expect(page.getByText(`「${bob.username}」に一致するユーザーはいません`)).toBeVisible();

  // And the blocked no longer sees the blocker.
  const other = peer.page;
  await other.goto(`/${me.username}`);
  await expect(notFound(other)).toBeVisible();
  await other.goto(`/p/${myPost.id}`);
  await expect(notFound(other)).toBeVisible();
  await other.goto('/');
  await expect(other.getByText(`bob の投稿 ${bob.username}`)).toBeVisible();
  await expect(other.getByText(`me の投稿 ${me.username}`)).toHaveCount(0);
  await other.goto(`/explore/search?q=${me.username}`);
  await expect(other.getByText(`「${me.username}」に一致するユーザーはいません`)).toBeVisible();
  await peer.context.close();
});

test('ブロックの確認のダイアログと、ブロックした一覧からの解除', async ({ page, me }) => {
  const bob = seedPerson('ボブ');
  const other = seedPerson('別の人');

  // Your own profile has no menu.
  await page.goto(`/${me.username}`);
  await waitForHydration(page);
  await expect(optionsButton(page)).toHaveCount(0);

  await page.goto(`/${bob.username}`);
  await waitForHydration(page);
  await optionsButton(page).click();
  await page.getByRole('button', { name: 'ブロック', exact: true }).click();
  const confirm = dialog(page);
  await expect(confirm.getByRole('heading')).toHaveText('ボブ さんをブロックしますか？');
  await expect(confirm).toContainText(
    '相手はあなたのプロフィールと投稿を見られなくなります。フォローも解除されます。',
  );

  // Cancel and Esc do nothing.
  await confirm.getByRole('button', { name: 'キャンセル' }).click();
  await expect(confirm).toBeHidden();
  await expect(page).toHaveURL(new RegExp(`/${bob.username}$`));
  await optionsButton(page).click();
  await page.getByRole('button', { name: 'ブロック', exact: true }).click();
  await expect(confirm).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(confirm).toBeHidden();
  expect(blockRows(me.username, bob.username)).toBe(0);

  // Block.
  await optionsButton(page).click();
  await page.getByRole('button', { name: 'ブロック', exact: true }).click();
  await confirm.getByRole('button', { name: 'ブロックする' }).click();
  await expect(page).toHaveURL(new RegExp(`/accounts/blocked\\?blocked=${bob.username}$`));
  await expect(
    page.locator('[role="status"]', { hasText: `${bob.username} さんをブロックしました` }),
  ).toBeVisible();
  const row = page.getByRole('listitem').filter({ hasText: bob.username });
  await expect(row).toBeVisible();
  expect(blockRows(me.username, bob.username)).toBe(1);

  // A second person, then unblock from the list: only that row goes.
  await page.goto(`/${other.username}`);
  await waitForHydration(page);
  await optionsButton(page).click();
  await page.getByRole('button', { name: 'ブロック', exact: true }).click();
  await confirm.getByRole('button', { name: 'ブロックする' }).click();
  await expect(page).toHaveURL(/\/accounts\/blocked/);
  await waitForHydration(page);
  await page.getByRole('button', { name: `${bob.username} のブロックを解除` }).click();
  await expect(page.getByRole('listitem').filter({ hasText: bob.username })).toHaveCount(0);
  await expect(page.getByRole('listitem').filter({ hasText: other.username })).toBeVisible();
  await expect.poll(() => blockRows(me.username, bob.username)).toBe(0);
  expect(blockRows(me.username, other.username)).toBe(1);
  // The unblocked profile is visible again.
  await page.goto(`/${bob.username}`);
  await expect(page.getByRole('heading', { name: bob.username })).toBeVisible();
});

test('ブロックのダイアログをキーボードだけで操作でき、axe の重大な違反が無い', async ({
  page,
  me,
}) => {
  expect(me.username).not.toBe('');
  const bob = seedPerson('あ'.repeat(30));
  for (const [name, viewport] of Object.entries(VIEWPORTS)) {
    await page.setViewportSize(viewport);
    await page.goto(`/${bob.username}`);
    await waitForHydration(page);

    // The button opens its menu from the keyboard, and the dialog traps the focus.
    await tabTo(page, optionsButton(page));
    await page.keyboard.press('Enter');
    const item = page.getByRole('button', { name: 'ブロック', exact: true });
    await expect(item).toBeVisible();
    await expect(item).toBeFocused();
    await page.keyboard.press('Enter');
    const confirm = dialog(page);
    await expect(confirm).toBeVisible();
    await expect(confirm).toHaveAttribute('aria-modal', 'true');
    for (let i = 0; i < 6; i++) {
      await page.keyboard.press('Tab');
      expect(
        await page.evaluate(() => document.activeElement?.closest('[role="alertdialog"]') != null),
        `${name}: Tab ${i + 1} 回目`,
      ).toBe(true);
    }
    // Targets are at least 44 x 44px, and nothing makes the page wider than the screen.
    for (const button of await confirm.getByRole('button').all()) {
      const box = (await button.boundingBox())!;
      expect(box.width, name).toBeGreaterThanOrEqual(44);
      expect(box.height, name).toBeGreaterThanOrEqual(44);
    }
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
      `${name}: 横幅`,
    ).toBeLessThanOrEqual(viewport.width);
    await expectNoSeriousViolations(page, `${name}: ダイアログを開いたプロフィール`);

    // Closing gives the focus back to the button that opened the menu.
    await page.keyboard.press('Escape');
    await expect(confirm).toBeHidden();
    await expect(optionsButton(page)).toBeFocused();
    const optionsBox = (await optionsButton(page).boundingBox())!;
    expect(optionsBox.width, name).toBeGreaterThanOrEqual(44);
    expect(optionsBox.height, name).toBeGreaterThanOrEqual(44);
  }

  // The blocked list at the three widths, with the long name.
  await page.goto(`/${bob.username}`);
  await waitForHydration(page);
  await optionsButton(page).click();
  await page.getByRole('button', { name: 'ブロック', exact: true }).click();
  await dialog(page).getByRole('button', { name: 'ブロックする' }).click();
  await expect(page).toHaveURL(/\/accounts\/blocked/);
  await waitForHydration(page);
  for (const [name, viewport] of Object.entries(VIEWPORTS)) {
    await page.setViewportSize(viewport);
    const unblock = page.getByRole('button', { name: `${bob.username} のブロックを解除` });
    await expect(unblock).toBeVisible();
    const box = (await unblock.boundingBox())!;
    expect(box.width, name).toBeGreaterThanOrEqual(44);
    expect(box.height, name).toBeGreaterThanOrEqual(44);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
      `${name}: 横幅`,
    ).toBeLessThanOrEqual(viewport.width);
    await expectNoSeriousViolations(page, `${name}: ブロックした利用者の一覧`);
  }
  await tabTo(page, page.getByRole('button', { name: `${bob.username} のブロックを解除` }));
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: `${bob.username} のブロックを解除` })).toHaveCount(
    0,
  );
});

base('ログインなしで /accounts/blocked を開くとログイン画面に移る', async ({ page }) => {
  await page.goto('/accounts/blocked');
  await expect(page).toHaveURL(/\/accounts\/login/);
});
