import { startConversationFormAction } from '../api/actions';

/**
 * The profile's メッセージ button. A plain `<form>` whose Server Action finds or makes the
 * conversation and redirects to it, so it works before the page is hydrated. Shown only on
 * someone else's profile (the route decides).
 */
export function MessageButton({ username }: { username: string }) {
  return (
    <form action={startConversationFormAction} className="contents">
      <input type="hidden" name="username" value={username} />
      <button
        type="submit"
        className="inline-flex min-h-[var(--tap-min)] min-w-[var(--tap-min)] items-center justify-center rounded-lg bg-surface px-4 text-[length:var(--font-size-sm)] font-bold text-text"
      >
        メッセージ
      </button>
    </form>
  );
}
