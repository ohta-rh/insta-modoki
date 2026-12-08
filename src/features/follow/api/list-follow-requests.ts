import { and, desc, eq } from 'drizzle-orm';
import { requireUser } from '../../auth';
import type { AuthEnv } from '../../auth/api/auth-env';
import { keysetBefore, readCursor, toPage } from '../../../shared/db/cursor';
import { getDb } from '../../../shared/db/client';
import { getRequestEnv } from '../../../shared/db/request';
import { followRequests, users } from '../../../shared/db/schema';
import { profileVisibleCondition } from '../../../shared/db/visibility';
import { AppError } from '../../../shared/errors';
import { avatarUrl, type StorageEnv } from '../../../shared/storage';
import type { UserSummary } from '../../post';
import { FOLLOW_PAGE_SIZE, listFollowRequestsInput } from '../model/schema';

export type ListFollowRequestsDeps = { env?: AuthEnv & StorageEnv; headers: Headers };
export type FollowRequestPage = { items: UserSummary[]; nextCursor: string | null };

/**
 * One page (20) of the follow requests addressed to the signed-in user, newest first (ties: larger
 * requester id first). The cursor carries the request time and the requester's user id; a broken
 * one is VALIDATION. Only the session's own requests are read (the owner is never an input), and
 * a requester the user is blocked with is left out (blocking also deletes the request).
 */
export async function listFollowRequests(
  input: unknown,
  deps: ListFollowRequestsDeps,
): Promise<FollowRequestPage> {
  const env = deps.env ?? (await getRequestEnv<AuthEnv & StorageEnv>());
  const user = await requireUser(deps.headers, { env });
  const parsed = listFollowRequestsInput.safeParse(input ?? {});
  if (!parsed.success) throw new AppError('VALIDATION');
  const after = readCursor(parsed.data.cursor);

  const rows = await getDb(env)
    .select({
      createdAt: followRequests.createdAt,
      id: users.id,
      username: users.username,
      displayName: users.displayName,
      avatarKey: users.avatarKey,
    })
    .from(followRequests)
    .innerJoin(users, eq(users.id, followRequests.requesterId))
    .where(
      and(
        eq(followRequests.targetId, user.id),
        profileVisibleCondition(user.id, followRequests.requesterId),
        keysetBefore(followRequests.createdAt, followRequests.requesterId, after),
      ),
    )
    .orderBy(desc(followRequests.createdAt), desc(followRequests.requesterId))
    .limit(FOLLOW_PAGE_SIZE + 1);

  const page = toPage(rows, FOLLOW_PAGE_SIZE);
  return {
    items: page.items.map((r) => ({
      username: r.username,
      displayName: r.displayName,
      avatarUrl: avatarUrl(env, r.avatarKey),
    })),
    nextCursor: page.nextCursor,
  };
}
