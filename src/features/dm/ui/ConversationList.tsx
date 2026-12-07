'use client';

import { useCallback, useState } from 'react';
import { formatRelativeTime } from '../../../shared/time/relative-time';
import { listConversationsAction } from '../api/actions';
import type { ConversationSummary, MessageKind } from '../model/schema';
import { Avatar } from './Avatar';
import { useDirectLive } from './useDirectLive';

/** 「未読 N 件」; 100 or more is 「未読 99+ 件」 (the count itself stops at 100). */
export const unreadLabel = (count: number) => `未読 ${count >= 100 ? '99+' : count} 件`;

const lastSentence = ({ kind, body }: { kind: MessageKind; body: string }) =>
  kind === 'image' ? '写真を送信しました' : kind === 'post' ? '投稿を共有しました' : body;

/**
 * The conversations that have a message, newest first. The first page comes from the server;
 * 「もっと見る」 loads the next. `currentId` marks the open conversation.
 */
export function ConversationList({
  initialItems,
  initialCursor,
  currentId,
  now,
}: {
  initialItems: ConversationSummary[];
  initialCursor: string | null;
  currentId?: string;
  now: number;
}) {
  const [items, setItems] = useState(initialItems);
  const [cursor, setCursor] = useState(initialCursor);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // The first page is read again when the stream signals; the pages after it stay as they are.
  const refresh = useCallback(async () => {
    try {
      const result = await listConversationsAction({});
      if (result.ok) {
        const ids = new Set(result.data.items.map((i) => i.id));
        setItems((prev) => [...result.data.items, ...prev.filter((p) => !ids.has(p.id))]);
      }
    } catch {
      // The next event or reconnection tries again.
    }
  }, []);
  useDirectLive(refresh);

  async function more() {
    if (!cursor || busy) return;
    setBusy(true);
    setError(null);
    try {
      const result = await listConversationsAction({ cursor });
      if (result.ok) {
        setItems((prev) => [
          ...prev,
          ...result.data.items.filter((i) => !prev.some((p) => p.id === i.id)),
        ]);
        setCursor(result.data.nextCursor);
      } else {
        setError(result.error.message);
      }
    } catch {
      setError('読み込めませんでした');
    } finally {
      setBusy(false);
    }
  }

  if (items.length === 0) {
    return (
      <p className="px-4 py-8 text-center text-[length:var(--font-size-sm)] text-text-secondary">
        会話はまだありません。プロフィールの「メッセージ」から始められます。
      </p>
    );
  }
  return (
    <>
      <ul>
        {items.map((c) => {
          // The conversation that is open is being read: its own count is not shown.
          const unread = c.id === currentId ? 0 : c.unreadCount;
          return (
            <li key={c.id}>
              <a
                href={`/direct/${c.id}`}
                aria-current={c.id === currentId ? 'page' : undefined}
                className={`flex min-h-[72px] items-center gap-3 px-4 py-2 ${c.id === currentId ? 'bg-wash' : ''}`}
              >
                <Avatar user={c.peer} size={56} />
                <span className="min-w-0 flex-1">
                  <span className={`block truncate ${unread > 0 ? 'font-bold' : 'font-semibold'}`}>
                    {c.peer.displayName}
                  </span>
                  <span className="flex gap-1 text-[length:var(--font-size-sm)] text-text-secondary">
                    <span className="min-w-0 truncate">
                      {c.lastMessage
                        ? `${c.lastMessage.mine ? 'あなた: ' : ''}${lastSentence(c.lastMessage)}`
                        : ''}
                    </span>
                    {c.lastMessageAt ? (
                      <time dateTime={c.lastMessageAt} className="shrink-0">
                        {`・${formatRelativeTime(new Date(c.lastMessageAt), now)}`}
                      </time>
                    ) : null}
                    {unread > 0 ? (
                      <span className="ml-auto shrink-0 font-bold text-text">
                        {unreadLabel(unread)}
                      </span>
                    ) : null}
                  </span>
                </span>
              </a>
            </li>
          );
        })}
      </ul>
      {error ? (
        <p role="alert" className="px-4 text-[length:var(--font-size-sm)] text-danger">
          {error}
        </p>
      ) : null}
      {cursor ? (
        <button
          type="button"
          onClick={more}
          disabled={busy}
          className="mx-4 my-2 min-h-[var(--tap-min)] rounded-lg px-4 text-[length:var(--font-size-sm)] font-semibold text-indigo"
        >
          もっと見る
        </button>
      ) : null}
    </>
  );
}
