import { and, eq, ne, sql, type SQL } from 'drizzle-orm';
import { alias } from 'drizzle-orm/sqlite-core';
import type { Db } from '../../../shared/db/client';
import { conversationMembers, conversations, messages, users } from '../../../shared/db/schema';
import { avatarUrl, type StorageEnv } from '../../../shared/storage';
import type { ConversationSummary, MessageImage, MessageView } from '../model/schema';

type AvatarEnv = Pick<StorageEnv, 'S3_ENDPOINT' | 'S3_BUCKET'> & { S3_PUBLIC_BASE_URL?: string };

export type Peer = {
  id: string;
  username: string;
  displayName: string;
  avatarKey: string | null;
};

/**
 * The other member of a conversation that `userId` belongs to, or null when `userId` is not a
 * member, the conversation does not exist, or the other member is gone (a deleted user's row
 * cascades away; such a conversation is shown to nobody). One query: this is the membership check.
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
    .where(and(eq(mine.conversationId, conversationId), eq(mine.userId, userId)))
    .limit(1);
  if (!row) return null;
  const { anchorMs, ...peer } = row;
  return { ...peer, anchorCreatedAt: anchorMs === null ? null : new Date(anchorMs) };
}

/** The columns every message read selects, joined with its sender. */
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
};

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
};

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
    createdAt: row.createdAt.toISOString(),
    mine: row.senderId === viewerId,
  };
}

/**
 * The conversations of `userId` with the other member and the latest message, one row each. The
 * caller adds its own `where` (a conversation id, or the list's filter and cursor), order and limit.
 * An inner join on the other member hides a conversation whose other member is gone.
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
    .where(and(eq(mine.userId, userId), where));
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
  };
}
