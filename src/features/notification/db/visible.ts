import { sql, type SQL } from 'drizzle-orm';
import { posts } from '../../../shared/db/schema';
import { contentVisibleCondition, profileVisibleCondition } from '../../../shared/db/visibility';
import { notifications } from './schema';

/**
 * True for the notifications of `viewerId` that they may see (ADR-0081): the person who did it is
 * not blocked with the viewer in either direction, and neither is the owner of the post it is
 * about. Every read of the table (the list, the unread count, the stream's key) uses it; a row of
 * a blocked person stays in the table, so unblocking brings it back.
 */
export function notificationVisible(viewerId: string): SQL {
  return sql`(${profileVisibleCondition(viewerId, notifications.actorId)} AND (${notifications.postId} IS NULL OR EXISTS (SELECT 1 FROM ${posts} WHERE ${posts.id} = ${notifications.postId} AND ${contentVisibleCondition(viewerId, posts.authorId)})))`;
}
