import { and, eq, sql } from 'drizzle-orm';
import { requireUser } from '../../auth';
import type { AuthEnv } from '../../auth/api/auth-env';
import { getDb } from '../../../shared/db/client';
import { newId } from '../../../shared/db/id';
import { getRequestEnv } from '../../../shared/db/request';
import { conversations, messages, stories } from '../../../shared/db/schema';
import { AppError } from '../../../shared/errors';
import { contentVisibleCondition } from '../../../shared/db/visibility';
import { consume } from '../../../shared/security/rate-limit';
import type { StorageEnv } from '../../../shared/storage';
import {
  ensureConversationStatements,
  giveBackMessageCount,
  messageRows,
  toMessageView,
} from '../db/queries';
import {
  fieldErrorsOf,
  HOURLY_LIMIT,
  isId,
  replyToStoryInput,
  SELF_STORY_MESSAGE,
  type MessageView,
} from '../model/schema';

export type ReplyToStoryDeps = { env?: AuthEnv & StorageEnv; headers: Headers; now?: number };

const WINDOW_SEC = 3600;
const nul = (name: string) => sql`NULL`.as(name);

/**
 * A reply to someone's story, sent as a `story_reply` message into the DM with its author (the
 * conversation is made when there is none). Order: login, input shape, the story (NOT_FOUND unless
 * `expires_at > now`; the dm slice reads the `stories` table by primary key and never imports the
 * story slice), my own story (VALIDATION), a repeat of the same `clientRequestId` (returns the
 * first result, not counted), the hourly limit shared with `sendMessage`, then one `db.batch`:
 * the conversation and members, the row, `last_message_at` and a read of the row.
 */
export async function replyToStory(input: unknown, deps: ReplyToStoryDeps): Promise<MessageView> {
  const env = deps.env ?? (await getRequestEnv<AuthEnv & StorageEnv>());
  const user = await requireUser(deps.headers, { env });

  const parsed = replyToStoryInput.safeParse(input);
  if (!parsed.success) {
    const fieldErrors = fieldErrorsOf(parsed.error);
    throw new AppError('VALIDATION', { fieldErrors, message: Object.values(fieldErrors)[0]?.[0] });
  }
  const { storyId, body, clientRequestId } = parsed.data;
  if (!isId(storyId)) throw new AppError('NOT_FOUND');

  const db = getDb(env);
  const now = deps.now ?? Date.now();
  const [story] = await db
    .select({ authorId: stories.authorId, expiresAt: stories.expiresAt })
    .from(stories)
    // A story of a person the user is blocked with is not found (ADR-0081); no extra query.
    .where(and(eq(stories.id, storyId), contentVisibleCondition(user.id, stories.authorId)));
  if (!story || story.expiresAt.getTime() <= now) throw new AppError('NOT_FOUND');
  if (story.authorId === user.id) {
    throw new AppError('VALIDATION', {
      fieldErrors: { storyId: [SELF_STORY_MESSAGE] },
      message: SELF_STORY_MESSAGE,
    });
  }

  const saved = () =>
    messageRows(db, user.id)
      .where(and(eq(messages.senderId, user.id), eq(messages.clientRequestId, clientRequestId)))
      .limit(1)
      .then(([row]) => row ?? null);
  const earlier = await saved();
  if (earlier) return sameReply(env, earlier, user.id);

  await consume(`message:user:${user.id}`, HOURLY_LIMIT, WINDOW_SEC, 1, { db, now });

  const id = newId();
  const { key, statements } = ensureConversationStatements(db, user.id, story.authorId, now);
  const [, , , , , rows] = await db.batch([
    ...statements,
    db
      .insert(messages)
      .select(
        db
          .select({
            id: sql<string>`${id}`.as('id'),
            conversationId: conversations.id,
            senderId: sql<string>`${user.id}`.as('sender_id'),
            kind: sql<'story_reply'>`'story_reply'`.as('kind'),
            body: sql<string>`${body}`.as('body'),
            mediaKey: nul('media_key'),
            mediaWidth: nul('media_width'),
            mediaHeight: nul('media_height'),
            mediaThumbhash: nul('media_thumbhash'),
            postId: nul('post_id'),
            storyId: sql<string>`${storyId}`.as('story_id'),
            clientRequestId: sql<string>`${clientRequestId}`.as('client_request_id'),
            createdAt: sql<number>`${now}`.as('created_at'),
          })
          .from(conversations)
          .where(eq(conversations.pairKey, key)),
      )
      .onConflictDoNothing(),
    db
      .update(conversations)
      .set({ lastMessageAt: sql`max(coalesce(${conversations.lastMessageAt}, 0), ${now})` })
      .where(eq(conversations.pairKey, key)),
    messageRows(db, user.id)
      .where(and(eq(messages.senderId, user.id), eq(messages.clientRequestId, clientRequestId)))
      .limit(1),
  ]);
  const row = rows[0];
  if (!row) throw new Error('story reply not found after insert');
  if (row.id !== id) {
    // A second call with the same id raced this one and won: its message is the result, and this
    // call's count is given back so the pair counts once.
    await giveBackMessageCount(db, user.id, now);
  }
  return sameReply(env, row, user.id);
}

/** A `clientRequestId` already used for another kind of message is a bad input, not a result. */
function sameReply(
  env: AuthEnv & StorageEnv,
  row: Parameters<typeof toMessageView>[1],
  viewerId: string,
): MessageView {
  if (row.kind !== 'story_reply') {
    throw new AppError('VALIDATION', { fieldErrors: { clientRequestId: ['使用済みの ID です'] } });
  }
  return toMessageView(env, row, viewerId);
}
