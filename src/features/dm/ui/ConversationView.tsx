'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  processImage,
  UPLOAD_FAILED_MESSAGE,
  uploadImages,
  type UploadedImage,
} from '../../media-upload';
import {
  getConversationAction,
  listMessagesAction,
  listNewMessagesAction,
  markConversationReadAction,
  requestMessageImageUploadAction,
  sendMessageAction,
} from '../api/actions';
import type { MessageView, Page } from '../model/schema';
import { MessageBubble, type PendingState } from './MessageBubble';
import { MessageComposer } from './MessageComposer';
import { useDirectLive } from './useDirectLive';
import { useMarkRead } from './useMarkRead';

type Pending = {
  clientRequestId: string;
  body: string;
  state: PendingState;
  error: string | null;
  /** The photo still on this device (a `blob:` URL), for a pending photo message. */
  localSrc?: string;
};

/** What a photo message keeps between a failed send and its retry: the file, and the upload once done. */
type PhotoDraft = { file: File; localSrc: string; uploaded: UploadedImage | null };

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
  initialPeerReadAt,
}: {
  conversationId: string;
  initial: Page<MessageView>;
  initialRequestId: string;
  /** When the peer last read this conversation (ISO), or null. */
  initialPeerReadAt: string | null;
}) {
  const [messages, setMessages] = useState<MessageView[]>(() => [...initial.items].reverse());
  const [cursor, setCursor] = useState(initial.nextCursor);
  const [pending, setPending] = useState<Pending[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const bottom = useRef<HTMLDivElement>(null);
  const stick = useRef(true);
  const latestId = useRef<string | undefined>(messages[messages.length - 1]?.id);
  const syncing = useRef(false);
  const again = useRef(false);
  const [peerReadAt, setPeerReadAt] = useState(initialPeerReadAt);
  const lastPeerReadEvent = useRef<number | null | undefined>(undefined);
  const photoDrafts = useRef(new Map<string, PhotoDraft>());

  // Open at the newest message; afterwards follow new bubbles only while at the bottom (or after
  // my own send).
  useLayoutEffect(() => {
    if (stick.current) bottom.current?.scrollIntoView({ block: 'end' });
  }, [messages, pending]);
  useEffect(() => {
    stick.current = true;
  }, []);
  useEffect(() => {
    latestId.current = messages[messages.length - 1]?.id;
  }, [messages]);

  // Catch up on what arrived while the stream was down or just signalled: up to 5 pulls of
  // `listNewMessages` after the newest confirmed message, merged by id (my own sent bubble is the
  // same id, so it stays one). An empty conversation has no anchor: its first page is read.
  const catchUp = useCallback(async () => {
    if (syncing.current) {
      again.current = true;
      return;
    }
    syncing.current = true;
    const merge = (items: MessageView[]) => {
      if (items.length === 0) return;
      stick.current = nearBottom();
      setMessages((prev) => [...prev, ...items.filter((m) => !prev.some((p) => p.id === m.id))]);
    };
    try {
      do {
        again.current = false;
        let afterId = latestId.current;
        if (!afterId) {
          const first = await listMessagesAction({ conversationId });
          if (first.ok) merge([...first.data.items].reverse());
          continue;
        }
        for (let i = 0; i < 5; i += 1) {
          const result = await listNewMessagesAction({ conversationId, afterId });
          if (!result.ok) break;
          merge(result.data.items);
          const last = result.data.items[result.data.items.length - 1];
          if (!last || !result.data.hasMore) break;
          afterId = last.id;
        }
      } while (again.current);
    } catch {
      // The next event or reconnection tries again.
    } finally {
      syncing.current = false;
    }
  }, [conversationId]);

  // The peer's read time only moves forward; the screen takes the later of what it has and what it reads.
  const refreshRead = useCallback(async () => {
    try {
      const result = await getConversationAction({ conversationId });
      if (!result.ok) return;
      const next = result.data.peerLastReadAt;
      setPeerReadAt((prev) => (prev !== null && (next === null || prev >= next) ? prev : next));
    } catch {
      // The next event or reconnection tries again.
    }
  }, [conversationId]);
  useDirectLive((event) => {
    void catchUp();
    // A peer's read is in the event as a time; read the conversation again when it moved (and on
    // every reconnection, which may have missed one).
    if (event === null || event.peerReadAt !== lastPeerReadEvent.current) {
      if (event) lastPeerReadEvent.current = event.peerReadAt;
      void refreshRead();
    }
  });

  // The conversation is read while it is open and the tab is visible (and when the peer writes).
  useMarkRead(
    () => void markConversationReadAction({ conversationId }).catch(() => undefined),
    messages.filter((m) => !m.mine).length,
  );
  // 「既読」 sits under my newest message once the peer has read up to it, and only there.
  const lastMine = [...messages].reverse().find((m) => m.mine);
  const readId =
    lastMine && peerReadAt !== null && Date.parse(lastMine.createdAt) <= Date.parse(peerReadAt)
      ? lastMine.id
      : null;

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

  // A photo: upload its 4 files to the private bucket once, then send the message. A failed send
  // is retried with the same upload, key and `clientRequestId`; a failed upload starts over.
  const deliverPhoto = useCallback(
    async (file: File, clientRequestId: string) => {
      stick.current = true;
      const draft = photoDrafts.current.get(clientRequestId) ?? {
        file,
        localSrc: URL.createObjectURL(file),
        uploaded: null,
      };
      photoDrafts.current.set(clientRequestId, draft);
      setPending((prev) => [
        ...prev.filter((p) => p.clientRequestId !== clientRequestId),
        { clientRequestId, body: '', state: 'sending', error: null, localSrc: draft.localSrc },
      ]);
      const fail = (error: string | null) =>
        setPending((prev) =>
          prev.map((p) =>
            p.clientRequestId === clientRequestId ? { ...p, state: 'failed', error } : p,
          ),
        );
      try {
        if (!draft.uploaded) {
          try {
            [draft.uploaded] = await uploadImages(
              [draft.file],
              {},
              {
                process: (f, options) => processImage(f, options),
                requestUrls: (input) => requestMessageImageUploadAction(conversationId, input),
                fetch: (...args) => fetch(...args),
              },
            );
          } catch (error) {
            fail(error instanceof Error ? error.message : UPLOAD_FAILED_MESSAGE);
            return;
          }
        }
        const { key, width, height, thumbhash } = draft.uploaded!;
        const result = await sendMessageAction({
          conversationId,
          kind: 'image',
          mediaKey: key,
          width,
          height,
          thumbhash,
          clientRequestId,
        });
        if (!result.ok) {
          const known = result.error.code === 'RATE_LIMITED' || result.error.code === 'VALIDATION';
          // A refused key means the upload is no good: the retry uploads again.
          if (result.error.code === 'VALIDATION') draft.uploaded = null;
          fail(known ? result.error.message : null);
          return;
        }
        const sent = result.data;
        stick.current = nearBottom();
        setMessages((prev) => (prev.some((m) => m.id === sent.id) ? prev : [...prev, sent]));
        setPending((prev) => prev.filter((p) => p.clientRequestId !== clientRequestId));
        URL.revokeObjectURL(draft.localSrc);
        photoDrafts.current.delete(clientRequestId);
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
              <MessageBubble key={m.id} message={m} read={m.id === readId} />
            ))}
            {pending.map((p) => (
              <MessageBubble
                key={p.clientRequestId}
                message={{ body: p.body, mine: true, createdAt: '' }}
                localSrc={p.localSrc}
                pending={p.state}
                error={p.error}
                onRetry={() => {
                  const draft = photoDrafts.current.get(p.clientRequestId);
                  if (draft) void deliverPhoto(draft.file, p.clientRequestId);
                  else void deliver(p.body, p.clientRequestId);
                }}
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
        onSendPhoto={deliverPhoto}
      />
    </div>
  );
}
