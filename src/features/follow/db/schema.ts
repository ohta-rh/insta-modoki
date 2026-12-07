import { sql } from 'drizzle-orm';
import { check, index, integer, primaryKey, sqliteTable, text } from 'drizzle-orm/sqlite-core';
import { users } from '../../../shared/db/schema/users';

/**
 * A pending follow of a private account (#66): `requester_id` asked to follow `target_id` and the
 * target has not answered. Approving moves the row into `follows`; refusing or withdrawing deletes it.
 */
export const followRequests = sqliteTable(
  'follow_requests',
  {
    requesterId: text('requester_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    targetId: text('target_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.requesterId, t.targetId] }),
    // The target's list of requests: newest first, keyset by (created_at, requester_id).
    index('follow_requests_target_created_idx').on(
      t.targetId,
      sql`${t.createdAt} DESC`,
      sql`${t.requesterId} DESC`,
    ),
    check('follow_requests_requester_id_check', sql`${t.requesterId} <> ${t.targetId}`),
  ],
);
