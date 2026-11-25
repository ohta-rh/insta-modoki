'use client';

import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { sendMessageFormAction } from '../api/actions';
import { draftState, enterSends } from '../model/composer';

export const COUNTER_ID = 'message-counter';

/**
 * The message box. It is a real form: before the page's scripts load, 送信 posts it to a Server
 * Action; once they load, `onSubmit` takes over and hands the text to `onSend` (the optimistic
 * bubble). Enter sends, Shift+Enter breaks the line, and Enter while an IME is converting does
 * neither. A new `clientRequestId` is made for every message that is handed over.
 */
export function MessageComposer({
  conversationId,
  initialRequestId,
  onSend,
}: {
  conversationId: string;
  initialRequestId: string;
  onSend: (body: string, clientRequestId: string) => void;
}) {
  const [draft, setDraft] = useState('');
  const [requestId, setRequestId] = useState(initialRequestId);
  const [ready, setReady] = useState(false);
  const composing = useRef(false);
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => setReady(true), []);
  const state = draftState(draft);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (state.empty || state.tooLong) return;
    onSend(draft.trim(), requestId);
    setDraft('');
    setRequestId(crypto.randomUUID());
  }

  function keyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (
      enterSends({
        key: event.key,
        shiftKey: event.shiftKey,
        isComposing: event.nativeEvent.isComposing,
        keyCode: event.keyCode,
        composing: composing.current,
      })
    ) {
      event.preventDefault();
      formRef.current?.requestSubmit();
    }
  }

  return (
    <form
      ref={formRef}
      action={sendMessageFormAction}
      onSubmit={submit}
      className="sticky bottom-[calc(var(--bottom-nav-height)+env(safe-area-inset-bottom))] z-30 border-t border-border bg-bg px-3 py-2 nav:bottom-0"
    >
      <input type="hidden" name="conversationId" value={conversationId} />
      <input type="hidden" name="clientRequestId" value={requestId} />
      <div className="flex items-end gap-2">
        <textarea
          name="body"
          aria-label="メッセージ"
          aria-describedby={state.tooLong ? COUNTER_ID : undefined}
          aria-invalid={state.tooLong || undefined}
          required
          rows={1}
          autoComplete="off"
          placeholder="メッセージを入力…"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={keyDown}
          onCompositionStart={() => (composing.current = true)}
          onCompositionEnd={() => (composing.current = false)}
          className="max-h-40 min-h-11 min-w-0 flex-1 resize-none rounded-3xl border border-border bg-bg px-4 py-2.5 text-[length:var(--font-size-md)] text-text"
        />
        <button
          type="submit"
          disabled={ready && (state.empty || state.tooLong)}
          className="min-h-[var(--tap-min)] min-w-[var(--tap-min)] rounded-lg px-3 text-[length:var(--font-size-sm)] font-semibold text-indigo disabled:opacity-40"
        >
          送信
        </button>
      </div>
      {state.message ? (
        <p id={COUNTER_ID} className="mt-1 text-[length:var(--font-size-xs)] text-danger">
          {state.message}
        </p>
      ) : null}
    </form>
  );
}
