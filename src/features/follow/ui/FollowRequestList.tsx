'use client';

import { useState } from 'react';
import { INTERNAL_MESSAGE } from '../../../shared/errors';
import type { UserSummary } from '../../post';
import {
  approveFollowRequestAction,
  listFollowRequestsAction,
  rejectFollowRequestAction,
} from '../api/actions';

const BUTTON =
  'min-h-[var(--tap-min)] min-w-[var(--tap-min)] shrink-0 rounded-lg px-4 text-[length:var(--font-size-sm)] font-bold disabled:opacity-60';

/**
 * The follow requests addressed to the user (`/accounts/requests`). Each row has 「承認」 and
 * 「削除」; the row goes once the server has answered. 「もっと見る」 loads the next 20. A failure is
 * told in `role="alert"` and the row stays.
 */
export function FollowRequestList({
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

  const answer = async (username: string, kind: 'approve' | 'reject') => {
    setBusy(username);
    setMessage('');
    try {
      const run = kind === 'approve' ? approveFollowRequestAction : rejectFollowRequestAction;
      const result = await run({ username });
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
      const result = await listFollowRequestsAction({ cursor: next });
      if (result.ok) {
        setItems((prev) => [
          ...prev,
          ...result.page.items.filter((u) => !prev.some((p) => p.username === u.username)),
        ]);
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
        フォローリクエストはありません
      </p>
    );
  }
  return (
    <>
      <ul aria-label="フォローリクエスト">
        {items.map((u) => (
          <li key={u.username} className="flex items-center gap-3 px-4 py-2">
            <a href={`/${u.username}`} className="flex min-w-0 flex-1 items-center gap-3">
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
              <span className="min-w-0">
                <span className="block break-all text-[length:var(--font-size-sm)] font-bold">
                  {u.username}
                </span>
                <span className="block break-words text-[length:var(--font-size-sm)] text-text-secondary">
                  {u.displayName}
                </span>
              </span>
            </a>
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => void answer(u.username, 'approve')}
              aria-label={`${u.username} のリクエストを承認`}
              className={`${BUTTON} bg-link text-white`}
            >
              承認
            </button>
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => void answer(u.username, 'reject')}
              aria-label={`${u.username} のリクエストを削除`}
              className={`${BUTTON} bg-surface text-text`}
            >
              削除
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
