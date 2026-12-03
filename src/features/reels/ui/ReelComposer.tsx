'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { uploadImages, UploadError } from '../../media-upload';
import { useFilesPickedBeforeHydration } from '../../../shared/ui/files-picked-before-hydration';
import { createReelAction, requestReelVideoUploadAction } from '../api/actions';
import { checkPickedFile } from '../model/inspect-video';
import { MAX_ALT_TEXT, MAX_CAPTION, POST_FAILED } from '../model/limits';
import { captureFirstFrame, readVideoInfo } from './load-video';

const ERROR = 'text-[length:var(--font-size-sm)] text-danger';
const FIELD = 'min-h-[var(--tap-min)] rounded-lg border border-border px-3';
const LABEL = 'text-[length:var(--font-size-sm)] font-bold';
const ERROR_ID = 'reel-error';

type Picked = { file: File; durationMs: number; url: string };

/** 5000 -> "0:05". */
const clock = (ms: number): string => {
  const s = Math.round(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/**
 * The /reels/create screen: pick an MP4 of at most 60 s and 50MB (refused at once, with the
 * reason, before anything is sent), add a description and a caption, post. The first frame is
 * stored as the poster through the photo upload; the video is PUT as it is.
 */
export function ReelComposer() {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const requestId = useRef(crypto.randomUUID());
  const [picked, setPicked] = useState<Picked | null>(null);
  const [altText, setAltText] = useState('');
  const [caption, setCaption] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [reading, setReading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [posted, setPosted] = useState(false);

  const url = picked?.url ?? null;
  useEffect(() => {
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [url]);

  async function pick(list: FileList | null) {
    const file = list?.[0];
    if (input.current) input.current.value = ''; // picking the same file again must fire `change`
    if (!file) return;
    setReading(true);
    setError(null);
    setPicked(null);
    const check = checkPickedFile(file);
    if (!check.ok) {
      setError(check.message);
      setReading(false);
      return;
    }
    const blobUrl = URL.createObjectURL(file);
    const info = await readVideoInfo(blobUrl);
    if (!info.check.ok) {
      URL.revokeObjectURL(blobUrl);
      setError(info.check.message);
    } else {
      requestId.current = crypto.randomUUID();
      setPicked({ file, durationMs: info.durationMs, url: blobUrl });
    }
    setReading(false);
  }

  useFilesPickedBeforeHydration(input, (files) => void pick(files));

  async function post() {
    if (!picked) return;
    setBusy(true);
    setError(null);
    try {
      const poster = await captureFirstFrame(picked.url);
      const [image] = await uploadImages([poster]);
      if (!image) throw new Error(POST_FAILED);
      const slot = await requestReelVideoUploadAction({
        key: image.key,
        contentType: 'video/mp4',
        size: picked.file.size,
      });
      if (!slot.ok) throw new UploadError(slot.error.message);
      const put = await fetch(slot.putUrl, {
        method: 'PUT',
        headers: { 'Content-Type': 'video/mp4' },
        body: picked.file,
      });
      if (!put.ok) throw new Error(POST_FAILED);
      const created = await createReelAction({
        caption,
        video: {
          key: image.key,
          durationMs: picked.durationMs,
          altText,
          thumbhash: image.thumbhash,
        },
        clientRequestId: requestId.current,
      });
      if (!created.ok) throw new UploadError(created.error.message);
      setPosted(true);
      // Stay locked while the reels load.
      router.push('/reels');
    } catch (e) {
      setError(e instanceof UploadError ? e.message : POST_FAILED);
      setBusy(false);
    }
  }

  const canPost = picked !== null && !busy && !reading && !posted;
  const describedBy = error !== null ? ERROR_ID : undefined;

  return (
    <form
      className="mx-auto flex w-full max-w-[480px] flex-col gap-5 p-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (canPost) void post();
      }}
    >
      <h1 className="text-[length:var(--font-size-xl)] font-bold">リールを作成</h1>
      <fieldset disabled={busy || reading || posted} className="flex flex-col gap-5">
        <div className="flex flex-col gap-3">
          {/* The real file input is the keyboard target, so the chooser opens even before hydration. */}
          <label className="inline-flex min-h-[var(--tap-min)] w-fit cursor-pointer items-center rounded-lg border border-border px-4 font-bold has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:disabled]:cursor-default has-[:disabled]:opacity-50">
            <input
              ref={input}
              type="file"
              accept="video/mp4"
              className="sr-only"
              aria-describedby={describedBy}
              onChange={(e) => void pick(e.currentTarget.files)}
            />
            動画を選ぶ（MP4・60 秒・50MB まで）
          </label>
          {picked && (
            <>
              <video
                src={picked.url}
                aria-label="選んだ動画のプレビュー"
                className="max-h-72 w-auto max-w-full self-start rounded-lg bg-black object-contain"
                controls
                muted
                playsInline
                preload="metadata"
              />
              <p className="text-[length:var(--font-size-sm)] break-all text-text-secondary">
                {picked.file.name}（{clock(picked.durationMs)}）
              </p>
            </>
          )}
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="reel-alt" className={LABEL}>
            動画の説明
          </label>
          <input
            id="reel-alt"
            type="text"
            maxLength={MAX_ALT_TEXT}
            value={altText}
            aria-describedby={describedBy}
            onChange={(e) => setAltText(e.target.value)}
            className={FIELD}
          />
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="reel-caption" className={LABEL}>
            キャプション
          </label>
          <textarea
            id="reel-caption"
            rows={3}
            maxLength={MAX_CAPTION}
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            className={`${FIELD} py-2`}
          />
        </div>
      </fieldset>

      {error !== null && (
        <div className="flex flex-wrap items-center gap-3">
          <p id={ERROR_ID} role="alert" className={ERROR}>
            {error}
          </p>
          {picked && !busy && (
            <button
              type="button"
              onClick={() => void post()}
              className="min-h-[var(--tap-min)] rounded-lg border border-border px-4 font-bold"
            >
              もう一度
            </button>
          )}
        </div>
      )}
      <div className="flex items-center gap-3">
        <button
          type="submit"
          disabled={!canPost}
          className="min-h-[var(--tap-min)] rounded-lg bg-indigo px-6 font-bold text-white disabled:opacity-50"
        >
          投稿
        </button>
        {(busy || reading) && (
          <p role="status" className="text-[length:var(--font-size-sm)] text-text-secondary">
            {busy ? '投稿しています…' : '動画を確認しています…'}
          </p>
        )}
        {posted && (
          <p role="status" className="text-[length:var(--font-size-sm)] text-text-secondary">
            リールを投稿しました
          </p>
        )}
      </div>
    </form>
  );
}
