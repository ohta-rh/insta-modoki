import { sql, type SQL, type SQLWrapper } from 'drizzle-orm';
import type { Db } from './client';
import { blocks } from './schema/blocks';
import { follows } from './schema/follows';
import { users } from './schema/users';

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
 * stories, lists): the person is visible (`profileVisibleCondition`) and, when the account is
 * private (#66), the viewer is the person or an approved follower (a `follows` row). Nobody signed
 * in sees only public accounts. The inner tables carry their own aliases, so the caller's own
 * `users` / `follows` in the same statement are never shadowed.
 */
export function contentVisibleCondition(viewerId: string | null, authorIdColumn: SQLWrapper): SQL {
  const mayEnter =
    viewerId === null
      ? sql`0`
      : sql`(pv_u.id = ${viewerId} OR EXISTS (SELECT 1 FROM ${follows} pv_f WHERE pv_f.follower_id = ${viewerId} AND pv_f.followee_id = pv_u.id))`;
  return sql`(${profileVisibleCondition(viewerId, authorIdColumn)} AND NOT EXISTS (SELECT 1 FROM ${users} pv_u WHERE pv_u.id = ${authorIdColumn} AND pv_u.is_private = 1 AND NOT ${mayEnter}))`;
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

/**
 * The text of `contentVisibleCondition` for a hand-written D1 statement, with the same arguments
 * as `profileVisibleSql`. The viewer is always signed in here (a numbered placeholder).
 */
export function contentVisibleSql(viewerParam: string, userIdExpr: string): string {
  return `(${profileVisibleSql(viewerParam, userIdExpr)} AND NOT EXISTS (SELECT 1 FROM users pv_u WHERE pv_u.id = ${userIdExpr} AND pv_u.is_private = 1 AND NOT (pv_u.id = ${viewerParam} OR EXISTS (SELECT 1 FROM follows pv_f WHERE pv_f.follower_id = ${viewerParam} AND pv_f.followee_id = pv_u.id))))`;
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
