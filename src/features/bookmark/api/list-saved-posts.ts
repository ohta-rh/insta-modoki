import { and, desc, eq } from 'drizzle-orm';
import { requireUser } from '../../auth';
import type { AuthEnv } from '../../auth/api/auth-env';
import { loadPostTiles, type Page, type PostTile } from '../../post';
import { getDb } from '../../../shared/db/client';
import { keysetBefore, readCursor, toPage } from '../../../shared/db/cursor';
import { getRequestEnv } from '../../../shared/db/request';
import { bookmarks, posts } from '../../../shared/db/schema';
import { contentVisibleCondition } from '../../../shared/db/visibility';
import { AppError } from '../../../shared/errors';
import type { StorageEnv } from '../../../shared/storage';
import { listSavedPostsInput, SAVED_PAGE_SIZE } from '../model/schema';

export type ListSavedPostsDeps = { env?: AuthEnv & StorageEnv; headers: Headers };

/**
 * One page (12) of the signed-in user's saved posts as grid tiles, the newest save first (ties:
 * larger post id first). Only the session's own saves are read: the input names no user. The
 * cursor carries the last row's save time and post id (docs/architecture/conventions.md
 * "カーソル"); a broken one is VALIDATION. A post of a person the viewer is blocked with is left out and
 * its save row stays, so unblocking brings it back (ADR-0081). A deleted post's row is gone with it (ON DELETE CASCADE).
 */
export async function listSavedPosts(
  input: unknown,
  deps: ListSavedPostsDeps,
): Promise<Page<PostTile>> {
  const env = deps.env ?? (await getRequestEnv<AuthEnv & StorageEnv>());
  const user = await requireUser(deps.headers, { env });
  const parsed = listSavedPostsInput.safeParse(input ?? {});
  if (!parsed.success) throw new AppError('VALIDATION');
  const cursor = readCursor(parsed.data.cursor);

  const db = getDb(env);
  const rows = await db
    .select({ postId: bookmarks.postId, createdAt: bookmarks.createdAt })
    .from(bookmarks)
    .innerJoin(posts, eq(posts.id, bookmarks.postId))
    .where(
      and(
        eq(bookmarks.userId, user.id),
        contentVisibleCondition(user.id, posts.authorId),
        keysetBefore(bookmarks.createdAt, bookmarks.postId, cursor),
      ),
    )
    .orderBy(desc(bookmarks.createdAt), desc(bookmarks.postId))
    .limit(SAVED_PAGE_SIZE + 1);
  const page = toPage(rows, SAVED_PAGE_SIZE, (r) => ({ createdAt: r.createdAt, id: r.postId }));
  const items = await loadPostTiles(
    db,
    env,
    page.items.map((r) => r.postId),
  );
  return { items, nextCursor: page.nextCursor };
}
