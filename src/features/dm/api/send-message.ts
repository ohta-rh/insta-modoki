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
  posts,
  rateLimits,
  users,
} from '../../../shared/db/schema';
import { AppError } from '../../../shared/errors';
import { consume } from '../../../shared/security/rate-limit';
import {
  getPrivateStorageClient,
  headObject,
  type StorageClient,
  type StorageEnv,
} from '../../../shared/storage';
import { findPeer, messageRows, toMessageView } from '../db/queries';
import {
  fieldErrorsOf,
  MEDIA_KEY_MESSAGE,
  HOURLY_LIMIT,
  isId,
  sendMessageInput,
  type MessageView,
} from '../model/schema';

export type SendMessageDeps = { env?: AuthEnv & StorageEnv; headers: Headers; now?: number };

const WINDOW_SEC = 3600;
const nul = (name: string) => sql`NULL`.as(name);

async function messageOf(db: Db, senderId: string, clientRequestId: string) {
  const [row] = await messageRows(db)
    .where(and(eq(messages.senderId, senderId), eq(messages.clientRequestId, clientRequestId)))
    .limit(1);
  return row ?? null;
}

/**
 * Sends a text message, a photo or a shared post. Order: login, input shape, membership (NOT_FOUND for a stranger), a repeat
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
  const data = parsed.data;
  const { conversationId, clientRequestId } = data;
  if (!isId(conversationId)) throw new AppError('NOT_FOUND');

  const db = getDb(env);
  if (!(await findPeer(db, conversationId, user.id))) throw new AppError('NOT_FOUND');

  const earlier = await messageOf(db, user.id, clientRequestId);
  if (earlier) return sameConversation(env, earlier, user.id, conversationId);

  const photo = data.kind === 'image' ? data : null;
  const shared = data.kind === 'post' ? data : null;
  if (shared && !isId(shared.postId)) throw new AppError('NOT_FOUND');
  if (photo) await checkPhotoFiles(env, user.id, photo.mediaKey);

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
            kind: sql<'text' | 'image' | 'post'>`${photo ? 'image' : shared ? 'post' : 'text'}`.as(
              'kind',
            ),
            body: sql<string>`${data.kind === undefined || data.kind === 'text' ? data.body : ''}`.as(
              'body',
            ),
            mediaKey: photo ? sql`${photo.mediaKey}`.as('media_key') : nul('media_key'),
            mediaWidth: photo ? sql`${photo.width}`.as('media_width') : nul('media_width'),
            mediaHeight: photo ? sql`${photo.height}`.as('media_height') : nul('media_height'),
            mediaThumbhash: photo
              ? sql`${photo.thumbhash}`.as('media_thumbhash')
              : nul('media_thumbhash'),
            postId: shared ? sql`${shared.postId}`.as('post_id') : nul('post_id'),
            storyId: nul('story_id'),
            clientRequestId: sql<string>`${clientRequestId}`.as('client_request_id'),
            createdAt: sql<number>`${now}`.as('created_at'),
          })
          .from(conversationMembers)
          .where(
            and(
              eq(conversationMembers.conversationId, conversationId),
              eq(conversationMembers.userId, user.id),
              // A post that does not exist inserts nothing (and the FK would refuse it anyway).
              shared
                ? sql`EXISTS (SELECT 1 FROM ${posts} WHERE ${posts.id} = ${shared.postId})`
                : undefined,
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
  const giveBack = async () => {
    const windowStart = Math.floor(now / (WINDOW_SEC * 1000)) * WINDOW_SEC * 1000;
    const mine = and(
      eq(rateLimits.key, `message:user:${user.id}`),
      eq(rateLimits.windowStart, windowStart),
    );
    // `rate_limits.count` is at least 1: a window whose only count is given back loses its row.
    await db.batch([
      db.delete(rateLimits).where(and(mine, sql`${rateLimits.count} <= 1`)),
      db
        .update(rateLimits)
        .set({ count: sql`${rateLimits.count} - 1` })
        .where(and(mine, sql`${rateLimits.count} > 1`)),
    ]);
  };
  if (!saved && photo) {
    // The partial UNIQUE on media_key refused the row: another message already uses this photo.
    await giveBack();
    throw mediaKeyError();
  }
  if (!saved && shared) {
    await giveBack();
    throw new AppError('NOT_FOUND'); // the post is gone
  }
  if (!saved) throw new AppError('NOT_FOUND'); // the membership went away between the check and the insert
  if (saved.id !== id) {
    // A second call with the same id raced this one and won: its message is the result, and this
    // call's count is given back so the pair counts once.
    await giveBack();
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

const mediaKeyError = () =>
  new AppError('VALIDATION', { fieldErrors: { mediaKey: [MEDIA_KEY_MESSAGE] } });

const UUID_V7 = '[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[0-9a-f]{4}-[0-9a-f]{12}';
const VARIANT_FILES = ['orig', 'w320', 'w640', 'w1080'] as const;

/**
 * The photo's key must be the sender's own (`dm/<session user id>/<UUIDv7>`) and its 4 files must
 * be in the private bucket as `image/webp`; anything else is VALIDATION on `mediaKey`.
 */
async function checkPhotoFiles(env: StorageEnv, userId: string, mediaKey: string): Promise<void> {
  if (!new RegExp(`^dm/${userId}/${UUID_V7}$`).test(mediaKey)) throw mediaKeyError();
  const client: StorageClient = getPrivateStorageClient(env);
  const infos = await Promise.all(
    VARIANT_FILES.map((name) => headObject(client, `${mediaKey}/${name}.webp`)),
  );
  if (infos.some((info) => !info || info.contentType !== 'image/webp')) throw mediaKeyError();
}
