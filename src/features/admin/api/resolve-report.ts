import { and, eq, sql } from 'drizzle-orm';
import { removePost } from '../../post';
import type { AuthEnv } from '../../auth/api/auth-env';
import { requireAdmin } from '../../auth';
import { getDb, type Db } from '../../../shared/db/client';
import { newId } from '../../../shared/db/id';
import { getRequestEnv } from '../../../shared/db/request';
import { adminActions, posts, reports } from '../../../shared/db/schema';
import { AppError } from '../../../shared/errors';
import type { StorageEnv } from '../../../shared/storage';
import { dataOrThrow } from '../model/parse-or-throw';
import { parseResolveReport } from '../model/schema';
import type { AdminDeps } from './deps';

/** `resolve_report` for an open report, recorded from the report's own row (no row, no record). */
const recordResolved = (db: Db, adminId: string, reportId: string, now: number) =>
  db.insert(adminActions).select(
    db
      .select({
        id: sql<string>`${newId()}`.as('id'),
        adminId: sql<string>`${adminId}`.as('adminId'),
        action: sql<string>`'resolve_report'`.as('action'),
        targetId: reports.id,
        createdAt: sql<number>`${now}`.as('createdAt'),
      })
      .from(reports)
      .where(and(eq(reports.id, reportId), eq(reports.status, 'open'))),
  );

/**
 * Settles an open report as the administrator. `'remove'` deletes the reported post (`removePost`:
 * the row, its other reports by CASCADE, the files) and writes `delete_post` and `resolve_report`
 * in the same batch; `'dismiss'` closes only this report in one batch with its `resolve_report`.
 * Both records are written before the change that closes the report, inside the one batch, so a
 * report already closed (or a post already gone) leaves no second record. A report that is
 * missing or closed is NOT_FOUND.
 */
export async function resolveReport(input: unknown, deps: AdminDeps): Promise<{ resolved: true }> {
  const env = deps.env ?? (await getRequestEnv<AuthEnv & StorageEnv>());
  const admin = await requireAdmin(deps.headers, { env });
  const { reportId, action } = dataOrThrow(parseResolveReport(input), 'reportId');

  const db = getDb(env);
  const [report] = await db
    .select({ id: reports.id, postId: reports.postId })
    .from(reports)
    .where(and(eq(reports.id, reportId), eq(reports.status, 'open')));
  if (!report) throw new AppError('NOT_FOUND');

  const now = deps.now ?? Date.now();
  if (action === 'remove') {
    await removePost(env, report.postId, {
      extra: [
        db.insert(adminActions).select(
          db
            .select({
              id: sql<string>`${newId()}`.as('id'),
              adminId: sql<string>`${admin.id}`.as('adminId'),
              action: sql<string>`'delete_post'`.as('action'),
              targetId: posts.id,
              createdAt: sql<number>`${now}`.as('createdAt'),
            })
            .from(posts)
            .where(eq(posts.id, report.postId)),
        ),
        recordResolved(db, admin.id, report.id, now),
      ],
      removeObjects: deps.removeObjects,
      now,
    });
    return { resolved: true };
  }

  const [, closed] = await db.batch([
    recordResolved(db, admin.id, report.id, now),
    db
      .update(reports)
      .set({ status: 'dismissed', resolvedAt: new Date(now) })
      .where(and(eq(reports.id, report.id), eq(reports.status, 'open')))
      .returning({ id: reports.id }),
  ]);
  if (closed.length === 0) throw new AppError('NOT_FOUND');
  return { resolved: true };
}
