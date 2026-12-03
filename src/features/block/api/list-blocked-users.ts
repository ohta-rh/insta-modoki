import { and, desc, eq } from 'drizzle-orm';
import { requireUser } from '../../auth';
import type { AuthEnv } from '../../auth/api/auth-env';
import type { UserSummary } from '../../post';
import { keysetBefore, readCursor, toPage } from '../../../shared/db/cursor';
import { getDb } from '../../../shared/db/client';
import { getRequestEnv } from '../../../shared/db/request';
import { blocks, users } from '../../../shared/db/schema';
import { AppError } from '../../../shared/errors';
import { avatarUrl, type StorageEnv } from '../../../shared/storage';
import { BLOCKED_PAGE_SIZE, listBlockedInput } from '../model/schema';

export type ListBlockedDeps = { env?: AuthEnv & StorageEnv; headers: Headers };
export type BlockedPage = { items: UserSummary[]; nextCursor: string | null };

/**
 * One page (20) of the people the signed-in user blocked, newest block first (ties: larger user
 * id first). Only the session's own blocks are read: the input names no user. The cursor carries
 * the last row's block time and the blocked user's id; a broken one is VALIDATION.
 */
export async function listBlockedUsers(
  input: unknown,
  deps: ListBlockedDeps,
): Promise<BlockedPage> {
  const env = deps.env ?? (await getRequestEnv<AuthEnv & StorageEnv>());
  const user = await requireUser(deps.headers, { env });
  const parsed = listBlockedInput.safeParse(input ?? {});
  if (!parsed.success) throw new AppError('VALIDATION');
  const after = readCursor(parsed.data.cursor);

  const rows = await getDb(env)
    .select({
      createdAt: blocks.createdAt,
      id: users.id,
      username: users.username,
      displayName: users.displayName,
      avatarKey: users.avatarKey,
    })
    .from(blocks)
    .innerJoin(users, eq(users.id, blocks.blockedId))
    .where(
      and(eq(blocks.blockerId, user.id), keysetBefore(blocks.createdAt, blocks.blockedId, after)),
    )
    .orderBy(desc(blocks.createdAt), desc(blocks.blockedId))
    .limit(BLOCKED_PAGE_SIZE + 1);

  const page = toPage(rows, BLOCKED_PAGE_SIZE);
  return {
    items: page.items.map((r) => ({
      username: r.username,
      displayName: r.displayName,
      avatarUrl: avatarUrl(env, r.avatarKey),
    })),
    nextCursor: page.nextCursor,
  };
}
