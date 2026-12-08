import { expect, test as base } from '@playwright/test';
import { baseURL, freshUser, signedIn, signInViaHarness } from './support/auth';
import { expectNoSeriousViolations } from './support/axe';
import { seedUser, unreadNotificationCount, userRow } from './support/db';
import { harness } from './support/harness';
import { serverAction, withSlowAllowance } from './support/server-action';
import { waitForHydration } from './support/hydration';
import { tabTo } from './support/keys';
import { insertPost, putPostFiles } from './support/posts';

const NAV = 'メイン';
freshUser(
  'いいねの通知がバッジに 10 秒以内に出て、一覧を開くと既読になる',
  async ({ page, browser, me }) => {
    // The badge waits for one 10 s poll, on top of two harness sign-ins and a like.
    freshUser.setTimeout(90_000);
    const post = insertPost({ authorUsername: me.username, caption: '通知の対象' });
    await putPostFiles(page, post);
    await page.goto('/');
    await waitForHydration(page);
    const nav = page.getByRole('navigation', { name: NAV }).first();
    await expect(nav.getByRole('link', { name: '通知', exact: true })).toBeVisible();

    // B signs up in a second browser context and likes A's post on the screen.
    // An empty storage state: a context made from `browser` otherwise inherits A's session.
    const context = await browser.newContext({
      baseURL: baseURL(),
      storageState: { cookies: [], origins: [] },
    });
    try {
      const other = await context.newPage();
      await signInViaHarness(other);
      await other.goto(`/p/${post.id}`);
      await waitForHydration(other);
      const liked = serverAction(other);
      await other.getByRole('button', { name: 'いいね', exact: true }).click();
      await liked;
      await expect(other.getByRole('button', { name: '1 件のいいね', exact: true })).toBeVisible();
    } finally {
      await context.close();
    }

    // A did nothing: the name changes by itself within one polling interval (10 s) plus the call.
    await expect(nav.getByRole('link', { name: '通知（未読 1 件）', exact: true })).toBeVisible({
      timeout: withSlowAllowance(15_000),
    });

    await nav.getByRole('link', { name: '通知（未読 1 件）', exact: true }).click();
    // At this width the navigation opens the notifications in a panel beside it (#99).
    const panel = page.getByRole('dialog', { name: '通知' });
    await expect(panel).toBeVisible();
    const row = panel.getByRole('link', { name: /さんがあなたの投稿にいいねしました/ });
    await expect(row).toHaveCount(1);
    await expect(row).toContainText('新着');
    await expect(row).toHaveAttribute('href', `/p/${post.id}`);
    // Opening the list marks everything read: the badge goes away, the row keeps its mark.
    await expect(nav.getByRole('link', { name: '通知', exact: true })).toBeVisible();
    await expect(row).toContainText('新着');
    await expect.poll(() => unreadNotificationCount(me.username)).toBe(0);

    await page.goto('/notifications');
    await expect(page.getByRole('heading', { level: 1, name: '通知' })).toBeVisible();
    await expect(
      page.getByRole('link', { name: /さんがあなたの投稿にいいねしました/ }),
    ).not.toContainText('新着');
  },
);

base('未ログインは通知の画面からログインへ移る', async ({ page }) => {
  await page.goto('/notifications');
  await expect(page).toHaveURL(/\/accounts\/login/);
  await expect(page.getByTestId('notification-badge')).toHaveCount(0);
});

signedIn('キーボードだけで通知を開け、axe の重大な違反が 0 件', async ({ page, account }) => {
  const stamp = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const actor = `e2e_n${stamp}`;
  seedUser(actor, `${actor}@example.com`, { displayName: '通知の相手' });
  const actorId = userRow(actor)!.id as string;
  const meId = userRow(account.me.username)!.id as string;
  const post = insertPost({ authorUsername: account.me.username, caption: '写真' });
  await putPostFiles(page, post);
  const now = Date.now();
  harness({
    op: 'seedNotification',
    recipientId: meId,
    actorId,
    type: 'like',
    postId: post.id,
    createdAt: now - 60_000,
  });
  harness({
    op: 'seedNotification',
    recipientId: meId,
    actorId,
    type: 'follow',
    createdAt: now - 120_000,
  });

  await page.goto('/notifications');
  await waitForHydration(page);
  // The list marks everything read once it is shown. Wait for that, so the unread rows seeded
  // here are not left over for another test of this worker (the account is shared by them).
  await expect.poll(() => unreadNotificationCount(account.me.username)).toBe(0);
  const list = page.getByRole('list', { name: '通知の一覧' });
  // Another test of this worker may have left a row of its own; the two seeded ones must be there.
  await expect(list.getByRole('link', { name: /通知の相手さん/ })).toHaveCount(2);

  for (const width of [1280, 375]) {
    await page.setViewportSize({ width, height: 800 });
    await expectNoSeriousViolations(page, `/notifications ${width}px`);
  }

  // Keyboard only: Tab reaches the row's link and Enter opens the post.
  await page.setViewportSize({ width: 1280, height: 800 });
  const like = list.getByRole('link', { name: /通知の相手さんがあなたの投稿にいいねしました/ });
  await tabTo(page, like);
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(new RegExp(`/p/${post.id}`));

  await page.goBack();
  await waitForHydration(page);
  const follow = page
    .getByRole('list', { name: '通知の一覧' })
    .getByRole('link', { name: /通知の相手さんがあなたをフォローしました/ });
  await tabTo(page, follow);
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(new RegExp(`/${actor}$`));
});

base('同じタブで別の人がログインしても、前の人の未読の数は出ない', async ({ page, browser }) => {
  base.setTimeout(90_000);
  // B is registered from a second context; A signs up on `page` and has one unread notification.
  const context = await browser.newContext({
    baseURL: baseURL(),
    storageState: { cookies: [], origins: [] },
  });
  let bob;
  try {
    bob = await signInViaHarness(await context.newPage());
  } finally {
    await context.close();
  }
  const alice = await signInViaHarness(page);
  const stamp = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const actor = `e2e_n${stamp}`;
  seedUser(actor, `${actor}@example.com`);
  harness({
    op: 'seedNotification',
    recipientId: userRow(alice.username)!.id as string,
    actorId: userRow(actor)!.id as string,
    type: 'follow',
    createdAt: Date.now() - 60_000,
  });

  // The route goes in before the page opens (#140); the flag decides when the poll is cut.
  let blockPoll = false;
  await page.route(
    (url) => url.pathname === '/',
    (route) =>
      blockPoll && route.request().method() === 'POST' && route.request().postData() === '[]'
        ? route.abort()
        : route.continue(),
  );
  await page.goto('/');
  await waitForHydration(page);
  const nav = page.getByRole('navigation', { name: NAV }).first();
  await expect(nav.getByRole('link', { name: '通知（未読 1 件）', exact: true })).toBeVisible({
    timeout: 15_000,
  });

  // Client-side navigations only (no reload), so the browser keeps the same unread store:
  // log out (the action redirects to the login screen), then B logs in on the same page.
  await page.evaluate(() =>
    (window as unknown as { next: { router: { push(url: string): void } } }).next.router.push(
      '/accounts/logout',
    ),
  );
  await page.getByRole('button', { name: 'ログアウト' }).click();
  await expect(page).toHaveURL(/\/accounts\/login$/);
  // B's own count never arrives (the poll, a Server Action with no arguments, fails), so only the
  // store's own reset can keep A's number off the screen.
  blockPoll = true;
  await page.getByLabel('メールアドレス').fill(bob.email);
  await page.getByLabel('パスワード').fill(bob.password);
  await page.getByRole('button', { name: 'ログイン' }).click();
  await expect(page).toHaveURL(/\/$/);

  // B's poll is blocked, so A's number could only be on screen if the store kept it.
  const bobNav = page.getByRole('navigation', { name: NAV }).first();
  await expect(bobNav.getByRole('link', { name: '通知', exact: true })).toBeVisible();
  await expect(page.getByTestId('notification-badge')).toHaveCount(0);
  await expect(bobNav.getByRole('link', { name: /未読/ })).toHaveCount(0);
});
