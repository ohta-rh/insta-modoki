import { and, eq, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/sqlite-core';
import type { Db } from '../../../shared/db/client';
import { conversationMembers, conversations } from '../../../shared/db/schema';
import { profileVisibleCondition } from '../../../shared/db/visibility';
import type { DmEvent } from '../model/live';

/**
 * What the DM stream compares between ticks: the newest `last_message_at` over the user's
 * conversations, and the newest `last_read_at` of the people they talk to. One query, one bound
 * value (`conversation_members_user_conversation_idx` and the primary key). Conversations with a
 * person the user is blocked with do not count (ADR-0081).
 */
export async function latestDmKey(db: Db, userId: string): Promise<DmEvent> {
  const peer = alias(conversationMembers, 'peer');
  const [row] = await db
    .select({
      m: sql<number | null>`max(${conversations.lastMessageAt})`,
      r: sql<number | null>`max(${peer.lastReadAt})`,
    })
    .from(conversationMembers)
    .innerJoin(conversations, eq(conversations.id, conversationMembers.conversationId))
    .innerJoin(
      peer,
      sql`${peer.conversationId} = ${conversationMembers.conversationId} AND ${peer.userId} <> ${conversationMembers.userId}`,
    )
    .where(
      and(eq(conversationMembers.userId, userId), profileVisibleCondition(userId, peer.userId)),
    );
  return { lastMessageAt: row?.m ?? null, peerReadAt: row?.r ?? null };
}
