import { eq } from 'drizzle-orm';
import { requireUser } from '../../auth';
import type { AuthEnv } from '../../auth/api/auth-env';
import { getDb } from '../../../shared/db/client';
import { getRequestEnv } from '../../../shared/db/request';
import { conversations } from '../../../shared/db/schema';
import { AppError } from '../../../shared/errors';
import type { StorageEnv } from '../../../shared/storage';
import { conversationRows, toConversationSummary } from '../db/queries';
import { isId, type ConversationSummary } from '../model/schema';

export type GetConversationDeps = { env?: AuthEnv & StorageEnv; headers: Headers };

/** One conversation of the signed-in user. A stranger, a missing id and a non-UUID are all NOT_FOUND. */
export async function getConversation(
  input: unknown,
  deps: GetConversationDeps,
): Promise<ConversationSummary> {
  const env = deps.env ?? (await getRequestEnv<AuthEnv & StorageEnv>());
  const user = await requireUser(deps.headers, { env });
  const id = (input as { conversationId?: unknown } | null)?.conversationId;
  if (!isId(id)) throw new AppError('NOT_FOUND');
  const [row] = await conversationRows(getDb(env), user.id, eq(conversations.id, id)).limit(1);
  if (!row) throw new AppError('NOT_FOUND');
  return toConversationSummary(env, row, user.id);
}
