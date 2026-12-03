'use client';

import { useState, type RefObject } from 'react';
import { INTERNAL_MESSAGE } from '../../../shared/errors';
import { trapTab } from '../../../shared/ui/focus-trap';
import { reportPostAction } from '../api/actions';
import { REASON_LABELS, REPORT_REASONS, type ReportReason } from '../model/reasons';

const button =
  'min-h-[var(--tap-min)] min-w-[var(--tap-min)] rounded-lg px-4 text-[length:var(--font-size-sm)] font-bold';

/**
 * The report dialog: a modal `dialog` named 「通報」 with the four reasons as a radio group. 「送信」
 * stays disabled until a reason is chosen; Tab stays inside; Esc and 「キャンセル」 close it.
 * A failure is told inside the dialog; success closes it and tells `onReported`.
 */
export function ReportDialog({
  dialogRef,
  dialogId,
  postId,
  onReported,
  onClosed,
}: {
  dialogRef: RefObject<HTMLDialogElement | null>;
  dialogId: string;
  postId: string;
  onReported: () => void;
  onClosed: () => void;
}) {
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const titleId = `${dialogId}-title`;

  const submit = async () => {
    if (reason === null || busy) return;
    setBusy(true);
    setError('');
    try {
      const result = await reportPostAction({ postId, reason });
      if (result.ok) {
        dialogRef.current?.close();
        onReported();
      } else {
        const fields = result.error.fieldErrors;
        setError(fields?.postId?.[0] ?? fields?.reason?.[0] ?? result.error.message);
      }
    } catch {
      setError(INTERNAL_MESSAGE);
    }
    setBusy(false);
  };

  return (
    <dialog
      ref={dialogRef}
      id={dialogId}
      aria-labelledby={titleId}
      onCancel={(e) => busy && e.preventDefault()}
      onKeyDown={(e) => trapTab(e, e.currentTarget)}
      onClose={() => {
        setReason(null);
        setError('');
        onClosed();
      }}
      className="fixed inset-0 m-auto h-fit w-[min(400px,90vw)] rounded-xl border-0 bg-bg p-5 text-text shadow-panel backdrop:bg-black/65"
    >
      <h2 id={titleId} className="text-[length:var(--font-size-md)] font-bold">
        通報
      </h2>
      <div role="radiogroup" aria-label="通報の理由" className="mt-3 flex flex-col">
        {REPORT_REASONS.map((value) => (
          <label
            key={value}
            className="flex min-h-[var(--tap-min)] cursor-pointer items-center gap-3 text-[length:var(--font-size-sm)]"
          >
            <input
              type="radio"
              name={`${dialogId}-reason`}
              value={value}
              checked={reason === value}
              onChange={() => setReason(value)}
              className="h-5 w-5 shrink-0"
            />
            {REASON_LABELS[value]}
          </label>
        ))}
      </div>
      {error && (
        <p role="alert" className="mt-3 text-[length:var(--font-size-sm)] text-danger">
          {error}
        </p>
      )}
      <div className="mt-4 flex justify-end gap-2">
        <button
          type="button"
          onClick={() => dialogRef.current?.close()}
          className={`${button} border border-border hover:bg-surface`}
        >
          キャンセル
        </button>
        <button
          type="button"
          disabled={reason === null || busy}
          onClick={() => void submit()}
          className={`${button} bg-text text-bg disabled:opacity-50`}
        >
          送信
        </button>
      </div>
    </dialog>
  );
}
