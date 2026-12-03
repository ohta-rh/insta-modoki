'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { supportsCommandInvokers } from '../../../shared/ui/supports-command-invokers';
import { ReportDialog } from './ReportDialog';

const THANKS = '通報しました。ご協力ありがとうございます';

/**
 * 「通報」, a row of another person's post menu (`text-danger`). It opens the report dialog by
 * itself (`commandfor`), so it works before hydration; the thanks is a `role="status"` toast put
 * on `document.body`, because the menu it came from is closed by then. Closing the dialog gives
 * the focus back to the post's 「…」.
 */
export function ReportMenuItem({ postId }: { postId: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [thanks, setThanks] = useState(false);
  const dialogId = `report-dialog-${useId().replace(/:/g, '')}`;

  useEffect(() => {
    if (!thanks) return;
    const timer = setTimeout(() => setThanks(false), 6000);
    return () => clearTimeout(timer);
  }, [thanks]);

  return (
    <>
      <button
        type="button"
        // Invoker commands are not in @types/react yet; React passes unknown attributes through.
        {...({ commandfor: dialogId, command: 'show-modal' } as object)}
        onClick={() => {
          if (!supportsCommandInvokers() && dialog.current && !dialog.current.open) {
            dialog.current.showModal();
          }
        }}
        className="flex min-h-[var(--tap-min)] w-full items-center justify-center border-b border-border px-4 text-[length:var(--font-size-sm)] font-semibold text-danger hover:bg-wash"
      >
        通報
      </button>
      <ReportDialog
        dialogRef={dialog}
        dialogId={dialogId}
        postId={postId}
        onReported={() => setThanks(true)}
        onClosed={() =>
          document.querySelector<HTMLElement>(`[popovertarget="post-menu-${postId}"]`)?.focus()
        }
      />
      {thanks &&
        createPortal(
          <div
            role="status"
            className="fixed inset-x-0 bottom-20 z-50 mx-auto w-fit max-w-[90vw] rounded-lg bg-text px-4 py-3 text-[length:var(--font-size-sm)] text-bg shadow-panel"
          >
            {THANKS}
          </div>,
          document.body,
        )}
    </>
  );
}
