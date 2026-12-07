import { and, count, eq, sql } from 'drizzle-orm';
import { requireUser } from '../../auth';
import type { AuthEnv } from '../../auth/api/auth-env';
import { getDb } from '../../../shared/db/client';
import { getRequestEnv } from '../../../shared/db/request';
import { followRequests, follows, users } from '../../../shared/db/schema';
import { profileVisibleCondition } from '../../../shared/db/visibility';
import { AppError } from '../../../shared/errors';
import { lookupUsername } from '../../profile';
import { requestAnswerInput, type ApproveResult } from '../model/schema';

export type ApproveFollowRequestDeps = { env?: AuthEnv; headers: Headers; now?: number };

/**
 * The signed-in user accepts the follow request of `username`: the request becomes a `follows`
 * row and is deleted, in one `db.batch` (ADR-0019). It only ever acts on a request addressed to the
 * session's user (the target is always the session). Asking again after it was accepted answers the
 * same; a person with neither a request nor a follow, or one the user is blocked with, is
 * NOT_FOUND. No notification is made.
 */
export async function approveFollowRequest(
  input: unknown,
  deps: ApproveFollowRequestDeps,
): Promise<ApproveResult> {
  const env = deps.env ?? (await getRequestEnv<AuthEnv>());
  const user = await requireUser(deps.headers, { env });

  const parsed = requestAnswerInput.safeParse(input);
  if (!parsed.success) throw new AppError('VALIDATION');
  const username = lookupUsername(parsed.data.username);
  if (username === null) throw new AppError('NOT_FOUND');

  const db = getDb(env);
  const [requester] = await db
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.username, username), profileVisibleCondition(user.id, users.id)));
  if (!requester) throw new AppError('NOT_FOUND');

  const mine = and(
    eq(followRequests.requesterId, requester.id),
    eq(followRequests.targetId, user.id),
  );
  const now = deps.now ?? Date.now();
  const [, removed, followed, counted] = await db.batch([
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
          .where(mine),
      )
      .onConflictDoNothing(),
    db.delete(followRequests).where(mine).returning({ id: followRequests.requesterId }),
    db
      .select({ id: follows.followerId })
      .from(follows)
      .where(and(eq(follows.followerId, requester.id), eq(follows.followeeId, user.id))),
    db.select({ n: count() }).from(follows).where(eq(follows.followeeId, user.id)),
  ]);
  if (removed.length === 0 && followed.length === 0) throw new AppError('NOT_FOUND');
  return { approved: true, followerCount: counted[0]?.n ?? 0 };
}
