import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { ConversationSummary } from '../model/schema';
import { ConversationList } from './ConversationList';

const item = (
  mine: boolean,
  kind: 'text' | 'image' | 'post',
  body: string,
  unreadCount = 0,
): ConversationSummary => ({
  id: crypto.randomUUID(),
  peer: { username: 'peer', displayName: 'Peer', avatarUrl: null },
  lastMessage: { kind, body, createdAt: '2026-12-01T00:00:00.000Z', mine },
  lastMessageAt: '2026-12-01T00:00:00.000Z',
  unreadCount,
});

const render = (items: ConversationSummary[], currentId?: string) =>
  renderToStaticMarkup(
    <ConversationList
      initialItems={items}
      initialCursor={null}
      currentId={currentId}
      now={Date.UTC(2026, 11, 2)}
    />,
  );

describe('ConversationList', () => {
  it('写真の最新の文は「写真を送信しました」', () => {
    const html = render([item(false, 'image', ''), item(true, 'image', '')]);
    expect(html).toContain('>写真を送信しました<');
    expect(html).toContain('>あなた: 写真を送信しました<');
  });

  it('文字の最新の文は本文のまま（自分のときは「あなた: 」つき）', () => {
    const html = render([item(false, 'text', 'やあ'), item(true, 'text', 'こんにちは')]);
    expect(html).toContain('>やあ<');
    expect(html).toContain('>あなた: こんにちは<');
  });

  it('投稿の共有の最新の文は「投稿を共有しました」', () => {
    const html = render([item(false, 'post', ''), item(true, 'post', '')]);
    expect(html).toContain('>投稿を共有しました<');
    expect(html).toContain('>あなた: 投稿を共有しました<');
  });

  it('未読があるとき「未読 N 件」を見える文字で出し、名前を太字にする', () => {
    const html = render([item(false, 'text', 'やあ', 3)]);
    expect(html).toContain('>未読 3 件<');
    expect(html).toMatch(/<span class="[^"]*font-bold[^"]*">Peer<\/span>/);
    // Not hidden behind an aria-label, and not by colour alone.
    expect(html).not.toContain('aria-label="未読');
  });

  it('未読が 0 のときは未読の文字も太字も出さない', () => {
    const html = render([item(false, 'text', 'やあ', 0)]);
    expect(html).not.toContain('未読');
    expect(html).not.toContain('font-bold');
  });

  it('100 のとき未読 99+ 件と出す', () => {
    expect(render([item(false, 'text', 'やあ', 99)])).toContain('>未読 99 件<');
    expect(render([item(false, 'text', 'やあ', 100)])).toContain('>未読 99+ 件<');
  });

  it('開いている会話には未読を出さない', () => {
    const open = item(false, 'text', 'やあ', 4);
    const html = render([open], open.id);
    expect(html).not.toContain('未読');
  });
});
