import { checkDuration, secondsToMs, type PickCheck } from '../model/inspect-video';
import { VIDEO_UNREADABLE } from '../model/limits';

/** A video element holding `url`, with its metadata (length, pixels) and first frame loaded. */
function open(url: string): Promise<HTMLVideoElement> {
  return new Promise((resolve, reject) => {
    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.preload = 'auto';
    const done = (ok: boolean) => {
      video.removeEventListener('loadeddata', onLoaded);
      video.removeEventListener('error', onError);
      if (ok) resolve(video);
      else reject(new Error(VIDEO_UNREADABLE));
    };
    const onLoaded = () => done(true);
    const onError = () => done(false);
    video.addEventListener('loadeddata', onLoaded);
    video.addEventListener('error', onError);
    video.src = url;
  });
}

export type VideoInfo = { check: PickCheck; durationMs: number };

/** The length the browser reads from the picked file's `blob:` URL, checked against 60 s. */
export async function readVideoInfo(url: string): Promise<VideoInfo> {
  try {
    const video = await open(url);
    const durationMs = secondsToMs(video.duration);
    return { check: checkDuration(durationMs), durationMs };
  } catch {
    return { check: { ok: false, message: VIDEO_UNREADABLE }, durationMs: 0 };
  }
}

const POSTER_MAX_EDGE = 1280;

/** The first frame of the video as a PNG file (the poster), at most 1280 px on the long edge. */
export async function captureFirstFrame(url: string): Promise<File> {
  const video = await open(url);
  const scale = Math.min(1, POSTER_MAX_EDGE / Math.max(video.videoWidth, video.videoHeight));
  const width = Math.max(1, Math.round(video.videoWidth * scale));
  const height = Math.max(1, Math.round(video.videoHeight * scale));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error(VIDEO_UNREADABLE);
  context.drawImage(video, 0, 0, width, height);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error(VIDEO_UNREADABLE);
  return new File([blob], 'poster.png', { type: 'image/png' });
}
