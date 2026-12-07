import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { ActionResult } from '../../../shared/action';
import { loadTargets } from '../model/share-targets';
import type { ConversationSummary, Page } from '../model/schema';
import { ShareTargets } from './ShareTargets';

const conversation = (n: number): ConversationSummary => ({
  id: `c${n}`,
  peer: { username: `u${n}`, displayName: `Peer ${n}`, avatarUrl: null },
  lastMessage: null,
  lastMessageAt: null,
  unreadCount: 0,
});
const all = Array.from({ length: 21 }, (_, i) => conversation(i + 1));

/** A listConversations that pages the 21 conversations 20 at a time. */
const load = async (input: {
  cursor?: string;
}): Promise<ActionResult<Page<ConversationSummary>>> =>
  input.cursor === undefined
    ? { ok: true, data: { items: all.slice(0, 20), nextCursor: 'next' } }
    : { ok: true, data: { items: all.slice(20), nextCursor: null } };

const render = (t: { items: ConversationSummary[]; nextCursor: string | null }) =>
  renderToStaticMarkup(
    <ShareTargets name="x" items={t.items} hasMore={t.nextCursor !== null} selectedId={null} />,
  );
const radios = (html: string) => html.match(/type="radio"/g)?.length ?? 0;

describe('SharePostDialog', () => {
  it('20 件を出し、もっと見るで続きを読む', async () => {
    const first = await loadTargets(load, null);
    if (!first.ok) throw new Error('first page');
    const firstHtml = render(first.targets);
    expect(radios(firstHtml)).toBe(20);
    expect(firstHtml).toContain('>もっと見る<');
    expect(firstHtml).toContain('role="radiogroup" aria-label="送り先"');

    const second = await loadTargets(load, first.targets);
    if (!second.ok) throw new Error('second page');
    const secondHtml = render(second.targets);
    expect(radios(secondHtml)).toBe(21);
    expect(secondHtml).not.toContain('もっと見る');
  });

  it('読み込みに失敗すると、AppError の文言を返す', async () => {
    const failed = await loadTargets(
      async () => ({ ok: false, error: { code: 'INTERNAL', message: 'だめでした' } }) as never,
      null,
    );
    expect(failed).toEqual({ ok: false, message: 'だめでした' });
  });
});
