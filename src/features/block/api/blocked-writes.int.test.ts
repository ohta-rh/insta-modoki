import { count, eq } from 'drizzle-orm';
import { beforeAll, describe, expect, it } from 'vitest';
import { createBlock } from '../../../../tests/helpers/blocks';
import { useTestDb } from '../../../../tests/helpers/db';
import { createPost } from '../../../../tests/helpers/posts';
import { sessionHeadersFor, testAuthEnv } from '../../../../tests/helpers/session';
import { loadStorageEnv } from '../../../../tests/helpers/storage';
import { createUser, type TestUser } from '../../../../tests/helpers/users';
import { comments, follows, likes, notifications, posts } from '../../../shared/db/schema';
import { addComment } from '../../comment/api/add-comment';
import { follow } from '../../follow/api/follow';
import { likePost } from '../../like/api/like-post';

const t = useTestDb();

let storage: Awaited<ReturnType<typeof loadStorageEnv>>;
beforeAll(async () => {
  storage = await loadStorageEnv();
});

const rows = async (
  table: typeof likes | typeof comments | typeof follows | typeof notifications,
) => (await t.db.select({ n: count() }).from(table))[0]!.n;

describe('ブロックと書き込み', () => {
  it('ブロックの関係にある相手への、いいね・コメント・フォローは拒まれ、行が増えない', async () => {
    const env = { ...testAuthEnv(t.d1), ...storage };
    const a: TestUser = await createUser(t.db);
    const b: TestUser = await createUser(t.db);
    const postA = await createPost(t.db, a.id);
    const postB = await createPost(t.db, b.id);
    await createBlock(t.db, a.id, b.id);

    // Both directions: B writes to A, and A (the blocker) writes to B.
    for (const [actor, target, post] of [
      [b, a, postA],
      [a, b, postB],
    ] as const) {
      const deps = { env, headers: await sessionHeadersFor(t.db, env, actor) };
      const label = `${actor.username} → ${target.username}`;
      await expect(likePost({ postId: post.id }, deps), label).rejects.toMatchObject({
        code: 'NOT_FOUND',
      });
      await expect(
        addComment({ postId: post.id, body: 'やあ', clientRequestId: crypto.randomUUID() }, deps),
        label,
      ).rejects.toMatchObject({ code: 'NOT_FOUND' });
      await expect(follow({ username: target.username }, deps), label).rejects.toMatchObject({
        code: 'NOT_FOUND',
      });
    }

    expect(await rows(likes)).toBe(0);
    expect(await rows(comments)).toBe(0);
    expect(await rows(follows)).toBe(0);
    expect(await rows(notifications)).toBe(0);
    for (const post of [postA, postB]) {
      const [row] = await t.db
        .select({ likeCount: posts.likeCount, commentCount: posts.commentCount })
        .from(posts)
        .where(eq(posts.id, post.id));
      expect(row).toEqual({ likeCount: 0, commentCount: 0 });
    }
  });

  it('ブロックしていない第三者は、これまでどおり書き込める', async () => {
    const env = { ...testAuthEnv(t.d1), ...storage };
    const a = await createUser(t.db);
    const b = await createUser(t.db);
    const c = await createUser(t.db);
    const postB = await createPost(t.db, b.id);
    await createBlock(t.db, a.id, b.id);
    const deps = { env, headers: await sessionHeadersFor(t.db, env, c) };
    expect(await likePost({ postId: postB.id }, deps)).toMatchObject({ liked: true, likeCount: 1 });
    await addComment(
      { postId: postB.id, body: 'やあ', clientRequestId: crypto.randomUUID() },
      deps,
    );
    expect(await follow({ username: b.username }, deps)).toMatchObject({ following: true });
  });
});
