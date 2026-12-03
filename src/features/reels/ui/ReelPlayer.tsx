'use client';

import { useEffect, useRef, useState } from 'react';
import type { ReelView } from '../model/reel-view';

const ROUND_BUTTON =
  'flex size-11 items-center justify-center rounded-full bg-black/60 text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white';

/** A video's accessible name: its description, or "<display name> の動画" when it has none. */
export const reelName = (reel: ReelView): string =>
  reel.video.poster.altText.trim() !== ''
    ? reel.video.poster.altText
    : `${reel.author.displayName} の動画`;

type Props = {
  reel: ReelView;
  /** The one reel on screen: it plays (unless motion is reduced), the others pause. */
  active: boolean;
  muted: boolean;
  reducedMotion: boolean;
  register: (id: string, video: HTMLVideoElement | null) => void;
};

/** One full-height reel: the video, its play button, and the author and caption over it. */
export function ReelPlayer({ reel, active, muted, reducedMotion, register }: Props) {
  const ref = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const video = ref.current;
    register(reel.id, video);
    return () => register(reel.id, null);
  }, [reel.id, register]);

  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    video.muted = muted;
  }, [muted]);

  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    if (active && !reducedMotion) {
      // A refusal to autoplay is not an error: the play button is there.
      void video.play().catch(() => {});
    } else {
      video.pause();
    }
  }, [active, reducedMotion]);

  const label = playing ? '一時停止' : '再生';
  const toggle = () => {
    const video = ref.current;
    if (!video) return;
    if (video.paused) void video.play().catch(() => {});
    else video.pause();
  };

  return (
    <article
      data-reel={reel.id}
      aria-label={reelName(reel)}
      className="relative h-full w-full overflow-hidden bg-black"
    >
      <video
        ref={ref}
        src={reel.video.src}
        poster={reel.video.poster.srcset.w640}
        aria-label={reelName(reel)}
        className="size-full object-contain"
        playsInline
        loop
        muted
        preload={active ? 'auto' : 'metadata'}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
      />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 bg-gradient-to-t from-black/70 to-transparent p-4 pt-12 text-white">
        <div className="pointer-events-auto flex min-w-0 flex-col gap-1">
          <a
            href={`/${encodeURIComponent(reel.author.username)}`}
            className="flex min-h-11 min-w-11 w-fit max-w-full items-center font-bold break-all text-white underline-offset-2 hover:underline"
          >
            {reel.author.displayName}
          </a>
          {reel.caption !== '' && (
            <p className="line-clamp-3 text-[length:var(--font-size-sm)] break-words [overflow-wrap:anywhere]">
              {/* Plain text: a hashtag link here would be a tap target under 44px. */}
              {reel.caption}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={toggle}
          aria-label={label}
          className={`pointer-events-auto shrink-0 ${ROUND_BUTTON}`}
        >
          {playing ? (
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="currentColor"
              aria-hidden="true"
              focusable="false"
            >
              <rect x="6" y="5" width="4" height="14" rx="1" />
              <rect x="14" y="5" width="4" height="14" rx="1" />
            </svg>
          ) : (
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="currentColor"
              aria-hidden="true"
              focusable="false"
            >
              <path d="M8 5.5v13l11-6.5z" />
            </svg>
          )}
        </button>
      </div>
    </article>
  );
}
