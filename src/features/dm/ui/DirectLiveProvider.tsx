'use client';

import { createContext, useEffect, useMemo, useRef, type ReactNode } from 'react';
import { reconnectDelay } from '../../notification';
import { parseDmEvent } from '../model/live';

type Subscribe = (listener: () => void) => () => void;

export const DirectLiveContext = createContext<Subscribe | null>(null);

/**
 * Holds the one `EventSource` to `/api/direct/stream` (ADR-0050) of a DM screen and tells every
 * subscriber to catch up when a `dm` event comes, when the stream (re)opens, and when the tab
 * becomes visible again. The browser re-opens a stream the server ended; when it gives up (a 401,
 * say) this makes a new one after `reconnectDelay`.
 */
export function DirectLiveProvider({ children }: { children: ReactNode }) {
  const listeners = useRef(new Set<() => void>());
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
    const notify = () => listeners.current.forEach((l) => l());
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
        if (parseDmEvent((e as MessageEvent<string>).data)) {
          attempt = 0;
          notify();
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
