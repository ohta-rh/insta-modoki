import { eq, sql } from 'drizzle-orm';
import { requireUser } from '../../auth';
import type { AuthEnv } from '../../auth/api/auth-env';
import { getDb } from '../../../shared/db/client';
import { getRequestEnv } from '../../../shared/db/request';
import { followRequests, follows, users } from '../../../shared/db/schema';
import { AppError } from '../../../shared/errors';
import type { StorageEnv } from '../../../shared/storage';
import { setAccountPrivacyInput, type ProfileView } from '../model/schema';
import { getProfile } from './get-profile';

export type SetAccountPrivacyDeps = { env?: AuthEnv & StorageEnv; headers: Headers; now?: number };

/**
 * Makes the signed-in user's account private or public ("make it so": the same value again gives
 * the same answer). Going public accepts every pending request addressed to the user (they become
 * `follows` rows, the requests are deleted) in the same `db.batch` as the update (ADR-0019), so
 * nobody who asked is left waiting for a person whose posts anyone can see. Going private changes
 * only the flag: the existing followers keep seeing the posts.
 */
export async function setAccountPrivacy(
  input: unknown,
  deps: SetAccountPrivacyDeps,
): Promise<ProfileView> {
  const env = deps.env ?? (await getRequestEnv<AuthEnv & StorageEnv>());
  const user = await requireUser(deps.headers, { env });
  const parsed = setAccountPrivacyInput.safeParse(input);
  if (!parsed.success) throw new AppError('VALIDATION');
  const { isPrivate } = parsed.data;

  const db = getDb(env);
  const now = deps.now ?? Date.now();
  const update = db
    .update(users)
    .set({ isPrivate, updatedAt: new Date(now) })
    .where(eq(users.id, user.id));
  if (isPrivate) {
    await update;
  } else {
    await db.batch([
      update,
      db
        .insert(follows)
        .select(
          db
            .select({
              followerId: followRequests.requesterId,
              followeeId: followRequests.targetId,
              createdAt: sql<number>`${now}`.as('created_at'),
            })
            .from(followRequests)
            .where(eq(followRequests.targetId, user.id)),
        )
        .onConflictDoNothing(),
      db.delete(followRequests).where(eq(followRequests.targetId, user.id)),
    ]);
  }
  return getProfile({ username: user.username }, { env, headers: deps.headers });
}
