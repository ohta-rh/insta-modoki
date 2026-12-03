'use client';

import { useState } from 'react';
import { INTERNAL_MESSAGE } from '../../../shared/errors';
import type { UserSummary } from '../../post';
import { listBlockedUsersAction, unblockUserAction } from '../api/actions';

/**
 * The people the user blocked. Each row has 「ブロックを解除」, which lifts the block and removes
 * the row; 「もっと見る」 loads the next 20. A failure is told in `role="alert"` and the row stays.
 */
export function BlockedUserList({
  initialItems,
  initialCursor,
}: {
  initialItems: UserSummary[];
  initialCursor: string | null;
}) {
  const [items, setItems] = useState(initialItems);
  const [next, setNext] = useState(initialCursor);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState('');

  const unblock = async (username: string) => {
    setBusy(username);
    setMessage('');
    try {
      const result = await unblockUserAction({ username });
      if (result.ok) setItems((prev) => prev.filter((u) => u.username !== username));
      else setMessage(result.error.message);
    } catch {
      setMessage(INTERNAL_MESSAGE);
    }
    setBusy(null);
  };

  const more = async () => {
    if (next === null) return;
    setBusy('more');
    setMessage('');
    try {
      const result = await listBlockedUsersAction({ cursor: next });
      if (result.ok) {
        setItems((prev) => [...prev, ...result.page.items]);
        setNext(result.page.nextCursor);
      } else {
        setMessage(result.error.message);
      }
    } catch {
      setMessage(INTERNAL_MESSAGE);
    }
    setBusy(null);
  };

  if (items.length === 0 && next === null) {
    return (
      <p className="py-10 text-center text-[length:var(--font-size-sm)] text-text-secondary">
        ブロックしている人はいません
      </p>
    );
  }
  return (
    <>
      <ul aria-label="ブロックした利用者">
        {items.map((u) => (
          <li key={u.username} className="flex items-center gap-3 px-4 py-2">
            {u.avatarUrl ? (
              <img
                src={u.avatarUrl}
                alt=""
                width={44}
                height={44}
                className="h-11 w-11 shrink-0 rounded-full bg-surface object-cover"
              />
            ) : (
              <span
                aria-hidden="true"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-surface font-bold text-text"
              >
                {Array.from(u.username)[0]?.toUpperCase()}
              </span>
            )}
            <span className="min-w-0 flex-1">
              <span className="block break-all text-[length:var(--font-size-sm)] font-bold">
                {u.username}
              </span>
              <span className="block break-words text-[length:var(--font-size-sm)] text-text-secondary">
                {u.displayName}
              </span>
            </span>
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => void unblock(u.username)}
              aria-label={`${u.username} のブロックを解除`}
              className="min-h-[var(--tap-min)] shrink-0 rounded-lg bg-surface px-4 text-[length:var(--font-size-sm)] font-bold text-text disabled:opacity-60"
            >
              ブロックを解除
            </button>
          </li>
        ))}
      </ul>
      {message && (
        <p role="alert" className="py-2 text-center text-[length:var(--font-size-sm)] text-danger">
          {message}
        </p>
      )}
      {next !== null && (
        <div className="py-2 text-center">
          <button
            type="button"
            disabled={busy !== null}
            onClick={() => void more()}
            className="min-h-[var(--tap-min)] rounded-lg px-3 text-[length:var(--font-size-sm)] font-bold hover:bg-surface"
          >
            もっと見る
          </button>
        </div>
      )}
    </>
  );
}
