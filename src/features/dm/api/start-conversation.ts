import { and, eq } from 'drizzle-orm';
import { requireUser } from '../../auth';
import type { AuthEnv } from '../../auth/api/auth-env';
import { lookupUsername } from '../../profile';
import { getDb } from '../../../shared/db/client';
import { getRequestEnv } from '../../../shared/db/request';
import { conversations, users } from '../../../shared/db/schema';
import { AppError } from '../../../shared/errors';
import { profileVisibleCondition } from '../../../shared/db/visibility';
import { ensureConversationStatements } from '../db/queries';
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
  // A person the user is blocked with does not exist for them (ADR-0081).
  const [peer] = await db
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.username, username), profileVisibleCondition(user.id, users.id)));
  if (!peer) throw new AppError('NOT_FOUND');

  const { key, statements } = ensureConversationStatements(
    db,
    user.id,
    peer.id,
    deps.now ?? Date.now(),
  );
  const [, , , found] = await db.batch([
    ...statements,
    db.select({ id: conversations.id }).from(conversations).where(eq(conversations.pairKey, key)),
  ]);
  const row = found[0];
  if (!row) throw new Error('conversation not found after insert');
  return { conversationId: row.id };
}
