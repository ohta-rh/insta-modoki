import { beforeAll, describe, expect, it } from 'vitest';
import { createBlock } from '../../../../tests/helpers/blocks';
import { useTestDb } from '../../../../tests/helpers/db';
import { createBookmark, createPost, type TestPost } from '../../../../tests/helpers/posts';
import { sessionHeadersFor } from '../../../../tests/helpers/session';
import { putPrivatePhoto } from '../../../../tests/helpers/storage';
import { createUser, type TestUser } from '../../../../tests/helpers/users';
import { eq } from 'drizzle-orm';
import {
  conversations,
  follows,
  notifications,
  stories,
  storyViews,
} from '../../../shared/db/schema';
import { getDb } from '../../../shared/db/client';
import { newId } from '../../../shared/db/id';
import { listSavedPosts } from '../../bookmark/api/list-saved-posts';
import { getConversation } from '../../dm/api/get-conversation';
import { getMessageImage } from '../../dm/api/get-message-image';
import { listConversations } from '../../dm/api/list-conversations';
import { listMessages } from '../../dm/api/list-messages';
import { listNewMessages } from '../../dm/api/list-new-messages';
import {
  createConversation,
  dmStorageEnv,
  insertImageMessage,
  insertMessage,
  photoKey,
} from '../../dm/api/test-support';
import { listExplorePosts } from '../../explore/api/list-explore-posts';
import { hashtagStatements } from '../../hashtag/db/hashtag-statements';
import { listTagPosts } from '../../hashtag/api/list-tag-posts';
import { getUnreadNotificationCount } from '../../notification/api/get-unread-notification-count';
import { listNotifications } from '../../notification/api/list-notifications';
import { latestNotificationKey } from '../../notification/db/unread';
import { listReels } from '../../reels/api/list-reels';
import { getStoryReel } from '../../story/api/get-story-reel';
import { listStoryTray } from '../../story/api/list-story-tray';
import { listStoryViewers } from '../../story/api/list-story-viewers';

const t = useTestDb();

type Env = Awaited<ReturnType<typeof dmStorageEnv>>;
let base: Env;
beforeAll(async () => {
  base = await dmStorageEnv(null);
});

const HOUR = 3_600_000;
const notFound = { code: 'NOT_FOUND' };

/**
 * A blocked B. C is a third person. Everybody has a tagged video post; every one has a story the
 * other two viewed; A, B and C each liked the others' posts (a notification each) and saved their
 * posts; each pair has a conversation with a text and a photo from the pair's first person.
 */
async function world() {
  const env: Env = { ...base, DB: t.d1 as Env['DB'] };
  const a = await createUser(t.db, { username: 'alice_m' });
  const b = await createUser(t.db, { username: 'bob_m' });
  const c = await createUser(t.db, { username: 'carol_m' });
  const all = [a, b, c];
  const now = Date.now();

  const post: Record<string, TestPost> = {};
  for (const [i, u] of all.entries()) {
    const createdAt = new Date(now - (10 - i) * 60_000);
    post[u.id] = await createPost(t.db, u.id, { createdAt, videoMs: 3000 });
    await t.db.batch(
      hashtagStatements(t.db, { postId: post[u.id]!.id, names: ['tokyo'], createdAt }) as never,
    );
  }

  const story: Record<string, string> = {};
  for (const u of all) {
    story[u.id] = newId();
    await t.db.insert(stories).values({
      id: story[u.id]!,
      authorId: u.id,
      type: 'image',
      storageKey: `stories/${u.id}/${story[u.id]}`,
      width: 100,
      height: 200,
      durationMs: null,
      altText: '',
      createdAt: new Date(now - HOUR),
      expiresAt: new Date(now - HOUR + 24 * HOUR),
    });
  }
  for (const author of all) {
    for (const viewer of all) {
      if (viewer === author) continue;
      await t.db
        .insert(storyViews)
        .values({ storyId: story[author.id]!, viewerId: viewer.id, createdAt: new Date(now) });
    }
  }
  for (const x of all) {
    for (const y of all) {
      if (x === y) continue;
      await t.db
        .insert(follows)
        .values({ followerId: x.id, followeeId: y.id, createdAt: new Date() });
      await createBookmark(t.db, x.id, post[y.id]!.id);
      await t.db.insert(notifications).values({
        id: newId(),
        recipientId: y.id,
        actorId: x.id,
        type: 'like',
        postId: post[y.id]!.id,
        commentId: null,
        readAt: null,
        createdAt: new Date(now),
      });
    }
  }

  const conversation: Record<string, string> = {};
  const photo: Record<string, string> = {};
  const firstMessage: Record<string, string> = {};
  for (const [x, y] of [
    [a, b],
    [a, c],
    [b, c],
  ] as const) {
    const id = await createConversation(t.db, x, y);
    conversation[`${x.id}:${y.id}`] = id;
    conversation[`${y.id}:${x.id}`] = id;
    firstMessage[id] = await insertMessage(
      t.db,
      id,
      y.id,
      `hello ${y.username}`,
      new Date(now - 5000),
    );
    const key = photoKey(y.id);
    await putPrivatePhoto(env, key);
    photo[id] = await insertImageMessage(t.db, id, y.id, key, new Date(now - 4000));
    await insertMessage(t.db, id, y.id, 'last', new Date(now - 3000));
    await t.db
      .update(conversations)
      .set({ lastMessageAt: new Date(now - 3000) })
      .where(eq(conversations.id, id));
  }
  await createBlock(t.db, a.id, b.id);
  const as = async (u: TestUser) => ({ env, headers: await sessionHeadersFor(t.db, env, u) });
  return { env, a, b, c, post, story, conversation, photo, firstMessage, as, now };
}

type World = Awaited<ReturnType<typeof world>>;
const usernames = (items: { username: string }[]) => items.map((i) => i.username).sort();

describe('M3・M4 の読み取りとブロック', () => {
  it('ブロックした相手の行が、M3・M4 の読み取り処理で返らない', async () => {
    const w: World = await world();

    for (const [viewer, other] of [
      [w.a, w.b],
      [w.b, w.a],
    ] as const) {
      const label = `${viewer.username} が ${other.username} を`;
      const ctx = await w.as(viewer);
      const otherPost = w.post[other.id]!.id;

      // Tags: the other's post is not in the list, and not in the number either.
      const tag = await listTagPosts({ tag: 'tokyo' }, ctx);
      expect(
        tag.items.map((p) => p.id),
        label,
      ).not.toContain(otherPost);
      expect(tag.items, label).toHaveLength(2);
      expect(tag.postCount, label).toBe(2);

      // Saved: the viewer saved the other's post and C's.
      const saved = await listSavedPosts({}, ctx);
      expect(
        saved.items.map((p) => p.id),
        label,
      ).toEqual([w.post[w.c.id]!.id]);

      const reels = await listReels({}, ctx);
      expect(
        reels.items.map((r) => r.id),
        label,
      ).not.toContain(otherPost);
      expect(reels.items, label).toHaveLength(2);

      // Notifications: one from the other and one from C.
      const notes = await listNotifications({}, ctx);
      expect(usernames(notes.items.map((n) => n.actor)), label).toEqual(['carol_m']);
      expect((await getUnreadNotificationCount({}, ctx)).count, label).toBe(1);

      // Stories.
      const tray = await listStoryTray({}, ctx);
      expect(usernames(tray.items.map((i) => i.user)), label).toEqual(['carol_m']);
      await expect(getStoryReel({ username: other.username }, ctx), label).rejects.toMatchObject(
        notFound,
      );
      await expect(
        listStoryViewers({ storyId: w.story[other.id] }, ctx),
        label,
      ).rejects.toMatchObject(notFound);
      const own = await getStoryReel({ username: viewer.username }, ctx);
      expect(own.stories[0]!.viewerCount, label).toBe(1);
      const viewers = await listStoryViewers({ storyId: w.story[viewer.id] }, ctx);
      expect(usernames(viewers.items), label).toEqual(['carol_m']);

      // DM.
      const convId = w.conversation[`${viewer.id}:${other.id}`]!;
      const list = await listConversations({}, ctx);
      expect(
        list.items.map((i) => i.peer.username),
        label,
      ).toEqual(['carol_m']);
      await expect(getConversation({ conversationId: convId }, ctx), label).rejects.toMatchObject(
        notFound,
      );
      await expect(listMessages({ conversationId: convId }, ctx), label).rejects.toMatchObject(
        notFound,
      );
      await expect(
        listNewMessages({ conversationId: convId, afterId: w.firstMessage[convId] }, ctx),
        label,
      ).rejects.toMatchObject(notFound);
      const image = await getMessageImage({ messageId: w.photo[convId]!, size: 'w320' }, ctx);
      expect(image.status, label).toBe(404);
    }

    // Discover: nobody follows anybody, so only the block can take a post out.
    await t.db.delete(follows);
    for (const [viewer, other] of [
      [w.a, w.b],
      [w.b, w.a],
    ] as const) {
      const explore = await listExplorePosts({}, await w.as(viewer));
      const ids = explore.items.map((p) => p.id);
      expect(ids, `${viewer.username} が ${other.username} を`).not.toContain(w.post[other.id]!.id);
      expect(ids).toContain(w.post[w.c.id]!.id);
    }
  });

  it('第三者からの見え方は変わらない', async () => {
    const w: World = await world();
    const ctx = await w.as(w.c);

    const tag = await listTagPosts({ tag: 'tokyo' }, ctx);
    expect(tag.items).toHaveLength(3);
    expect(tag.postCount).toBe(3);
    expect(await listSavedPosts({}, ctx).then((p) => p.items.length)).toBe(2);
    expect((await listReels({}, ctx)).items).toHaveLength(3);
    const notes = await listNotifications({}, ctx);
    expect(usernames(notes.items.map((n) => n.actor))).toEqual(['alice_m', 'bob_m']);
    expect((await getUnreadNotificationCount({}, ctx)).count).toBe(2);
    expect(await latestNotificationKey(getDb(w.env), w.c.id)).not.toBeNull();

    const tray = await listStoryTray({}, ctx);
    expect(usernames(tray.items.map((i) => i.user))).toEqual(['alice_m', 'bob_m']);
    for (const other of [w.a, w.b]) {
      expect((await getStoryReel({ username: other.username }, ctx)).stories).toHaveLength(1);
    }
    const own = await getStoryReel({ username: w.c.username }, ctx);
    expect(own.stories[0]!.viewerCount).toBe(2);
    expect((await listStoryViewers({ storyId: w.story[w.c.id] }, ctx)).items).toHaveLength(2);

    const list = await listConversations({}, ctx);
    expect(list.items.map((i) => i.peer.username).sort()).toEqual(['alice_m', 'bob_m']);
    for (const other of [w.a, w.b]) {
      const convId = w.conversation[`${w.c.id}:${other.id}`]!;
      expect((await getConversation({ conversationId: convId }, ctx)).peer.username).toBe(
        other.username,
      );
      expect((await listMessages({ conversationId: convId }, ctx)).items).toHaveLength(3);
      expect(
        (await getMessageImage({ messageId: w.photo[convId]!, size: 'w320' }, ctx)).status,
      ).toBe(200);
    }
    // A conversation between the two who are blocked is none of C's business, and is still there.
    expect(w.conversation[`${w.a.id}:${w.b.id}`]).toBeDefined();
  });
});
