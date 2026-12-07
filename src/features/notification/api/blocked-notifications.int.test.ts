import { and, count, desc, eq } from 'drizzle-orm';
import { beforeAll, describe, expect, it } from 'vitest';
import { createBlock } from '../../../../tests/helpers/blocks';
import { useTestDb } from '../../../../tests/helpers/db';
import { createPost } from '../../../../tests/helpers/posts';
import { sessionHeadersFor, testAuthEnv } from '../../../../tests/helpers/session';
import { loadStorageEnv } from '../../../../tests/helpers/storage';
import { createUser, type TestUser } from '../../../../tests/helpers/users';
import { getDb } from '../../../shared/db/client';
import { blocks, comments, follows, likes, notifications } from '../../../shared/db/schema';
import { newId } from '../../../shared/db/id';
import { addComment } from '../../comment';
import { follow } from '../../follow';
import { likePost } from '../../like';
import {
  insertCommentNotification,
  insertFollowNotification,
  insertLikeNotification,
} from '../db/statements';
import { countUnread, latestNotificationKey } from '../db/unread';
import { getUnreadNotificationCount } from './get-unread-notification-count';
import { listNotifications } from './list-notifications';

const t = useTestDb();

let storage: Awaited<ReturnType<typeof loadStorageEnv>>;
beforeAll(async () => {
  storage = await loadStorageEnv();
});

const total = async () => (await t.db.select({ n: count() }).from(notifications))[0]!.n;
const actors = (items: { actor: { username: string } }[]) =>
  items.map((i) => i.actor.username).sort();

describe('ブロックと通知', () => {
  it('ブロック中は通知が作られず、既存の通知は一覧と未読の数から外れ、解除で戻る', async () => {
    const env = { ...testAuthEnv(t.d1), ...storage };
    const a = await createUser(t.db, { username: 'alice_n' });
    const b = await createUser(t.db, { username: 'bob_n' });
    const d = await createUser(t.db, { username: 'dave_n' });
    const f = await createUser(t.db, { username: 'fred_n' });
    const as = async (u: TestUser, now: number) => ({
      env,
      headers: await sessionHeadersFor(t.db, env, u),
      now,
    });
    const T = Date.now() - 10 * 60_000;
    const old = await createPost(t.db, a.id);

    // Before the block: D (older) and B (newer) like, comment and B follows.
    const dd = await as(d, T);
    await likePost({ postId: old.id }, dd);
    const dComment = await addComment(
      { postId: old.id, body: 'from d', clientRequestId: crypto.randomUUID() },
      dd,
    );
    const bb = await as(b, T + 60_000);
    await likePost({ postId: old.id }, bb);
    await addComment({ postId: old.id, body: 'from b', clientRequestId: crypto.randomUUID() }, bb);
    await follow({ username: a.username }, bb);
    expect(await total()).toBe(5);

    const mine = await as(a, T + 120_000);
    expect(actors((await listNotifications({}, mine)).items)).toEqual([
      'bob_n',
      'bob_n',
      'bob_n',
      'dave_n',
      'dave_n',
    ]);
    const [newestOfD] = await t.db
      .select({ id: notifications.id, createdAt: notifications.createdAt })
      .from(notifications)
      .where(eq(notifications.actorId, d.id))
      .orderBy(desc(notifications.createdAt), desc(notifications.id))
      .limit(1);

    await createBlock(t.db, a.id, b.id);

    // The existing rows stay, but neither the list nor the numbers show B.
    expect(await total()).toBe(5);
    expect(actors((await listNotifications({}, mine)).items)).toEqual(['dave_n', 'dave_n']);
    expect((await getUnreadNotificationCount({}, mine)).count).toBe(2);
    expect(await countUnread(getDb(env), a.id)).toBe(2);
    expect(await latestNotificationKey(getDb(env), a.id)).toBe(
      `${newestOfD!.createdAt.getTime()}:${newestOfD!.id}`,
    );

    // B's new like, comment, a reply to D's comment, and a follow make no row (and B is told nothing).
    const fresh = await createPost(t.db, a.id);
    const notFound = { code: 'NOT_FOUND' };
    await expect(likePost({ postId: fresh.id }, bb)).rejects.toMatchObject(notFound);
    await expect(
      addComment({ postId: fresh.id, body: 'x', clientRequestId: crypto.randomUUID() }, bb),
    ).rejects.toMatchObject(notFound);
    await expect(
      addComment(
        {
          postId: old.id,
          parentId: dComment.id,
          body: 'reply',
          clientRequestId: crypto.randomUUID(),
        },
        bb,
      ),
    ).rejects.toMatchObject(notFound);
    await expect(follow({ username: a.username }, bb)).rejects.toMatchObject(notFound);
    expect(await total()).toBe(5);

    // The statements themselves refuse a blocked pair, even when the rows they read exist
    // (a block that lands between a check and the batch).
    await createBlock(t.db, f.id, a.id);
    const post = await createPost(t.db, a.id);
    const now = Date.now();
    const commentId = newId();
    await t.db.insert(likes).values({ userId: f.id, postId: post.id, createdAt: new Date(now) });
    await t.db.insert(comments).values({
      id: commentId,
      postId: post.id,
      authorId: f.id,
      parentId: null,
      body: 'c',
      clientRequestId: crypto.randomUUID(),
      createdAt: new Date(now),
    });
    await t.db
      .insert(follows)
      .values({ followerId: f.id, followeeId: a.id, createdAt: new Date(now) });
    const db = getDb(env);
    await db.batch([
      insertLikeNotification(db, { actorId: f.id, postId: post.id, now }),
      insertCommentNotification(db, { actorId: f.id, postId: post.id, commentId, now }),
      insertFollowNotification(db, { actorId: f.id, followeeId: a.id, now }),
    ] as never);
    expect(await total()).toBe(5);
    const fromF = await t.db
      .select({ n: count() })
      .from(notifications)
      .where(and(eq(notifications.actorId, f.id)));
    expect(fromF[0]!.n).toBe(0);

    // Unblocking brings B's notifications back; they were never deleted.
    await t.db.delete(blocks).where(and(eq(blocks.blockerId, a.id), eq(blocks.blockedId, b.id)));
    expect(
      actors((await listNotifications({}, mine)).items).filter((x) => x === 'bob_n'),
    ).toHaveLength(3);
    expect((await getUnreadNotificationCount({}, mine)).count).toBe(5);
  });
});
