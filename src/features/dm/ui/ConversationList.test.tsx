import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { ConversationSummary } from '../model/schema';
import { ConversationList } from './ConversationList';

const item = (
  mine: boolean,
  kind: 'text' | 'image' | 'post',
  body: string,
): ConversationSummary => ({
  id: crypto.randomUUID(),
  peer: { username: 'peer', displayName: 'Peer', avatarUrl: null },
  lastMessage: { kind, body, createdAt: '2026-12-01T00:00:00.000Z', mine },
  lastMessageAt: '2026-12-01T00:00:00.000Z',
});

const render = (items: ConversationSummary[]) =>
  renderToStaticMarkup(
    <ConversationList initialItems={items} initialCursor={null} now={Date.UTC(2026, 11, 2)} />,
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
});
