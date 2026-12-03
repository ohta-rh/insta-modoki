import type { MediaView, UserSummary } from '../../post';

/** What the /reels screen gets for one reel (docs/architecture/conventions.md "画面に返す形"). */
export type ReelView = {
  id: string;
  author: UserSummary;
  caption: string;
  video: {
    /** The public URL of the stored MP4 (never a storage key). */
    src: string;
    durationMs: number;
    width: number;
    height: number;
    poster: MediaView;
  };
  /** ISO 8601, UTC. */
  createdAt: string;
};
