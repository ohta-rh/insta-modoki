import { and, desc, eq } from 'drizzle-orm';
import { requireUser } from '../../auth';
import type { AuthEnv } from '../../auth/api/auth-env';
import { getDb } from '../../../shared/db/client';
import { keysetBefore, readCursor, toPage } from '../../../shared/db/cursor';
import { getRequestEnv } from '../../../shared/db/request';
import { messages, users } from '../../../shared/db/schema';
import { AppError } from '../../../shared/errors';
import type { StorageEnv } from '../../../shared/storage';
import { findPeer, messageColumns, toMessageView } from '../db/queries';
import {
  isId,
  listMessagesInput,
  MESSAGES_PAGE_SIZE,
  type MessageView,
  type Page,
} from '../model/schema';

export type ListMessagesDeps = { env?: AuthEnv & StorageEnv; headers: Headers };

/** One page (30) of a conversation's messages, newest first (ties: larger id first). */
export async function listMessages(
  input: unknown,
  deps: ListMessagesDeps,
): Promise<Page<MessageView>> {
  const env = deps.env ?? (await getRequestEnv<AuthEnv & StorageEnv>());
  const user = await requireUser(deps.headers, { env });
  const parsed = listMessagesInput.safeParse(input);
  if (!parsed.success) throw new AppError('VALIDATION');
  const { conversationId } = parsed.data;
  if (!isId(conversationId)) throw new AppError('NOT_FOUND');
  const db = getDb(env);
  if (!(await findPeer(db, conversationId, user.id))) throw new AppError('NOT_FOUND');
  const cursor = readCursor(parsed.data.cursor);

  const rows = await db
    .select(messageColumns)
    .from(messages)
    .innerJoin(users, eq(users.id, messages.senderId))
    .where(
      and(
        eq(messages.conversationId, conversationId),
        keysetBefore(messages.createdAt, messages.id, cursor),
      ),
    )
    .orderBy(desc(messages.createdAt), desc(messages.id))
    .limit(MESSAGES_PAGE_SIZE + 1);
  const page = toPage(rows, MESSAGES_PAGE_SIZE);
  return {
    items: page.items.map((r) => toMessageView(env, r, user.id)),
    nextCursor: page.nextCursor,
  };
}
