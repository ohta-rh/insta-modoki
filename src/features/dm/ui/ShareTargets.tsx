import type { ConversationSummary } from '../model/schema';
import { Avatar } from './Avatar';

/**
 * The conversations a post can be sent to, as one radio group named 「送り先」. Each row is a
 * label over its radio (the radio fills the row, so the whole row is the 44px-high target).
 * 「もっと見る」 shows while another page exists.
 */
export function ShareTargets({
  name,
  items,
  hasMore,
  selectedId,
  busy,
  onSelect,
  onMore,
}: {
  name: string;
  items: ConversationSummary[];
  hasMore: boolean;
  selectedId: string | null;
  busy?: boolean;
  onSelect?: (id: string) => void;
  onMore?: () => void;
}) {
  return (
    <>
      <div role="radiogroup" aria-label="送り先" className="flex flex-col">
        {items.map((c) => (
          <label
            key={c.id}
            className="relative flex min-h-[var(--tap-min)] items-center gap-3 rounded-lg px-2 py-1 has-[:checked]:bg-wash has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-indigo"
          >
            <input
              type="radio"
              name={name}
              value={c.id}
              checked={selectedId === c.id}
              onChange={() => onSelect?.(c.id)}
              aria-label={c.peer.displayName}
              className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
            />
            <Avatar user={c.peer} size={32} />
            <span className="min-w-0 flex-1 truncate font-semibold">{c.peer.displayName}</span>
          </label>
        ))}
      </div>
      {hasMore ? (
        <button
          type="button"
          onClick={onMore}
          disabled={busy}
          className="min-h-[var(--tap-min)] w-full rounded-lg px-4 text-[length:var(--font-size-sm)] font-semibold text-indigo"
        >
          もっと見る
        </button>
      ) : null}
    </>
  );
}
