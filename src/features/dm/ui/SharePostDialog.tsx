'use client';

import { useCallback, useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { INTERNAL_MESSAGE } from '../../../shared/errors';
import { trapTab } from '../../../shared/ui/focus-trap';
import { listConversationsAction, sendMessageAction } from '../api/actions';
import { loadTargets, type ShareTargets as Targets } from '../model/share-targets';
import { ShareTargets } from './ShareTargets';

type Status = 'loading' | 'idle' | 'sending';

/**
 * The 「共有」 dialog: the conversations (20 at a time) as radios named 「送り先」, and 「送信」,
 * which stays disabled until one is chosen. `opened` counts the times the trigger opened it: each
 * count reads the first page again. A success closes the dialog and calls `onSent`; a failure
 * is shown inside the dialog (`role="alert"`). Esc and 「キャンセル」 close it.
 */
export function SharePostDialog({
  id,
  postId,
  dialogRef,
  opened,
  onClose,
  onSent,
}: {
  id: string;
  postId: string;
  dialogRef: React.RefObject<HTMLDialogElement | null>;
  opened: number;
  onClose: () => void;
  onSent: () => void;
}) {
  const titleId = useId();
  const groupName = useId();
  const generation = useRef(0);
  const request = useRef<{ conversationId: string; clientRequestId: string } | null>(null);
  const [targets, setTargets] = useState<Targets | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [status, setStatus] = useState<Status>('loading');
  const [error, setError] = useState<string | null>(null);

  const read = useCallback(async (prev: Targets | null) => {
    const gen = generation.current;
    setStatus('loading');
    setError(null);
    try {
      const result = await loadTargets(listConversationsAction, prev);
      if (gen !== generation.current) return;
      if (result.ok) setTargets(result.targets);
      else setError(result.message);
    } catch {
      if (gen === generation.current) setError(INTERNAL_MESSAGE);
    }
    if (gen === generation.current) setStatus('idle');
  }, []);

  // Opened (by the trigger, or by `commandfor` before hydration): read the first page again.
  useEffect(() => {
    if (opened === 0 && !dialogRef.current?.open) return;
    generation.current += 1;
    void read(null);
  }, [opened, dialogRef, read]);

  // A closed dialog forgets its list and choice, so the next opening starts empty and reads again.
  function closed() {
    generation.current += 1;
    setTargets(null);
    setSelected(null);
    setError(null);
    setStatus('loading');
    onClose();
  }

  async function send() {
    if (!selected || status === 'sending') return;
    if (request.current?.conversationId !== selected) {
      request.current = { conversationId: selected, clientRequestId: crypto.randomUUID() };
    }
    setStatus('sending');
    setError(null);
    try {
      const result = await sendMessageAction({
        kind: 'post',
        postId,
        conversationId: selected,
        clientRequestId: request.current.clientRequestId,
      });
      if (result.ok) {
        request.current = null;
        setStatus('idle');
        dialogRef.current?.close();
        onSent();
        return;
      }
      setError(result.error.message);
    } catch {
      setError(INTERNAL_MESSAGE);
    }
    setStatus('idle');
  }

  const empty = targets !== null && targets.items.length === 0;
  return (
    <dialog
      ref={dialogRef}
      id={id}
      aria-labelledby={titleId}
      onClose={closed}
      onKeyDown={(e: KeyboardEvent<HTMLDialogElement>) => trapTab(e, e.currentTarget)}
      className="m-auto w-[min(92vw,400px)] rounded-xl bg-bg p-0 text-text shadow-xl backdrop:bg-black/50"
    >
      <div className="flex items-center justify-between border-b border-border px-4 py-2">
        <h2 id={titleId} className="text-[length:var(--font-size-md)] font-bold">
          共有
        </h2>
        <form method="dialog">
          <button
            type="submit"
            className="min-h-[var(--tap-min)] min-w-[var(--tap-min)] rounded-lg px-2 text-[length:var(--font-size-sm)] font-bold hover:bg-surface"
          >
            キャンセル
          </button>
        </form>
      </div>
      <div className="max-h-[60vh] overflow-y-auto px-4 py-2">
        {empty ? (
          <p className="py-6 text-center text-[length:var(--font-size-sm)] text-text-secondary">
            会話がありません。プロフィールの「メッセージ」から始めてください
          </p>
        ) : (
          <ShareTargets
            name={groupName}
            items={targets?.items ?? []}
            hasMore={targets?.nextCursor != null}
            selectedId={selected}
            busy={status !== 'idle'}
            onSelect={setSelected}
            onMore={() => void read(targets)}
          />
        )}
        {status === 'loading' ? (
          <p className="py-2 text-center text-[length:var(--font-size-sm)] text-text-secondary">
            読み込み中…
          </p>
        ) : null}
        {error ? (
          <p role="alert" className="py-2 text-[length:var(--font-size-sm)] text-danger">
            {error}
          </p>
        ) : null}
      </div>
      {empty ? null : (
        <div className="border-t border-border px-4 py-2">
          <button
            type="button"
            onClick={() => void send()}
            disabled={!selected || status !== 'idle'}
            className="min-h-[var(--tap-min)] w-full rounded-lg bg-indigo px-4 font-bold text-white disabled:opacity-50"
          >
            送信
          </button>
        </div>
      )}
    </dialog>
  );
}
