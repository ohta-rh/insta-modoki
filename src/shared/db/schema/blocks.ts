import { sql } from 'drizzle-orm';
import { check, index, integer, primaryKey, sqliteTable, text } from 'drizzle-orm/sqlite-core';
import { users } from './users';

/**
 * Who blocked whom (#64). It lives in shared, not in a slice, because the common visibility
 * condition (shared/db/visibility.ts) reads it for every read in every slice (ADR-0081).
 */
export const blocks = sqliteTable(
  'blocks',
  {
    blockerId: text('blocker_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    blockedId: text('blocked_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.blockerId, t.blockedId] }),
    // "Who blocked me": the other direction of the primary key.
    index('blocks_blocked_blocker_idx').on(t.blockedId, t.blockerId),
    // The blocked list: newest first, keyset by (created_at, blocked_id).
    index('blocks_blocker_created_idx').on(
      t.blockerId,
      sql`${t.createdAt} DESC`,
      sql`${t.blockedId} DESC`,
    ),
    check('blocks_blocker_id_check', sql`${t.blockerId} <> ${t.blockedId}`),
  ],
);
