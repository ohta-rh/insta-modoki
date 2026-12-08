import { expect, type Page } from '@playwright/test';
import { baseURL, freshUser, newUser, signInViaHarness } from './support/auth';
import { waitForHydration } from './support/hydration';
import { insertPost } from './support/posts';
import {
  decryptPayload,
  makeSubscriptionKeys,
  startFakePushService,
  type SubscriptionKeys,
} from './support/push';

/** The slot's fake push service port: the origin the slot's PUSH_ALLOWED_ORIGINS lists (ADR-0078). */
const fakePort = () => 3200 + (Number(process.env.PORT ?? 3100) - 3100);

/** Makes the browser's push subscription a fake pointing at `endpoint` with the test's own keys. */
async function fakePushManager(page: Page, endpoint: string, keys: SubscriptionKeys) {
  await page.addInitScript(
    ({ endpoint: e, keys: k }) => {
      const PERM = 'e2e-push-permission';
      Object.defineProperty(Notification, 'permission', {
        configurable: true,
        get: () => localStorage.getItem(PERM) ?? 'default',
      });
      Notification.requestPermission = async () => {
        localStorage.setItem(PERM, 'granted');
        return 'granted';
      };
      const KEY = 'e2e-push-subscription';
      const make = () => ({
        endpoint: e,
        toJSON: () => ({ endpoint: e, keys: { p256dh: k.p256dh, auth: k.auth } }),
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
    { endpoint, keys },
  );
}

freshUser('いいねすると、購読した端末へ暗号化された通知が届く', async ({ page, me, browser }) => {
  const service = await startFakePushService(fakePort(), null);
  try {
    const keys = makeSubscriptionKeys();
    await fakePushManager(page, `${service.origin}/push/${crypto.randomUUID()}`, keys);
    const post = insertPost({ authorUsername: me.username, caption: 'プッシュの対象' });

    // A turns the switch on in the real screen: the subscription is saved by the app.
    await page.goto('/notifications');
    await waitForHydration(page);
    const toggle = page.getByRole('switch', { name: 'プッシュ通知' });
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-checked', 'true');

    // B, in another browser context, likes the post.
    const other = await browser.newContext({ baseURL: baseURL() });
    try {
      await signInViaHarness(other, { ...newUser(), displayName: 'ボブ' });
      const bPage = await other.newPage();
      await bPage.goto(`/p/${post.id}`);
      await waitForHydration(bPage);
      const heart = bPage.getByRole('button', { name: 'いいね', exact: true });
      await heart.click();
      await expect(heart).toHaveAttribute('aria-pressed', 'true');

      await expect.poll(() => service.requests.length, { timeout: 10_000 }).toBe(1);
      const req = service.requests[0]!;
      expect(req.headers['content-encoding']).toBe('aes128gcm');
      expect(req.headers['ttl']).toBe('3600');
      expect(decryptPayload(req.body, keys)).toEqual({
        title: 'Mado',
        body: 'ボブ さんがあなたの投稿にいいねしました',
        url: `/p/${post.id}`,
        tag: `like:${post.id}`,
      });
    } finally {
      await other.close();
    }
  } finally {
    await service.close();
  }
});
