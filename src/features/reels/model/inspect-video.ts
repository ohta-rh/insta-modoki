import {
  MAX_VIDEO_BYTES,
  MAX_VIDEO_MS,
  VIDEO_NOT_MP4,
  VIDEO_TOO_LARGE,
  VIDEO_TOO_LONG,
  VIDEO_UNREADABLE,
} from './limits';

export type PickCheck = { ok: true } | { ok: false; message: string };

/** `video.duration` (seconds) as the whole milliseconds the server compares against. */
export const secondsToMs = (seconds: number): number => Math.round(seconds * 1000);

/** What can be known about a picked file without reading it: MP4 only, not empty, at most 50MB. */
export function checkPickedFile(file: { name: string; type: string; size: number }): PickCheck {
  const isMp4 =
    file.type === 'video/mp4' || (file.type === '' && file.name.toLowerCase().endsWith('.mp4'));
  if (!isMp4 || file.size < 1) return { ok: false, message: VIDEO_NOT_MP4 };
  if (file.size > MAX_VIDEO_BYTES) return { ok: false, message: VIDEO_TOO_LARGE };
  return { ok: true };
}

/** The length the browser read: at most 60 s, and a real positive number. */
export function checkDuration(durationMs: number): PickCheck {
  if (!Number.isFinite(durationMs) || durationMs < 1) {
    return { ok: false, message: VIDEO_UNREADABLE };
  }
  if (durationMs > MAX_VIDEO_MS) return { ok: false, message: VIDEO_TOO_LONG };
  return { ok: true };
}
