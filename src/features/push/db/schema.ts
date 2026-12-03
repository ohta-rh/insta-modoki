import { sql } from 'drizzle-orm';
import { check, index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';
import { users } from '../../../shared/db/schema/users';

export const pushSubscriptions = sqliteTable(
  'push_subscriptions',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    endpoint: text('endpoint').notNull(),
    /** The browser's ECDH public key: 65 bytes, base64url, 87 characters. */
    p256dh: text('p256dh').notNull(),
    /** The browser's authentication secret: 16 bytes, base64url, 22 characters. */
    auth: text('auth').notNull(),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
  },
  (t) => [
    uniqueIndex('push_subscriptions_endpoint_unique').on(t.endpoint),
    index('push_subscriptions_user_id_idx').on(t.userId),
    check('push_subscriptions_endpoint_check', sql`length(${t.endpoint}) BETWEEN 1 AND 2048`),
    check('push_subscriptions_p256dh_check', sql`length(${t.p256dh}) = 87`),
    check('push_subscriptions_auth_check', sql`length(${t.auth}) = 22`),
  ],
);
