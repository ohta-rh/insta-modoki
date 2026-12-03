import { eq } from 'drizzle-orm';
import type { Db } from '../../../shared/db/client';
import { media } from '../../../shared/db/schema';
import { AppError } from '../../../shared/errors';
import { VIDEO_REPICK } from '../model/limits';

const KEY_TAIL = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** The error for a key that is not this user's, is badly shaped or is already used. */
export const repickError = () =>
  new AppError('VALIDATION', { message: VIDEO_REPICK, fieldErrors: { video: [VIDEO_REPICK] } });

/** `media/<userId>/<UUIDv7>` and nothing else (no `..`, no file name). */
export function isOwnKey(userId: string, key: string): boolean {
  const prefix = `media/${userId}/`;
  return key.startsWith(prefix) && KEY_TAIL.test(key.slice(prefix.length));
}

/**
 * The key must be the caller's own and not yet used by any `media` row (the poster upload made
 * it; a key a post already uses names someone's finished post). Throws VALIDATION otherwise.
 */
export async function assertUnusedOwnKey(db: Db, userId: string, key: string): Promise<void> {
  if (!isOwnKey(userId, key)) throw repickError();
  const [used] = await db
    .select({ id: media.id })
    .from(media)
    .where(eq(media.storageKey, key))
    .limit(1);
  if (used) throw repickError();
}
