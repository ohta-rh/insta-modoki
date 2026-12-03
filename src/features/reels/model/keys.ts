export type ReelKeyAction = 'next' | 'prev' | 'toggle-play' | 'toggle-mute';

/** What kind of element the key was pressed on (the screen maps `event.target` to this). */
export type KeyTarget = 'body' | 'input' | 'textarea' | 'select' | 'editable' | 'button' | 'link';

export type ReelKeyEvent = {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  target: KeyTarget;
};

/**
 * The key bindings of /reels: ↓ / J next, ↑ / K previous, Space play and pause, M sound. Typing
 * in a field and a key with Ctrl, Cmd or Alt are left alone, and Space on a button or link is the
 * press of that control, not a toggle.
 */
export function reelKeyAction(event: ReelKeyEvent): ReelKeyAction | null {
  if (event.ctrlKey || event.metaKey || event.altKey) return null;
  if (['input', 'textarea', 'select', 'editable'].includes(event.target)) return null;
  switch (event.key) {
    case 'ArrowDown':
    case 'j':
    case 'J':
      return 'next';
    case 'ArrowUp':
    case 'k':
    case 'K':
      return 'prev';
    case 'm':
    case 'M':
      return 'toggle-mute';
    case ' ':
      return event.target === 'button' || event.target === 'link' ? null : 'toggle-play';
    default:
      return null;
  }
}
