import { expect, type BrowserContext, type Page } from '@playwright/test';
import { baseURL, freshUser, newUser, signInViaHarness, type NewUser } from './support/auth';
import { maxExploreLikeCount, seedFollow, seedUser, userRow } from './support/db';
import { harness } from './support/harness';
import { waitForHydration } from './support/hydration';
import { insertPost, tagPost } from './support/posts';
import { insertStory } from './support/stories';
import { serverAction } from './support/server-action';

// Blocking hides the other person from discover, hashtags, the story tray, notifications and
// direct messages, on both sides (#105). The conversation, the notifications and the stories stay
// as rows, so everything below is about what the screens show.
const test = freshUser;
const HOUR = 3_600_000;
const notFound = (page: Page) => page.getByText('ページが見つかりません');
const grid = (page: Page) => page.getByTestId('post-grid');
const hrefsOf = (page: Page) =>
  grid(page)
    .getByRole('link')
    .evaluateAll((els) => els.map((e) => e.getAttribute('href') as string));

async function otherPerson(
  browser: { newContext: (o: { baseURL: string }) => Promise<BrowserContext> },
  user: NewUser,
) {
  const context = await browser.newContext({ baseURL: baseURL() });
  await signInViaHarness(context, user);
  return { context, page: await context.newPage(), user };
}

/** Makes `n` new users like the post (the app's own harness writes the rows and the counter). */
function seedLikers(postId: string, n: number): void {
  const stamp = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  harness({
    op: 'seedLikers',
    postId,
    likers: Array.from({ length: n }, (_, i) => ({
      username: `e2e_l${stamp}${i}`,
      email: `e2e_l${stamp}${i}@example.com`,
      likedAt: Date.now() - HOUR + i * 1000,
    })),
  });
}

async function blockViaUi(page: Page, username: string, displayName: string) {
  await page.goto(`/${username}`);
  await waitForHydration(page);
  await page.getByRole('button', { name: 'その他のオプション' }).click();
  await page.getByRole('button', { name: 'ブロック', exact: true }).click();
  const dialog = page.getByRole('alertdialog');
  await expect(dialog.getByRole('heading')).toHaveText(`${displayName} さんをブロックしますか？`);
  await dialog.getByRole('button', { name: 'ブロックする' }).click();
  await expect(page).toHaveURL(/\/accounts\/blocked\?blocked=/);
}

test('ブロックすると、発見・ハッシュタグ・ストーリー・通知・DM から相手が見えなくなる', async ({
  page,
  me,
  browser,
}) => {
  test.setTimeout(180_000);
  const stamp = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
  const tag = `blk${stamp}`;
  const bob: NewUser = { ...newUser(), displayName: `ボブ${stamp}` };
  const peer = await otherPerson(browser, bob);
  const meRow = userRow(me.username)!;
  const bobRow = userRow(bob.username)!;
  const carol = `e2e_c${stamp}`;
  seedUser(carol, `${carol}@example.com`, { displayName: `キャロル${stamp}` });

  // Posts: everybody has one, tagged; bob's and mine rank high in discover.
  const at = Date.now() - 3 * HOUR;
  const bobPost = insertPost({ authorUsername: bob.username, createdAt: at });
  const myPost = insertPost({ authorUsername: me.username, createdAt: at + 1000 });
  const carolPost = insertPost({ authorUsername: carol, createdAt: at + 2000 });
  for (const p of [bobPost, myPost, carolPost]) tagPost(p.id, [tag], at);
  const top = maxExploreLikeCount();
  seedLikers(carolPost.id, top + 3);
  seedLikers(bobPost.id, top + 2);
  seedLikers(myPost.id, top + 1);

  // Stories and notifications between the two, and a follow each way (kept below).
  insertStory({ authorUsername: bob.username });
  insertStory({ authorUsername: me.username });
  const now = Date.now();
  harness({
    op: 'seedNotification',
    recipientId: meRow.id,
    actorId: bobRow.id,
    type: 'like',
    postId: myPost.id,
    createdAt: now - 60_000,
  });
  harness({
    op: 'seedNotification',
    recipientId: bobRow.id,
    actorId: meRow.id,
    type: 'like',
    postId: bobPost.id,
    createdAt: now - 60_000,
  });

  // A conversation, started on the screen.
  await page.goto(`/${bob.username}`);
  await waitForHydration(page);
  await page.getByRole('button', { name: 'メッセージ' }).click();
  await expect(page).toHaveURL(/\/direct\/[0-9a-f-]{36}$/);
  await waitForHydration(page);
  const conversationUrl = new URL(page.url()).pathname;
  await page.getByRole('textbox', { name: 'メッセージ' }).fill('こんにちは');
  const sent = serverAction(page, 'こんにちは');
  await page.getByRole('button', { name: '送信' }).click();
  await sent;
  await expect(
    page.getByRole('log', { name: 'メッセージの一覧' }).getByText('こんにちは'),
  ).toBeVisible();

  // Before the block, bob's rows are on every screen of mine.
  seedFollow(meRow.id as string, bobRow.id as string);
  await page.goto(`/explore/tags/${tag}`);
  await expect(grid(page).getByRole('link')).toHaveCount(3);
  await page.goto('/');
  await expect(
    page.getByRole('link', { name: `${bob.username}のストーリー（未視聴）` }),
  ).toBeVisible();
  await page.goto('/notifications');
  await expect(
    page
      .getByRole('list', { name: '通知の一覧' })
      .getByText(`${bob.displayName}さんがあなたの投稿にいいねしました`),
  ).toBeVisible();
  await page.goto('/direct');
  await expect(page.getByRole('link', { name: new RegExp(bob.displayName) })).toBeVisible();

  await blockViaUi(page, bob.username, bob.displayName);
  // Follows are removed by the block. Put them back as rows: the block alone must hide the stories.
  seedFollow(meRow.id as string, bobRow.id as string);
  seedFollow(bobRow.id as string, meRow.id as string);

  // Each side, against the other.
  const sides = [
    {
      who: page,
      self: me.username,
      otherName: bob.username,
      otherDisplay: bob.displayName,
      ownPost: myPost.id,
      otherPost: bobPost.id,
    },
    {
      who: peer.page,
      self: bob.username,
      otherName: me.username,
      otherDisplay: me.displayName,
      ownPost: bobPost.id,
      otherPost: myPost.id,
    },
  ];
  for (const s of sides) {
    const label = `${s.self} が ${s.otherName} を`;
    // Hashtag: the other's post is gone from the list; mine and carol's stay.
    await s.who.goto(`/explore/tags/${tag}`);
    await expect(grid(s.who).getByRole('link')).toHaveCount(2);
    const tagged = await hrefsOf(s.who);
    expect(tagged, label).not.toContain(`/p/${s.otherPost}`);
    expect(tagged, label).toContain(`/p/${carolPost.id}`);

    // Discover.
    await s.who.goto('/explore');
    await expect(grid(s.who).getByRole('link').first()).toBeVisible();
    const explored = await hrefsOf(s.who);
    expect(explored, label).toContain(`/p/${carolPost.id}`);
    expect(explored, label).not.toContain(`/p/${s.otherPost}`);

    // Story tray and the story itself.
    await s.who.goto('/');
    await waitForHydration(s.who);
    await expect(
      s.who.getByTestId('story-tray').getByRole('link', { name: 'ストーリーを追加' }),
    ).toBeVisible();
    await expect(
      s.who.getByRole('link', { name: new RegExp(`^${s.otherName}のストーリー`) }),
      label,
    ).toHaveCount(0);
    await s.who.goto(`/stories/${s.otherName}`);
    await expect(notFound(s.who), label).toBeVisible();

    // Notifications.
    await s.who.goto('/notifications');
    await expect(s.who.getByRole('heading', { level: 1, name: '通知' })).toBeVisible();
    await expect(s.who.getByText(`${s.otherDisplay}さんが`), label).toHaveCount(0);

    // Direct messages: not in the list, and the conversation is not found.
    await s.who.goto('/direct');
    await expect(s.who.getByRole('heading', { name: /メッセージ/ }).first()).toBeVisible();
    await expect(s.who.getByRole('link', { name: new RegExp(s.otherDisplay) }), label).toHaveCount(
      0,
    );
    await s.who.goto(conversationUrl);
    await expect(notFound(s.who), label).toBeVisible();
  }
  await peer.context.close();
});
