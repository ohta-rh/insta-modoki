import { sql, type SQL, type SQLWrapper } from 'drizzle-orm';
import type { Db } from './client';
import { blocks } from './schema/blocks';

// The one place that decides whether a viewer may see a person or what the person made
// (ADR-0081). Every read and every write of another person's thing uses it, so a block cannot be
// bypassed by a route nobody remembered. What is not visible is answered as if it did not exist
// (NOT_FOUND), so nobody learns that they are blocked.

/**
 * SQL that is true when `viewerId` may see the person in `userIdColumn`: nobody signed in, the
 * viewer themself, or a pair with no block in either direction.
 */
export function profileVisibleCondition(viewerId: string | null, userIdColumn: SQLWrapper): SQL {
  if (viewerId === null) return sql`1`;
  return sql`(${userIdColumn} = ${viewerId} OR NOT EXISTS (SELECT 1 FROM ${blocks} WHERE (${blocks.blockerId} = ${viewerId} AND ${blocks.blockedId} = ${userIdColumn}) OR (${blocks.blockerId} = ${userIdColumn} AND ${blocks.blockedId} = ${viewerId})))`;
}

/**
 * SQL that is true when `viewerId` may see what `authorIdColumn`'s person made (posts, comments,
 * lists). Today the same as `profileVisibleCondition`; private accounts (#66) add their check here
 * without touching a caller.
 */
export function contentVisibleCondition(viewerId: string | null, authorIdColumn: SQLWrapper): SQL {
  return profileVisibleCondition(viewerId, authorIdColumn);
}

/**
 * The text of `profileVisibleCondition` for a hand-written D1 statement (one that cannot take a
 * Drizzle fragment). `viewerParam` is a numbered placeholder already bound to the viewer's id
 * (for example `?1`); `userIdExpr` is the SQL expression of the person's id (for example `u.id`).
 * Built from the same table and column names, so the condition lives only in this file.
 */
export function profileVisibleSql(viewerParam: string, userIdExpr: string): string {
  const { blockerId, blockedId } = blocks;
  return `(${userIdExpr} = ${viewerParam} OR NOT EXISTS (SELECT 1 FROM blocks WHERE (${blockerId.name} = ${viewerParam} AND ${blockedId.name} = ${userIdExpr}) OR (${blockerId.name} = ${userIdExpr} AND ${blockedId.name} = ${viewerParam})))`;
}

async function holds(db: Db, condition: SQL): Promise<boolean> {
  const rows = await db.all<{ ok: number }>(sql`SELECT ${condition} AS ok`);
  return Boolean(rows[0]?.ok);
}

/** `profileVisibleCondition` for one person, in one query. */
export function canViewProfile(db: Db, viewerId: string | null, userId: string): Promise<boolean> {
  return holds(db, profileVisibleCondition(viewerId, sql`${userId}`));
}

/** `contentVisibleCondition` for one author, in one query. */
export function canViewContent(
  db: Db,
  viewerId: string | null,
  authorId: string,
): Promise<boolean> {
  return holds(db, contentVisibleCondition(viewerId, sql`${authorId}`));
}
