import { desc, isNotNull, and } from 'drizzle-orm';
import { requireUser } from '../../auth';
import type { AuthEnv } from '../../auth/api/auth-env';
import { getDb } from '../../../shared/db/client';
import { keysetBefore, readCursor, toPage } from '../../../shared/db/cursor';
import { getRequestEnv } from '../../../shared/db/request';
import { conversations } from '../../../shared/db/schema';
import { AppError } from '../../../shared/errors';
import type { StorageEnv } from '../../../shared/storage';
import { conversationRows, toConversationSummary } from '../db/queries';
import {
  CONVERSATIONS_PAGE_SIZE,
  listConversationsInput,
  type ConversationSummary,
  type Page,
} from '../model/schema';

export type ListConversationsDeps = { env?: AuthEnv & StorageEnv; headers: Headers };

/**
 * One page (20) of the signed-in user's conversations that have at least one message, the one
 * with the newest message first (ties: larger id first). The cursor carries `(last_message_at, id)`.
 */
export async function listConversations(
  input: unknown,
  deps: ListConversationsDeps,
): Promise<Page<ConversationSummary>> {
  const env = deps.env ?? (await getRequestEnv<AuthEnv & StorageEnv>());
  const user = await requireUser(deps.headers, { env });
  const parsed = listConversationsInput.safeParse(input ?? {});
  if (!parsed.success) throw new AppError('VALIDATION');
  const cursor = readCursor(parsed.data.cursor);

  const rows = await conversationRows(
    getDb(env),
    user.id,
    and(
      isNotNull(conversations.lastMessageAt),
      keysetBefore(conversations.lastMessageAt, conversations.id, cursor),
    ),
  )
    .orderBy(desc(conversations.lastMessageAt), desc(conversations.id))
    .limit(CONVERSATIONS_PAGE_SIZE + 1);
  const page = toPage(
    rows.map((r) => ({ ...r, createdAt: r.lastMessageAt! })),
    CONVERSATIONS_PAGE_SIZE,
  );
  return {
    items: page.items.map((r) => toConversationSummary(env, r, user.id)),
    nextCursor: page.nextCursor,
  };
}
