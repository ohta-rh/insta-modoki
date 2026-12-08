import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it, vi } from 'vitest';
import { BRAND } from '../ui/brand';

const source = readFileSync(
  fileURLToPath(new URL('../../../public/sw.js', import.meta.url)),
  'utf8',
);

const ORIGIN = 'https://app.test';

type Handler = (event: unknown) => void;

/** Runs public/sw.js against fakes of `self`, `caches`, `fetch` and `clients`. */
function load(
  opts: {
    existing?: string[];
    fetchImpl?: (req: unknown) => Promise<unknown>;
    windows?: unknown[];
  } = {},
) {
  const handlers: Record<string, Handler> = {};
  const offlineResponse = { offline: true };
  const cache = { put: vi.fn().mockResolvedValue(undefined) };
  const caches = {
    open: vi.fn().mockResolvedValue(cache),
    keys: vi.fn().mockResolvedValue(opts.existing ?? []),
    delete: vi.fn().mockResolvedValue(true),
    match: vi.fn().mockResolvedValue(offlineResponse),
  };
  const self = {
    addEventListener: (type: string, fn: Handler) => {
      handlers[type] = fn;
    },
    skipWaiting: vi.fn().mockResolvedValue(undefined),
    clients: {
      claim: vi.fn().mockResolvedValue(undefined),
      matchAll: vi.fn().mockResolvedValue(opts.windows ?? []),
      openWindow: vi.fn().mockResolvedValue(undefined),
    },
    location: { origin: ORIGIN },
    registration: { showNotification: vi.fn().mockResolvedValue(undefined) },
  };
  const fetchFn = vi.fn(
    opts.fetchImpl ?? (() => Promise.resolve(new Response('ok', { status: 200 }))),
  );
  new Function('self', 'caches', 'fetch', source)(self, caches, fetchFn, undefined);
  const waits: Promise<unknown>[] = [];
  const ext = (extra: object = {}) => ({
    waitUntil: (p: Promise<unknown>) => waits.push(p),
    respondWith: (p: Promise<unknown>) => waits.push(p),
    ...extra,
  });
  return { handlers, cache, caches, self, fetchFn, waits, ext, offlineResponse };
}

describe('public/sw.js', () => {
  it('インストールで案内の画面だけをキャッシュに入れる', async () => {
    const s = load();
    s.handlers.install(s.ext());
    await Promise.all(s.waits);
    expect(s.caches.open).toHaveBeenCalledWith('offline-v1');
    expect(s.cache.put).toHaveBeenCalledTimes(1);
    expect(s.cache.put.mock.calls[0][0]).toBe('/assets/offline.html');
    expect(s.self.skipWaiting).toHaveBeenCalled();
  });

  it('リダイレクトされた応答は、redirected でない応答にして入れる（ナビゲーションに使えないため）', async () => {
    const redirected = new Response('<h1>x</h1>');
    Object.defineProperty(redirected, 'redirected', { value: true });
    const s = load({ fetchImpl: () => Promise.resolve(redirected) });
    s.handlers.install(s.ext());
    await Promise.all(s.waits);
    const stored = s.cache.put.mock.calls[0][1] as Response;
    expect(stored.redirected).toBe(false);
    expect(await stored.text()).toBe('<h1>x</h1>');
  });

  it('案内の画面が取れなかったら、インストールを失敗させる', async () => {
    const s = load({ fetchImpl: () => Promise.resolve(new Response('', { status: 404 })) });
    s.handlers.install(s.ext());
    await expect(Promise.all(s.waits)).rejects.toThrow();
    expect(s.cache.put).not.toHaveBeenCalled();
  });

  it('案内の画面以外をキャッシュに入れない', async () => {
    const s = load();
    s.handlers.install(s.ext());
    s.handlers.fetch(s.ext({ request: { mode: 'navigate' } }));
    s.handlers.fetch(s.ext({ request: { mode: 'cors' } }));
    await Promise.all(s.waits);
    expect(s.cache.put).toHaveBeenCalledTimes(1);
    expect(source.match(/\.put\(/g)).toHaveLength(1);
    expect(source).not.toMatch(/addAll\(|\.add\(/);
  });

  it('有効になるとき、古い名前のキャッシュを消す', async () => {
    const s = load({ existing: ['offline-v0', 'offline-v1'] });
    s.handlers.activate(s.ext());
    await Promise.all(s.waits);
    expect(s.caches.delete).toHaveBeenCalledWith('offline-v0');
    expect(s.caches.delete).not.toHaveBeenCalledWith('offline-v1');
    expect(s.self.clients.claim).toHaveBeenCalled();
  });

  it('ナビゲーション以外のリクエストには respondWith しない', () => {
    const s = load();
    const respondWith = vi.fn();
    s.handlers.fetch({ request: { mode: 'cors' }, respondWith });
    expect(respondWith).not.toHaveBeenCalled();
  });

  it('サーバーが 500 を返すときは、そのまま返す', async () => {
    const res500 = { status: 500 };
    const s = load({ fetchImpl: () => Promise.resolve(res500) });
    const respondWith = vi.fn();
    s.handlers.fetch({ request: { mode: 'navigate' }, respondWith });
    expect(await respondWith.mock.calls[0][0]).toBe(res500);
    expect(s.caches.match).not.toHaveBeenCalled();
  });

  it('通信の失敗のときだけ案内の画面を返す', async () => {
    const s = load({ fetchImpl: () => Promise.reject(new TypeError('offline')) });
    const respondWith = vi.fn();
    s.handlers.fetch({ request: { mode: 'navigate' }, respondWith });
    expect(await respondWith.mock.calls[0][0]).toBe(s.offlineResponse);
    expect(s.caches.match).toHaveBeenCalledWith('/assets/offline.html');
  });
});

describe('public/sw.js: push と notificationclick', () => {
  const pushEvent = (s: ReturnType<typeof load>, data: unknown) =>
    s.handlers.push(s.ext({ data: data === undefined ? null : { json: () => data } }));
  const win = (focused: boolean) => ({
    focused,
    focus: vi.fn().mockResolvedValue(undefined),
    navigate: vi.fn().mockResolvedValue(undefined),
  });

  it('push で通知を出す', async () => {
    const s = load();
    pushEvent(s, { title: 'いいね', body: 'aki さんがいいねしました', tag: 'like-1', url: '/p/1' });
    await Promise.all(s.waits);
    expect(s.self.clients.matchAll).toHaveBeenCalledWith({
      type: 'window',
      includeUncontrolled: true,
    });
    expect(s.self.registration.showNotification).toHaveBeenCalledWith('いいね', {
      body: 'aki さんがいいねしました',
      icon: '/icons/icon-192.png',
      tag: 'like-1',
      data: { url: `${ORIGIN}/p/1` },
    });
  });

  it('フォーカスのある画面があるときは出さない', async () => {
    const s = load({ windows: [win(false), win(true)] });
    pushEvent(s, { title: 'x', body: 'y', url: '/' });
    await Promise.all(s.waits);
    expect(s.self.registration.showNotification).not.toHaveBeenCalled();
  });

  it('本文が壊れていても通知を出す', async () => {
    const s = load();
    s.handlers.push(
      s.ext({
        data: {
          json: () => {
            throw new SyntaxError('bad');
          },
        },
      }),
    );
    pushEvent(s, undefined);
    pushEvent(s, 'not an object');
    pushEvent(s, { title: 5, url: 'https://evil.example/' });
    await Promise.all(s.waits);
    const calls = s.self.registration.showNotification.mock.calls;
    expect(calls).toHaveLength(4);
    for (const [title, options] of calls) {
      expect(title).toBe(BRAND.name);
      expect(options).toMatchObject({
        body: '',
        icon: '/icons/icon-192.png',
        data: { url: `${ORIGIN}/` },
      });
    }
  });

  const click = async (s: ReturnType<typeof load>, url: unknown) => {
    const close = vi.fn();
    s.handlers.notificationclick(s.ext({ notification: { close, data: { url } } }));
    await Promise.all(s.waits);
    return close;
  };

  it('クリックで url を開く', async () => {
    const none = load();
    const close = await click(none, '/p/1');
    expect(close).toHaveBeenCalled();
    expect(none.self.clients.openWindow).toHaveBeenCalledWith(`${ORIGIN}/p/1`);

    const w = win(false);
    const open = load({ windows: [w] });
    await click(open, '/notifications');
    expect(w.focus).toHaveBeenCalled();
    expect(w.navigate).toHaveBeenCalledWith(`${ORIGIN}/notifications`);
    expect(open.self.clients.openWindow).not.toHaveBeenCalled();
  });

  it('パスと query と hash はそのまま開く', async () => {
    const s = load();
    await click(s, '/p/1?a=b#c');
    expect(s.self.clients.openWindow).toHaveBeenCalledWith(`${ORIGIN}/p/1?a=b#c`);
  });

  it('ドットを含む // 始まりの path も、アプリの origin の絶対 URL にして渡す', async () => {
    for (const tricky of ['/.//evil.com', '/a/..//evil.com', '/%2e//evil.com', '/./\t/evil.com']) {
      const s = load();
      await click(s, tricky);
      const [opened] = s.self.clients.openWindow.mock.calls[0] as [string];
      expect(new URL(opened).origin, tricky).toBe(ORIGIN);
      expect(opened.startsWith(`${ORIGIN}/`), tricky).toBe(true);
    }
  });

  it('外部の url は / に置き換える', async () => {
    for (const bad of [
      'https://evil.example/',
      '//evil.example/',
      '/\\evil.example/',
      '/\t/evil.example',
      '/\n/evil.example',
      '/\r/evil.example',
      'javascript:alert(1)',
      undefined,
      42,
    ]) {
      const s = load();
      await click(s, bad);
      expect(s.self.clients.openWindow, String(bad)).toHaveBeenCalledWith(`${ORIGIN}/`);
    }
  });

  it('製品名の定数が BRAND.name と同じ', () => {
    expect(source).toContain(`const PRODUCT_NAME = '${BRAND.name}';`);
  });
});
