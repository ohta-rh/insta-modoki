import { and, eq, sql } from 'drizzle-orm';
import { requireUser } from '../../auth';
import type { AuthEnv } from '../../auth/api/auth-env';
import { isPostId } from '../../post';
import { getDb } from '../../../shared/db/client';
import { getRequestEnv } from '../../../shared/db/request';
import { likes, posts } from '../../../shared/db/schema';
import { contentVisibleCondition } from '../../../shared/db/visibility';
import { runAfterResponse, type WaitUntil } from '../../../shared/background';
import { AppError } from '../../../shared/errors';
import { deleteLikeNotification, insertLikeNotification } from '../../notification';
import { dispatchPushForNotification } from '../../push';
import { likeInput, type LikeResult } from '../model/schema';

export type LikeDeps = {
  env?: AuthEnv;
  headers: Headers;
  now?: number;
  waitUntil?: WaitUntil;
};

/**
 * Puts the signed-in user's like on a post into the wanted state and returns the state after.
 * Both directions are "make it so" operations: calling again gives the same answer.
 * Order: login, input shape, post id, then one db.batch (ADR-0019): the likes row change and the
 * counter update run in one transaction, and the counter moves by `changes()`, the number of rows
 * the statement just before it really inserted or deleted, so a repeat or a race moves it by 0.
 */
export async function setLike(input: unknown, deps: LikeDeps, liked: boolean): Promise<LikeResult> {
  const env = deps.env ?? (await getRequestEnv<AuthEnv>());
  const user = await requireUser(deps.headers, { env });

  const parsed = likeInput.safeParse(input);
  if (!parsed.success) throw new AppError('VALIDATION');
  const { postId } = parsed.data;
  if (!isPostId(postId)) throw new AppError('NOT_FOUND');

  const db = getDb(env);
  const now = deps.now ?? Date.now();
  const [, updated] = liked
    ? await db.batch([
        // Inserting from the posts row means a missing post inserts nothing (no foreign key error).
        // Nor does a post whose author is blocked either way (ADR-0081): the counter update below
        // carries the same condition, so it returns no row and the call is NOT_FOUND.
        db
          .insert(likes)
          .select(
            db
              .select({
                userId: sql<string>`${user.id}`.as('user_id'),
                postId: posts.id,
                createdAt: sql<number>`${now}`.as('created_at'),
              })
              .from(posts)
              .where(and(eq(posts.id, postId), contentVisibleCondition(user.id, posts.authorId))),
          )
          .onConflictDoNothing(),
        db
          .update(posts)
          .set({ likeCount: sql`${posts.likeCount} + changes()` })
          .where(and(eq(posts.id, postId), contentVisibleCondition(user.id, posts.authorId)))
          .returning({ likeCount: posts.likeCount }),
        // Last: it must not sit between the likes row and the counter (`changes()`, ADR-0039).
        insertLikeNotification(db, { actorId: user.id, postId, now }),
      ])
    : await db.batch([
        db.delete(likes).where(and(eq(likes.postId, postId), eq(likes.userId, user.id))),
        db
          .update(posts)
          .set({ likeCount: sql`max(${posts.likeCount} - changes(), 0)` })
          .where(eq(posts.id, postId))
          .returning({ likeCount: posts.likeCount }),
        deleteLikeNotification(db, { actorId: user.id, postId }),
      ]);

  const row = updated[0];
  if (!row) throw new AppError('NOT_FOUND');
  // After the response (ADR-0084): the push of the notification the batch just made, if any.
  if (liked) {
    await runAfterResponse(
      () => dispatchPushForNotification(env, { type: 'like', actorId: user.id, postId, now }),
      { waitUntil: deps.waitUntil },
    );
  }
  return { liked, likeCount: row.likeCount };
}
