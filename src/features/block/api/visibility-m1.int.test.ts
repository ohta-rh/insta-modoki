import { beforeAll, describe, expect, it } from 'vitest';
import { createBlock } from '../../../../tests/helpers/blocks';
import { useTestDb } from '../../../../tests/helpers/db';
import { createCommentAt, createLike, createPost } from '../../../../tests/helpers/posts';
import { sessionHeadersFor, testAuthEnv } from '../../../../tests/helpers/session';
import { loadStorageEnv } from '../../../../tests/helpers/storage';
import { createUser, type TestUser } from '../../../../tests/helpers/users';
import { follows } from '../../../shared/db/schema';
import type { StorageEnv } from '../../../shared/storage';
import { listComments } from '../../comment/api/list-comments';
import { listReplies } from '../../comment/api/list-replies';
import { getFeed } from '../../feed/api/get-feed';
import { listFollowers } from '../../follow/api/list-followers';
import { listFollowing } from '../../follow/api/list-following';
import { listSuggestedUsers } from '../../follow/api/list-suggested-users';
import { listLikers } from '../../like/api/list-likers';
import { getPost } from '../../post/api/get-post';
import { getProfile } from '../../profile/api/get-profile';
import { listProfilePosts } from '../../profile/api/list-profile-posts';
import { searchUsers } from '../../search/api/search-users';

const t = useTestDb();

let storage: StorageEnv;
beforeAll(async () => {
  storage = await loadStorageEnv();
});

const at = (n: number) => new Date(Date.UTC(2026, 10, 1, 0, 0, n));
const follow = (a: TestUser, b: TestUser, n: number) =>
  t.db.insert(follows).values({ followerId: a.id, followeeId: b.id, createdAt: at(n) });

/**
 * A blocked B. C and D are third people. Everyone follows everyone; B has a post, likes and
 * comments on C's post, and A has them too. Returns what each test reads.
 */
async function world() {
  const env = { ...testAuthEnv(t.d1), ...storage };
  const a = await createUser(t.db, { username: 'alice_v' });
  const b = await createUser(t.db, { username: 'bob_v' });
  const c = await createUser(t.db, { username: 'carol_v' });
  const d = await createUser(t.db, { username: 'dave_v' });
  let n = 0;
  for (const x of [a, b, c, d]) {
    for (const y of [a, b, c, d]) if (x !== y) await follow(x, y, (n += 1));
  }
  const postA = await createPost(t.db, a.id, { createdAt: at(10) });
  const postB = await createPost(t.db, b.id, { createdAt: at(11) });
  const postC = await createPost(t.db, c.id, { createdAt: at(12) });
  for (const x of [a, b, d]) await createLike(t.db, x.id, postC.id);
  await createLike(t.db, b.id, postA.id);
  await createLike(t.db, a.id, postB.id);
  // Comments on C's post by A, B, D; then a reply to D's comment by each of A, B, D.
  await createCommentAt(t.db, postC.id, a.id, { body: 'a', createdAt: at(20) });
  await createCommentAt(t.db, postC.id, b.id, { body: 'b', createdAt: at(21) });
  const byD = await createCommentAt(t.db, postC.id, d.id, { body: 'd', createdAt: at(22) });
  for (const [i, x] of [a, b, d].entries()) {
    await createCommentAt(t.db, postC.id, x.id, {
      parentId: byD,
      body: `reply ${x.username}`,
      createdAt: at(30 + i),
    });
  }
  await createCommentAt(t.db, postB.id, b.id, { body: 'on b', createdAt: at(40) });
  await createBlock(t.db, a.id, b.id);
  const as = async (u: TestUser) => ({ env, headers: await sessionHeadersFor(t.db, env, u) });
  return { env, a, b, c, d, postA, postB, postC, byD, as };
}

const notFound = { code: 'NOT_FOUND', message: 'ページが見つかりません' };
const names = (items: { username: string }[]) => items.map((i) => i.username).sort();
const without = (all: string[], other: string) => all.filter((x) => !x.includes(other));

describe('M1 の読み取りとブロック', () => {
  it('ブロックした相手の行が、M1 の読み取り処理で返らない', async () => {
    const w = await world();

    // The two sides, each against the other: A against B, and B against A.
    for (const [viewer, other, otherPost] of [
      [w.a, w.b, w.postB],
      [w.b, w.a, w.postA],
    ] as const) {
      const ctx = await w.as(viewer);
      const label = `${viewer.username} が ${other.username} を`;
      const people = ['alice_v', 'bob_v', 'dave_v'];

      await expect(getProfile({ username: other.username }, ctx), label).rejects.toMatchObject(
        notFound,
      );
      await expect(
        listProfilePosts({ username: other.username }, ctx),
        label,
      ).rejects.toMatchObject(notFound);
      await expect(getPost({ postId: otherPost.id }, ctx), label).rejects.toMatchObject(notFound);
      await expect(listFollowers({ username: other.username }, ctx), label).rejects.toMatchObject(
        notFound,
      );
      await expect(listFollowing({ username: other.username }, ctx), label).rejects.toMatchObject(
        notFound,
      );

      // A third person's lists do not hold the other side.
      const followers = await listFollowers({ username: w.c.username }, ctx);
      expect(names(followers.items), label).toEqual(without(people, other.username));
      const following = await listFollowing({ username: w.c.username }, ctx);
      expect(names(following.items), label).toEqual(without(people, other.username));

      const suggested = await listSuggestedUsers({}, ctx);
      expect(
        suggested.items.map((s) => s.username),
        label,
      ).not.toContain(other.username);

      // The feed: the other's post is not in it, although the viewer follows them.
      const feed = (await getFeed({}, ctx)).items.map((p) => p.id);
      expect(feed, label).not.toContain(otherPost.id);
      expect(feed, label).toContain(w.postC.id);

      const likers = await listLikers({ postId: w.postC.id }, ctx);
      expect(names(likers.items), label).toEqual(without(people, other.username));
      const comments = await listComments({ postId: w.postC.id }, ctx);
      expect(
        comments.items.map((x) => x.body),
        label,
      ).toEqual(without(['a', 'b', 'd'], other.username[0]!));
      const parent = comments.items.find((x) => x.body === 'd')!;
      const wantedReplies = without(
        ['reply alice_v', 'reply bob_v', 'reply dave_v'],
        other.username,
      );
      expect(parent.replyCount, label).toBe(2);
      expect(
        parent.replies!.map((r) => r.body),
        label,
      ).toEqual(wantedReplies);
      const replies = await listReplies({ commentId: w.byD }, ctx);
      expect(
        replies.items.map((r) => r.body),
        label,
      ).toEqual(wantedReplies);

      // The other's post has no likers and no comments to read (as for a missing post).
      await expect(listLikers({ postId: otherPost.id }, ctx), label).rejects.toMatchObject(
        notFound,
      );
      await expect(listComments({ postId: otherPost.id }, ctx), label).rejects.toMatchObject(
        notFound,
      );

      const found = await searchUsers({ q: other.username }, ctx);
      expect(found.items, label).toEqual([]);
    }
  });

  it('第三者からの見え方は変わらない', async () => {
    const w = await world();
    const ctx = await w.as(w.c);

    expect((await getProfile({ username: 'bob_v' }, ctx)).username).toBe('bob_v');
    expect((await listProfilePosts({ username: 'bob_v' }, ctx)).items).toHaveLength(1);
    expect((await getPost({ postId: w.postB.id }, ctx)).id).toBe(w.postB.id);
    expect(names((await listFollowers({ username: 'carol_v' }, ctx)).items)).toEqual([
      'alice_v',
      'bob_v',
      'dave_v',
    ]);
    expect((await getFeed({}, ctx)).items.map((p) => p.id)).toEqual([
      w.postC.id,
      w.postB.id,
      w.postA.id,
    ]);
    expect(names((await listLikers({ postId: w.postC.id }, ctx)).items)).toEqual([
      'alice_v',
      'bob_v',
      'dave_v',
    ]);
    const comments = await listComments({ postId: w.postC.id }, ctx);
    expect(comments.items.map((x) => x.body)).toEqual(['a', 'b', 'd']);
    expect(comments.items[2]!.replyCount).toBe(3);
    expect((await listReplies({ commentId: w.byD }, ctx)).items).toHaveLength(3);
    expect((await searchUsers({ q: 'bob_v' }, ctx)).items.map((i) => i.username)).toEqual([
      'bob_v',
    ]);
    // Nobody signed in: nobody is hidden.
    const anon = { env: w.env, headers: new Headers() };
    expect((await getProfile({ username: 'bob_v' }, anon)).username).toBe('bob_v');
    expect(names((await listLikers({ postId: w.postC.id }, { env: w.env })).items)).toEqual([
      'alice_v',
      'bob_v',
      'dave_v',
    ]);
  });
});
