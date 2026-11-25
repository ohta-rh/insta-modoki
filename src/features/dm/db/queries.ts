import { and, eq, ne } from 'drizzle-orm';
import { alias } from 'drizzle-orm/sqlite-core';
import type { Db } from '../../../shared/db/client';
import { conversationMembers, messages, users } from '../../../shared/db/schema';
import { avatarUrl, type StorageEnv } from '../../../shared/storage';
import type { MessageView } from '../model/schema';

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
): Promise<Peer | null> {
  const mine = alias(conversationMembers, 'mine');
  const [row] = await db
    .select({
      id: users.id,
      username: users.username,
      displayName: users.displayName,
      avatarKey: users.avatarKey,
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
  return row ?? null;
}

/** The columns every message read selects, joined with its sender. */
export const messageColumns = {
  id: messages.id,
  conversationId: messages.conversationId,
  senderId: messages.senderId,
  kind: messages.kind,
  body: messages.body,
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
  createdAt: Date;
  username: string;
  displayName: string;
  avatarKey: string | null;
};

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
    createdAt: row.createdAt.toISOString(),
    mine: row.senderId === viewerId,
  };
}
