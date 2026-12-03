'use client';

import { useEffect, useRef, useState } from 'react';
import { getPushConfigAction, subscribePushAction, unsubscribePushAction } from '../api/actions';
import {
  createPushController,
  type PushBrowser,
  type PushServer,
  type PushSnapshot,
} from '../model/push-controller';
import { base64urlDecode } from '../model/webpush';

const BLOCKED_MESSAGE = 'ブラウザの設定で通知がブロックされています';
const DESCRIPTION = 'タブを閉じていても、いいね・コメント・フォローを知らせます';

const server: PushServer = {
  async config() {
    const r = await getPushConfigAction();
    return r.ok
      ? { ok: true, publicKey: r.data.publicKey }
      : { ok: false, message: r.error.message };
  },
  async subscribe(subscription) {
    const r = await subscribePushAction(subscription);
    return r.ok ? { ok: true } : { ok: false, message: r.error.message };
  },
  async unsubscribe(endpoint) {
    const r = await unsubscribePushAction(endpoint);
    return r.ok ? { ok: true } : { ok: false, message: r.error.message };
  },
};

const browser: PushBrowser = {
  supported: () =>
    typeof window !== 'undefined' &&
    'Notification' in window &&
    'PushManager' in window &&
    'serviceWorker' in navigator,
  permission: () => Notification.permission,
  requestPermission: () => Notification.requestPermission(),
  async current() {
    const registration = await navigator.serviceWorker.ready;
    return registration.pushManager.getSubscription();
  },
  async subscribe(publicKey) {
    const registration = await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: base64urlDecode(publicKey) as BufferSource,
    });
    const json = subscription.toJSON();
    return {
      endpoint: json.endpoint ?? subscription.endpoint,
      keys: { p256dh: json.keys?.p256dh ?? '', auth: json.keys?.auth ?? '' },
    };
  },
  async unsubscribe() {
    const registration = await navigator.serviceWorker.ready;
    await (await registration.pushManager.getSubscription())?.unsubscribe();
  },
};

/** The "プッシュ通知" switch of the notifications screen (a client component; the page places it). */
export function PushToggle() {
  const [snapshot, setSnapshot] = useState<PushSnapshot>({
    status: 'hidden',
    busy: false,
    error: null,
  });
  const controller = useRef<ReturnType<typeof createPushController> | null>(null);
  if (controller.current === null) {
    controller.current = createPushController({ browser, server, onChange: setSnapshot });
  }
  useEffect(() => {
    void controller.current?.init();
  }, []);
  return <PushToggleView snapshot={snapshot} onToggle={() => void controller.current?.toggle()} />;
}

export function PushToggleView({
  snapshot,
  onToggle,
}: {
  snapshot: PushSnapshot;
  onToggle: () => void;
}) {
  const { status, busy, error } = snapshot;
  if (status === 'hidden') return null;
  const blocked = status === 'blocked';
  const on = status === 'on';
  return (
    <div className="px-4 pb-3" data-testid="push-toggle">
      <button
        type="button"
        role="switch"
        aria-label="プッシュ通知"
        aria-checked={on}
        aria-disabled={blocked || undefined}
        aria-busy={busy || undefined}
        aria-describedby="push-toggle-description"
        onClick={() => {
          if (!blocked) onToggle();
        }}
        className="flex min-h-[var(--tap-min)] w-full items-center justify-between gap-3 text-left"
      >
        <span
          id="push-toggle-description"
          className="min-w-0 text-[length:var(--font-size-sm)] text-text-secondary"
        >
          {DESCRIPTION}
        </span>
        <span
          aria-hidden="true"
          className={`relative inline-block h-6 w-11 shrink-0 rounded-full ${
            on ? 'bg-indigo' : 'bg-input-border'
          } ${blocked ? 'opacity-50' : ''}`}
        >
          <span
            className={`absolute top-0.5 h-5 w-5 rounded-full bg-white ${on ? 'left-[22px]' : 'left-0.5'}`}
          />
        </span>
      </button>
      {blocked && (
        <p className="text-[length:var(--font-size-sm)] text-text-secondary">{BLOCKED_MESSAGE}</p>
      )}
      {error && (
        <p role="alert" className="text-[length:var(--font-size-sm)] text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
