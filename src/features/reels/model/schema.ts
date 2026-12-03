import { z } from 'zod';
import { readCursor, type Cursor } from '../../../shared/db/cursor';
import { charLength } from '../../../shared/text';
import {
  ALT_TEXT_MESSAGE,
  CAPTION_MESSAGE,
  MAX_ALT_TEXT,
  MAX_CAPTION,
  VIDEO_NOT_MP4,
  VIDEO_REPICK,
} from './limits';

export type ReelFieldErrors = Record<string, string[]>;
export type Parsed<T> = { ok: true; data: T } | { ok: false; fieldErrors: ReelFieldErrors };

/** Never the raw zod message of a key or a type: the screen shows one fixed line per field. */
const KEY = z.string().min(1).max(200, VIDEO_REPICK);

// A byte count has no upper bound here: an oversized one is PAYLOAD_TOO_LARGE, not VALIDATION.
const uploadSchema = z.object({
  key: KEY,
  contentType: z.literal('video/mp4', VIDEO_NOT_MP4),
  size: z.number().int().min(1),
});
export type ReelUploadRequest = { key: string; contentType: 'video/mp4'; size: number };

function failure(error: z.ZodError, field: (path: string) => string): Parsed<never> {
  const fieldErrors: ReelFieldErrors = {};
  for (const issue of error.issues) {
    const path = field(issue.path.join('.') || 'input');
    (fieldErrors[path] ??= []).push(issue.message);
  }
  return { ok: false, fieldErrors };
}

export function parseReelUploadRequest(input: unknown): Parsed<ReelUploadRequest> {
  const result = uploadSchema.safeParse(input);
  if (result.success) return { ok: true, data: result.data };
  return failure(result.error, (path) => (path === 'size' ? 'size' : 'video'));
}

/** No NUL: SQLite's length() stops at it, which would let a long text past the CHECK. */
const text = (max: number, message: string) =>
  z
    .string()
    .refine((s) => charLength(s) <= max, message)
    .refine((s) => !s.includes('\0'), '使えない文字が含まれています');

const createSchema = z.object({
  caption: text(MAX_CAPTION, CAPTION_MESSAGE),
  video: z.object({
    key: KEY,
    durationMs: z.number().int().min(1, VIDEO_REPICK),
    altText: text(MAX_ALT_TEXT, ALT_TEXT_MESSAGE),
    thumbhash: z
      .string()
      .max(40)
      .regex(/^[A-Za-z0-9+/]+={0,2}$/),
  }),
  clientRequestId: z.uuid(),
});
export type CreateReelInput = z.infer<typeof createSchema>;

export function parseCreateReel(input: unknown): Parsed<CreateReelInput> {
  const result = createSchema.safeParse(input);
  if (result.success) return { ok: true, data: result.data };
  return failure(result.error, (path) => {
    if (path === 'video.altText') return 'altText';
    return path === 'caption' || path === 'clientRequestId' ? path : 'video';
  });
}

/** The cursor of `listReels`: absent, or a string that decodes; anything else is VALIDATION. */
export function parseListReelsInput(input: unknown): { cursor: Cursor | null } {
  const raw = (input ?? {}) as { cursor?: unknown };
  return { cursor: readCursor(raw.cursor) };
}
