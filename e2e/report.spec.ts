import { expect, test, type Browser, type Page } from '@playwright/test';
import { makeAdmin } from './support/admin';
import { newUser, signInViaHarness, baseURL } from './support/auth';
import { expectNoSeriousViolations } from './support/axe';
import { clearRateLimits, seedUser } from './support/db';
import { waitForHydration } from './support/hydration';
import { tabTo } from './support/keys';
import { VIEWPORTS } from './support/measure';
import { insertPost, putPostFiles, postRowCount } from './support/posts';
import {
  adminActionRows,
  closeReports,
  reportRow,
  reportRowsOf,
  seedReport,
} from './support/reports';
import { getObject } from './support/storage';

// The specs of this file share the list of open reports (closeReports empties it), so they run
// one after another in one worker.
test.describe.configure({ mode: 'serial' });

const REPORTED = 'この投稿を通報しました';
const THANKS = '通報しました。ご協力ありがとうございます';

function seedAuthor() {
  const username = `rep_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  seedUser(username, `${username}@example.com`);
  return username;
}

async function signedInPage(browser: Browser, user = newUser()) {
  const context = await browser.newContext({ baseURL: baseURL() });
  await signInViaHarness(context, user);
  const page = await context.newPage();
  return { context, page, user };
}

async function adminPage(browser: Browser) {
  const admin = await signedInPage(browser);
  makeAdmin(admin.user.username);
  return admin;
}

async function openReportTab(page: Page) {
  await page.goto('/admin');
  await waitForHydration(page);
  await page.getByRole('tab', { name: '通報' }).click();
}

const menuButton = (page: Page) => page.getByRole('button', { name: 'その他の操作' });
const reportItem = (page: Page) => page.getByRole('button', { name: '通報', exact: true });
const reportDialog = (page: Page) => page.getByRole('dialog', { name: '通報', exact: true });

/** Opens the post's menu and the report dialog. */
async function openReportDialog(page: Page) {
  await menuButton(page).first().click();
  await reportItem(page).click();
  await expect(reportDialog(page)).toBeVisible();
}

test.beforeEach(() => clearRateLimits());

test('通報すると管理者の一覧に出る', async ({ browser }) => {
  const authorName = seedAuthor();
  const reporter = await signedInPage(browser);
  const post = insertPost({ authorUsername: authorName, caption: REPORTED });
  await putPostFiles(reporter.page, post);
  closeReports();

  await reporter.page.goto(`/p/${post.id}`);
  await waitForHydration(reporter.page);
  await openReportDialog(reporter.page);
  const dialog = reportDialog(reporter.page);
  const submit = dialog.getByRole('button', { name: '送信' });
  await expect(submit).toBeDisabled();
  await dialog.getByRole('radio', { name: 'スパム' }).check();
  await expect(submit).toBeEnabled();
  await submit.click();
  await expect(dialog).toBeHidden();
  await expect(reporter.page.getByRole('status').filter({ hasText: THANKS })).toBeVisible();
  expect(reportRowsOf(post.id)).toHaveLength(1);

  const admin = await adminPage(browser);
  await openReportTab(admin.page);
  const row = admin.page.getByRole('listitem').filter({ hasText: `@${authorName}` });
  await expect(row).toHaveCount(1);
  await expect(row).toContainText('スパム');
  await expect(row).toContainText(reporter.user.displayName);
  await expect(row.getByRole('img').first()).toBeVisible();
  await reporter.context.close();
  await admin.context.close();
});

test('管理者が削除すると投稿が消え、一覧から消える', async ({ browser }) => {
  const authorName = seedAuthor();
  const reporterName = seedAuthor();
  const admin = await adminPage(browser);
  const post = insertPost({ authorUsername: authorName });
  const keys = await putPostFiles(admin.page, post);
  closeReports();
  const first = seedReport({ postId: post.id, reporterUsername: reporterName });
  const second = seedReport({ postId: post.id, reporterUsername: authorName });
  expect(await getObject(keys[0]!)).not.toBeNull();

  await openReportTab(admin.page);
  const row = admin.page
    .getByRole('listitem')
    .filter({ hasText: `@${authorName}` })
    .first();
  await row.getByRole('button', { name: /投稿を削除/ }).click();
  const confirm = admin.page.getByRole('alertdialog');
  await expect(confirm).toContainText('この投稿を削除します。元に戻せません');
  await confirm.getByRole('button', { name: '削除する' }).click();
  await expect(admin.page.getByRole('listitem').filter({ hasText: `@${authorName}` })).toHaveCount(
    0,
  );
  await expect(admin.page.getByText('未対応の通報はありません')).toBeVisible();

  expect(postRowCount(post.id)).toBe(0);
  expect(reportRowsOf(post.id)).toHaveLength(0);
  const gone = await admin.page.goto(`/p/${post.id}`);
  expect(gone!.status()).toBe(404);
  await expect(admin.page.getByText('ページが見つかりません').first()).toBeVisible();
  for (const key of keys) expect(await getObject(key), key).toBeNull();
  expect(adminActionRows(post.id).map((a) => a.action)).toEqual(['delete_post']);
  // The row that was clicked is recorded as resolved.
  expect([...adminActionRows(first), ...adminActionRows(second)].map((a) => a.action)).toEqual([
    'resolve_report',
  ]);
  await admin.context.close();
});

test('管理者が却下すると一覧から消え、投稿は残る', async ({ browser }) => {
  const authorName = seedAuthor();
  const reporterName = seedAuthor();
  const other = seedAuthor();
  const admin = await adminPage(browser);
  const post = insertPost({ authorUsername: authorName });
  closeReports();
  const first = seedReport({ postId: post.id, reporterUsername: reporterName });
  const second = seedReport({ postId: post.id, reporterUsername: other, reason: 'other' });

  await openReportTab(admin.page);
  const rows = admin.page.getByRole('listitem').filter({ hasText: `@${authorName}` });
  await expect(rows).toHaveCount(2);
  await rows.filter({ hasText: 'その他' }).getByRole('button', { name: /却下/ }).click();
  await expect(rows).toHaveCount(1);
  expect(reportRow(second)).toMatchObject({ status: 'dismissed' });
  expect(reportRow(first)).toMatchObject({ status: 'open' });
  expect(postRowCount(post.id)).toBe(1);
  expect(adminActionRows(second).map((a) => a.action)).toEqual(['resolve_report']);
  await admin.context.close();
});

test('未対応の通報が無いとき、案内が出る', async ({ browser }) => {
  closeReports();
  const admin = await adminPage(browser);
  await openReportTab(admin.page);
  await expect(admin.page.getByText('未対応の通報はありません')).toBeVisible();
  await admin.context.close();
});

test('通報は他人の投稿のメニューにだけ出る', async ({ browser }) => {
  const authorName = seedAuthor();
  const post = insertPost({ authorUsername: authorName });
  const viewer = await signedInPage(browser);
  await viewer.page.goto(`/p/${post.id}`);
  await waitForHydration(viewer.page);
  await menuButton(viewer.page).first().click();
  await expect(reportItem(viewer.page)).toBeVisible();
  await expect(reportItem(viewer.page)).toHaveClass(/text-danger/);

  // The author sees "削除" and no "通報".
  const owner = await signedInPage(browser);
  const mine = insertPost({ authorUsername: owner.user.username });
  await owner.page.goto(`/p/${mine.id}`);
  await waitForHydration(owner.page);
  await menuButton(owner.page).first().click();
  await expect(owner.page.getByRole('button', { name: '削除', exact: true })).toBeVisible();
  await expect(reportItem(owner.page)).toHaveCount(0);
  await owner.context.close();
  // A visitor sees no "通報".
  const visitor = await browser.newContext({ baseURL: baseURL() });
  const visitorPage = await visitor.newPage();
  await visitorPage.goto(`/p/${post.id}`);
  await waitForHydration(visitorPage);
  await menuButton(visitorPage).first().click();
  await expect(visitorPage.getByRole('link', { name: '投稿へ移動' })).toBeVisible();
  await expect(reportItem(visitorPage)).toHaveCount(0);
  await visitor.close();
  await viewer.context.close();
});

test('通報のダイアログをキーボードだけで操作でき、axe の重大な違反が無い', async ({ browser }) => {
  const authorName = seedAuthor();
  const reporterName = seedAuthor();
  const post = insertPost({ authorUsername: authorName });
  const viewer = await signedInPage(browser);
  const admin = await adminPage(browser);
  closeReports();
  seedReport({ postId: post.id, reporterUsername: reporterName });

  for (const [name, viewport] of Object.entries(VIEWPORTS)) {
    const page = viewer.page;
    await page.setViewportSize(viewport);
    await page.goto(`/p/${post.id}`);
    await waitForHydration(page);
    await tabTo(page, menuButton(page).first());
    await page.keyboard.press('Enter');
    await expect(reportItem(page)).toBeFocused();
    await page.keyboard.press('Enter');
    const dialog = reportDialog(page);
    await expect(dialog).toBeVisible();
    const group = dialog.getByRole('radiogroup', { name: '通報の理由' });
    await expect(group.getByRole('radio')).toHaveCount(4);
    for (const label of ['スパム', '不適切な内容', '著作権の侵害', 'その他']) {
      await expect(group.getByRole('radio', { name: label })).toBeVisible();
    }
    await expect(dialog.getByRole('button', { name: '送信' })).toBeDisabled();
    for (let i = 0; i < 8; i++) {
      await page.keyboard.press('Tab');
      expect(
        await dialog.evaluate((el) => el.contains(document.activeElement)),
        `${name}: Tab ${i + 1} 回目`,
      ).toBe(true);
    }
    for (const control of await dialog.getByRole('radio').all()) {
      const box = (await control.locator('xpath=ancestor::label').boundingBox())!;
      expect(box.height, name).toBeGreaterThanOrEqual(44);
    }
    for (const button of await dialog.getByRole('button').all()) {
      const box = (await button.boundingBox())!;
      expect(box.height, name).toBeGreaterThanOrEqual(44);
      expect(box.width, name).toBeGreaterThanOrEqual(44);
    }
    await expectNoSeriousViolations(page, `${name}: 通報のダイアログを開いた投稿詳細`);
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(menuButton(page).first()).toBeFocused();

    await admin.page.setViewportSize(viewport);
    await openReportTab(admin.page);
    await expect(admin.page.getByRole('listitem').first()).toBeVisible();
    for (const button of await admin.page.getByRole('tabpanel').getByRole('button').all()) {
      const box = (await button.boundingBox())!;
      expect(box.height, name).toBeGreaterThanOrEqual(44);
      expect(box.width, name).toBeGreaterThanOrEqual(44);
    }
    expect(
      await admin.page.evaluate(() => document.documentElement.scrollWidth),
      `${name}: 横幅`,
    ).toBeLessThanOrEqual(viewport.width);
    await expectNoSeriousViolations(admin.page, `${name}: /admin の通報の一覧`);
  }
  await viewer.context.close();
  await admin.context.close();
});
