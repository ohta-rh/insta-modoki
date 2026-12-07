import type { MessageImage, MessageView, SharedPost } from '../model/schema';
import { ImageBubble } from './ImageBubble';
import { SharedPostCard } from './SharedPostCard';

export type PendingState = 'sending' | 'failed';

/**
 * One message. Mine sit on the right (indigo, white text), the other person's on the left. The
 * body is drawn as text (React escapes it) with its line breaks kept; it is never read as HTML.
 * A pending message of mine says 送信中, or 送信できませんでした with a 再送 button.
 */
export function MessageBubble({
  message,
  localSrc,
  pending,
  error,
  onRetry,
}: {
  message: Pick<MessageView, 'body' | 'mine' | 'createdAt'> & {
    image?: MessageImage | null;
    sharedPost?: SharedPost | null;
  };
  /** The photo of a pending photo message, still on this device. */
  localSrc?: string;
  pending?: PendingState;
  error?: string | null;
  onRetry?: () => void;
}) {
  return (
    <li className={`flex flex-col ${message.mine ? 'items-end' : 'items-start'}`}>
      {message.sharedPost ? (
        <SharedPostCard post={message.sharedPost} />
      ) : message.image || localSrc ? (
        <ImageBubble image={message.image ?? null} localSrc={localSrc} />
      ) : (
        <p
          className={`max-w-[75%] whitespace-pre-wrap break-words rounded-3xl px-4 py-2 text-[length:var(--font-size-md)] ${
            message.mine ? 'bg-indigo text-white' : 'bg-highlight text-text'
          }`}
        >
          {message.body}
        </p>
      )}
      {pending === 'sending' ? (
        <span className="px-2 text-[length:var(--font-size-xs)] text-text-secondary">送信中</span>
      ) : null}
      {pending === 'failed' ? (
        <span className="flex flex-wrap items-center justify-end gap-2 px-2 text-[length:var(--font-size-xs)] text-danger">
          <span role="alert">送信できませんでした</span>
          {error ? <span>{error}</span> : null}
          <button
            type="button"
            onClick={onRetry}
            className="min-h-[var(--tap-min)] min-w-[var(--tap-min)] rounded-lg px-2 font-bold text-indigo"
          >
            再送
          </button>
        </span>
      ) : null}
    </li>
  );
}
