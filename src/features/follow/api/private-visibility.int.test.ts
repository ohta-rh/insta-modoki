import { beforeAll, describe, expect, it } from 'vitest';
import { and, eq } from 'drizzle-orm';
import { useTestDb } from '../../../../tests/helpers/db';
import {
  createBookmark,
  createCommentAt,
  createLike,
  createPost,
} from '../../../../tests/helpers/posts';
import { sessionHeadersFor } from '../../../../tests/helpers/session';
import { createUser, type TestUser } from '../../../../tests/helpers/users';
import { follows, notifications, stories, storyViews, users } from '../../../shared/db/schema';
import { newId } from '../../../shared/db/id';
import { listSavedPosts } from '../../bookmark/api/list-saved-posts';
import { listComments } from '../../comment/api/list-comments';
import { listReplies } from '../../comment/api/list-replies';
import { listMessages } from '../../dm/api/list-messages';
import { createConversation, dmStorageEnv, insertPostMessage } from '../../dm/api/test-support';
import { listExplorePosts } from '../../explore/api/list-explore-posts';
import { getFeed } from '../../feed/api/get-feed';
import { hashtagStatements } from '../../hashtag/db/hashtag-statements';
import { listTagPosts } from '../../hashtag/api/list-tag-posts';
import { listLikers } from '../../like/api/list-likers';
import { listNotifications } from '../../notification/api/list-notifications';
import { getPost } from '../../post/api/get-post';
import { getProfile } from '../../profile/api/get-profile';
import { listProfilePosts } from '../../profile/api/list-profile-posts';
import { listReels } from '../../reels/api/list-reels';
import { searchUsers } from '../../search/api/search-users';
import { getStoryReel } from '../../story/api/get-story-reel';
import { listStoryTray } from '../../story/api/list-story-tray';
import { listStoryViewers } from '../../story/api/list-story-viewers';
import { listFollowers } from './list-followers';
import { listFollowing } from './list-following';
import { listSuggestedUsers } from './list-suggested-users';

const t = useTestDb();

type Env = Awaited<ReturnType<typeof dmStorageEnv>>;
let base: Env;
beforeAll(async () => {
  base = await dmStorageEnv(null);
});

const HOUR = 3_600_000;
const notFound = { code: 'NOT_FOUND' };

/**
 * A is private. F is an approved follower of A. B is a signed-in person A has not approved, and
 * anyone not signed in is the third viewer. C is public and followed by A (so A has a following
 * list). A has a tagged video post, a story, a comment (and a reply) and a like on it; F, B and
 * the anonymous viewer each look at it.
 */
async function world() {
  const env: Env = { ...base, DB: t.d1 as Env['DB'] };
  const a = await createUser(t.db, { username: 'alice_p' });
  const f = await createUser(t.db, { username: 'fumi_p' });
  const b = await createUser(t.db, { username: 'bob_p' });
  const c = await createUser(t.db, { username: 'carol_p' });
  await t.db.update(users).set({ isPrivate: true }).where(eq(users.id, a.id));
  const now = Date.now();
  const at = new Date(now - 60_000);

  await t.db.insert(follows).values({ followerId: f.id, followeeId: a.id, createdAt: at });
  await t.db.insert(follows).values({ followerId: a.id, followeeId: c.id, createdAt: at });

  const post = await createPost(t.db, a.id, { createdAt: at, videoMs: 3000 });
  await t.db.batch(
    hashtagStatements(t.db, { postId: post.id, names: ['kyoto'], createdAt: at }) as never,
  );
  const comment = await createCommentAt(t.db, post.id, a.id, { body: 'top', createdAt: at });
  await createCommentAt(t.db, post.id, a.id, { body: 'reply', parentId: comment, createdAt: at });
  await createLike(t.db, a.id, post.id);
  for (const u of [f, b]) await createBookmark(t.db, u.id, post.id);

  const storyId = newId();
  await t.db.insert(stories).values({
    id: storyId,
    authorId: a.id,
    type: 'image',
    storageKey: `stories/${a.id}/${storyId}`,
    width: 100,
    height: 200,
    durationMs: null,
    altText: '',
    createdAt: new Date(now - HOUR),
    expiresAt: new Date(now - HOUR + 24 * HOUR),
  });
  await t.db.insert(storyViews).values({ storyId, viewerId: f.id, createdAt: new Date(now) });

  for (const u of [f, b]) {
    await t.db.insert(notifications).values({
      id: newId(),
      recipientId: u.id,
      actorId: c.id,
      type: 'like',
      postId: post.id,
      commentId: null,
      readAt: null,
      createdAt: new Date(now),
    });
  }

  // A conversation of B and C in which C shared A's post.
  const conversationId = await createConversation(t.db, b, c);
  await insertPostMessage(t.db, conversationId, c.id, post.id, new Date(now - 1000));

  const ctx = async (u: TestUser | null) => ({
    env,
    headers: u ? await sessionHeadersFor(t.db, env, u) : new Headers(),
  });
  return { env, a, f, b, c, post, comment, storyId, conversationId, ctx };
}

describe('非公開アカウントの可視性', () => {
  it('非公開アカウントの投稿が、承認していない閲覧者（未ログインを含む）に、全ての読み取り処理で返らない', async () => {
    const w = await world();

    for (const [label, viewer] of [
      ['承認していない利用者', w.b],
      ['未ログイン', null],
    ] as const) {
      const ctx = await w.ctx(viewer);
      const owner = { username: w.a.username };

      // The person row is shown (name, bio, counts), the content is not.
      const profile = await getProfile(owner, ctx);
      expect(profile, label).toMatchObject({
        username: w.a.username,
        postCount: 1,
        followerCount: 1,
        followingCount: 1,
        isPrivate: true,
        canViewPosts: false,
        isMe: false,
      });
      await expect(listProfilePosts(owner, ctx), label).rejects.toMatchObject(notFound);
      await expect(listFollowers(owner, ctx), label).rejects.toMatchObject(notFound);
      await expect(listFollowing(owner, ctx), label).rejects.toMatchObject(notFound);
      await expect(getPost({ postId: w.post.id }, ctx), label).rejects.toMatchObject(notFound);
      await expect(listLikers({ postId: w.post.id }, ctx), label).rejects.toMatchObject(notFound);
      await expect(listComments({ postId: w.post.id }, ctx), label).rejects.toMatchObject(notFound);
      await expect(listReplies({ commentId: w.comment }, ctx), label).rejects.toMatchObject(
        notFound,
      );

      if (viewer === null) continue;
      // Reads that need a login.
      const feedIds = (await getFeed({}, ctx)).items.map((p) => p.id);
      expect(feedIds, label).not.toContain(w.post.id);
      const tag = await listTagPosts({ tag: 'kyoto' }, ctx);
      expect(tag.items, label).toHaveLength(0);
      expect(tag.postCount, label).toBe(0);
      expect((await listReels({}, ctx)).items, label).toHaveLength(0);
      expect((await listExplorePosts({}, ctx)).items, label).toHaveLength(0);
      // B saved it before; it is hidden now.
      expect((await listSavedPosts({}, ctx)).items, label).toHaveLength(0);
      expect((await listNotifications({}, ctx)).items, label).toHaveLength(0);
      await expect(getStoryReel(owner, ctx), label).rejects.toMatchObject(notFound);
      await expect(listStoryViewers({ storyId: w.storyId }, ctx), label).rejects.toMatchObject(
        notFound,
      );
      expect((await listStoryTray({}, ctx)).items, label).toHaveLength(0);
      // The person is still found by search.
      const found = await searchUsers({ q: 'alice_p' }, ctx);
      expect(
        found.items.map((i) => i.username),
        label,
      ).toEqual(['alice_p']);
      // The DM card of the shared post is hidden, not removed.
      const messages = await listMessages({ conversationId: w.conversationId }, ctx);
      expect(messages.items[0]?.sharedPost, label).toEqual({ hidden: true });
    }
  });

  it('承認済みのフォロワーと本人には返る', async () => {
    const w = await world();
    const owner = { username: w.a.username };

    for (const [label, viewer] of [
      ['承認済みのフォロワー', w.f],
      ['本人', w.a],
    ] as const) {
      const ctx = await w.ctx(viewer);
      expect(await getProfile(owner, ctx), label).toMatchObject({
        isPrivate: true,
        canViewPosts: true,
      });
      expect((await listProfilePosts(owner, ctx)).items, label).toHaveLength(1);
      expect(
        (await listFollowers(owner, ctx)).items.map((i) => i.username),
        label,
      ).toEqual(['fumi_p']);
      expect(
        (await listFollowing(owner, ctx)).items.map((i) => i.username),
        label,
      ).toEqual(['carol_p']);
      expect((await getPost({ postId: w.post.id }, ctx)).id, label).toBe(w.post.id);
      expect((await listLikers({ postId: w.post.id }, ctx)).items, label).toHaveLength(1);
      expect((await listComments({ postId: w.post.id }, ctx)).items, label).toHaveLength(1);
      expect((await listReplies({ commentId: w.comment }, ctx)).items, label).toHaveLength(1);
      expect((await listTagPosts({ tag: 'kyoto' }, ctx)).items, label).toHaveLength(1);
      expect((await listReels({}, ctx)).items, label).toHaveLength(1);
      expect((await getStoryReel(owner, ctx)).stories, label).toHaveLength(1);
    }

    const fCtx = await w.ctx(w.f);
    expect((await getFeed({}, fCtx)).items.map((p) => p.id)).toContain(w.post.id);
    expect((await listSavedPosts({}, fCtx)).items).toHaveLength(1);
    expect((await listNotifications({}, fCtx)).items).toHaveLength(1);
    expect((await listStoryTray({}, fCtx)).items).toHaveLength(1);
    expect((await listStoryViewers({ storyId: w.storyId }, await w.ctx(w.a))).items).toHaveLength(
      1,
    );
  });

  it('承認を失うと、すぐに投稿が見えなくなる', async () => {
    const w = await world();
    const ctx = await w.ctx(w.f);
    expect((await getPost({ postId: w.post.id }, ctx)).id).toBe(w.post.id);
    expect((await listProfilePosts({ username: w.a.username }, ctx)).items).toHaveLength(1);

    await t.db
      .delete(follows)
      .where(and(eq(follows.followerId, w.f.id), eq(follows.followeeId, w.a.id)));

    await expect(getPost({ postId: w.post.id }, ctx)).rejects.toMatchObject(notFound);
    await expect(listProfilePosts({ username: w.a.username }, ctx)).rejects.toMatchObject(notFound);
    expect((await listSavedPosts({}, ctx)).items).toHaveLength(0);
    expect((await listStoryTray({}, ctx)).items).toHaveLength(0);
  });

  it('おすすめの並びに、見えないフォローの関係を数えない', async () => {
    // C (newer) is followed only by the private A, whom B cannot see into; E (older) is followed
    // by a public person. For B, E has one visible follower and C none, so E comes first; if A's
    // follow were counted it would be a tie and the newer C would come first.
    const w = await world();
    const e = await createUser(t.db, { username: 'erin_p' });
    const y = await createUser(t.db, { username: 'yuki_p' });
    await t.db
      .update(users)
      .set({ createdAt: new Date(Date.UTC(2020, 0, 1)) })
      .where(eq(users.id, e.id));
    await t.db
      .update(users)
      .set({ createdAt: new Date(Date.UTC(2026, 0, 1)) })
      .where(eq(users.id, w.c.id));
    await t.db
      .insert(follows)
      .values({ followerId: y.id, followeeId: e.id, createdAt: new Date() });
    const names = (await listSuggestedUsers({}, await w.ctx(w.b))).items.map((i) => i.username);
    expect(names.indexOf('erin_p')).toBeGreaterThanOrEqual(0);
    expect(names.indexOf('erin_p')).toBeLessThan(names.indexOf('carol_p'));
  });
});
