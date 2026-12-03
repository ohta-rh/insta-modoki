import { describe, expect, it, vi } from 'vitest';
import { createPushController, type PushBrowser, type PushServer } from './push-controller';

const KEYS = {
  endpoint: 'https://fcm.googleapis.com/fcm/send/x',
  keys: { p256dh: 'p', auth: 'a' },
};

function setup(over: { browser?: Partial<PushBrowser>; server?: Partial<PushServer> } = {}) {
  const browser: PushBrowser = {
    supported: () => true,
    permission: () => 'default',
    requestPermission: vi.fn().mockResolvedValue('granted'),
    current: vi.fn().mockResolvedValue(null),
    subscribe: vi.fn().mockResolvedValue(KEYS),
    unsubscribe: vi.fn().mockResolvedValue(undefined),
    ...over.browser,
  };
  const server: PushServer = {
    config: vi.fn().mockResolvedValue({ ok: true, publicKey: 'PUB' }),
    subscribe: vi.fn().mockResolvedValue({ ok: true }),
    unsubscribe: vi.fn().mockResolvedValue({ ok: true }),
    ...over.server,
  };
  const seen: string[] = [];
  const c = createPushController({
    browser,
    server,
    onChange: (s) => seen.push(`${s.status}${s.busy ? '*' : ''}${s.error ? '!' : ''}`),
  });
  return { c, browser, server, seen };
}

describe('createPushController: 表示の条件', () => {
  it('公開鍵が無いときスイッチを出さない', async () => {
    const s = setup({
      server: { config: vi.fn().mockResolvedValue({ ok: true, publicKey: null }) },
    });
    await s.c.init();
    expect(s.c.snapshot().status).toBe('hidden');
  });

  it('設定を読めなかったときスイッチを出さない', async () => {
    const s = setup({ server: { config: vi.fn().mockResolvedValue({ ok: false, message: 'x' }) } });
    await s.c.init();
    expect(s.c.snapshot().status).toBe('hidden');
  });

  it('Notification が無い環境ではスイッチを出さない（設定も読まない）', async () => {
    const s = setup({ browser: { supported: () => false } });
    await s.c.init();
    expect(s.c.snapshot().status).toBe('hidden');
    expect(s.server.config).not.toHaveBeenCalled();
  });

  it('許可が拒否のとき blocked、購読があるとき on、なければ off', async () => {
    const denied = setup({ browser: { permission: () => 'denied' } });
    await denied.c.init();
    expect(denied.c.snapshot().status).toBe('blocked');
    const on = setup({ browser: { current: vi.fn().mockResolvedValue({ endpoint: 'e' }) } });
    await on.c.init();
    expect(on.c.snapshot().status).toBe('on');
    const off = setup();
    await off.c.init();
    expect(off.c.snapshot().status).toBe('off');
    expect(off.browser.requestPermission).not.toHaveBeenCalled();
  });
});

describe('createPushController: 切り替え', () => {
  it('入れる操作の中で許可を求め、購読を保存して on になる', async () => {
    const s = setup();
    await s.c.init();
    await s.c.toggle();
    expect(s.browser.requestPermission).toHaveBeenCalledTimes(1);
    expect(s.browser.subscribe).toHaveBeenCalledWith('PUB');
    expect(s.server.subscribe).toHaveBeenCalledWith(KEYS);
    expect(s.c.snapshot()).toMatchObject({ status: 'on', busy: false, error: null });
  });

  it('許可が拒否されたら blocked になり、購読しない', async () => {
    const s = setup({ browser: { requestPermission: vi.fn().mockResolvedValue('denied') } });
    await s.c.init();
    await s.c.toggle();
    expect(s.c.snapshot().status).toBe('blocked');
    expect(s.browser.subscribe).not.toHaveBeenCalled();
  });

  it('許可を閉じただけ（default のまま）なら off に戻る', async () => {
    const s = setup({ browser: { requestPermission: vi.fn().mockResolvedValue('default') } });
    await s.c.init();
    await s.c.toggle();
    expect(s.c.snapshot()).toMatchObject({ status: 'off', error: null });
  });

  it('保存に失敗したら、ブラウザの購読を戻し、サーバーの文言を出して off に戻る', async () => {
    const s = setup({
      server: {
        subscribe: vi
          .fn()
          .mockResolvedValue({ ok: false, message: '登録できる端末は 10 台までです' }),
      },
    });
    await s.c.init();
    await s.c.toggle();
    expect(s.browser.unsubscribe).toHaveBeenCalled();
    expect(s.c.snapshot()).toMatchObject({
      status: 'off',
      error: '登録できる端末は 10 台までです',
    });
  });

  it('ブラウザの購読に失敗したら、案内を出して off に戻る', async () => {
    const s = setup({ browser: { subscribe: vi.fn().mockRejectedValue(new Error('x')) } });
    await s.c.init();
    await s.c.toggle();
    expect(s.c.snapshot().status).toBe('off');
    expect(s.c.snapshot().error).toMatch(/通知/);
    expect(s.server.subscribe).not.toHaveBeenCalled();
  });

  it('切るとき、サーバーの行を消してからブラウザの購読を解いて off になる', async () => {
    const order: string[] = [];
    const s = setup({
      browser: {
        current: vi.fn().mockResolvedValue({ endpoint: 'e1' }),
        unsubscribe: vi.fn().mockImplementation(async () => void order.push('browser')),
      },
      server: {
        unsubscribe: vi.fn().mockImplementation(async () => (order.push('server'), { ok: true })),
      },
    });
    await s.c.init();
    await s.c.toggle();
    expect(s.server.unsubscribe).toHaveBeenCalledWith('e1');
    expect(order).toEqual(['server', 'browser']);
    expect(s.c.snapshot().status).toBe('off');
  });

  it('切るのに失敗したら on のまま、文言を出す', async () => {
    const s = setup({
      browser: { current: vi.fn().mockResolvedValue({ endpoint: 'e1' }) },
      server: { unsubscribe: vi.fn().mockResolvedValue({ ok: false, message: 'だめ' }) },
    });
    await s.c.init();
    await s.c.toggle();
    expect(s.c.snapshot()).toMatchObject({ status: 'on', error: 'だめ' });
    expect(s.browser.unsubscribe).not.toHaveBeenCalled();
  });

  it('blocked と 処理中は押しても何も起きない', async () => {
    const blocked = setup({ browser: { permission: () => 'denied' } });
    await blocked.c.init();
    await blocked.c.toggle();
    expect(blocked.browser.requestPermission).not.toHaveBeenCalled();

    const s = setup();
    await s.c.init();
    const first = s.c.toggle();
    await s.c.toggle();
    await first;
    expect(s.browser.subscribe).toHaveBeenCalledTimes(1);
  });
});
