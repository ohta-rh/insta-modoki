import { eq, sql } from 'drizzle-orm';
import { requireUser } from '../../auth';
import type { AuthEnv } from '../../auth/api/auth-env';
import { lookupUsername } from '../../profile';
import { getDb } from '../../../shared/db/client';
import { newId } from '../../../shared/db/id';
import { getRequestEnv } from '../../../shared/db/request';
import { conversationMembers, conversations, users } from '../../../shared/db/schema';
import { AppError } from '../../../shared/errors';
import { pairKey } from '../model/pair-key';
import { fieldErrorsOf, SELF_MESSAGE, startConversationInput } from '../model/schema';

export type StartConversationDeps = { env?: AuthEnv; headers: Headers; now?: number };

/**
 * The conversation between the signed-in user and `username`, made if it does not exist. One
 * `db.batch` creates the row and both members (every insert ignores a conflict) and reads the id,
 * so any number of simultaneous calls from either side end on the same row (`pair_key` is unique).
 */
export async function startConversation(
  input: unknown,
  deps: StartConversationDeps,
): Promise<{ conversationId: string }> {
  const env = deps.env ?? (await getRequestEnv<AuthEnv>());
  const user = await requireUser(deps.headers, { env });

  const parsed = startConversationInput.safeParse(input);
  const username = parsed.success ? lookupUsername(parsed.data.username) : null;
  if (!parsed.success || username === null) {
    throw new AppError('VALIDATION', {
      fieldErrors: parsed.success
        ? { username: ['ユーザー名を確認してください'] }
        : fieldErrorsOf(parsed.error),
    });
  }
  if (username === user.username.toLowerCase()) {
    throw new AppError('VALIDATION', {
      fieldErrors: { username: [SELF_MESSAGE] },
      message: SELF_MESSAGE,
    });
  }

  const db = getDb(env);
  const [peer] = await db.select({ id: users.id }).from(users).where(eq(users.username, username));
  if (!peer) throw new AppError('NOT_FOUND');

  const key = pairKey(user.id, peer.id);
  const member = (userId: string) =>
    db
      .insert(conversationMembers)
      .select(
        db
          .select({
            conversationId: conversations.id,
            userId: sql<string>`${userId}`.as('user_id'),
            lastReadAt: sql`NULL`.as('last_read_at'),
          })
          .from(conversations)
          .where(eq(conversations.pairKey, key)),
      )
      .onConflictDoNothing();
  const [, , , found] = await db.batch([
    db
      .insert(conversations)
      .values({ id: newId(), pairKey: key, createdAt: new Date(deps.now ?? Date.now()) })
      .onConflictDoNothing(),
    member(user.id),
    member(peer.id),
    db.select({ id: conversations.id }).from(conversations).where(eq(conversations.pairKey, key)),
  ]);
  const row = found[0];
  if (!row) throw new Error('conversation not found after insert');
  return { conversationId: row.id };
}
