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
  read,
}: {
  message: Pick<MessageView, 'body' | 'mine' | 'createdAt'> & {
    kind?: MessageView['kind'];
    sender?: Pick<MessageView['sender'], 'displayName'>;
    image?: MessageImage | null;
    sharedPost?: SharedPost | null;
  };
  /** The photo of a pending photo message, still on this device. */
  localSrc?: string;
  pending?: PendingState;
  error?: string | null;
  onRetry?: () => void;
  /** Shows 「既読」 under the bubble: the peer has read up to this message. */
  read?: boolean;
}) {
  return (
    <li className={`flex flex-col ${message.mine ? 'items-end' : 'items-start'}`}>
      {message.sharedPost ? (
        <SharedPostCard post={message.sharedPost} />
      ) : message.image || localSrc ? (
        <ImageBubble image={message.image ?? null} localSrc={localSrc} />
      ) : message.kind === 'story_reply' ? (
        <div className={`flex max-w-[75%] flex-col ${message.mine ? 'items-end' : 'items-start'}`}>
          <p className="break-words px-2 pb-1 text-[length:var(--font-size-xs)] text-text-secondary">
            {message.mine
              ? 'ストーリーに返信しました'
              : `${message.sender?.displayName ?? ''} さんがストーリーに返信しました`}
          </p>
          <p
            className={`whitespace-pre-wrap break-words rounded-3xl px-4 py-2 text-[length:var(--font-size-md)] ${
              message.mine ? 'bg-indigo text-white' : 'bg-highlight text-text'
            }`}
          >
            {message.body}
          </p>
        </div>
      ) : (
        <p
          className={`max-w-[75%] whitespace-pre-wrap break-words rounded-3xl px-4 py-2 text-[length:var(--font-size-md)] ${
            message.mine ? 'bg-indigo text-white' : 'bg-highlight text-text'
          }`}
        >
          {message.body}
        </p>
      )}
      {read ? (
        <span className="px-2 text-[length:var(--font-size-xs)] text-text-secondary">既読</span>
      ) : null}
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
