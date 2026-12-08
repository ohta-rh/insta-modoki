'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { charLength } from '../../../shared/text';
import { replyToStoryAction } from '../api/actions';
import { BODY_MESSAGE, MAX_BODY } from '../model/schema';

/**
 * The reply box of the story viewer: one line, 送信, and the result under it. A reply goes into the
 * DM with the story's author. `onFocusChange(true)` is told while the field has the focus or its
 * message is on its way (the viewer holds its clock then). The same `clientRequestId` is kept
 * until a reply is accepted, so a resend after a failure cannot make two messages.
 */
export function StoryReplyForm({
  storyId,
  onFocusChange,
}: {
  storyId: string;
  onFocusChange: (focused: boolean) => void;
}) {
  const [body, setBody] = useState('');
  const [focused, setFocused] = useState(false);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [requestId, setRequestId] = useState(() => crypto.randomUUID());
  const input = useRef<HTMLInputElement>(null);
  const notify = useRef(onFocusChange);
  useEffect(() => {
    notify.current = onFocusChange;
  });
  useEffect(() => {
    notify.current(focused || busy);
  }, [focused, busy]);
  // Gone (another story, or the viewer closed): the viewer's clock must not stay held.
  useEffect(() => () => notify.current(false), []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = body.trim();
    if (text === '' || busy) return;
    setSent(false);
    if (charLength(text) > MAX_BODY) {
      setError(BODY_MESSAGE);
      return;
    }
    setError(null);
    setBusy(true);
    // A disabled field gives up the focus without a blur event: say so, then take it back.
    setFocused(false);
    try {
      const result = await replyToStoryAction({ storyId, body: text, clientRequestId: requestId });
      if (result.ok) {
        setBody('');
        setSent(true);
        setRequestId(crypto.randomUUID());
      } else {
        setError(result.error.message);
      }
    } catch {
      setError('送信できませんでした');
    } finally {
      setBusy(false);
      // Enabled again in the next render; the field gets the focus back so a keyboard user keeps their place.
      requestAnimationFrame(() => input.current?.focus({ preventScroll: true }));
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-1">
      <div className="flex items-center gap-2">
        <input
          ref={input}
          type="text"
          aria-label="ストーリーに返信"
          aria-invalid={error !== null || undefined}
          autoComplete="off"
          placeholder="ストーリーに返信…"
          disabled={busy}
          value={body}
          onChange={(e) => {
            setBody(e.target.value);
            setSent(false);
          }}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          className="min-h-[var(--tap-min)] min-w-0 flex-1 rounded-full border border-white/70 bg-black/60 px-4 text-[length:var(--font-size-md)] text-white placeholder:text-white/80"
        />
        <button
          type="submit"
          disabled={busy || body.trim() === ''}
          className="min-h-[var(--tap-min)] min-w-[var(--tap-min)] rounded-lg bg-black/60 px-3 text-[length:var(--font-size-sm)] font-bold text-white disabled:opacity-60"
        >
          送信
        </button>
      </div>
      {error ? (
        <p role="alert" className="break-words px-2 text-[length:var(--font-size-sm)] text-white">
          {error}
        </p>
      ) : null}
      <p role="status" className="px-2 text-[length:var(--font-size-sm)] text-white">
        {sent ? '送信しました' : ''}
      </p>
    </form>
  );
}
