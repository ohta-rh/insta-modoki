import { and, eq, or } from 'drizzle-orm';
import { requireUser } from '../../auth';
import type { AuthEnv } from '../../auth/api/auth-env';
import { lookupUsername } from '../../profile';
import { getDb } from '../../../shared/db/client';
import { getRequestEnv } from '../../../shared/db/request';
import { blocks, followRequests, follows, users } from '../../../shared/db/schema';
import { AppError } from '../../../shared/errors';
import { consume } from '../../../shared/security/rate-limit';
import {
  BLOCK_HOURLY_LIMIT,
  blockInput,
  SELF_BLOCK_MESSAGE,
  type BlockResult,
} from '../model/schema';

export type BlockDeps = { env?: AuthEnv; headers: Headers; now?: number };

/**
 * Puts the signed-in user's block of `username` into the wanted state and returns it. Both
 * directions are "make it so": calling again gives the same answer. Order: login, input shape,
 * username, the person (found even when they blocked the user first), self check, the hourly
 * limit (blocks and unblocks together), then the write. Blocking is one `db.batch` (ADR-0019):
 * the block row and the removal of the follows and pending follow requests in both directions. Unblocking does not bring the
 * follows back. Notifications and DM rows stay: they are only hidden (ADR-0081).
 */
export async function setBlock(
  input: unknown,
  deps: BlockDeps,
  blocked: boolean,
): Promise<BlockResult> {
  const env = deps.env ?? (await getRequestEnv<AuthEnv>());
  const user = await requireUser(deps.headers, { env });

  const parsed = blockInput.safeParse(input);
  if (!parsed.success) throw new AppError('VALIDATION');
  const username = lookupUsername(parsed.data.username);
  if (username === null) throw new AppError('NOT_FOUND');

  const db = getDb(env);
  const [target] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.username, username));
  if (!target) throw new AppError('NOT_FOUND');
  if (target.id === user.id) {
    throw new AppError('VALIDATION', { fieldErrors: { username: [SELF_BLOCK_MESSAGE] } });
  }

  await consume(`block:user:${user.id}`, BLOCK_HOURLY_LIMIT, 3600, 1, { db, now: deps.now });

  if (blocked) {
    await db.batch([
      db
        .insert(blocks)
        .values({
          blockerId: user.id,
          blockedId: target.id,
          createdAt: new Date(deps.now ?? Date.now()),
        })
        .onConflictDoNothing(),
      db
        .delete(follows)
        .where(
          or(
            and(eq(follows.followerId, user.id), eq(follows.followeeId, target.id)),
            and(eq(follows.followerId, target.id), eq(follows.followeeId, user.id)),
          ),
        ),
      // A pending follow request is a half follow: it goes too, in both directions (#66).
      db
        .delete(followRequests)
        .where(
          or(
            and(eq(followRequests.requesterId, user.id), eq(followRequests.targetId, target.id)),
            and(eq(followRequests.requesterId, target.id), eq(followRequests.targetId, user.id)),
          ),
        ),
    ]);
  } else {
    await db
      .delete(blocks)
      .where(and(eq(blocks.blockerId, user.id), eq(blocks.blockedId, target.id)));
  }
  return { blocked };
}
