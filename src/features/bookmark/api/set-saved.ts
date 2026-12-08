import { and, eq, sql } from 'drizzle-orm';
import { requireUser } from '../../auth';
import type { AuthEnv } from '../../auth/api/auth-env';
import { isPostId } from '../../post';
import { getDb } from '../../../shared/db/client';
import { getRequestEnv } from '../../../shared/db/request';
import { bookmarks, posts } from '../../../shared/db/schema';
import { AppError } from '../../../shared/errors';
import { contentVisibleCondition } from '../../../shared/db/visibility';
import { saveInput, type SaveResult } from '../model/schema';

export type SaveDeps = { env?: AuthEnv; headers: Headers; now?: number };

/**
 * Puts the signed-in user's save of a post into the wanted state and returns the state after.
 * Both directions are "make it so" operations: calling again gives the same answer.
 * Order: login, input shape, post id, then one db.batch (ADR-0019).
 */
export async function setSaved(
  input: unknown,
  deps: SaveDeps,
  saved: boolean,
): Promise<SaveResult> {
  const env = deps.env ?? (await getRequestEnv<AuthEnv>());
  const user = await requireUser(deps.headers, { env });

  const parsed = saveInput.safeParse(input);
  if (!parsed.success) throw new AppError('VALIDATION');
  const { postId } = parsed.data;
  if (!isPostId(postId)) throw new AppError('NOT_FOUND');

  const db = getDb(env);
  const [, found] = saved
    ? await db.batch([
        // Inserting from the posts row means a missing post inserts nothing (no foreign key error).
        db
          .insert(bookmarks)
          .select(
            db
              .select({
                userId: sql<string>`${user.id}`.as('user_id'),
                postId: posts.id,
                createdAt: sql<number>`${deps.now ?? Date.now()}`.as('created_at'),
              })
              .from(posts)
              .where(and(eq(posts.id, postId), contentVisibleCondition(user.id, posts.authorId))),
          )
          .onConflictDoNothing(),
        db
          .select({ id: posts.id })
          .from(posts)
          .where(and(eq(posts.id, postId), contentVisibleCondition(user.id, posts.authorId))),
      ])
    : await db.batch([
        db
          .delete(bookmarks)
          .where(and(eq(bookmarks.userId, user.id), eq(bookmarks.postId, postId))),
        db.select({ id: posts.id }).from(posts).where(eq(posts.id, postId)),
      ]);
  if (found.length === 0) throw new AppError('NOT_FOUND');
  return { saved };
}
