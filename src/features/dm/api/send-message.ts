import { and, eq, sql } from 'drizzle-orm';
import { requireUser } from '../../auth';
import type { AuthEnv } from '../../auth/api/auth-env';
import { getDb, type Db } from '../../../shared/db/client';
import { newId } from '../../../shared/db/id';
import { getRequestEnv } from '../../../shared/db/request';
import {
  conversationMembers,
  conversations,
  messages,
  rateLimits,
  users,
} from '../../../shared/db/schema';
import { AppError } from '../../../shared/errors';
import { consume } from '../../../shared/security/rate-limit';
import type { StorageEnv } from '../../../shared/storage';
import { findPeer, messageColumns, toMessageView } from '../db/queries';
import {
  fieldErrorsOf,
  HOURLY_LIMIT,
  isId,
  sendMessageInput,
  type MessageView,
} from '../model/schema';

export type SendMessageDeps = { env?: AuthEnv & StorageEnv; headers: Headers; now?: number };

const WINDOW_SEC = 3600;
const nul = (name: string) => sql`NULL`.as(name);

async function messageOf(db: Db, senderId: string, clientRequestId: string) {
  const [row] = await db
    .select(messageColumns)
    .from(messages)
    .innerJoin(users, eq(users.id, messages.senderId))
    .where(and(eq(messages.senderId, senderId), eq(messages.clientRequestId, clientRequestId)))
    .limit(1);
  return row ?? null;
}

/**
 * Sends a text message. Order: login, input shape, membership (NOT_FOUND for a stranger), a repeat
 * of the same `clientRequestId` (returns the first result, not counted), the hourly limit, then
 * one `db.batch`: the row (inserted only while the sender is a member), `last_message_at`, and a
 * read of the row. A call that lost a race on the same `clientRequestId` gives its count back.
 */
export async function sendMessage(input: unknown, deps: SendMessageDeps): Promise<MessageView> {
  const env = deps.env ?? (await getRequestEnv<AuthEnv & StorageEnv>());
  const user = await requireUser(deps.headers, { env });

  const parsed = sendMessageInput.safeParse(input);
  if (!parsed.success) {
    const fieldErrors = fieldErrorsOf(parsed.error);
    throw new AppError('VALIDATION', { fieldErrors, message: Object.values(fieldErrors)[0]?.[0] });
  }
  const { conversationId, body, clientRequestId } = parsed.data;
  if (!isId(conversationId)) throw new AppError('NOT_FOUND');

  const db = getDb(env);
  if (!(await findPeer(db, conversationId, user.id))) throw new AppError('NOT_FOUND');

  const earlier = await messageOf(db, user.id, clientRequestId);
  if (earlier) return sameConversation(env, earlier, user.id, conversationId);

  const now = deps.now ?? Date.now();
  await consume(`message:user:${user.id}`, HOURLY_LIMIT, WINDOW_SEC, 1, { db, now });

  const id = newId();
  await db.batch([
    db
      .insert(messages)
      .select(
        db
          .select({
            id: sql<string>`${id}`.as('id'),
            conversationId: conversationMembers.conversationId,
            senderId: conversationMembers.userId,
            kind: sql<'text'>`'text'`.as('kind'),
            body: sql<string>`${body}`.as('body'),
            mediaKey: nul('media_key'),
            mediaWidth: nul('media_width'),
            mediaHeight: nul('media_height'),
            mediaThumbhash: nul('media_thumbhash'),
            postId: nul('post_id'),
            storyId: nul('story_id'),
            clientRequestId: sql<string>`${clientRequestId}`.as('client_request_id'),
            createdAt: sql<number>`${now}`.as('created_at'),
          })
          .from(conversationMembers)
          .where(
            and(
              eq(conversationMembers.conversationId, conversationId),
              eq(conversationMembers.userId, user.id),
            ),
          ),
      )
      .onConflictDoNothing(),
    db
      .update(conversations)
      .set({ lastMessageAt: sql`max(coalesce(${conversations.lastMessageAt}, 0), ${now})` })
      .where(eq(conversations.id, conversationId)),
  ]);

  const saved = await messageOf(db, user.id, clientRequestId);
  if (!saved) throw new AppError('NOT_FOUND'); // the membership went away between the check and the insert
  if (saved.id !== id) {
    // A second call with the same id raced this one and won: its message is the result, and this
    // call's count is given back so the pair counts once.
    const windowStart = Math.floor(now / (WINDOW_SEC * 1000)) * WINDOW_SEC * 1000;
    await db
      .update(rateLimits)
      .set({ count: sql`max(${rateLimits.count} - 1, 0)` })
      .where(
        and(eq(rateLimits.key, `message:user:${user.id}`), eq(rateLimits.windowStart, windowStart)),
      );
  }
  return sameConversation(env, saved, user.id, conversationId);
}

/** A `clientRequestId` already used for another conversation is a bad input, not a result. */
function sameConversation(
  env: AuthEnv & StorageEnv,
  row: Parameters<typeof toMessageView>[1],
  viewerId: string,
  conversationId: string,
): MessageView {
  if (row.conversationId !== conversationId) {
    throw new AppError('VALIDATION', { fieldErrors: { clientRequestId: ['使用済みの ID です'] } });
  }
  return toMessageView(env, row, viewerId);
}
