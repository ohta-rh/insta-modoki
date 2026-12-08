import { and, eq, sql } from 'drizzle-orm';
import { requireUser } from '../../auth';
import type { AuthEnv } from '../../auth/api/auth-env';
import { getDb } from '../../../shared/db/client';
import { getRequestEnv } from '../../../shared/db/request';
import { conversationMembers } from '../../../shared/db/schema';
import { AppError } from '../../../shared/errors';
import { isId } from '../model/schema';

export type MarkConversationReadDeps = { env?: AuthEnv; headers: Headers; now?: number };

/**
 * Records that the signed-in user has read the conversation up to now. `last_read_at` only moves
 * forward (`max(coalesce(…))`, SQLite has no GREATEST), so any number of calls, in any order or
 * with a clock that went back, leave the latest time. Only the session user's own row is written;
 * a stranger's call matches no row and is NOT_FOUND.
 */
export async function markConversationRead(
  input: unknown,
  deps: MarkConversationReadDeps,
): Promise<{ lastReadAt: string }> {
  const env = deps.env ?? (await getRequestEnv<AuthEnv>());
  const user = await requireUser(deps.headers, { env });
  const id = (input as { conversationId?: unknown } | null)?.conversationId;
  if (!isId(id)) throw new AppError('NOT_FOUND');
  const now = deps.now ?? Date.now();
  const [row] = await getDb(env)
    .update(conversationMembers)
    .set({ lastReadAt: sql`max(coalesce(${conversationMembers.lastReadAt}, 0), ${now})` })
    .where(and(eq(conversationMembers.conversationId, id), eq(conversationMembers.userId, user.id)))
    .returning({ at: conversationMembers.lastReadAt });
  if (!row?.at) throw new AppError('NOT_FOUND');
  return { lastReadAt: row.at.toISOString() };
}
