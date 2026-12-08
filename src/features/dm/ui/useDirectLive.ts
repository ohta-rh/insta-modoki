'use client';

import { useContext, useEffect, useRef } from 'react';
import { DirectLiveContext, type DmListener } from './DirectLiveProvider';

/**
 * Calls `onChange` whenever the DM stream says something may have changed (an event, a
 * (re)connection, the tab becoming visible); the event is null unless a `dm` event came. Does nothing outside a `DirectLiveProvider`.
 */
export function useDirectLive(onChange: DmListener): void {
  const subscribe = useContext(DirectLiveContext);
  const latest = useRef(onChange);
  useEffect(() => {
    latest.current = onChange;
  });
  useEffect(() => subscribe?.((event) => latest.current(event)), [subscribe]);
}
