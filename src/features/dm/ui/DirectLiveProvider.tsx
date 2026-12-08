'use client';

import { createContext, useEffect, useMemo, useRef, type ReactNode } from 'react';
import { reconnectDelay } from '../../notification';
import { parseDmEvent, type DmEvent } from '../model/live';

/** A listener gets the `dm` event that came, or null for a (re)connection or the tab becoming visible. */
export type DmListener = (event: DmEvent | null) => void;
type Subscribe = (listener: DmListener) => () => void;

export const DirectLiveContext = createContext<Subscribe | null>(null);

/**
 * Holds the one `EventSource` to `/api/direct/stream` (ADR-0050) of a DM screen and tells every
 * subscriber to catch up when a `dm` event comes, when the stream (re)opens, and when the tab
 * becomes visible again. The browser re-opens a stream the server ended; when it gives up (a 401,
 * say) this makes a new one after `reconnectDelay`.
 */
export function DirectLiveProvider({ children }: { children: ReactNode }) {
  const listeners = useRef(new Set<DmListener>());
  const subscribe = useMemo<Subscribe>(
    () => (listener) => {
      listeners.current.add(listener);
      return () => {
        listeners.current.delete(listener);
      };
    },
    [],
  );

  useEffect(() => {
    const notify = (event: DmEvent | null = null) => listeners.current.forEach((l) => l(event));
    let source: EventSource;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let attempt = 0;
    const connect = () => {
      source = new EventSource('/api/direct/stream');
      source.onopen = () => {
        attempt = 0;
        notify();
      };
      source.addEventListener('dm', (e) => {
        const event = parseDmEvent((e as MessageEvent<string>).data);
        if (event) {
          attempt = 0;
          notify(event);
        }
      });
      source.onerror = () => {
        if (source.readyState === 2) {
          source.close();
          timer = setTimeout(connect, reconnectDelay(attempt++));
        }
      };
    };
    const onVisible = () => {
      if (document.visibilityState === 'visible') notify();
    };
    connect();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      clearTimeout(timer);
      source.close();
    };
  }, []);

  return <DirectLiveContext.Provider value={subscribe}>{children}</DirectLiveContext.Provider>;
}
