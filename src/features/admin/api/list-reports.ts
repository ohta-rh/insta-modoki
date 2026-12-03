import { desc, eq, sql, and } from 'drizzle-orm';
import { alias } from 'drizzle-orm/sqlite-core';
import { requireAdmin } from '../../auth';
import type { AuthEnv } from '../../auth/api/auth-env';
import { getDb } from '../../../shared/db/client';
import { keysetBefore, readCursor, toPage } from '../../../shared/db/cursor';
import { getRequestEnv } from '../../../shared/db/request';
import { media, posts, reports, users } from '../../../shared/db/schema';
import { avatarUrl, mediaSrcset, type StorageEnv } from '../../../shared/storage';
import { dataOrThrow } from '../model/parse-or-throw';
import {
  ADMIN_PAGE_SIZE,
  parseListReports,
  type AdminPage,
  type ReportView,
} from '../model/schema';

export type AdminReportListDeps = { env?: AuthEnv & StorageEnv; headers: Headers };

/**
 * One page (20) of the open reports, the newest first, for the administrator's screen: the post's
 * first photo, its author, the reason and the reporter, read in one query. A report whose post has
 * no photo cannot be shown and is left out. FORBIDDEN unless `users.role` is 'admin' (read every
 * call); a broken cursor is VALIDATION.
 */
export async function listReports(
  input: unknown,
  deps: AdminReportListDeps,
): Promise<AdminPage<ReportView>> {
  const env = deps.env ?? (await getRequestEnv<AuthEnv & StorageEnv>());
  await requireAdmin(deps.headers, { env });
  const { cursor: raw } = dataOrThrow(parseListReports(input), null);
  const cursor = readCursor(raw);

  const author = alias(users, 'author');
  const reporter = alias(users, 'reporter');
  const rows = await getDb(env)
    .select({
      id: reports.id,
      reason: reports.reason,
      createdAt: reports.createdAt,
      postId: posts.id,
      authorUsername: author.username,
      reporterUsername: reporter.username,
      reporterDisplayName: reporter.displayName,
      reporterAvatarKey: reporter.avatarKey,
      coverType: media.type,
      coverWidth: media.width,
      coverHeight: media.height,
      coverAlt: media.altText,
      coverThumbhash: media.thumbhash,
      coverKey: media.storageKey,
      mediaCount: sql<number>`(SELECT count(*) FROM media WHERE media.post_id = ${posts.id})`,
    })
    .from(reports)
    .innerJoin(posts, eq(posts.id, reports.postId))
    .innerJoin(author, eq(author.id, posts.authorId))
    .innerJoin(reporter, eq(reporter.id, reports.reporterId))
    .innerJoin(media, and(eq(media.postId, posts.id), eq(media.position, 0)))
    .where(and(eq(reports.status, 'open'), keysetBefore(reports.createdAt, reports.id, cursor)))
    .orderBy(desc(reports.createdAt), desc(reports.id))
    .limit(ADMIN_PAGE_SIZE + 1);

  const page = toPage(rows, ADMIN_PAGE_SIZE);
  return {
    items: page.items.map((r) => ({
      id: r.id,
      post: {
        id: r.postId,
        cover: {
          type: r.coverType,
          width: r.coverWidth,
          height: r.coverHeight,
          altText: r.coverAlt,
          thumbhash: r.coverThumbhash,
          srcset: mediaSrcset(env, r.coverKey),
        },
        mediaCount: r.mediaCount,
      },
      authorUsername: r.authorUsername,
      reason: r.reason,
      reporter: {
        username: r.reporterUsername,
        displayName: r.reporterDisplayName,
        avatarUrl: avatarUrl(env, r.reporterAvatarKey),
      },
      createdAt: r.createdAt,
    })),
    nextCursor: page.nextCursor,
  };
}
