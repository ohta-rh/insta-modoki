'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { listMessagesAction, sendMessageAction } from '../api/actions';
import type { MessageView, Page } from '../model/schema';
import { MessageBubble, type PendingState } from './MessageBubble';
import { MessageComposer } from './MessageComposer';

type Pending = {
  clientRequestId: string;
  body: string;
  state: PendingState;
  error: string | null;
};

const nearBottom = () =>
  window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 160;

/**
 * The open conversation: older messages on top (「前のメッセージを読み込む」 adds 30 at a time),
 * my sent ones as pending bubbles until the server answers, and the composer. `initial` is the
 * newest page (newest first, as `listMessages` returns it); the view lists oldest first.
 */
export function ConversationView({
  conversationId,
  initial,
  initialRequestId,
}: {
  conversationId: string;
  initial: Page<MessageView>;
  initialRequestId: string;
}) {
  const [messages, setMessages] = useState<MessageView[]>(() => [...initial.items].reverse());
  const [cursor, setCursor] = useState(initial.nextCursor);
  const [pending, setPending] = useState<Pending[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const bottom = useRef<HTMLDivElement>(null);
  const stick = useRef(true);

  // Open at the newest message; afterwards follow new bubbles only while at the bottom (or after
  // my own send).
  useLayoutEffect(() => {
    if (stick.current) bottom.current?.scrollIntoView({ block: 'end' });
  }, [messages, pending]);
  useEffect(() => {
    stick.current = true;
  }, []);

  async function loadOlder() {
    if (!cursor || loading) return;
    setLoading(true);
    setLoadError(null);
    stick.current = false;
    try {
      const result = await listMessagesAction({ conversationId, cursor });
      if (result.ok) {
        setMessages((prev) => [
          ...[...result.data.items].reverse().filter((m) => !prev.some((p) => p.id === m.id)),
          ...prev,
        ]);
        setCursor(result.data.nextCursor);
      } else {
        setLoadError(result.error.message);
      }
    } catch {
      setLoadError('読み込めませんでした');
    } finally {
      setLoading(false);
    }
  }

  const deliver = useCallback(
    async (body: string, clientRequestId: string) => {
      stick.current = true;
      setPending((prev) => [
        ...prev.filter((p) => p.clientRequestId !== clientRequestId),
        { clientRequestId, body, state: 'sending', error: null },
      ]);
      const fail = (error: string | null) =>
        setPending((prev) =>
          prev.map((p) =>
            p.clientRequestId === clientRequestId ? { ...p, state: 'failed', error } : p,
          ),
        );
      try {
        const result = await sendMessageAction({ conversationId, body, clientRequestId });
        if (!result.ok) {
          // A rate limit or a rejected body says why; anything else just says it failed.
          const known = result.error.code === 'RATE_LIMITED' || result.error.code === 'VALIDATION';
          fail(known ? result.error.message : null);
          return;
        }
        const sent = result.data;
        stick.current = nearBottom();
        setMessages((prev) => (prev.some((m) => m.id === sent.id) ? prev : [...prev, sent]));
        setPending((prev) => prev.filter((p) => p.clientRequestId !== clientRequestId));
      } catch {
        fail(null);
      }
    },
    [conversationId],
  );

  return (
    <div className="flex min-h-[calc(100dvh-var(--mobile-top-bar-height)-var(--bottom-nav-height))] flex-col nav:min-h-screen">
      <div className="flex-1 px-4 py-3">
        {cursor ? (
          <button
            type="button"
            onClick={loadOlder}
            disabled={loading}
            className="mx-auto mb-3 block min-h-[var(--tap-min)] rounded-lg px-4 text-[length:var(--font-size-sm)] font-semibold text-indigo"
          >
            前のメッセージを読み込む
          </button>
        ) : null}
        {loadError ? (
          <p
            role="alert"
            className="mb-2 text-center text-[length:var(--font-size-sm)] text-danger"
          >
            {loadError}
          </p>
        ) : null}
        {messages.length === 0 && pending.length === 0 ? (
          <p className="py-10 text-center text-[length:var(--font-size-sm)] text-text-secondary">
            メッセージはまだありません
          </p>
        ) : null}
        <div role="log" aria-live="polite" aria-label="メッセージの一覧">
          <ol className="flex flex-col gap-2">
            {messages.map((m) => (
              <MessageBubble key={m.id} message={m} />
            ))}
            {pending.map((p) => (
              <MessageBubble
                key={p.clientRequestId}
                message={{ body: p.body, mine: true, createdAt: '' }}
                pending={p.state}
                error={p.error}
                onRetry={() => deliver(p.body, p.clientRequestId)}
              />
            ))}
          </ol>
        </div>
        <div ref={bottom} />
      </div>
      <MessageComposer
        conversationId={conversationId}
        initialRequestId={initialRequestId}
        onSend={deliver}
      />
    </div>
  );
}
