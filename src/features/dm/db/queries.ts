import { and, eq, ne, sql, type SQL } from 'drizzle-orm';
import { alias } from 'drizzle-orm/sqlite-core';
import type { Db } from '../../../shared/db/client';
import { newId } from '../../../shared/db/id';
import {
  conversationMembers,
  conversations,
  media,
  messages,
  posts,
  rateLimits,
  users,
} from '../../../shared/db/schema';
import { contentVisibleCondition, profileVisibleCondition } from '../../../shared/db/visibility';
import { pairKey } from '../model/pair-key';
import { avatarUrl, mediaSrcset, type StorageEnv } from '../../../shared/storage';
import type { ConversationSummary, MessageImage, MessageView, SharedPost } from '../model/schema';

type AvatarEnv = Pick<StorageEnv, 'S3_ENDPOINT' | 'S3_BUCKET'> & { S3_PUBLIC_BASE_URL?: string };

export type Peer = {
  id: string;
  username: string;
  displayName: string;
  avatarKey: string | null;
};

/**
 * The other member of a conversation that `userId` belongs to, or null when `userId` is not a
 * member, the conversation does not exist, the other member is gone (a deleted user's row
 * cascades away; such a conversation is shown to nobody), or `userId` is blocked with the other
 * member in either direction (ADR-0081: the conversation stays, but is as if it did not exist).
 * One query: this is the membership check.
 */
export async function findPeer(
  db: Db,
  conversationId: string,
  userId: string,
  /** When given, also reads the time of that message of this conversation (null when it is not one). */
  anchorId?: string,
): Promise<(Peer & { anchorCreatedAt: Date | null }) | null> {
  const mine = alias(conversationMembers, 'mine');
  const [row] = await db
    .select({
      id: users.id,
      username: users.username,
      displayName: users.displayName,
      avatarKey: users.avatarKey,
      anchorMs:
        anchorId === undefined
          ? sql<number | null>`NULL`
          : sql<
              number | null
            >`(SELECT ${messages.createdAt} FROM ${messages} WHERE ${messages.id} = ${anchorId} AND ${messages.conversationId} = ${conversationId})`,
    })
    .from(mine)
    .innerJoin(
      conversationMembers,
      and(
        eq(conversationMembers.conversationId, mine.conversationId),
        ne(conversationMembers.userId, mine.userId),
      ),
    )
    .innerJoin(users, eq(users.id, conversationMembers.userId))
    .where(
      and(
        eq(mine.conversationId, conversationId),
        eq(mine.userId, userId),
        profileVisibleCondition(userId, users.id),
      ),
    )
    .limit(1);
  if (!row) return null;
  const { anchorMs, ...peer } = row;
  return { ...peer, anchorCreatedAt: anchorMs === null ? null : new Date(anchorMs) };
}

const postAuthor = alias(users, 'post_author');

/** The columns every message read selects, joined with its sender and its shared post. */
export const messageColumns = {
  id: messages.id,
  conversationId: messages.conversationId,
  senderId: messages.senderId,
  kind: messages.kind,
  body: messages.body,
  mediaWidth: messages.mediaWidth,
  mediaHeight: messages.mediaHeight,
  mediaThumbhash: messages.mediaThumbhash,
  createdAt: messages.createdAt,
  username: users.username,
  displayName: users.displayName,
  avatarKey: users.avatarKey,
  // Aliased: inside a `db.batch` D1 returns rows keyed by column name, so a second `id` (and a second
  // `username`) would overwrite the message's own.
  sharedPostId: sql<string | null>`${posts.id}`.as('shared_post_id'),
  sharedCaption: posts.caption,
  sharedAuthorUsername: sql<string | null>`${postAuthor.username}`.as('shared_author_username'),
  coverType: media.type,
  coverKey: media.storageKey,
  coverWidth: media.width,
  coverHeight: media.height,
  coverAltText: media.altText,
  coverThumbhash: media.thumbhash,
};

/**
 * Every message read starts here: the message, its sender, and (left joins, so no extra query)
 * the shared post with its author and first photo, and whether `viewerId` may see that author
 * (ADR-0081). The caller adds `where`, order and limit.
 */
export function messageRows(db: Db, viewerId: string) {
  return db
    .select({
      ...messageColumns,
      sharedVisible: sql<number | null>`${contentVisibleCondition(viewerId, posts.authorId)}`.as(
        'shared_visible',
      ),
    })
    .from(messages)
    .innerJoin(users, eq(users.id, messages.senderId))
    .leftJoin(posts, eq(posts.id, messages.postId))
    .leftJoin(postAuthor, eq(postAuthor.id, posts.authorId))
    .leftJoin(media, and(eq(media.postId, posts.id), eq(media.position, 0)));
}

export type MessageRow = {
  id: string;
  conversationId: string;
  senderId: string;
  kind: MessageView['kind'];
  body: string;
  mediaWidth: number | null;
  mediaHeight: number | null;
  mediaThumbhash: string | null;
  createdAt: Date;
  username: string;
  displayName: string;
  avatarKey: string | null;
  sharedPostId: string | null;
  sharedCaption: string | null;
  sharedAuthorUsername: string | null;
  coverType: 'image' | 'video' | null;
  coverKey: string | null;
  coverWidth: number | null;
  coverHeight: number | null;
  coverAltText: string | null;
  coverThumbhash: string | null;
  /** Whether the viewer may see the shared post's author; 1 or 0 (NULL, or 1, when there is no post). */
  sharedVisible: number | null;
};

const EXCERPT_LENGTH = 60;
/** The unread count stops here; the list shows 「未読 99+ 件」 for it. */
export const UNREAD_CAP = 100;

/** The first 60 code points of a caption; a longer one ends with 「…」. */
function captionExcerpt(caption: string): string {
  const chars = Array.from(caption);
  return chars.length > EXCERPT_LENGTH ? `${chars.slice(0, EXCERPT_LENGTH).join('')}…` : caption;
}

function toSharedPost(env: AvatarEnv, row: MessageRow): SharedPost | null {
  if (row.kind !== 'post') return null;
  if (!row.sharedPostId) return { deleted: true };
  // A post of a person the viewer is blocked with is not shown, and nothing of it leaves (ADR-0081).
  if (!row.sharedVisible) return { hidden: true };
  if (
    !row.coverKey ||
    !row.coverType ||
    !row.coverWidth ||
    !row.coverHeight ||
    !row.coverThumbhash ||
    row.sharedAuthorUsername === null
  ) {
    return { deleted: true };
  }
  return {
    postId: row.sharedPostId,
    cover: {
      type: row.coverType,
      width: row.coverWidth,
      height: row.coverHeight,
      altText: row.coverAltText ?? '',
      thumbhash: row.coverThumbhash,
      srcset: mediaSrcset(env, row.coverKey),
    },
    authorUsername: row.sharedAuthorUsername,
    captionExcerpt: captionExcerpt(row.sharedCaption ?? ''),
  };
}

/** The photo of a message as the screen gets it: sizes and the app's own URLs, never the storage key. */
function toMessageImage(row: MessageRow): MessageImage | null {
  if (row.kind !== 'image' || !row.mediaWidth || !row.mediaHeight || !row.mediaThumbhash) {
    return null;
  }
  const url = (size: string) => `/api/direct/media/${row.id}/${size}`;
  return {
    width: row.mediaWidth,
    height: row.mediaHeight,
    thumbhash: row.mediaThumbhash,
    srcset: { w320: url('w320'), w640: url('w640'), w1080: url('w1080') },
  };
}

export function toMessageView(env: AvatarEnv, row: MessageRow, viewerId: string): MessageView {
  return {
    id: row.id,
    conversationId: row.conversationId,
    sender: {
      username: row.username,
      displayName: row.displayName,
      avatarUrl: avatarUrl(env, row.avatarKey),
    },
    kind: row.kind,
    body: row.body,
    image: toMessageImage(row),
    sharedPost: toSharedPost(env, row),
    createdAt: row.createdAt.toISOString(),
    mine: row.senderId === viewerId,
  };
}

/**
 * The conversations of `userId` with the other member and the latest message, one row each. The
 * caller adds its own `where` (a conversation id, or the list's filter and cursor), order and limit.
 * An inner join on the other member hides a conversation whose other member is gone, and the
 * visibility condition one whose other member `userId` is blocked with (ADR-0081).
 */
export function conversationRows(db: Db, userId: string, where: SQL | undefined) {
  const mine = alias(conversationMembers, 'mine');
  return db
    .select({
      id: conversations.id,
      lastMessageAt: conversations.lastMessageAt,
      peerUsername: users.username,
      peerDisplayName: users.displayName,
      peerAvatarKey: users.avatarKey,
      lastKind: messages.kind,
      lastBody: messages.body,
      lastCreatedAt: messages.createdAt,
      lastSenderId: messages.senderId,
      peerLastReadAt: conversationMembers.lastReadAt,
      // The peer's messages after my last read, counted up to 100 (the inner LIMIT stops the scan).
      unreadCount: sql<number>`(SELECT count(*) FROM (SELECT 1 FROM messages m3 WHERE m3.conversation_id = ${conversations.id} AND m3.sender_id <> ${userId} AND m3.created_at > coalesce(${mine.lastReadAt}, 0) LIMIT ${UNREAD_CAP}))`,
    })
    .from(mine)
    .innerJoin(conversations, eq(conversations.id, mine.conversationId))
    .innerJoin(
      conversationMembers,
      and(
        eq(conversationMembers.conversationId, conversations.id),
        ne(conversationMembers.userId, mine.userId),
      ),
    )
    .innerJoin(users, eq(users.id, conversationMembers.userId))
    .leftJoin(
      messages,
      sql`${messages.id} = (SELECT m2.id FROM messages m2 WHERE m2.conversation_id = ${conversations.id} ORDER BY m2.created_at DESC, m2.id DESC LIMIT 1)`,
    )
    .where(and(eq(mine.userId, userId), profileVisibleCondition(userId, users.id), where));
}

export type ConversationRow = Awaited<ReturnType<typeof conversationRows>>[number];

export function toConversationSummary(
  env: AvatarEnv,
  row: ConversationRow,
  viewerId: string,
): ConversationSummary {
  return {
    id: row.id,
    peer: {
      username: row.peerUsername,
      displayName: row.peerDisplayName,
      avatarUrl: avatarUrl(env, row.peerAvatarKey),
    },
    lastMessage:
      row.lastKind && row.lastBody !== null && row.lastCreatedAt && row.lastSenderId
        ? {
            kind: row.lastKind,
            body: row.lastBody,
            createdAt: row.lastCreatedAt.toISOString(),
            mine: row.lastSenderId === viewerId,
          }
        : null,
    lastMessageAt: row.lastMessageAt ? row.lastMessageAt.toISOString() : null,
    unreadCount: Number(row.unreadCount),
  };
}

/** The summary plus when the peer last read, for the conversation screen's 「既読」. */
export function toConversationDetail(
  env: AvatarEnv,
  row: ConversationRow,
  viewerId: string,
): ConversationSummary & { peerLastReadAt: string | null } {
  return {
    ...toConversationSummary(env, row, viewerId),
    peerLastReadAt: row.peerLastReadAt ? row.peerLastReadAt.toISOString() : null,
  };
}

/**
 * The three statements that make sure the conversation between `a` and `b` exists with both
 * members; each ignores a conflict (`pair_key` is unique), so any number of simultaneous calls
 * from either side end on the same rows. Put them first in a `db.batch`; the caller reads or
 * writes through `key`.
 */
export function ensureConversationStatements(db: Db, a: string, b: string, now: number) {
  const key = pairKey(a, b);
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
  return {
    key,
    statements: [
      db
        .insert(conversations)
        .values({ id: newId(), pairKey: key, createdAt: new Date(now) })
        .onConflictDoNothing(),
      member(a),
      member(b),
    ] as const,
  };
}

const MESSAGE_WINDOW_MS = 3_600_000;

/**
 * Gives back one count of `message:user:<id>` in the window of `now`: a send that lost a race or
 * inserted nothing must not be counted. `rate_limits.count` is at least 1, so a window whose
 * only count is given back loses its row.
 */
export async function giveBackMessageCount(db: Db, userId: string, now: number): Promise<void> {
  const windowStart = Math.floor(now / MESSAGE_WINDOW_MS) * MESSAGE_WINDOW_MS;
  const mine = and(
    eq(rateLimits.key, `message:user:${userId}`),
    eq(rateLimits.windowStart, windowStart),
  );
  await db.batch([
    db.delete(rateLimits).where(and(mine, sql`${rateLimits.count} <= 1`)),
    db
      .update(rateLimits)
      .set({ count: sql`${rateLimits.count} - 1` })
      .where(and(mine, sql`${rateLimits.count} > 1`)),
  ]);
}
