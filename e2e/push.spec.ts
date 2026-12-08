import { createECDH, randomBytes } from 'node:crypto';
import { expect, type Page } from '@playwright/test';
import { freshUser } from './support/auth';
import { expectNoSeriousViolations } from './support/axe';
import { withDb } from './support/db';
import { waitForHydration } from './support/hydration';
import { tabTo } from './support/keys';

/** A subscription a browser could have made: a real P-256 point, a 16-byte secret, an FCM-shaped URL. */
function newBrowserSubscription() {
  const ecdh = createECDH('prime256v1');
  ecdh.generateKeys();
  return {
    endpoint: `https://fcm.googleapis.com/fcm/send/${randomBytes(12).toString('hex')}`,
    p256dh: ecdh.getPublicKey().toString('base64url'),
    auth: randomBytes(16).toString('base64url'),
  };
}
type FakeSubscription = ReturnType<typeof newBrowserSubscription>;

/**
 * Replaces the browser's push subscription with a fake that is kept in localStorage (so a reload
 * still finds it): headless Chrome has no push service to subscribe to.
 */
async function fakePushManager(
  page: Page,
  sub: FakeSubscription,
  permission: 'default' | 'denied' = 'default',
): Promise<void> {
  await page.addInitScript(
    ({ s, initial }) => {
      // Headless Chrome reports "denied" whatever is granted, so the permission is faked too: it
      // starts as `initial`, and asking turns "default" into "granted" (kept over a reload).
      const PERM = 'e2e-push-permission';
      Object.defineProperty(Notification, 'permission', {
        configurable: true,
        get: () => (initial === 'denied' ? 'denied' : (localStorage.getItem(PERM) ?? 'default')),
      });
      Notification.requestPermission = async () => {
        localStorage.setItem(PERM, 'granted');
        return 'granted';
      };
      const KEY = 'e2e-push-subscription';
      const make = () => ({
        endpoint: s.endpoint,
        toJSON: () => ({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }),
        unsubscribe: async () => {
          localStorage.removeItem(KEY);
          return true;
        },
      });
      PushManager.prototype.getSubscription = async () =>
        localStorage.getItem(KEY) ? (make() as unknown as PushSubscription) : null;
      PushManager.prototype.subscribe = async () => {
        localStorage.setItem(KEY, '1');
        return make() as unknown as PushSubscription;
      };
    },
    { s: sub, initial: permission },
  );
}

const rowsOf = (username: string) =>
  withDb((db) =>
    db
      .prepare(
        'SELECT p.endpoint, p.p256dh, p.auth FROM push_subscriptions p JOIN users u ON u.id = p.user_id WHERE u.username = ?',
      )
      .all(username),
  ) as { endpoint: string; p256dh: string; auth: string }[];

const NAME = 'プッシュ通知';

freshUser(
  'スイッチを入れると購読が保存され、再読み込みしても入ったまま、切ると消える',
  async ({ page, me }) => {
    const sub = newBrowserSubscription();
    await fakePushManager(page, sub);
    await page.goto('/notifications');
    await waitForHydration(page);
    const toggle = page.getByRole('switch', { name: NAME });
    await expect(toggle).toHaveAttribute('aria-checked', 'false');
    expect(rowsOf(me.username)).toHaveLength(0);

    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-checked', 'true');
    expect(rowsOf(me.username)).toEqual([
      { endpoint: sub.endpoint, p256dh: sub.p256dh, auth: sub.auth },
    ]);

    await page.reload();
    await waitForHydration(page);
    await expect(page.getByRole('switch', { name: NAME })).toHaveAttribute('aria-checked', 'true');

    await page.getByRole('switch', { name: NAME }).click();
    await expect(page.getByRole('switch', { name: NAME })).toHaveAttribute('aria-checked', 'false');
    expect(rowsOf(me.username)).toHaveLength(0);
  },
);

freshUser('許可が拒否のとき、案内が出てスイッチは押せない', async ({ page, me }) => {
  await fakePushManager(page, newBrowserSubscription(), 'denied');
  await page.goto('/notifications');
  await waitForHydration(page);
  const toggle = page.getByRole('switch', { name: NAME });
  await expect(toggle).toHaveAttribute('aria-disabled', 'true');
  await expect(page.getByText('ブラウザの設定で通知がブロックされています')).toBeVisible();
  await toggle.click({ force: true }); // aria-disabled: the press must do nothing
  await expect(toggle).toHaveAttribute('aria-checked', 'false');
  expect(rowsOf(me.username)).toHaveLength(0);
});

freshUser('Notification が無い環境ではスイッチを出さない', async ({ page, me }) => {
  void me;
  await page.addInitScript(() => {
    // @ts-expect-error a browser without the API
    delete window.Notification;
  });
  await page.goto('/notifications');
  await waitForHydration(page);
  await expect(page.getByRole('heading', { name: '通知', exact: true })).toBeVisible();
  await expect(page.getByRole('switch', { name: NAME })).toHaveCount(0);
});

for (const width of [375, 1280]) {
  freshUser(
    `プッシュ通知のスイッチで axe の重大な違反が無く、キーボードで切り替えられる（${width}px）`,
    async ({ page, me }) => {
      await fakePushManager(page, newBrowserSubscription());
      await page.setViewportSize({ width, height: 800 });
      await page.goto('/notifications');
      await waitForHydration(page);
      const toggle = page.getByRole('switch', { name: NAME });
      await expect(toggle).toBeVisible();
      const box = await toggle.boundingBox();
      expect(box?.width ?? 0).toBeGreaterThanOrEqual(44);
      expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
        width,
      );
      await expectNoSeriousViolations(page, `/notifications のスイッチ（${width}px、切）`);

      await tabTo(page, toggle);
      await page.keyboard.press('Space');
      await expect(toggle).toHaveAttribute('aria-checked', 'true');
      expect(rowsOf(me.username)).toHaveLength(1);
      await expectNoSeriousViolations(page, `/notifications のスイッチ（${width}px、入）`);
      await page.keyboard.press('Enter');
      await expect(toggle).toHaveAttribute('aria-checked', 'false');
      expect(rowsOf(me.username)).toHaveLength(0);
    },
  );
}
