import { expect, test, type Locator, type Page } from '@playwright/test';
import { signInViaHarness, newUser, type NewUser } from './support/auth';
import { expectNoSeriousViolations } from './support/axe';
import { mediaRows, postRows, seedFollow, seedUser, userRow } from './support/db';
import { waitForHydration } from './support/hydration';
import { VIEWPORTS } from './support/measure';
import { insertReel, madeReels, reelFixture, removeMadeReels } from './support/reels';

// Next.js has its own role=alert (the route announcer); these are the screen's.
const alerts = (page: Page) => page.locator('[role="alert"]:not(#__next-route-announcer__)');
const submit = (page: Page) => page.getByRole('button', { name: '投稿', exact: true });
const chooser = (page: Page) => page.locator('input[type="file"]');
const reels = (page: Page) => page.locator('[data-reel]');
const videoAt = (page: Page, index: number) => reels(page).nth(index).locator('video');
const scroller = (page: Page) => page.locator('[data-index="0"]').locator('xpath=..');
const TOO_LONG = '動画は 60 秒までです';

// /reels lists every user's reels newest first, so a test that counts them must be the only one
// with reels: the file runs in order in one worker and each test removes what it made.
test.describe.configure({ mode: 'serial' });
test.afterEach(() => removeMadeReels());

/** Another user who posts the reels (seeded directly: no session). */
function newAuthor(displayName = 'リール作者'): NewUser & { id: string } {
  const user = newUser();
  seedUser(user.username, user.email, { displayName });
  return { ...user, displayName, id: userRow(user.username)!.id as string };
}

const isPlaying = (video: Locator) => video.evaluate((v: HTMLVideoElement) => !v.paused);
const isMuted = (video: Locator) => video.evaluate((v: HTMLVideoElement) => v.muted);

/** A signed-in viewer on /reels with `count` reels by one author, newest first. */
async function openReels(
  page: Page,
  count: number,
  extra: { caption?: string; altText?: string } = {},
  displayName?: string,
) {
  await signInViaHarness(page);
  const author = newAuthor(displayName);
  const made = [];
  for (let i = 0; i < count; i += 1) {
    made.push(
      await insertReel(page, { authorUsername: author.username, minutesAgo: i + 1, ...extra }),
    );
  }
  await page.goto('/reels');
  await waitForHydration(page);
  return { author, made };
}

test('60 秒の動画は投稿でき、61 秒の動画は選んだ時点で拒まれる', async ({ page }) => {
  const me = await signInViaHarness(page);
  await page.goto('/reels/create');
  await waitForHydration(page);
  await expect(page.getByRole('heading', { name: 'リールを作成' })).toBeVisible();

  const sent: string[] = [];
  page.on('request', (r) => {
    if (r.method() === 'PUT') sent.push(r.url());
  });
  await chooser(page).setInputFiles(reelFixture(61));
  await expect(alerts(page)).toHaveText(TOO_LONG);
  await expect(submit(page)).toBeDisabled();
  expect(sent).toEqual([]);

  await chooser(page).setInputFiles(reelFixture(60));
  await expect(alerts(page)).toHaveCount(0);
  await expect(page.getByText('reel-60s.mp4（1:00）')).toBeVisible();
  await page.getByLabel('動画の説明').fill('テスト動画');
  await page.getByLabel('キャプション').fill('はじめての #リール');
  await expect(submit(page)).toBeEnabled();
  await submit(page).click();

  await expect(page).toHaveURL(/\/reels$/);
  await expect(reels(page).first()).toBeVisible();
  await expect(reels(page).first()).toContainText('はじめての');
  const [post] = postRows(userRow(me.username)!.id as string);
  expect(post).toBeTruthy();
  madeReels.push(post!.id as string);
  const [row] = mediaRows(post!.id as string);
  expect(row).toMatchObject({
    type: 'video',
    duration_ms: 60_000,
    width: 360,
    height: 640,
    alt_text: 'テスト動画',
  });
});

test('スクロールで 1 本ずつ止まり、画面内の動画だけが再生される', async ({ page }) => {
  await openReels(page, 3);
  await expect(reels(page)).toHaveCount(3);
  await expect.poll(() => isPlaying(videoAt(page, 0))).toBe(true);
  expect(await isMuted(videoAt(page, 0))).toBe(true);
  expect(await isPlaying(videoAt(page, 1))).toBe(false);
  expect(await isPlaying(videoAt(page, 2))).toBe(false);

  // A scroll that stops between two reels settles on one of them (scroll-snap mandatory).
  const area = scroller(page);
  const height = await area.evaluate((el) => el.clientHeight);
  await area.evaluate((el, y) => el.scrollTo({ top: y }), Math.round(height * 1.4));
  await expect.poll(() => area.evaluate((el) => el.scrollTop % el.clientHeight)).toBe(0);
  const settled = await area.evaluate((el) => Math.round(el.scrollTop / el.clientHeight));
  await expect.poll(() => isPlaying(videoAt(page, settled))).toBe(true);
  for (let i = 0; i < 3; i += 1) {
    if (i !== settled)
      await expect.poll(() => isPlaying(videoAt(page, i)), `reel ${i}`).toBe(false);
  }
});

test('7 本あるとき 2 ページ目が読み込まれる', async ({ page }) => {
  await openReels(page, 7);
  await expect(reels(page)).toHaveCount(5);
  const area = scroller(page);
  const height = await area.evaluate((el) => el.clientHeight);
  // The 4th reel on screen reads the next page.
  await area.evaluate((el, y) => el.scrollTo({ top: y }), height * 3);
  await expect(reels(page)).toHaveCount(7);
  await area.evaluate((el, y) => el.scrollTo({ top: y }), height * 6);
  await expect
    .poll(() => area.evaluate((el) => Math.round(el.scrollTop / el.clientHeight)))
    .toBe(6);
  await expect.poll(() => isPlaying(videoAt(page, 6))).toBe(true);
  expect(await isPlaying(videoAt(page, 5))).toBe(false);
});

test.describe('視差効果を減らす設定', () => {
  test.use({ reducedMotion: 'reduce' });

  test('視差効果を減らす設定のとき、自動再生しない', async ({ page }) => {
    await openReels(page, 3);
    await expect(reels(page)).toHaveCount(3);
    const play = page.getByRole('button', { name: '再生', exact: true });
    await expect(play).toHaveCount(3);
    expect(await isPlaying(videoAt(page, 0))).toBe(false);

    await play.first().click();
    await expect.poll(() => isPlaying(videoAt(page, 0))).toBe(true);
    await expect(page.getByRole('button', { name: '一時停止' })).toHaveCount(1);
  });
});

test('キーボードだけで見られる', async ({ page }) => {
  const { author } = await openReels(page, 3, { altText: '猫が歩く' });
  const area = scroller(page);
  const index = () => area.evaluate((el) => Math.round(el.scrollTop / el.clientHeight));
  await expect.poll(() => isPlaying(videoAt(page, 0))).toBe(true);
  // Every video has a name: its description, or "<display name> の動画" when it has none.
  await expect(page.locator('video[aria-label="猫が歩く"]')).toHaveCount(3);

  await page.keyboard.press('j');
  await expect.poll(index).toBe(1);
  await expect.poll(() => isPlaying(videoAt(page, 1))).toBe(true);
  await page.keyboard.press('ArrowDown');
  await expect.poll(index).toBe(2);
  await page.keyboard.press('k');
  await expect.poll(index).toBe(1);
  await page.keyboard.press('ArrowUp');
  await expect.poll(index).toBe(0);

  await page.keyboard.press('Space');
  await expect.poll(() => isPlaying(videoAt(page, 0))).toBe(false);
  await page.keyboard.press('Space');
  await expect.poll(() => isPlaying(videoAt(page, 0))).toBe(true);

  const sound = page.getByRole('button', { name: '音声', exact: true });
  await expect(sound).toHaveAttribute('aria-pressed', 'false');
  await page.keyboard.press('m');
  await expect(sound).toHaveAttribute('aria-pressed', 'true');
  expect(await isMuted(videoAt(page, 0))).toBe(false);
  await page.keyboard.press('M');
  await expect(sound).toHaveAttribute('aria-pressed', 'false');
  expect(await isMuted(videoAt(page, 0))).toBe(true);

  // The focus ring is visible on the controls.
  await sound.focus();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Shift+Tab');
  await expect(sound).toBeFocused();
  const outline = await sound.evaluate((el) => {
    const s = getComputedStyle(el);
    return { width: parseFloat(s.outlineWidth), style: s.outlineStyle };
  });
  expect(outline.style).not.toBe('none');
  expect(outline.width).toBeGreaterThanOrEqual(2);
  void author;
});

test('入力欄の中のキーは動画を動かさない', async ({ page }) => {
  await signInViaHarness(page);
  await page.goto('/reels/create');
  await waitForHydration(page);
  await page.getByLabel('キャプション').fill('jkm ');
  await expect(page.getByLabel('キャプション')).toHaveValue('jkm ');
});

for (const [name, viewport] of Object.entries(VIEWPORTS)) {
  test(`リールの画面で axe の重大な違反が無い (${name} ${viewport.width}px)`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await openReels(page, 2, { caption: 'かわいい猫 #cat' });
    await expect(reels(page)).toHaveCount(2);
    await expectNoSeriousViolations(page, `/reels ${viewport.width}px`);
    await expectTapTargets(page, `/reels ${viewport.width}px`);

    await page.goto('/reels/create');
    await waitForHydration(page);
    await expectNoSeriousViolations(page, `/reels/create ${viewport.width}px`);
    await chooser(page).setInputFiles(reelFixture(3));
    await expect(page.getByLabel('選んだ動画のプレビュー')).toBeVisible();
    await expectNoSeriousViolations(page, `/reels/create 選んだあと ${viewport.width}px`);
    await expectTapTargets(page, `/reels/create ${viewport.width}px`);
  });
}

for (const [name, viewport] of Object.entries(VIEWPORTS)) {
  test(`表示名が 1 字でも書き手のリンクは 44px 以上 (${name} ${viewport.width}px)`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await openReels(page, 1, {}, 'a');
    await expect(reels(page)).toHaveCount(1);
    await expectTapTargets(page, `/reels 表示名 1 字 ${viewport.width}px`);

    if (viewport.width === 375) {
      // ADR-0066: a 30-character name with no spaces stays inside its box.
      const long = newAuthor('a'.repeat(30));
      await insertReel(page, { authorUsername: long.username, minutesAgo: 0 });
      await page.goto('/reels');
      await waitForHydration(page);
      await expect(reels(page)).toHaveCount(2);
      await expectTapTargets(page, '/reels 表示名 30 字 375px');
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
        375,
      );
      const link = page.getByRole('link', { name: 'a'.repeat(30), exact: true });
      const box = (await link.boundingBox())!;
      expect(box.x + box.width).toBeLessThanOrEqual(375);
    }
  });
}

/** Every control the page offers is at least 44 x 44 CSS px. */
async function expectTapTargets(page: Page, label: string) {
  const small = await page
    .locator('main a, main button, main textarea, main input:not([type="file"])')
    .evaluateAll((els) =>
      els
        .map((el) => {
          const r = el.getBoundingClientRect();
          return {
            text: (el.getAttribute('aria-label') ?? el.textContent ?? '').trim().slice(0, 20),
            w: r.width,
            h: r.height,
          };
        })
        .filter((r) => r.w > 0 && (r.w < 43.5 || r.h < 43.5)),
    );
  expect(small, `${label} の 44px 未満の要素`).toEqual([]);
}

test('ログインなしで /reels を開くとログイン画面に移る', async ({ page }) => {
  await page.goto('/reels');
  await expect(page).toHaveURL(/\/accounts\/login/);
});

test('動画の投稿が、プロフィールのグリッドにポスター画像として出る', async ({ page }) => {
  const me = await signInViaHarness(page);
  const author = newAuthor();
  const reel = await insertReel(page, {
    authorUsername: author.username,
    minutesAgo: 5,
    altText: '猫の動画',
  });
  seedFollow(userRow(me.username)!.id as string, author.id);

  // The profile grid shows the poster as a loaded image.
  await page.goto(`/${author.username}`);
  const tile = page.getByTestId('post-grid').locator('a img').first();
  await expect(tile).toBeVisible();
  await expect
    .poll(() => tile.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth))
    .toBeGreaterThan(0);
  expect(await tile.getAttribute('srcset')).toContain(`${reel.storageKey}/w`);

  // The post page too.
  await page.goto(`/p/${reel.id}`);
  const detail = page.locator('main img').first();
  await expect
    .poll(() => detail.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth))
    .toBeGreaterThan(0);

  // And the home feed (the viewer follows the author).
  await page.goto('/');
  const feedImage = page.locator(`img[srcset*="${reel.storageKey}"]`).first();
  await expect
    .poll(() => feedImage.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth))
    .toBeGreaterThan(0);
});

test('コンソールに CSP の違反もエラーも出ない', async ({ page }) => {
  const problems: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error' || m.type() === 'warning') problems.push(`${m.type()}: ${m.text()}`);
  });
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));

  await openReels(page, 2);
  await expect.poll(() => isPlaying(videoAt(page, 0))).toBe(true);
  await page.goto('/reels/create');
  await waitForHydration(page);
  await chooser(page).setInputFiles(reelFixture(3));
  const preview = page.getByLabel('選んだ動画のプレビュー');
  await expect(preview).toBeVisible();
  // The local preview (a blob: URL) decodes: its length is known.
  await expect
    .poll(() => preview.evaluate((v: HTMLVideoElement) => v.readyState))
    .toBeGreaterThanOrEqual(1);
  expect(await preview.evaluate((v: HTMLVideoElement) => v.duration)).toBeCloseTo(3, 0);
  expect(problems).toEqual([]);
});

test('長い文字の投稿でもはみ出さず、操作の位置が動かない（375px）', async ({ page }) => {
  await page.setViewportSize(VIEWPORTS.mobile);
  const long = 'あ'.repeat(2200);
  await openReels(page, 1, { caption: long, altText: 'a'.repeat(500) });
  await expect(reels(page)).toHaveCount(1);
  const sound = page.getByRole('button', { name: '音声', exact: true });
  const before = await sound.boundingBox();
  const width = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(width).toBeLessThanOrEqual(375);
  const article = await reels(page).first().boundingBox();
  expect(article!.width).toBeLessThanOrEqual(375);
  const play = await page
    .getByRole('button', { name: '再生', exact: true })
    .or(page.getByRole('button', { name: '一時停止' }))
    .boundingBox();
  expect(play!.x + play!.width).toBeLessThanOrEqual(375);
  expect(before!.x + before!.width).toBeLessThanOrEqual(375);
});
