'use client';

import { useRef, type SyntheticEvent } from 'react';
import { MoreIcon } from '../../../shared/ui/icons';
import { BlockDialog } from './BlockDialog';

const row =
  'flex min-h-[var(--tap-min)] w-full items-center justify-center border-b border-border px-4 text-[length:var(--font-size-sm)] text-text hover:bg-wash';

/**
 * The 「その他のオプション」 of someone else's profile: a 44 x 44px button that opens a menu by
 * itself (`popovertarget`, so it works before the script), whose 「ブロック」 opens the
 * confirmation. Closing either gives the focus back to the button.
 */
export function ProfileOptionsMenu({
  username,
  displayName,
}: {
  username: string;
  displayName: string;
}) {
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const menuId = `profile-options-${username}`;

  const onToggle = (event: SyntheticEvent<HTMLDivElement>) => {
    const newState = (event.nativeEvent as Event & { newState?: string }).newState;
    if (newState === 'open') {
      menu.current?.querySelector<HTMLElement>('button')?.focus();
      return;
    }
    // Closed by Esc or a click outside: the focus goes back, unless the dialog took it.
    if (newState === 'closed' && !dialog.current?.open) trigger.current?.focus();
  };

  return (
    <>
      <button
        ref={trigger}
        type="button"
        popoverTarget={menuId}
        aria-label="その他のオプション"
        className="flex h-[var(--tap-min)] w-[var(--tap-min)] items-center justify-center rounded-full hover:bg-surface"
      >
        <MoreIcon />
      </button>
      <div
        ref={menu}
        id={menuId}
        popover="auto"
        role="dialog"
        aria-label="その他のオプション"
        onToggle={onToggle}
        className="fixed inset-0 m-auto h-fit w-[min(400px,90vw)] overflow-hidden rounded-xl border-0 bg-bg p-0 text-text shadow-panel backdrop:bg-black/65"
      >
        <button
          type="button"
          onClick={() => {
            menu.current?.hidePopover();
            dialog.current?.showModal();
          }}
          className={`${row} font-bold text-danger`}
        >
          ブロック
        </button>
        <button
          type="button"
          popoverTarget={menuId}
          popoverTargetAction="hide"
          className={`${row} border-b-0`}
        >
          キャンセル
        </button>
      </div>
      <BlockDialog
        dialogRef={dialog}
        username={username}
        displayName={displayName}
        onClosed={() => trigger.current?.focus()}
      />
    </>
  );
}
