import { and, eq } from 'drizzle-orm';
import { requireUser } from '../../auth';
import type { AuthEnv } from '../../auth/api/auth-env';
import { getDb } from '../../../shared/db/client';
import { newId } from '../../../shared/db/id';
import { getRequestEnv } from '../../../shared/db/request';
import { posts, reports } from '../../../shared/db/schema';
import { contentVisibleCondition } from '../../../shared/db/visibility';
import { AppError } from '../../../shared/errors';
import { consume } from '../../../shared/security/rate-limit';
import { isReportReason } from '../model/reasons';
import {
  OWN_POST_MESSAGE,
  REASON_MESSAGE,
  REPORT_HOURLY_LIMIT,
  reportInput,
  type ReportResult,
} from '../model/schema';
import { isUuid } from '../model/uuid';

export type ReportDeps = { env?: AuthEnv; headers: Headers; now?: number };

/**
 * Reports a post as the signed-in user. Order: login, input shape, the post (a postId that can
 * never name a post, a missing one and one the viewer cannot see, ADR-0081, are all NOT_FOUND),
 * the reason, the own-post check, then the report that already exists (answered `{ reported:
 * true }` without touching the limit and keeping the first reason), the hourly limit, and the
 * insert. A concurrent duplicate is absorbed by ON CONFLICT DO NOTHING.
 */
export async function reportPost(input: unknown, deps: ReportDeps): Promise<ReportResult> {
  const env = deps.env ?? (await getRequestEnv<AuthEnv>());
  const user = await requireUser(deps.headers, { env });

  const parsed = reportInput.safeParse(input ?? {});
  if (!parsed.success) throw new AppError('VALIDATION');
  const { postId, reason } = parsed.data;
  if (!isUuid(postId)) throw new AppError('NOT_FOUND');

  const db = getDb(env);
  const [post] = await db
    .select({ authorId: posts.authorId })
    .from(posts)
    .where(and(eq(posts.id, postId), contentVisibleCondition(user.id, posts.authorId)));
  if (!post) throw new AppError('NOT_FOUND');
  if (!isReportReason(reason)) {
    throw new AppError('VALIDATION', { fieldErrors: { reason: [REASON_MESSAGE] } });
  }
  if (post.authorId === user.id) {
    throw new AppError('VALIDATION', { fieldErrors: { postId: [OWN_POST_MESSAGE] } });
  }

  const [existing] = await db
    .select({ id: reports.id })
    .from(reports)
    .where(and(eq(reports.reporterId, user.id), eq(reports.postId, postId)));
  if (existing) return { reported: true };

  const now = deps.now ?? Date.now();
  await consume(`report:user:${user.id}`, REPORT_HOURLY_LIMIT, 3600, 1, { db, now });
  await db
    .insert(reports)
    .values({ id: newId(), reporterId: user.id, postId, reason, createdAt: new Date(now) })
    .onConflictDoNothing();
  return { reported: true };
}
