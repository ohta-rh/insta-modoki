import { requireUser } from '../../auth';
import type { AuthEnv } from '../../auth/api/auth-env';
import { parseUploadRequest } from '../../media-upload';
import { getDb } from '../../../shared/db/client';
import { newId } from '../../../shared/db/id';
import { getRequestEnv } from '../../../shared/db/request';
import { AppError } from '../../../shared/errors';
import { consume } from '../../../shared/security/rate-limit';
import { getPrivateStorageClient, presignPut, type StorageEnv } from '../../../shared/storage';
import { findPeer } from '../db/queries';
import { isId, requestMessageImageUploadInput } from '../model/schema';

export type MessageImageSlot = {
  key: string;
  putUrls: { orig: string; w320: string; w640: string; w1080: string };
};

const VARIANTS = ['orig', 'w320', 'w640', 'w1080'] as const;
/** A presigned URL lives 5 minutes (ADR-0021). */
const URL_TTL_SEC = 300;
/** The same 300 photos per hour as posts and stories share (`upload:user:<id>`). */
const HOURLY_LIMIT = 300;

/**
 * Presigned PUT URLs for one DM photo, into the private bucket (ADR-0083). Order: login, input,
 * membership (NOT_FOUND for a stranger), the hourly limit, then the key
 * `dm/<session user id>/<UUIDv7>`. No key is read from the input.
 */
export async function requestMessageImageUpload(
  input: unknown,
  deps: { env?: AuthEnv & StorageEnv; headers: Headers; now?: number },
): Promise<{ uploads: MessageImageSlot[] }> {
  const env = deps.env ?? (await getRequestEnv<AuthEnv & StorageEnv>());
  const user = await requireUser(deps.headers, { env });

  const shape = requestMessageImageUploadInput.safeParse(input);
  if (!shape.success) throw new AppError('VALIDATION');
  const parsed = parseUploadRequest({ files: [shape.data.file] });
  if (!parsed.ok) {
    throw parsed.code === 'PAYLOAD_TOO_LARGE'
      ? new AppError('PAYLOAD_TOO_LARGE')
      : new AppError('VALIDATION', { fieldErrors: parsed.fieldErrors });
  }
  const file = parsed.data.files[0]!;
  const { conversationId } = shape.data;
  if (!isId(conversationId)) throw new AppError('NOT_FOUND');

  const db = getDb(env);
  if (!(await findPeer(db, conversationId, user.id))) throw new AppError('NOT_FOUND');
  await consume(`upload:user:${user.id}`, HOURLY_LIMIT, 3600, 1, { db, now: deps.now });

  const client = getPrivateStorageClient(env);
  const key = `dm/${user.id}/${newId()}`;
  const putUrls = {} as MessageImageSlot['putUrls'];
  for (const name of VARIANTS) {
    putUrls[name] = await presignPut(client, {
      key: `${key}/${name}.webp`,
      contentType: 'image/webp',
      contentLength: file.variantSizes[name],
      expiresInSec: URL_TTL_SEC,
      now: deps.now,
    });
  }
  return { uploads: [{ key, putUrls }] };
}
