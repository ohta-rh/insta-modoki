import { expect, type BrowserContext, type Page } from '@playwright/test';
import { baseURL, freshUser, newUser, signInViaHarness, type NewUser } from './support/auth';
import { expectNoSeriousViolations } from './support/axe';
import { withDb } from './support/db';
import { waitForHydration } from './support/hydration';
import { tabTo } from './support/keys';
import { VIEWPORTS } from './support/measure';
import { insertPost } from './support/posts';
import { serverAction } from './support/server-action';

const test = freshUser;
const notFound = (page: Page) => page.getByText('ページが見つかりません');
const privateSwitch = (page: Page) => page.getByRole('switch', { name: '非公開アカウント' });
const saved = (page: Page, text: string) =>
  page.getByRole('status').filter({ hasText: new RegExp(`^${text}$`) });
const postLinks = (page: Page) => page.locator('a[href^="/p/"]');
const PRIVATE_NOTICE = 'このアカウントは非公開です。写真を見るにはフォローをリクエストしてください';

/**
 * Reproduction tool (#145): with PRIVATE_ACCOUNT_SLOW_ACTION_MS set, every Server Action POST waits that long
 * before it goes on, as on a loaded machine. Unset, nothing is delayed. Register before `page.goto`.
 */
async function slowActions(page: Page) {
  const ms = Number(process.env.PRIVATE_ACCOUNT_SLOW_ACTION_MS ?? 0);
  if (!ms) return;
  await page.route('**/*', async (route) => {
    const request = route.request();
    if (request.method() === 'POST' && request.headers()['next-action']) {
      await new Promise((resolve) => setTimeout(resolve, ms));
    }
    await route.continue();
  });
}

test.beforeEach(async ({ page }) => {
  await slowActions(page);
});

type Browserish = { newContext: (o: { baseURL: string }) => Promise<BrowserContext> };

/** Another signed-in person in a browser context of their own. */
async function otherPerson(browser: Browserish, user: NewUser = newUser()) {
  const context = await browser.newContext({ baseURL: baseURL() });
  await signInViaHarness(context, user);
  const page = await context.newPage();
  await slowActions(page);
  return { context, page, user };
}

/** Turns the account private through the screen and waits for the switch to say so. */
async function makePrivate(page: Page) {
  await page.goto('/accounts/edit');
  await waitForHydration(page);
  const done = serverAction(page);
  await privateSwitch(page).click();
  await done;
  await expect(privateSwitch(page)).toHaveAttribute('aria-checked', 'true');
  await expect(saved(page, '非公開にしました')).toBeVisible();
  // The change is saved on the server, not only shown.
  await page.reload();
  await expect(privateSwitch(page)).toHaveAttribute('aria-checked', 'true');
}

async function request(page: Page, owner: string) {
  await page.goto(`/${owner}`);
  await waitForHydration(page);
  const done = serverAction(page);
  await page.getByRole('button', { name: 'フォローをリクエスト' }).click();
  await done;
  await expect(page.getByRole('button', { name: 'リクエスト済み' })).toBeVisible();
}

const rows = (sql: string, ...args: string[]) =>
  withDb((db) => (db.prepare(sql).get(...args) as { n: number }).n);
const pending = (owner: string) =>
  rows(
    'SELECT count(*) AS n FROM follow_requests WHERE target_id = (SELECT id FROM users WHERE username = ?)',
    owner,
  );
const followRows = (owner: string) =>
  rows(
    'SELECT count(*) AS n FROM follows WHERE followee_id = (SELECT id FROM users WHERE username = ?)',
    owner,
  );

test('非公開アカウントのプロフィールは、投稿を出さずに案内を出す', async ({
  page,
  me,
  browser,
}) => {
  insertPost({ authorUsername: me.username, caption: `ひみつ ${me.username}` });
  await makePrivate(page);

  const b = await otherPerson(browser);
  await b.page.goto(`/${me.username}`);
  await expect(b.page.getByRole('heading', { level: 1, name: me.username })).toBeVisible();
  await expect(b.page.getByText(me.displayName, { exact: true })).toBeVisible();
  // The counts show, but are not links.
  const header = b.page.locator('header');
  await expect(header.getByText('投稿', { exact: true })).toBeVisible();
  await expect(header.getByText('フォロワー', { exact: true })).toBeVisible();
  await expect(header.getByText('フォロー中', { exact: true })).toBeVisible();
  await expect(b.page.getByRole('link', { name: /フォロワー/ })).toHaveCount(0);
  await expect(b.page.getByRole('link', { name: /フォロー中/ })).toHaveCount(0);
  // No grid, a lock and the guide, and the follow button asks for a request.
  await expect(postLinks(b.page)).toHaveCount(0);
  await expect(b.page.getByRole('img', { name: '非公開' })).toBeVisible();
  await expect(b.page.getByText(PRIVATE_NOTICE)).toBeVisible();
  await expect(b.page.getByRole('button', { name: 'フォローをリクエスト' })).toBeVisible();
  await b.context.close();
});

test('リクエストが承認されると、投稿が見えてフィードに出る', async ({ page, me, browser }) => {
  const caption = `承認のあとに見える ${me.username}`;
  insertPost({ authorUsername: me.username, caption });
  await makePrivate(page);

  const b = await otherPerson(browser);
  await request(b.page, me.username);
  await expect.poll(() => pending(me.username)).toBe(1);
  await expect.poll(() => followRows(me.username)).toBe(0);
  await expect(postLinks(b.page)).toHaveCount(0);

  // A sees the number on their own profile and opens the requests from it.
  await page.goto(`/${me.username}`);
  await page.getByRole('link', { name: 'フォローリクエスト 1 件' }).click();
  await expect(page).toHaveURL(/\/accounts\/requests$/);
  await waitForHydration(page);
  await expect(page.getByText(b.user.username)).toBeVisible();
  const approved = serverAction(page);
  await page.getByRole('button', { name: `${b.user.username} のリクエストを承認` }).click();
  await approved;
  await expect(page.getByText('フォローリクエストはありません')).toBeVisible();
  await expect.poll(() => pending(me.username)).toBe(0);
  await expect.poll(() => followRows(me.username)).toBe(1);

  await b.page.reload();
  await expect(postLinks(b.page)).toHaveCount(1);
  await expect(b.page.getByRole('button', { name: 'フォロー中' })).toBeVisible();
  await expect(b.page.getByText('フォロワー').locator('xpath=..')).toContainText('1');
  await b.page.goto('/');
  await expect(b.page.getByText(caption)).toBeVisible();
  await b.context.close();
});

test('リクエストの取り消しと、拒否で、投稿は見えないままになる', async ({ page, me, browser }) => {
  insertPost({ authorUsername: me.username, caption: `見えない ${me.username}` });
  await makePrivate(page);

  // B withdraws their own request.
  const b = await otherPerson(browser);
  await request(b.page, me.username);
  const withdrawn = serverAction(b.page);
  await b.page.getByRole('button', { name: 'リクエスト済み' }).click();
  await withdrawn;
  await expect(b.page.getByRole('button', { name: 'フォローをリクエスト' })).toBeVisible();
  await expect.poll(() => pending(me.username)).toBe(0);
  await b.page.reload();
  await expect(b.page.getByRole('button', { name: 'フォローをリクエスト' })).toBeVisible();
  await expect(postLinks(b.page)).toHaveCount(0);

  // C asks and A deletes the request.
  const c = await otherPerson(browser);
  await request(c.page, me.username);
  await page.goto('/accounts/requests');
  await waitForHydration(page);
  const deleted = serverAction(page);
  await page.getByRole('button', { name: `${c.user.username} のリクエストを削除` }).click();
  await deleted;
  await expect(page.getByText('フォローリクエストはありません')).toBeVisible();
  await expect.poll(() => pending(me.username)).toBe(0);
  await expect.poll(() => followRows(me.username)).toBe(0);
  await c.page.reload();
  await expect(c.page.getByRole('button', { name: 'フォローをリクエスト' })).toBeVisible();
  await expect(postLinks(c.page)).toHaveCount(0);
  await b.context.close();
  await c.context.close();
});

test('承認していない利用者が投稿の URL を直接開いても、中身が出ない', async ({
  page,
  me,
  browser,
}) => {
  const caption = `直接開いても出ない ${me.username}`;
  const post = insertPost({ authorUsername: me.username, caption });
  await makePrivate(page);

  const b = await otherPerson(browser);
  const anonymous = await browser.newContext({ baseURL: baseURL() });
  const anon = await anonymous.newPage();
  for (const [label, who] of [
    ['承認していない利用者', b.page],
    ['未ログイン', anon],
  ] as const) {
    const response = await who.goto(`/p/${post.id}`);
    expect(response?.status(), label).toBe(404);
    await expect(notFound(who), label).toBeVisible();
    const html = await who.context().request.get(`/p/${post.id}`);
    const body = await html.text();
    expect(body, label).not.toContain(caption);
    expect(body, label).not.toContain(post.storageKeys[0]);
    expect(body, label).not.toContain('og:image');
    expect(body, label).not.toContain('og:description');
  }
  // The owner still sees it.
  await page.goto(`/p/${post.id}`);
  await expect(page.getByText(caption).first()).toBeVisible();
  await b.context.close();
  await anonymous.close();
});

test('公開に戻すと、保留中のリクエストが承認される', async ({ page, me, browser }) => {
  const caption = `公開に戻した ${me.username}`;
  const post = insertPost({ authorUsername: me.username, caption });
  await makePrivate(page);

  const people = [
    await otherPerson(browser),
    await otherPerson(browser),
    await otherPerson(browser),
  ];
  for (const p of people) await request(p.page, me.username);
  await expect.poll(() => pending(me.username)).toBe(3);

  await page.goto('/accounts/edit');
  await waitForHydration(page);
  const publicAgain = serverAction(page);
  await privateSwitch(page).click();
  await publicAgain;
  await expect(privateSwitch(page)).toHaveAttribute('aria-checked', 'false');
  await expect(saved(page, '公開にしました')).toBeVisible();
  await expect.poll(() => followRows(me.username)).toBe(3);
  await expect.poll(() => pending(me.username)).toBe(0);

  // Anyone can see the post now, and every asker follows.
  const anonymous = await browser.newContext({ baseURL: baseURL() });
  const anon = await anonymous.newPage();
  await anon.goto(`/p/${post.id}`);
  await expect(anon.getByText(caption).first()).toBeVisible();
  await people[0]!.page.reload();
  await expect(people[0]!.page.getByRole('button', { name: 'フォロー中' })).toBeVisible();
  await expect(postLinks(people[0]!.page)).toHaveCount(1);
  await anonymous.close();
  for (const p of people) await p.context.close();
});

test('非公開の画面をキーボードだけで操作でき、axe の重大な違反が無い', async ({
  page,
  me,
  browser,
}) => {
  insertPost({ authorUsername: me.username, caption: `キーボード ${me.username}` });

  // Turn private on with the keyboard only.
  await page.goto('/accounts/edit');
  await waitForHydration(page);
  const toggle = privateSwitch(page);
  await expect(toggle).toHaveAttribute('role', 'switch');
  await expect(toggle).toHaveAttribute('aria-checked', 'false');
  await tabTo(page, toggle);
  const toggled = serverAction(page);
  await page.keyboard.press('Space');
  await toggled;
  await expect(toggle).toHaveAttribute('aria-checked', 'true');
  await expect(saved(page, '非公開にしました')).toBeVisible();

  const b = await otherPerson(browser);
  await b.page.goto(`/${me.username}`);
  await waitForHydration(b.page);
  await tabTo(b.page, b.page.getByRole('button', { name: 'フォローをリクエスト' }));
  const requested = serverAction(b.page);
  await b.page.keyboard.press('Enter');
  await requested;
  await expect(b.page.getByRole('button', { name: 'リクエスト済み' })).toBeVisible();

  const bigEnough = async (locator: ReturnType<Page['locator']>, label: string) => {
    const box = await locator.boundingBox();
    expect(box, label).not.toBeNull();
    expect(box!.width, `${label} の幅`).toBeGreaterThanOrEqual(44);
    expect(box!.height, `${label} の高さ`).toBeGreaterThanOrEqual(44);
  };

  for (const [name, viewport] of Object.entries(VIEWPORTS)) {
    await page.setViewportSize(viewport);
    await b.page.setViewportSize(viewport);

    await b.page.goto(`/${me.username}`);
    await expect(b.page.getByRole('img', { name: '非公開' })).toBeVisible();
    await bigEnough(
      b.page.getByRole('button', { name: 'リクエスト済み' }),
      `リクエスト済み ${name}`,
    );
    await expectNoSeriousViolations(b.page, `非公開のプロフィール ${name}`);

    await page.goto('/accounts/requests');
    await waitForHydration(page);
    const approve = page.getByRole('button', { name: `${b.user.username} のリクエストを承認` });
    const remove = page.getByRole('button', { name: `${b.user.username} のリクエストを削除` });
    await expect(approve).toBeVisible();
    await bigEnough(approve, `承認 ${name}`);
    await bigEnough(remove, `削除 ${name}`);
    await expectNoSeriousViolations(page, `/accounts/requests ${name}`);

    await page.goto('/accounts/edit');
    await waitForHydration(page);
    await bigEnough(privateSwitch(page), `スイッチ ${name}`);
    await expectNoSeriousViolations(page, `/accounts/edit ${name}`);
  }

  // The keyboard answers a request: Tab to 承認 and press Enter.
  await page.goto('/accounts/requests');
  await waitForHydration(page);
  await tabTo(page, page.getByRole('button', { name: `${b.user.username} のリクエストを承認` }));
  const answered = serverAction(page);
  await page.keyboard.press('Enter');
  await answered;
  await expect(page.getByText('フォローリクエストはありません')).toBeVisible();
  await b.context.close();
});
