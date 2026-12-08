import { requireUser } from '../../auth';
import type { AuthEnv } from '../../auth/api/auth-env';
import { getDb } from '../../../shared/db/client';
import { getRequestEnv } from '../../../shared/db/request';
import { AppError } from '../../../shared/errors';
import { consume } from '../../../shared/security/rate-limit';
import { getStorageClient, presignPut, type StorageEnv } from '../../../shared/storage';
import { MAX_VIDEO_BYTES, VIDEO_TOO_LARGE } from '../model/limits';
import { parseReelUploadRequest } from '../model/schema';
import { assertUnusedOwnKey } from './own-video-key';

/** A presigned URL lives 5 minutes (ADR-0021). */
const URL_TTL_SEC = 300;
/** The same 300 an hour as photo uploads (conventions.md "上限とレート制限"). */
const HOURLY_UPLOAD_LIMIT = 300;

/**
 * Issues the presigned PUT URL for a reel's video, stored beside the poster the photo upload
 * already made (`<key>/orig.mp4`). Order: login, input checks, the key is the caller's own and
 * unused, the rate limit, then the signature. The type and size are part of the signature.
 */
export async function requestReelVideoUpload(
  input: unknown,
  deps: { env?: AuthEnv & StorageEnv; headers: Headers; now?: number },
): Promise<{ putUrl: string }> {
  const env = deps.env ?? (await getRequestEnv<AuthEnv & StorageEnv>());
  const user = await requireUser(deps.headers, { env });

  const parsed = parseReelUploadRequest(input);
  if (!parsed.ok) {
    const first = Object.values(parsed.fieldErrors)[0]?.[0];
    throw new AppError('VALIDATION', { fieldErrors: parsed.fieldErrors, message: first });
  }
  const { key, size } = parsed.data;
  if (size > MAX_VIDEO_BYTES) throw new AppError('PAYLOAD_TOO_LARGE', { message: VIDEO_TOO_LARGE });

  const db = getDb(env);
  await assertUnusedOwnKey(db, user.id, key);
  await consume(`upload:user:${user.id}`, HOURLY_UPLOAD_LIMIT, 3600, 1, { db, now: deps.now });

  const putUrl = await presignPut(getStorageClient(env), {
    key: `${key}/orig.mp4`,
    contentType: 'video/mp4',
    contentLength: size,
    expiresInSec: URL_TTL_SEC,
    now: deps.now,
  });
  return { putUrl };
}
