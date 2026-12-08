import { and, count, eq, sql } from 'drizzle-orm';
import { getSessionUser } from '../../auth';
import type { AuthEnv } from '../../auth/api/auth-env';
import { getDb } from '../../../shared/db/client';
import { getRequestEnv } from '../../../shared/db/request';
import { followRequests, follows, posts, users } from '../../../shared/db/schema';
import { contentVisibleCondition, profileVisibleCondition } from '../../../shared/db/visibility';
import { AppError } from '../../../shared/errors';
import { avatarUrl, type StorageEnv } from '../../../shared/storage';
import type { FollowState, ProfileView } from '../model/schema';
import { lookupUsername } from '../model/username';

export type GetProfileDeps = { env?: AuthEnv & StorageEnv; headers: Headers };

/**
 * One user as a profile screen shows it. Anyone may read it; `isMe` and `isFollowing` are only
 * true for a signed-in viewer (`followState` also says "requested" for a pending request to a private account; `canViewPosts` is false when the account is private and the viewer is not approved). A user the viewer cannot see (a block either way, ADR-0081) is
 * NOT_FOUND, the same as a missing one. The answer is built per viewer and never cached. A missing user,
 * or a name that can never be one, is NOT_FOUND without a query.
 */
export async function getProfile(input: unknown, deps: GetProfileDeps): Promise<ProfileView> {
  const env = deps.env ?? (await getRequestEnv<AuthEnv & StorageEnv>());
  const username = lookupUsername((input as { username?: unknown } | null)?.username);
  if (username === null) throw new AppError('NOT_FOUND');

  const viewer = await getSessionUser(deps.headers, { env });
  const db = getDb(env);
  const [user] = await db
    .select({
      id: users.id,
      username: users.username,
      displayName: users.displayName,
      bio: users.bio,
      avatarKey: users.avatarKey,
      isPrivate: users.isPrivate,
      // Only the owner's own profile counts the requests to them (at most 100).
      pending: sql<number>`(SELECT count(*) FROM (SELECT 1 FROM ${followRequests} WHERE ${followRequests.targetId} = ${users.id} AND ${users.id} = ${viewer?.id ?? ''} LIMIT 100))`,
    })
    .from(users)
    .where(
      and(eq(users.username, username), profileVisibleCondition(viewer?.id ?? null, users.id)),
    );
  if (!user) throw new AppError('NOT_FOUND');

  const [postRows, followerRows, followingRows, followRows, requestRows, visibleRows] =
    await db.batch([
      db.select({ n: count() }).from(posts).where(eq(posts.authorId, user.id)),
      db.select({ n: count() }).from(follows).where(eq(follows.followeeId, user.id)),
      db.select({ n: count() }).from(follows).where(eq(follows.followerId, user.id)),
      // A viewer who is not signed in matches no row: the user id is never an empty string.
      db
        .select({ followerId: follows.followerId })
        .from(follows)
        .where(and(eq(follows.followerId, viewer?.id ?? ''), eq(follows.followeeId, user.id))),
      db
        .select({ requesterId: followRequests.requesterId })
        .from(followRequests)
        .where(
          and(
            eq(followRequests.requesterId, viewer?.id ?? ''),
            eq(followRequests.targetId, user.id),
          ),
        ),
      db
        .select({ ok: sql<number>`${contentVisibleCondition(viewer?.id ?? null, users.id)}` })
        .from(users)
        .where(eq(users.id, user.id)),
    ]);
  const isMe = viewer?.id === user.id;
  const followState: FollowState =
    followRows.length > 0 ? 'following' : requestRows.length > 0 ? 'requested' : 'none';
  return {
    username: user.username,
    displayName: user.displayName,
    avatarUrl: avatarUrl(env, user.avatarKey),
    bio: user.bio,
    postCount: postRows[0]?.n ?? 0,
    followerCount: followerRows[0]?.n ?? 0,
    followingCount: followingRows[0]?.n ?? 0,
    isMe,
    isFollowing: followState === 'following',
    isPrivate: user.isPrivate,
    followState,
    canViewPosts: Boolean(visibleRows[0]?.ok),
    pendingRequestCount: isMe ? user.pending : null,
  };
}
