import { sql } from 'drizzle-orm';
import {
  check,
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
  uniqueIndex,
} from 'drizzle-orm/sqlite-core';
import { posts } from '../../../shared/db/schema/posts';
import { users } from '../../../shared/db/schema/users';

export const conversations = sqliteTable(
  'conversations',
  {
    id: text('id').primaryKey(),
    /** The two user ids, the smaller first, joined by ':' (model/pair-key.ts). */
    pairKey: text('pair_key').notNull(),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
    /** Null until the first message. */
    lastMessageAt: integer('last_message_at', { mode: 'timestamp_ms' }),
  },
  (t) => [uniqueIndex('conversations_pair_key_unique').on(t.pairKey)],
);

export const conversationMembers = sqliteTable(
  'conversation_members',
  {
    conversationId: text('conversation_id')
      .notNull()
      .references(() => conversations.id, { onDelete: 'cascade' }),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    lastReadAt: integer('last_read_at', { mode: 'timestamp_ms' }),
  },
  (t) => [
    primaryKey({ columns: [t.conversationId, t.userId] }),
    index('conversation_members_user_conversation_idx').on(t.userId, t.conversationId),
  ],
);

export const messages = sqliteTable(
  'messages',
  {
    id: text('id').primaryKey(),
    conversationId: text('conversation_id')
      .notNull()
      .references(() => conversations.id, { onDelete: 'cascade' }),
    senderId: text('sender_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    kind: text('kind', { enum: ['text', 'image', 'post', 'story_reply'] }).notNull(),
    body: text('body').notNull().default(''),
    mediaKey: text('media_key'),
    mediaWidth: integer('media_width'),
    mediaHeight: integer('media_height'),
    mediaThumbhash: text('media_thumbhash'),
    postId: text('post_id').references(() => posts.id, { onDelete: 'set null' }),
    storyId: text('story_id'),
    clientRequestId: text('client_request_id').notNull(),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
  },
  (t) => [
    uniqueIndex('messages_sender_id_client_request_id_unique').on(t.senderId, t.clientRequestId),
    uniqueIndex('messages_media_key_unique')
      .on(t.mediaKey)
      .where(sql`${t.mediaKey} IS NOT NULL`),
    index('messages_conversation_created_id_idx').on(
      t.conversationId,
      sql`${t.createdAt} DESC`,
      sql`${t.id} DESC`,
    ),
    check('messages_kind_check', sql`${t.kind} IN ('text', 'image', 'post', 'story_reply')`),
    check(
      'messages_body_check',
      sql`length(${t.body}) <= 1000 AND (${t.kind} NOT IN ('text', 'story_reply') OR length(trim(${t.body}, char(32, 9, 10, 11, 12, 13, 160, 12288))) >= 1)`,
    ),
  ],
);
