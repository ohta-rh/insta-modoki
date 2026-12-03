'use client';

import { useContext, useEffect, useRef } from 'react';
import { DirectLiveContext } from './DirectLiveProvider';

/**
 * Calls `onChange` whenever the DM stream says something may have changed (an event, a
 * (re)connection, the tab becoming visible). Does nothing outside a `DirectLiveProvider`.
 */
export function useDirectLive(onChange: () => void): void {
  const subscribe = useContext(DirectLiveContext);
  const latest = useRef(onChange);
  useEffect(() => {
    latest.current = onChange;
  });
  useEffect(() => subscribe?.(() => latest.current()), [subscribe]);
}
