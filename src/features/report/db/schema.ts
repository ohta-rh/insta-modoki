import { sql } from 'drizzle-orm';
import { check, index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';
import { posts } from '../../../shared/db/schema/posts';
import { users } from '../../../shared/db/schema/users';

// Mirrors migrations/0019_reports.sql (docs/architecture/data-model.md "M4").
export const reports = sqliteTable(
  'reports',
  {
    id: text('id').primaryKey(),
    reporterId: text('reporter_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    postId: text('post_id')
      .notNull()
      .references(() => posts.id, { onDelete: 'cascade' }),
    reason: text('reason', { enum: ['spam', 'inappropriate', 'copyright', 'other'] }).notNull(),
    status: text('status', { enum: ['open', 'dismissed'] })
      .notNull()
      .default('open'),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
    resolvedAt: integer('resolved_at', { mode: 'timestamp_ms' }),
  },
  (t) => [
    check(
      'reports_reason_check',
      sql`${t.reason} IN ('spam', 'inappropriate', 'copyright', 'other')`,
    ),
    check('reports_status_check', sql`${t.status} IN ('open', 'dismissed')`),
    uniqueIndex('reports_reporter_id_post_id_unique').on(t.reporterId, t.postId),
    index('reports_status_created_id_idx').on(
      t.status,
      sql`${t.createdAt} DESC`,
      sql`${t.id} DESC`,
    ),
  ],
);
