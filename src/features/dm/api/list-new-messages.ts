import { and, asc, eq } from 'drizzle-orm';
import { requireUser } from '../../auth';
import type { AuthEnv } from '../../auth/api/auth-env';
import { getDb } from '../../../shared/db/client';
import { keysetAfter } from '../../../shared/db/cursor';
import { getRequestEnv } from '../../../shared/db/request';
import { messages, users } from '../../../shared/db/schema';
import { AppError } from '../../../shared/errors';
import type { StorageEnv } from '../../../shared/storage';
import { findPeer, messageColumns, toMessageView } from '../db/queries';
import { isId, listNewMessagesInput, NEW_MESSAGES_LIMIT, type MessageView } from '../model/schema';

export type ListNewMessagesDeps = { env?: AuthEnv & StorageEnv; headers: Headers };

/**
 * The messages after `afterId`, oldest first, at most 100, and whether more follow. `afterId`
 * must be a message of this conversation (anything else is VALIDATION): its `(created_at, id)`
 * is the boundary, read in the same query as the membership check.
 */
export async function listNewMessages(
  input: unknown,
  deps: ListNewMessagesDeps,
): Promise<{ items: MessageView[]; hasMore: boolean }> {
  const env = deps.env ?? (await getRequestEnv<AuthEnv & StorageEnv>());
  const user = await requireUser(deps.headers, { env });
  const parsed = listNewMessagesInput.safeParse(input);
  if (!parsed.success || !isId(parsed.data.afterId)) throw new AppError('VALIDATION');
  const { conversationId, afterId } = parsed.data;
  if (!isId(conversationId)) throw new AppError('NOT_FOUND');
  const db = getDb(env);
  const member = await findPeer(db, conversationId, user.id, afterId);
  if (!member) throw new AppError('NOT_FOUND');
  if (!member.anchorCreatedAt) throw new AppError('VALIDATION');

  const rows = await db
    .select(messageColumns)
    .from(messages)
    .innerJoin(users, eq(users.id, messages.senderId))
    .where(
      and(
        eq(messages.conversationId, conversationId),
        keysetAfter(messages.createdAt, messages.id, {
          createdAt: member.anchorCreatedAt,
          id: afterId,
        }),
      ),
    )
    .orderBy(asc(messages.createdAt), asc(messages.id))
    .limit(NEW_MESSAGES_LIMIT + 1);
  return {
    items: rows.slice(0, NEW_MESSAGES_LIMIT).map((r) => toMessageView(env, r, user.id)),
    hasMore: rows.length > NEW_MESSAGES_LIMIT,
  };
}
