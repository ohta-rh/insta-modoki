'use client';

import { useState } from 'react';
import { formatRelativeTime } from '../../../shared/time/relative-time';
import { listConversationsAction } from '../api/actions';
import type { ConversationSummary } from '../model/schema';
import { Avatar } from './Avatar';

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
        {items.map((c) => (
          <li key={c.id}>
            <a
              href={`/direct/${c.id}`}
              aria-current={c.id === currentId ? 'page' : undefined}
              className={`flex min-h-[72px] items-center gap-3 px-4 py-2 ${c.id === currentId ? 'bg-wash' : ''}`}
            >
              <Avatar user={c.peer} size={56} />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">{c.peer.displayName}</span>
                <span className="flex gap-1 text-[length:var(--font-size-sm)] text-text-secondary">
                  <span className="min-w-0 truncate">
                    {c.lastMessage
                      ? `${c.lastMessage.mine ? 'あなた: ' : ''}${c.lastMessage.body}`
                      : ''}
                  </span>
                  {c.lastMessageAt ? (
                    <time dateTime={c.lastMessageAt} className="shrink-0">
                      {`・${formatRelativeTime(new Date(c.lastMessageAt), now)}`}
                    </time>
                  ) : null}
                </span>
              </span>
            </a>
          </li>
        ))}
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
