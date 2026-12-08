import { beforeAll, describe, expect, it } from 'vitest';
import { createBlock } from '../../../../tests/helpers/blocks';
import { useTestDb } from '../../../../tests/helpers/db';
import { countQueries } from '../../../../tests/helpers/count-queries';
import { sessionHeadersFor } from '../../../../tests/helpers/session';
import { createPost } from '../../../../tests/helpers/posts';
import { createUser } from '../../../../tests/helpers/users';
import { blocks, posts } from '../../../shared/db/schema';
import { eq } from 'drizzle-orm';
import { listMessages } from './list-messages';
import { listNewMessages } from './list-new-messages';
import {
  dmEnv,
  createConversation,
  dmStorageEnv,
  insertImageMessage,
  insertMessage,
  insertPostMessage,
  photoKey,
} from './test-support';

const t = useTestDb();

describe('listMessages', () => {
  it('31 通のとき、30 通と nextCursor を返す', async () => {
    const env = dmEnv(t.d1);
    const a = await createUser(t.db);
    const b = await createUser(t.db);
    const conversationId = await createConversation(t.db, a, b);
    for (let i = 1; i <= 31; i += 1) {
      await insertMessage(t.db, conversationId, i % 2 ? a.id : b.id, `m${i}`, new Date(1_000 * i));
    }
    const headers = await sessionHeadersFor(t.db, env, a);
    const first = await listMessages({ conversationId }, { env, headers });
    expect(first.items).toHaveLength(30);
    expect(first.items[0]).toMatchObject({ body: 'm31', mine: true, kind: 'text' });
    expect(first.items[29]!.body).toBe('m2');
    expect(first.nextCursor).not.toBeNull();
    const rest = await listMessages({ conversationId, cursor: first.nextCursor }, { env, headers });
    expect(rest.items.map((m) => m.body)).toEqual(['m1']);
    expect(rest.nextCursor).toBeNull();
    expect(first.items[0]!.sender).toEqual({
      username: a.username,
      displayName: a.displayName,
      avatarUrl: null,
    });

    const spy = countQueries(t.d1 as never);
    await listMessages({ conversationId }, { env: { ...env, DB: spy.d1 as never }, headers });
    expect(spy.count()).toBe(4);
  });

  it('壊れたカーソルのとき VALIDATION を返す', async () => {
    const env = dmEnv(t.d1);
    const a = await createUser(t.db);
    const conversationId = await createConversation(t.db, a, await createUser(t.db));
    const headers = await sessionHeadersFor(t.db, env, a);
    for (const cursor of ['!!', 'AAAA', 7]) {
      const err = await listMessages({ conversationId, cursor }, { env, headers }).catch((e) => e);
      expect(err, String(cursor)).toMatchObject({ code: 'VALIDATION' });
    }
  });
});

describe('写真のメッセージ', () => {
  let base: Awaited<ReturnType<typeof dmStorageEnv>>;
  beforeAll(async () => {
    base = await dmStorageEnv(null);
  });

  it('写真のメッセージにストレージのキーが含まれない', async () => {
    const env = { ...base, DB: t.d1 as typeof base.DB };
    const a = await createUser(t.db);
    const b = await createUser(t.db);
    const conversationId = await createConversation(t.db, a, b);
    const key = photoKey(a.id);
    const photo = await insertImageMessage(t.db, conversationId, a.id, key, new Date(2_000));
    await insertMessage(t.db, conversationId, b.id, 'text', new Date(1_000));
    const headers = await sessionHeadersFor(t.db, env, b);
    const { items } = await listMessages({ conversationId }, { env, headers });
    const view = items.find((m) => m.id === photo)!;
    expect(view.kind).toBe('image');
    expect(view.image).toEqual({
      width: 640,
      height: 480,
      thumbhash: 'YTkGJwaRhWUIt4lbgnhZl3ZYZ4h/CIc=',
      srcset: {
        w320: `/api/direct/media/${photo}/w320`,
        w640: `/api/direct/media/${photo}/w640`,
        w1080: `/api/direct/media/${photo}/w1080`,
      },
    });
    expect(items.find((m) => m.kind === 'text')!.image).toBeNull();
    expect(JSON.stringify(items)).not.toContain('dm/');
    expect(JSON.stringify(items)).not.toContain(key);

    const anchor = await insertMessage(t.db, conversationId, b.id, 'old', new Date(500));
    const news = await listNewMessages({ conversationId, afterId: anchor }, { env, headers });
    expect(JSON.stringify(news)).not.toContain('dm/');
    expect(news.items.some((m) => m.image?.srcset.w640 === `/api/direct/media/${photo}/w640`)).toBe(
      true,
    );
  });
});

describe('投稿の共有のメッセージ', () => {
  it('共有された投稿が削除されると、カードは削除済みの表示になる', async () => {
    const env = dmEnv(t.d1);
    const a = await createUser(t.db);
    const b = await createUser(t.db);
    const conversationId = await createConversation(t.db, a, b);
    const post = await createPost(t.db, b.id, { caption: 'あ'.repeat(61), altText: 'ねこ' });
    const shared = await insertPostMessage(t.db, conversationId, a.id, post.id, new Date(2_000));
    await insertMessage(t.db, conversationId, b.id, 'こんにちは', new Date(1_000));
    const headers = await sessionHeadersFor(t.db, env, a);

    const before = (await listMessages({ conversationId }, { env, headers })).items;
    expect(before.find((m) => m.id === shared)!.sharedPost).toMatchObject({
      postId: post.id,
      authorUsername: b.username,
      captionExcerpt: `${'あ'.repeat(60)}…`,
      cover: { width: 1200, height: 800, altText: 'ねこ' },
    });
    expect(before.find((m) => m.kind === 'text')!.sharedPost).toBeNull();

    await t.db.delete(posts).where(eq(posts.id, post.id));
    const after = (await listMessages({ conversationId }, { env, headers })).items;
    expect(after.find((m) => m.id === shared)!.sharedPost).toEqual({ deleted: true });
    expect(after.find((m) => m.kind === 'text')!.body).toBe('こんにちは');
    const news = await listNewMessages(
      { conversationId, afterId: after.find((m) => m.kind === 'text')!.id },
      { env, headers },
    );
    expect(news.items[0]!.sharedPost).toEqual({ deleted: true });
  });
});

describe('ブロックと共有された投稿', () => {
  it('ブロックの関係にある人の投稿の共有は、表示できないカードになる', async () => {
    const env = dmEnv(t.d1);
    const a = await createUser(t.db);
    const b = await createUser(t.db);
    const c = await createUser(t.db);
    const conversationId = await createConversation(t.db, a, c);
    const post = await createPost(t.db, b.id, { caption: 'ひみつ', altText: 'ねこ' });
    const shared = await insertPostMessage(t.db, conversationId, c.id, post.id, new Date(2_000));
    const anchor = await insertMessage(t.db, conversationId, a.id, 'hi', new Date(1_000));
    const cardOf = async (viewer: { id: string }) => {
      const headers = await sessionHeadersFor(t.db, env, viewer);
      const list = await listMessages({ conversationId }, { env, headers });
      const news = await listNewMessages({ conversationId, afterId: anchor }, { env, headers });
      return { list, news };
    };

    // No block yet: A sees the card.
    expect((await cardOf(a)).list.items.find((m) => m.id === shared)!.sharedPost).toMatchObject({
      postId: post.id,
    });

    // A blocks B, and (in another run of the same rows) B blocks A: the card is hidden either way.
    for (const [blocker, blocked] of [
      [a, b],
      [b, a],
    ]) {
      await t.db.delete(blocks);
      await createBlock(t.db, blocker.id, blocked.id);
      const { list, news } = await cardOf(a);
      expect(list.items.find((m) => m.id === shared)!.sharedPost).toEqual({ hidden: true });
      expect(news.items.find((m) => m.id === shared)!.sharedPost).toEqual({ hidden: true });
      const text = JSON.stringify([list, news]);
      for (const secret of [post.id, b.username, 'ひみつ', 'ねこ', post.media[0]!.storageKey]) {
        expect(text).not.toContain(secret);
      }
      // The messages themselves stay, and C, who is blocked by nobody, still sees the card.
      expect(list.items.map((m) => m.id)).toEqual([shared, anchor]);
      const forC = await cardOf(c);
      expect(forC.list.items.find((m) => m.id === shared)!.sharedPost).toMatchObject({
        postId: post.id,
      });
    }
  });
});
