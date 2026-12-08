import type { Browser, BrowserContext, Page } from '@playwright/test';
import { expect } from '@playwright/test';
import { baseURL, freshUser, newUser, signInViaHarness, type NewUser } from './support/auth';
import { expectNoSeriousViolations } from './support/axe';
import { makeJpeg, padTo } from './support/fixtures';
import { waitForHydration } from './support/hydration';
import { VIEWPORTS } from './support/measure';
import { serverAction, withSlowAllowance } from './support/server-action';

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
const log = (page: Page) => page.getByRole('log', { name: 'メッセージの一覧' });
const photos = (page: Page) => log(page).getByRole('img', { name: '送信された写真' });
const alertOf = (page: Page) => page.locator('form').getByRole('alert');
const picker = (page: Page) => page.getByLabel('写真を送る');

async function otherPerson(
  browser: Browser,
  displayName = '相手の人',
): Promise<{ user: NewUser; context: BrowserContext; page: Page }> {
  const context = await browser.newContext({ baseURL: baseURL() });
  const user = await signInViaHarness(context, { ...newUser(), displayName });
  return { user, context, page: await context.newPage() };
}

async function startWith(page: Page, peer: NewUser): Promise<string> {
  await page.goto(`/${peer.username}`);
  await waitForHydration(page);
  await page.getByRole('button', { name: 'メッセージ' }).click();
  await expect(page).toHaveURL(/\/direct\/[0-9a-f-]{36}$/);
  await waitForHydration(page);
  return new URL(page.url()).pathname.split('/').pop()!;
}

const jpegOf = (page: Page, w = 640, h = 480) => makeJpeg(page, w, h);
const file = (buffer: Buffer, name = 'photo.jpg') => ({ name, mimeType: 'image/jpeg', buffer });

test('写真を送ると相手の会話画面に写真が出る', async ({ page, browser }) => {
  const peer = await otherPerson(browser);
  const id = await startWith(page, peer.user);
  await peer.page.goto(`/direct/${id}`);
  await waitForHydration(peer.page);

  const jpeg = padTo(await jpegOf(page), 3_000_000);
  const sent = serverAction(page, 'mediaKey');
  await picker(page).setInputFiles(file(jpeg));
  await expect(photos(page)).toHaveCount(1);
  await sent;
  // The sender's bubble first says 送信中 and then is confirmed from the server.
  await expect(page.getByText('送信中')).toHaveCount(0);

  const theirs = photos(peer.page);
  await expect(theirs).toHaveCount(1, { timeout: withSlowAllowance(5_000) });
  await expect(theirs).toHaveAttribute('width', '640');
  await expect(theirs).toHaveAttribute('height', '480');
  await expect(theirs).toHaveAttribute('src', /^\/api\/direct\/media\/[0-9a-f-]{36}\/w640$/);
  await expect(theirs).toHaveCSS('background-image', /^url\(/);
  await expect
    .poll(() => theirs.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth))
    .toBeGreaterThan(0);

  // Only the two people read it: a third person gets 404, and no storage URL is on the screen.
  const url = new URL((await theirs.getAttribute('src'))!, baseURL()).toString();
  const stranger = await otherPerson(browser, '通りすがり');
  expect((await stranger.context.request.get(url)).status()).toBe(404);
  expect((await peer.context.request.get(url)).status()).toBe(200);
  expect(await peer.page.locator('main').innerHTML()).not.toMatch(/dm\/[0-9a-f]{8}-/);
  await stranger.context.close();
  await peer.context.close();
});

test('10MB を超える写真と許可外の形式は DM でも送信前に拒まれる', async ({ page, browser }) => {
  const peer = await otherPerson(browser);
  await startWith(page, peer.user);
  const jpeg = await jpegOf(page, 64, 48);
  const sent: string[] = [];
  page.on('request', (r) => {
    if (new URL(r.url()).port === '3910') sent.push(`${r.method()} ${r.url()}`);
  });

  await picker(page).setInputFiles(file(padTo(jpeg, 10_485_761), 'over.jpg'));
  await expect(alertOf(page)).toHaveText('ファイルが大きすぎます（1 枚 10MB まで）');
  await picker(page).setInputFiles({
    name: 'anim.gif',
    mimeType: 'image/gif',
    buffer: Buffer.from('GIF89a'),
  });
  await expect(alertOf(page)).toHaveText('この形式は使えません（JPEG・PNG・WebP・HEIC）');
  await expect(photos(page)).toHaveCount(0);
  expect(sent).toEqual([]);

  // The alert sits under the input, not above it.
  const alertTop = (await alertOf(page).boundingBox())!.y;
  const inputTop = (await page.getByRole('textbox', { name: 'メッセージ' }).boundingBox())!.y;
  expect(alertTop).toBeGreaterThan(inputTop);

  // Exactly 10MB goes through.
  await picker(page).setInputFiles(file(padTo(jpeg, 10_485_760), 'exact.jpg'));
  await expect(alertOf(page)).toHaveCount(0);
  await expect(photos(page)).toHaveCount(1, { timeout: 30_000 });
  await peer.context.close();
});

test('写真の送信に失敗すると再送でき、相手には 1 通だけ届く', async ({ page, browser }) => {
  const peer = await otherPerson(browser);
  const id = await startWith(page, peer.user);
  const puts: string[] = [];
  page.on('request', (r) => {
    if (r.method() === 'PUT' && new URL(r.url()).port === '3910') puts.push(r.url());
  });
  let aborted = false;
  await page.route(
    (url) => url.pathname === `/direct/${id}`,
    async (route) => {
      const isSend = route.request().postData()?.includes('mediaKey') ?? false;
      if (route.request().method() === 'POST' && isSend && !aborted) {
        aborted = true;
        await route.abort('failed');
        return;
      }
      await route.continue();
    },
  );
  await picker(page).setInputFiles(file(await jpegOf(page)));
  await expect(page.getByText('送信できませんでした')).toBeVisible();
  await expect.poll(() => puts.length).toBe(4);
  await page.getByRole('button', { name: '再送' }).click();
  await expect(page.getByText('送信できませんでした')).toHaveCount(0);
  await expect(page.getByText('送信中')).toHaveCount(0);
  await expect(photos(page)).toHaveCount(1);
  // The retry did not upload again.
  expect(puts).toHaveLength(4);

  await peer.page.goto(`/direct/${id}`);
  await expect(photos(peer.page)).toHaveCount(1);
  await peer.context.close();
});

test('写真の送信をキーボードで操作でき、axe の重大な違反が無い', async ({ page, browser }) => {
  const peer = await otherPerson(browser, 'ミオ');
  const id = await startWith(page, peer.user);

  // Enter and Space on the focused photo control each open the file chooser.
  for (const key of ['Enter', 'Space']) {
    await picker(page).focus();
    const chooser = page.waitForEvent('filechooser');
    await page.keyboard.press(key);
    await (await chooser).setFiles([]);
  }
  const box = await page.locator('label', { has: picker(page) }).boundingBox();
  expect(box!.width).toBeGreaterThanOrEqual(44);
  expect(box!.height).toBeGreaterThanOrEqual(44);

  const sent = serverAction(page, 'mediaKey');
  await picker(page).setInputFiles(file(await jpegOf(page)));
  await expect(photos(page)).toHaveCount(1);
  await sent;
  await expect(page.getByText('送信中')).toHaveCount(0);
  for (const [label, viewport] of Object.entries(VIEWPORTS)) {
    await page.setViewportSize(viewport);
    await page.goto(`/direct/${id}`);
    await waitForHydration(page);
    await expect(photos(page)).toHaveCount(1);
    await expectNoSeriousViolations(page, `${label} /direct/${id}`);
    const wide = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(wide, `${label} scrollWidth`).toBeLessThanOrEqual(viewport.width);
  }
  await peer.context.close();
});
