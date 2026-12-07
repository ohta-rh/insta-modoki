import { expect, test } from '@playwright/test';
import { makeAdmin, seedInvite } from './support/admin';
import { signInViaHarness } from './support/auth';
import { clearRateLimits, seedUser } from './support/db';
import { waitForHydration } from './support/hydration';
import { insertPost } from './support/posts';
import { seedReport } from './support/reports';

// The server renders in UTC; a browser in Los Angeles used to redraw the dates and React threw #418.
test.use({ timezoneId: 'America/Los_Angeles' });

// 2099-12-07 17:31 UTC is 2099/12/08 2:31 in Japan; far ahead, so the row is the newest on its list.
const AT = Date.UTC(2099, 11, 7, 17, 31);
const JST_TEXT = '2099/12/08 2:31';

test.beforeEach(() => clearRateLimits());

test('管理の画面はブラウザのタイムゾーンによらず、描き直しのエラーを出さない', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const admin = await signInViaHarness(page);
  makeAdmin(admin.username);
  const author = `tz_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  seedUser(author, `${author}@example.com`);
  const post = insertPost({ authorUsername: author, caption: `時刻 ${author}`, createdAt: AT });
  seedReport({ postId: post.id, reporterUsername: admin.username });
  seedInvite({ expiresAt: AT });

  await page.goto('/admin');
  await waitForHydration(page);
  await expect(page.getByRole('heading', { name: '管理', level: 1 })).toBeVisible();
  await page.getByRole('tab', { name: '利用者' }).click();
  await page.getByRole('tab', { name: '通報' }).click();
  await page.getByRole('tab', { name: '投稿' }).click();
  await page.goto('/admin/invites');
  await waitForHydration(page);
  await expect(page.getByRole('heading', { name: '招待コードの管理', level: 1 })).toBeVisible();

  expect(errors).toEqual([]);
});

test('管理の画面の日時は日本時間で出る', async ({ page }) => {
  const admin = await signInViaHarness(page);
  makeAdmin(admin.username);
  const author = `tj_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  seedUser(author, `${author}@example.com`);
  insertPost({ authorUsername: author, caption: `日本時間 ${author}`, createdAt: AT });
  seedInvite({ expiresAt: AT });

  await page.goto('/admin');
  await waitForHydration(page);
  await expect(page.getByRole('cell', { name: JST_TEXT }).first()).toBeVisible();
  await page.goto('/admin/invites');
  await waitForHydration(page);
  await expect(page.getByText(JST_TEXT).first()).toBeVisible();
});
