'use client';

import { useEffect, useRef } from 'react';

/** At most one `mark` a second (the follow-up of a burst waits for the end of the second). */
export const MARK_READ_THROTTLE_MS = 1000;

type MarkDocument = Pick<Document, 'visibilityState' | 'addEventListener' | 'removeEventListener'>;

/**
 * Asks `mark` to run when the conversation is on screen: `request()` does nothing while the tab is
 * hidden, calls `mark` at once when the last call was over a second ago, and otherwise once at
 * the end of the second. The tab becoming visible is a request of its own. Pure of React, so the
 * rules are testable without a browser.
 */
export function createMarkReader(options: {
  doc: MarkDocument;
  mark: () => void;
  throttleMs?: number;
}) {
  const { doc, mark, throttleMs = MARK_READ_THROTTLE_MS } = options;
  let last = -Infinity;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const visible = () => doc.visibilityState === 'visible';
  const fire = () => {
    timer = undefined;
    if (!visible()) return;
    last = Date.now();
    mark();
  };
  const request = () => {
    if (!visible() || timer !== undefined) return;
    const wait = last + throttleMs - Date.now();
    if (wait <= 0) fire();
    else timer = setTimeout(fire, wait);
  };
  doc.addEventListener('visibilitychange', request);
  return {
    request,
    stop: () => {
      clearTimeout(timer);
      timer = undefined;
      doc.removeEventListener('visibilitychange', request);
    },
  };
}

/**
 * Marks the open conversation read: when it opens, when the peer's message count grows, and when
 * the tab becomes visible again (never while it is hidden). `mark` is the Server Action call.
 */
export function useMarkRead(mark: () => void, peerMessageCount: number): void {
  const latest = useRef(mark);
  const reader = useRef<ReturnType<typeof createMarkReader> | null>(null);
  const seen = useRef<number | null>(null);
  useEffect(() => {
    latest.current = mark;
  });
  useEffect(() => {
    const created = createMarkReader({ doc: document, mark: () => latest.current() });
    reader.current = created;
    created.request();
    return () => {
      created.stop();
      reader.current = null;
    };
  }, []);
  useEffect(() => {
    // The first run is the opening, which the effect above already requested.
    if (seen.current !== null && peerMessageCount > seen.current) reader.current?.request();
    seen.current = peerMessageCount;
  }, [peerMessageCount]);
}
