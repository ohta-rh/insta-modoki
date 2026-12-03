import { INTERNAL_MESSAGE } from '../../../shared/errors';

/** hidden: no switch; blocked: the browser refuses notifications (shown, disabled). */
export type PushStatus = 'hidden' | 'off' | 'on' | 'blocked';
export type PushSnapshot = { status: PushStatus; busy: boolean; error: string | null };
export type PushResult = { ok: true } | { ok: false; message: string };
export type SubscriptionJson = { endpoint: string; keys: { p256dh: string; auth: string } };

/** What the controller needs from the browser (injected so it runs without a DOM). */
export type PushBrowser = {
  /** `Notification`, `PushManager` and `serviceWorker` are all there. */
  supported(): boolean;
  permission(): NotificationPermission;
  requestPermission(): Promise<NotificationPermission>;
  current(): Promise<{ endpoint: string } | null>;
  subscribe(publicKey: string): Promise<SubscriptionJson>;
  unsubscribe(): Promise<void>;
};

/** What it needs from the server: Server Actions that never throw. */
export type PushServer = {
  config(): Promise<{ ok: true; publicKey: string | null } | { ok: false; message: string }>;
  subscribe(subscription: SubscriptionJson): Promise<PushResult>;
  unsubscribe(endpoint: string): Promise<PushResult>;
};

const SUBSCRIBE_FAILED = '通知を登録できませんでした。もう一度お試しください';

/**
 * The state of the "プッシュ通知" switch. The permission is asked inside the press that turns it on
 * (never when the page opens). On a failure the switch returns to where it was and the message is
 * kept for `role="alert"`.
 */
export function createPushController({
  browser,
  server,
  onChange,
}: {
  browser: PushBrowser;
  server: PushServer;
  onChange?: (snapshot: PushSnapshot) => void;
}) {
  let state: PushSnapshot = { status: 'hidden', busy: false, error: null };
  let publicKey: string | null = null;
  const set = (patch: Partial<PushSnapshot>) => {
    state = { ...state, ...patch };
    onChange?.(state);
  };

  async function init(): Promise<void> {
    if (!browser.supported()) return;
    const config = await server.config();
    if (!config.ok || config.publicKey === null) return;
    publicKey = config.publicKey;
    if (browser.permission() === 'denied') return set({ status: 'blocked' });
    set({ status: (await browser.current()) ? 'on' : 'off' });
  }

  async function turnOn(): Promise<void> {
    const permission =
      browser.permission() === 'default' ? await browser.requestPermission() : browser.permission();
    if (permission === 'denied') return set({ status: 'blocked' });
    if (permission !== 'granted' || publicKey === null) return;
    let subscription: SubscriptionJson;
    try {
      subscription = await browser.subscribe(publicKey);
    } catch {
      return set({ error: SUBSCRIBE_FAILED });
    }
    const saved = await server.subscribe(subscription);
    if (!saved.ok) {
      await browser.unsubscribe().catch(() => {});
      return set({ error: saved.message });
    }
    set({ status: 'on' });
  }

  async function turnOff(): Promise<void> {
    const subscription = await browser.current();
    if (subscription) {
      const removed = await server.unsubscribe(subscription.endpoint);
      if (!removed.ok) return set({ error: removed.message });
    }
    await browser.unsubscribe().catch(() => {});
    set({ status: 'off' });
  }

  async function toggle(): Promise<void> {
    if (state.busy || (state.status !== 'on' && state.status !== 'off')) return;
    set({ busy: true, error: null });
    try {
      await (state.status === 'off' ? turnOn() : turnOff());
    } catch {
      set({ error: INTERNAL_MESSAGE });
    }
    set({ busy: false });
  }

  return { init, toggle, snapshot: (): PushSnapshot => state };
}
