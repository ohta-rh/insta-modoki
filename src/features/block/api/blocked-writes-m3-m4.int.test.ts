import { count } from 'drizzle-orm';
import { beforeAll, describe, expect, it } from 'vitest';
import { createBlock } from '../../../../tests/helpers/blocks';
import { useTestDb } from '../../../../tests/helpers/db';
import { createPost } from '../../../../tests/helpers/posts';
import { sessionHeadersFor } from '../../../../tests/helpers/session';
import { putPrivatePhoto } from '../../../../tests/helpers/storage';
import { createUser, type TestUser } from '../../../../tests/helpers/users';
import {
  bookmarks,
  conversationMembers,
  conversations,
  messages,
  stories,
  storyViews,
} from '../../../shared/db/schema';
import { newId } from '../../../shared/db/id';
import { savePost } from '../../bookmark';
import { replyToStory } from '../../dm/api/reply-to-story';
import { requestMessageImageUpload } from '../../dm/api/request-message-image-upload';
import { sendMessage } from '../../dm/api/send-message';
import { startConversation } from '../../dm/api/start-conversation';
import {
  createConversation,
  dmStorageEnv,
  insertMessage,
  photoKey,
} from '../../dm/api/test-support';
import { markStoryViewed } from '../../story/api/mark-story-viewed';

const t = useTestDb();

type Env = Awaited<ReturnType<typeof dmStorageEnv>>;
let base: Env;
beforeAll(async () => {
  base = await dmStorageEnv(null);
});

const rows = async (
  table:
    | typeof messages
    | typeof conversations
    | typeof conversationMembers
    | typeof storyViews
    | typeof bookmarks,
) => (await t.db.select({ n: count() }).from(table))[0]!.n;

async function storyOf(authorId: string) {
  const id = newId();
  const now = Date.now();
  await t.db.insert(stories).values({
    id,
    authorId,
    type: 'image',
    storageKey: `stories/${authorId}/${id}`,
    width: 100,
    height: 200,
    durationMs: null,
    altText: '',
    createdAt: new Date(now - 3_600_000),
    expiresAt: new Date(now + 23 * 3_600_000),
  });
  return id;
}

const file = {
  contentType: 'image/jpeg',
  size: 1000,
  width: 800,
  height: 600,
  variantSizes: { orig: 40, w320: 10, w640: 20, w1080: 30 },
};

describe('ブロックと M3・M4 の書き込み', () => {
  it('ブロックの関係にある相手への DM・ストーリー・保存の書き込みは NOT_FOUND で、行が増えない', async () => {
    const env: Env = { ...base, DB: t.d1 as Env['DB'] };
    const a = await createUser(t.db);
    const b = await createUser(t.db);
    const c = await createUser(t.db);
    const conversationId = await createConversation(t.db, a, b);
    await insertMessage(t.db, conversationId, a.id, 'before the block', new Date(1_000));
    const withC = await createConversation(t.db, b, c);
    const post: Record<string, { id: string }> = {
      [a.id]: await createPost(t.db, a.id),
      [b.id]: await createPost(t.db, b.id),
    };
    const story: Record<string, string> = {
      [a.id]: await storyOf(a.id),
      [b.id]: await storyOf(b.id),
    };
    await createBlock(t.db, a.id, b.id);

    const before = {
      messages: await rows(messages),
      conversations: await rows(conversations),
      members: await rows(conversationMembers),
    };
    const notFound = { code: 'NOT_FOUND' };

    // Both directions: B writes to A, and A (the blocker) writes to B.
    for (const [actor, other] of [
      [b, a],
      [a, b],
    ] as [TestUser, TestUser][]) {
      const deps = { env, headers: await sessionHeadersFor(t.db, env, actor) };
      const label = `${actor.username} → ${other.username}`;
      const request = () => crypto.randomUUID();

      await expect(
        startConversation({ username: other.username }, deps),
        label,
      ).rejects.toMatchObject(notFound);
      await expect(
        sendMessage({ conversationId, body: 'こんにちは', clientRequestId: request() }, deps),
        label,
      ).rejects.toMatchObject(notFound);
      const key = photoKey(actor.id);
      await putPrivatePhoto(env, key);
      await expect(
        sendMessage(
          {
            conversationId,
            kind: 'image',
            mediaKey: key,
            width: 640,
            height: 480,
            thumbhash: 'YTkGJwaRhWUIt4lbgnhZl3ZYZ4h/CIc=',
            clientRequestId: request(),
          },
          deps,
        ),
        label,
      ).rejects.toMatchObject(notFound);
      await expect(
        sendMessage(
          {
            conversationId,
            kind: 'post',
            postId: post[actor.id]!.id,
            clientRequestId: request(),
          },
          deps,
        ),
        label,
      ).rejects.toMatchObject(notFound);
      await expect(
        requestMessageImageUpload({ conversationId, file }, deps),
        label,
      ).rejects.toMatchObject(notFound);
      await expect(
        replyToStory(
          { storyId: story[other.id], body: 'いいね', clientRequestId: request() },
          deps,
        ),
        label,
      ).rejects.toMatchObject(notFound);
      await expect(
        markStoryViewed({ storyId: story[other.id] }, deps),
        label,
      ).rejects.toMatchObject(notFound);
      await expect(savePost({ postId: post[other.id]!.id }, deps), label).rejects.toMatchObject(
        notFound,
      );
    }

    // A post of a person the sender cannot see is not shared into a conversation with a third person.
    const toC = { env, headers: await sessionHeadersFor(t.db, env, b) };
    await expect(
      sendMessage(
        {
          conversationId: withC,
          kind: 'post',
          postId: post[a.id]!.id,
          clientRequestId: crypto.randomUUID(),
        },
        toC,
      ),
    ).rejects.toMatchObject(notFound);

    expect(await rows(messages)).toBe(before.messages);
    expect(await rows(conversations)).toBe(before.conversations);
    expect(await rows(conversationMembers)).toBe(before.members);
    expect(await rows(storyViews)).toBe(0);
    expect(await rows(bookmarks)).toBe(0);
  });
});
