'use client';

import { useRouter } from 'next/navigation';
import { useState, type RefObject } from 'react';
import { trapTab } from '../../../shared/ui/focus-trap';
import { blockUserAction } from '../api/actions';

const button =
  'flex min-h-[var(--tap-min)] w-full items-center justify-center border-t border-border px-4 text-[length:var(--font-size-sm)] hover:bg-wash disabled:opacity-60';

/**
 * The confirmation before a block: a modal `alertdialog` (`showModal`). The focus starts on
 * 「キャンセル」, Tab stays inside, Esc and 「キャンセル」 close it and change nothing. 「ブロックする」
 * blocks and moves to the blocked list, which says it was done.
 */
export function BlockDialog({
  dialogRef,
  username,
  displayName,
  onClosed,
}: {
  dialogRef: RefObject<HTMLDialogElement | null>;
  username: string;
  displayName: string;
  /** Called when the dialog was closed without blocking (the opener takes the focus back). */
  onClosed: () => void;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const confirm = async () => {
    setBusy(true);
    setError('');
    const result = await blockUserAction({ username });
    if (result.ok) {
      router.push(`/accounts/blocked?blocked=${encodeURIComponent(username)}`);
      return;
    }
    setError(result.error.message);
    setBusy(false);
  };

  return (
    <dialog
      ref={dialogRef}
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="block-dialog-title"
      aria-describedby="block-dialog-body"
      onKeyDown={(event) => {
        if (dialogRef.current) trapTab(event, dialogRef.current);
      }}
      onClose={() => {
        setError('');
        onClosed();
      }}
      className="fixed inset-0 m-auto h-fit w-[min(400px,90vw)] overflow-hidden rounded-xl border-0 bg-bg p-0 text-text shadow-panel backdrop:bg-black/65"
    >
      <div className="px-6 pb-5 pt-6 text-center">
        <h2
          id="block-dialog-title"
          className="break-words text-[length:var(--font-size-lg)] font-bold"
        >
          {displayName} さんをブロックしますか？
        </h2>
        <p
          id="block-dialog-body"
          className="mt-2 text-[length:var(--font-size-sm)] text-text-secondary"
        >
          相手はあなたのプロフィールと投稿を見られなくなります。フォローも解除されます。
        </p>
        {error && (
          <p role="alert" className="mt-2 text-[length:var(--font-size-sm)] text-danger">
            {error}
          </p>
        )}
      </div>
      <button
        type="button"
        disabled={busy}
        onClick={() => void confirm()}
        className={`${button} font-bold text-danger`}
      >
        ブロックする
      </button>
      <button type="button" autoFocus onClick={() => dialogRef.current?.close()} className={button}>
        キャンセル
      </button>
    </dialog>
  );
}
