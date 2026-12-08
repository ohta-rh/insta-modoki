import { and, eq } from 'drizzle-orm';
import { requireUser } from '../../auth';
import type { AuthEnv } from '../../auth/api/auth-env';
import { hashtagStatements } from '../../hashtag';
import { readMp4Info } from '../../story';
import { getDb, type Db } from '../../../shared/db/client';
import { newId } from '../../../shared/db/id';
import { getRequestEnv } from '../../../shared/db/request';
import { media, posts } from '../../../shared/db/schema';
import { AppError } from '../../../shared/errors';
import {
  HASHTAG_COUNT_MESSAGE,
  HASHTAG_LENGTH_MESSAGE,
  MAX_HASHTAGS,
  MAX_HASHTAG_LENGTH,
  extractHashtags,
} from '../../../shared/hashtag';
import { consume } from '../../../shared/security/rate-limit';
import {
  getRange,
  getStorageClient,
  headObject,
  type StorageClient,
  type StorageEnv,
} from '../../../shared/storage';
import { charLength } from '../../../shared/text';
import {
  DURATION_TOLERANCE_MS,
  HOURLY_POST_LIMIT,
  MAX_VIDEO_BYTES,
  MAX_VIDEO_MS,
  VIDEO_NOT_MP4,
  VIDEO_TOO_LARGE,
  VIDEO_TOO_LONG,
} from '../model/limits';
import { parseCreateReel } from '../model/schema';
import { assertUnusedOwnKey, repickError } from './own-video-key';

const POSTER_FILES = ['orig', 'w320', 'w640', 'w1080'];
/** A poster file may not be larger than a source photo is allowed to be. */
const MAX_POSTER_BYTES = 10_485_760;

const videoError = (message: string) =>
  new AppError('VALIDATION', { message, fieldErrors: { video: [message] } });

/** Whether the error, or anything in its cause chain, has a message matching `pattern`. */
function hasMessage(error: unknown, pattern: RegExp): boolean {
  for (let e: unknown = error, i = 0; e && i < 5; i += 1) {
    if (pattern.test(e instanceof Error ? e.message : String(e))) return true;
    e = e instanceof Error ? e.cause : undefined;
  }
  return false;
}

async function existingPostId(db: Db, authorId: string, clientRequestId: string) {
  const [row] = await db
    .select({ id: posts.id })
    .from(posts)
    .where(and(eq(posts.authorId, authorId), eq(posts.clientRequestId, clientRequestId)))
    .limit(1);
  return row?.id ?? null;
}

/**
 * The stored files of `key`: `orig.mp4` (video/mp4, at most 50MB) and the poster's four WebP
 * files. A missing or wrongly typed file is VALIDATION, an oversized video PAYLOAD_TOO_LARGE.
 * Returns the video's size. Nothing is deleted here (the sweep job removes what is left).
 */
async function checkFiles(client: StorageClient, key: string): Promise<number> {
  const [video, ...poster] = await Promise.all([
    headObject(client, `${key}/orig.mp4`),
    ...POSTER_FILES.map((n) => headObject(client, `${key}/${n}.webp`)),
  ]);
  if (video === null || video.contentType !== 'video/mp4' || video.size < 1) throw repickError();
  if (video.size > MAX_VIDEO_BYTES) {
    throw new AppError('PAYLOAD_TOO_LARGE', { message: VIDEO_TOO_LARGE });
  }
  const posterOk = poster.every(
    (p) =>
      p !== null && p.contentType === 'image/webp' && p.size >= 1 && p.size <= MAX_POSTER_BYTES,
  );
  if (!posterOk) throw repickError();
  return video.size;
}

/**
 * Makes a reel (a post with one video) out of the files stored under `video.key`. Order: login,
 * input checks, the tag limits, a repeat of the same `clientRequestId` (returns the first result,
 * not counted), the key is the caller's own and unused, the stored files, the length read from
 * the file itself (never trusted from the client), the hourly limit shared with photo posts,
 * then one `db.batch` for the `posts`, `media` and tag rows.
 */
export async function createReel(
  input: unknown,
  deps: { env?: AuthEnv & StorageEnv; headers: Headers; now?: number },
): Promise<{ postId: string }> {
  const env = deps.env ?? (await getRequestEnv<AuthEnv & StorageEnv>());
  const user = await requireUser(deps.headers, { env });

  const parsed = parseCreateReel(input);
  if (!parsed.ok) {
    const first = Object.values(parsed.fieldErrors)[0]?.[0];
    throw new AppError('VALIDATION', { fieldErrors: parsed.fieldErrors, message: first });
  }
  const { caption, video, clientRequestId } = parsed.data;

  const names = extractHashtags(caption);
  const tagMessage =
    names.length > MAX_HASHTAGS
      ? HASHTAG_COUNT_MESSAGE
      : names.some((n) => charLength(n) > MAX_HASHTAG_LENGTH)
        ? HASHTAG_LENGTH_MESSAGE
        : null;
  if (tagMessage !== null) {
    throw new AppError('VALIDATION', {
      fieldErrors: { caption: [tagMessage] },
      message: tagMessage,
    });
  }

  const db = getDb(env);
  const earlier = await existingPostId(db, user.id, clientRequestId);
  if (earlier !== null) return { postId: earlier };

  await assertUnusedOwnKey(db, user.id, video.key);
  const client = getStorageClient(env);
  const size = await checkFiles(client, video.key);

  let info;
  try {
    info = await readMp4Info(
      (offset, length) => getRange(client, `${video.key}/orig.mp4`, offset, length),
      size,
    );
  } catch {
    info = null;
  }
  if (info === null || info.durationMs < 1) throw videoError(VIDEO_NOT_MP4);
  if (info.durationMs > MAX_VIDEO_MS) throw videoError(VIDEO_TOO_LONG);
  if (Math.abs(info.durationMs - video.durationMs) > DURATION_TOLERANCE_MS) throw repickError();

  await consume(`post:user:${user.id}`, HOURLY_POST_LIMIT, 3600, 1, { db, now: deps.now });

  const postId = newId();
  const createdAt = new Date(deps.now ?? Date.now());
  try {
    await db.batch([
      db.insert(posts).values({
        id: postId,
        authorId: user.id,
        caption,
        clientRequestId,
        createdAt,
      }),
      db.insert(media).values({
        id: newId(),
        postId,
        position: 0,
        type: 'video',
        storageKey: video.key,
        width: info.width,
        height: info.height,
        altText: video.altText,
        thumbhash: video.thumbhash,
        durationMs: info.durationMs,
      }),
      ...hashtagStatements(db, { postId, names, createdAt }),
    ]);
  } catch (error) {
    // A second call with the same id raced this one and won: return its post.
    if (hasMessage(error, /UNIQUE constraint failed: posts\.author_id, posts\.client_request_id/)) {
      const winner = await existingPostId(db, user.id, clientRequestId);
      if (winner !== null) return { postId: winner };
    }
    // Another post took this video between the check and the insert.
    if (hasMessage(error, /UNIQUE constraint failed: media\.storage_key/)) throw repickError();
    throw error;
  }
  return { postId };
}
