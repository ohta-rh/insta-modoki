import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { PushToggle, PushToggleView } from './PushToggle';

const view = (status: 'hidden' | 'off' | 'on' | 'blocked', error: string | null = null) =>
  renderToStaticMarkup(
    <PushToggleView snapshot={{ status, busy: false, error }} onToggle={() => {}} />,
  );

describe('PushToggle', () => {
  it('公開鍵が無いときスイッチを出さない', () => {
    // The first render (before the server told a key) and the "no key" answer are both `hidden`.
    expect(view('hidden')).toBe('');
    expect(renderToStaticMarkup(<PushToggle />)).toBe('');
  });

  it('Notification が無い環境ではスイッチを出さない', () => {
    // Node has no `window`: the supported() check is false, so the first render stays empty.
    expect(typeof window).toBe('undefined');
    expect(renderToStaticMarkup(<PushToggle />)).not.toContain('role="switch"');
  });

  it('名前「プッシュ通知」の switch で、入りのとき aria-checked="true"', () => {
    const off = view('off');
    expect(off).toContain('role="switch"');
    expect(off).toContain('aria-label="プッシュ通知"');
    expect(off).toContain('aria-checked="false"');
    expect(off).toContain('タブを閉じていても、いいね・コメント・フォローを知らせます');
    expect(view('on')).toContain('aria-checked="true"');
  });

  it('拒否のとき aria-disabled で、案内を出す', () => {
    const html = view('blocked');
    expect(html).toContain('aria-disabled="true"');
    expect(html).toContain('ブラウザの設定で通知がブロックされています');
  });

  it('失敗の文言を role="alert" で出す', () => {
    expect(view('off', '登録できる端末は 10 台までです')).toMatch(
      /role="alert"[^>]*>登録できる端末は 10 台までです/,
    );
  });
});
