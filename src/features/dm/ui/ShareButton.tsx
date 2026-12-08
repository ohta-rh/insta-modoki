'use client';

import { useRef, useState } from 'react';
import { SendIcon } from '../../../shared/ui/icons';
import { supportsCommandInvokers } from '../../../shared/ui/supports-command-invokers';
import { SharePostDialog } from './SharePostDialog';

/**
 * 「共有」 in a post's action row, with the dialog it opens (commandfor, so it opens before the page
 * is hydrated; the conversations are read once it is). 「送信しました」 stays next to the button
 * after a send. Shown only to a signed-in viewer (the screen decides).
 */
export function ShareButton({ postId }: { postId: string }) {
  const trigger = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const [opened, setOpened] = useState(0);
  const [sent, setSent] = useState(false);
  const dialogId = `share-dialog-${postId}`;
  return (
    <>
      <button
        ref={trigger}
        type="button"
        aria-label="共有"
        {...({ commandfor: dialogId, command: 'show-modal' } as object)}
        onClick={() => {
          // The browser opens it via `command` where supported; only open here where it is not.
          if (!supportsCommandInvokers() && dialog.current && !dialog.current.open) {
            dialog.current.showModal();
          }
          setSent(false);
          setOpened((n) => n + 1);
        }}
        className="inline-flex min-h-[var(--tap-min)] min-w-[var(--tap-min)] items-center justify-center"
      >
        <SendIcon />
      </button>
      <span role="status" className="text-[length:var(--font-size-sm)] text-text-secondary">
        {sent ? '送信しました' : ''}
      </span>
      <SharePostDialog
        id={dialogId}
        postId={postId}
        dialogRef={dialog}
        opened={opened}
        onClose={() => trigger.current?.focus()}
        onSent={() => setSent(true)}
      />
    </>
  );
}
