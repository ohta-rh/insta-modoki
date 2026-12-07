import { and, count, eq, sql } from 'drizzle-orm';
import { requireUser } from '../../auth';
import type { AuthEnv } from '../../auth/api/auth-env';
import { getDb } from '../../../shared/db/client';
import { getRequestEnv } from '../../../shared/db/request';
import { followRequests, follows, users } from '../../../shared/db/schema';
import { profileVisibleCondition } from '../../../shared/db/visibility';
import { runAfterResponse, type WaitUntil } from '../../../shared/background';
import { AppError } from '../../../shared/errors';
import { deleteFollowNotification, insertFollowNotification } from '../../notification';
import { lookupUsername } from '../../profile';
import { dispatchPushForNotification } from '../../push';
import {
  followInput,
  MAX_PENDING_REQUESTS,
  SELF_FOLLOW_MESSAGE,
  TOO_MANY_REQUESTS_MESSAGE,
  type FollowResult,
} from '../model/schema';

export type FollowDeps = {
  env?: AuthEnv;
  headers: Headers;
  now?: number;
  waitUntil?: WaitUntil;
};

/**
 * Puts the signed-in user's follow of `username` into the wanted state and returns the state
 * after. Both directions are "make it so": calling again gives the same answer.
 * Order: login, input shape, username, the person (with whether they are private, already
 * followed, and the user's pending requests), self check, then one db.batch (ADR-0019): the
 * insert (ON CONFLICT DO NOTHING) or delete, then the count of the person's followers. Following
 * a private account that does not yet allow the user only files a request (no notification, no
 * `follows` row; at most 100 pending per user); unfollowing withdraws the request as well.
 */
export async function setFollow(
  input: unknown,
  deps: FollowDeps,
  following: boolean,
): Promise<FollowResult> {
  const env = deps.env ?? (await getRequestEnv<AuthEnv>());
  const user = await requireUser(deps.headers, { env });

  const parsed = followInput.safeParse(input);
  if (!parsed.success) throw new AppError('VALIDATION');
  const username = lookupUsername(parsed.data.username);
  if (username === null) throw new AppError('NOT_FOUND');

  const db = getDb(env);
  const [target] = await db
    .select({
      id: users.id,
      isPrivate: users.isPrivate,
      followed: sql<number>`EXISTS (SELECT 1 FROM ${follows} WHERE ${follows.followerId} = ${user.id} AND ${follows.followeeId} = ${users.id})`,
      requested: sql<number>`EXISTS (SELECT 1 FROM ${followRequests} WHERE ${followRequests.requesterId} = ${user.id} AND ${followRequests.targetId} = ${users.id})`,
      pending: sql<number>`(SELECT count(*) FROM ${followRequests} WHERE ${followRequests.requesterId} = ${user.id})`,
    })
    .from(users)
    // A person the user cannot see (a block either way, ADR-0081) is NOT_FOUND, as when missing.
    .where(and(eq(users.username, username), profileVisibleCondition(user.id, users.id)));
  if (!target) throw new AppError('NOT_FOUND');
  if (target.id === user.id) {
    throw new AppError('VALIDATION', { fieldErrors: { username: [SELF_FOLLOW_MESSAGE] } });
  }

  const now = deps.now ?? Date.now();
  const countFollowers = db
    .select({ n: count() })
    .from(follows)
    .where(eq(follows.followeeId, target.id));
  if (following && target.isPrivate && !target.followed) {
    if (!target.requested && target.pending >= MAX_PENDING_REQUESTS) {
      throw new AppError('VALIDATION', {
        fieldErrors: { username: [TOO_MANY_REQUESTS_MESSAGE] },
      });
    }
    const [, requestedCount] = await db.batch([
      db
        .insert(followRequests)
        .values({ requesterId: user.id, targetId: target.id, createdAt: new Date(now) })
        .onConflictDoNothing(),
      countFollowers,
    ]);
    return { following: false, requested: true, followerCount: requestedCount[0]?.n ?? 0 };
  }
  const [, counted] = following
    ? await db.batch([
        db
          .insert(follows)
          .values({
            followerId: user.id,
            followeeId: target.id,
            createdAt: new Date(now),
          })
          .onConflictDoNothing(),
        countFollowers,
        insertFollowNotification(db, {
          actorId: user.id,
          followeeId: target.id,
          now,
        }),
      ])
    : await db.batch([
        db
          .delete(follows)
          .where(and(eq(follows.followerId, user.id), eq(follows.followeeId, target.id))),
        countFollowers,
        deleteFollowNotification(db, { actorId: user.id, followeeId: target.id }),
        db
          .delete(followRequests)
          .where(
            and(eq(followRequests.requesterId, user.id), eq(followRequests.targetId, target.id)),
          ),
      ]);
  // After the response (ADR-0084): the push of the notification the batch just made, if any.
  if (following) {
    await runAfterResponse(
      () =>
        dispatchPushForNotification(env, {
          type: 'follow',
          actorId: user.id,
          followeeId: target.id,
          now,
        }),
      { waitUntil: deps.waitUntil },
    );
  }
  return { following, requested: false, followerCount: counted[0]?.n ?? 0 };
}
