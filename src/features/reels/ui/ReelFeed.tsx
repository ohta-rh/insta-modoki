'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { listReelsAction } from '../api/actions';
import { reelKeyAction, type KeyTarget } from '../model/keys';
import type { ReelView } from '../model/reel-view';
import { ReelPlayer } from './ReelPlayer';

/** The next page is read when this many reels or fewer are left after the one on screen. */
const PRELOAD_AHEAD = 1;
const VISIBLE_RATIO = 0.6;

function targetKind(target: EventTarget | null): KeyTarget {
  if (!(target instanceof HTMLElement)) return 'body';
  if (target.isContentEditable) return 'editable';
  const tag = target.tagName.toLowerCase();
  if (tag === 'input' || tag === 'textarea' || tag === 'select') return tag;
  if (tag === 'button') return 'button';
  if (tag === 'a') return 'link';
  return 'body';
}

/**
 * The /reels screen: one reel per screen height, snapping as you scroll. The reel that is mostly
 * on screen plays (muted at first) and the others pause; near the end of the loaded reels the
 * next page is read. Keys: ↓ / J next, ↑ / K previous, Space play and pause, M sound.
 */
export function ReelFeed({
  initialItems,
  initialCursor,
}: {
  initialItems: ReelView[];
  initialCursor: string | null;
}) {
  const [items, setItems] = useState(initialItems);
  const [cursor, setCursor] = useState(initialCursor);
  const [active, setActive] = useState(0);
  const [muted, setMuted] = useState(true);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const loading = useRef(false);
  const videos = useRef(new Map<string, HTMLVideoElement>());
  const scroller = useRef<HTMLDivElement>(null);
  const activeRef = useRef(0);
  activeRef.current = active;
  const itemsRef = useRef(items);
  itemsRef.current = items;
  const reducedRef = useRef(false);
  reducedRef.current = reducedMotion;

  const register = useCallback((id: string, video: HTMLVideoElement | null) => {
    if (video) videos.current.set(id, video);
    else videos.current.delete(id);
  }, []);

  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReducedMotion(query.matches);
    sync();
    query.addEventListener('change', sync);
    return () => query.removeEventListener('change', sync);
  }, []);

  // The reel that is at least 60% on screen is the active one.
  useEffect(() => {
    const root = scroller.current;
    if (!root) return;
    const seen = new Set<number>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const index = Number((entry.target as HTMLElement).dataset.index);
          if (entry.intersectionRatio >= VISIBLE_RATIO) seen.add(index);
          else seen.delete(index);
        }
        if (seen.size > 0) setActive(Math.min(...seen));
      },
      { root, threshold: [VISIBLE_RATIO] },
    );
    root.querySelectorAll('[data-index]').forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [items.length]);

  const loadMore = useCallback(async () => {
    if (loading.current || cursor === null) return;
    loading.current = true;
    setError(null);
    const result = await listReelsAction({ cursor });
    loading.current = false;
    if (!result.ok) {
      setError(result.error.message);
      return;
    }
    setItems((current) => {
      const known = new Set(current.map((r) => r.id));
      return [...current, ...result.page.items.filter((r) => !known.has(r.id))];
    });
    setCursor(result.page.nextCursor);
  }, [cursor]);

  useEffect(() => {
    if (active >= items.length - 1 - PRELOAD_AHEAD) void loadMore();
  }, [active, items.length, loadMore]);

  const goTo = useCallback((index: number) => {
    const list = itemsRef.current;
    const clamped = Math.max(0, Math.min(list.length - 1, index));
    const el = scroller.current?.querySelector(`[data-index="${clamped}"]`);
    el?.scrollIntoView({ behavior: reducedRef.current ? 'auto' : 'smooth', block: 'start' });
  }, []);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const action = reelKeyAction({
        key: event.key,
        ctrlKey: event.ctrlKey,
        metaKey: event.metaKey,
        altKey: event.altKey,
        target: targetKind(event.target),
      });
      if (action === null) return;
      event.preventDefault();
      if (action === 'next') goTo(activeRef.current + 1);
      else if (action === 'prev') goTo(activeRef.current - 1);
      else if (action === 'toggle-mute') setMuted((m) => !m);
      else {
        const id = itemsRef.current[activeRef.current]?.id;
        const video = id ? videos.current.get(id) : undefined;
        if (video) {
          if (video.paused) void video.play().catch(() => {});
          else video.pause();
        }
      }
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [goTo]);

  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center gap-4 p-8 text-center">
        <h1 className="text-[length:var(--font-size-xl)] font-bold">リール</h1>
        <p className="text-text-secondary">まだリールがありません</p>
        <a
          href="/reels/create"
          className="flex min-h-[var(--tap-min)] items-center rounded-lg bg-indigo px-6 font-bold text-white"
        >
          リールを投稿
        </a>
      </div>
    );
  }

  return (
    <div className="relative h-[calc(100dvh-var(--mobile-top-bar-height)-var(--bottom-nav-height)-env(safe-area-inset-bottom))] nav:h-dvh">
      <h1 className="sr-only">リール</h1>
      <div className="absolute top-3 right-3 z-10 flex gap-2">
        <button
          type="button"
          aria-pressed={!muted}
          aria-label="音声"
          onClick={() => setMuted((m) => !m)}
          className="flex size-11 items-center justify-center rounded-full bg-black/60 text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            focusable="false"
          >
            <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" />
            {muted ? (
              <path d="m16 9.5 5 5m0-5-5 5" />
            ) : (
              <path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11" />
            )}
          </svg>
        </button>
        <a
          href="/reels/create"
          className="flex min-h-11 items-center rounded-full bg-black/60 px-4 text-[length:var(--font-size-sm)] font-bold text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          リールを投稿
        </a>
      </div>
      <div
        ref={scroller}
        className="h-full snap-y snap-mandatory overflow-y-auto overscroll-contain"
      >
        {items.map((reel, index) => (
          <div key={reel.id} data-index={index} className="h-full w-full snap-start">
            <ReelPlayer
              reel={reel}
              active={index === active}
              muted={muted}
              reducedMotion={reducedMotion}
              register={register}
            />
          </div>
        ))}
      </div>
      {error !== null && (
        <p
          role="alert"
          className="absolute inset-x-0 bottom-20 z-10 mx-4 rounded-lg bg-black/80 p-3 text-center text-white"
        >
          {error}
        </p>
      )}
    </div>
  );
}
