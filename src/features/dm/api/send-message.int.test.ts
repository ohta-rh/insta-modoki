import { beforeAll, describe, expect, it } from 'vitest';
import { useTestDb } from '../../../../tests/helpers/db';
import { sessionHeadersFor } from '../../../../tests/helpers/session';
import { putPrivateObject, putPrivatePhoto } from '../../../../tests/helpers/storage';
import { createPost } from '../../../../tests/helpers/posts';
import { createUser } from '../../../../tests/helpers/users';
import { messages, rateLimits } from '../../../shared/db/schema';
import { desc } from 'drizzle-orm';
import { sendMessage } from './send-message';
import { dmEnv, createConversation, dmStorageEnv, photoKey } from './test-support';

const t = useTestDb();

const setup = async () => {
  const env = dmEnv(t.d1);
  const a = await createUser(t.db);
  const b = await createUser(t.db);
  const conversationId = await createConversation(t.db, a, b);
  const headers = await sessionHeadersFor(t.db, env, a);
  return { env, a, b, conversationId, headers };
};
const send = (
  s: Awaited<ReturnType<typeof setup>>,
  body: string,
  extra: { clientRequestId?: string; now?: number } = {},
) =>
  sendMessage(
    {
      conversationId: s.conversationId,
      body,
      clientRequestId: extra.clientRequestId ?? crypto.randomUUID(),
    },
    { env: s.env, headers: s.headers, now: extra.now },
  );
const rowCount = async () => (await t.db.select().from(messages)).length;

describe('sendMessage: 本文', () => {
  it('1,000 字のとき保存される', async () => {
    const s = await setup();
    const view = await send(s, 'あ'.repeat(1000));
    expect(view).toMatchObject({ kind: 'text', mine: true, conversationId: s.conversationId });
    expect(view.body).toHaveLength(1000);
    expect(await rowCount()).toBe(1);
  });

  it('1,001 字のとき VALIDATION を返す', async () => {
    const s = await setup();
    const err = await send(s, 'あ'.repeat(1001)).catch((e) => e);
    expect(err).toMatchObject({
      code: 'VALIDATION',
      fieldErrors: { body: ['1〜1,000 字で入力してください'] },
    });
    expect(await rowCount()).toBe(0);
  });

  it('空白だけのとき VALIDATION を返す', async () => {
    const s = await setup();
    for (const body of ['', '   ', '　　', '\n\t  ']) {
      const err = await send(s, body).catch((e) => e);
      expect(err, JSON.stringify(body)).toMatchObject({
        code: 'VALIDATION',
        fieldErrors: { body: ['1〜1,000 字で入力してください'] },
      });
    }
    expect(await rowCount()).toBe(0);
  });
});

const counted = async () =>
  (await t.db.select().from(rateLimits)).reduce((sum, r) => sum + r.count, 0);

describe('sendMessage: 再送と回数制限', () => {
  it('同じ clientRequestId の 2 回目は同じ結果を返し、行を増やさない', async () => {
    const s = await setup();
    const clientRequestId = crypto.randomUUID();
    const first = await send(s, 'こんにちは', { clientRequestId });
    const second = await send(s, 'こんにちは', { clientRequestId });
    expect(second).toEqual(first);
    expect(await rowCount()).toBe(1);
    expect(await counted()).toBe(1);

    // Two calls at once: still one row, and the limit counts once.
    const other = crypto.randomUUID();
    const [x, y] = await Promise.all([
      send(s, 'もう一通', { clientRequestId: other }),
      send(s, 'もう一通', { clientRequestId: other }),
    ]);
    expect(x.id).toBe(y.id);
    expect(await rowCount()).toBe(2);
    expect(await counted()).toBe(2);
  });

  it('別の会話で使った clientRequestId は VALIDATION を返す', async () => {
    const s = await setup();
    const c = await createUser(t.db);
    const other = await createConversation(t.db, s.a, c);
    const clientRequestId = crypto.randomUUID();
    await send(s, 'one', { clientRequestId });
    const err = await sendMessage(
      { conversationId: other, body: 'two', clientRequestId },
      { env: s.env, headers: s.headers },
    ).catch((e) => e);
    expect(err).toMatchObject({ code: 'VALIDATION' });
    expect(await rowCount()).toBe(1);
  });

  it('1 時間に 300 通目は成功し、301 通目は RATE_LIMITED を返す', async () => {
    const s = await setup();
    const now = 1_700_000_000_000;
    await t.db.insert(rateLimits).values({
      key: `message:user:${s.a.id}`,
      windowStart: Math.floor(now / 3_600_000) * 3_600_000,
      count: 299,
    });
    await send(s, '300', { now });
    expect(await rowCount()).toBe(1);
    const err = await send(s, '301', { now }).catch((e) => e);
    expect(err).toMatchObject({ code: 'RATE_LIMITED' });
    expect(err.retryAfterSec).toBeGreaterThanOrEqual(1);
    expect(await rowCount()).toBe(1);
  });
});

describe('sendMessage: 参加者と入力の形', () => {
  it('参加者でない利用者・UUID でない id・余計な項目を拒む', async () => {
    const s = await setup();
    const c = await createUser(t.db);
    const stranger = await sessionHeadersFor(t.db, s.env, c);
    const call = (input: unknown, headers = s.headers) =>
      sendMessage(input, { env: s.env, headers }).catch((e) => e);
    const ok = {
      conversationId: s.conversationId,
      body: 'x',
      clientRequestId: crypto.randomUUID(),
    };
    expect(await call(ok, stranger)).toMatchObject({ code: 'NOT_FOUND' });
    expect(await call({ ...ok, conversationId: 'abc' })).toMatchObject({ code: 'NOT_FOUND' });
    expect(await call({ ...ok, conversationId: crypto.randomUUID() })).toMatchObject({
      code: 'NOT_FOUND',
    });
    expect(await call({ ...ok, senderId: s.b.id })).toMatchObject({ code: 'VALIDATION' });
    expect(await call(ok, new Headers())).toMatchObject({ code: 'UNAUTHENTICATED' });
    expect(await rowCount()).toBe(0);
  });
});

describe('sendMessage: 写真', () => {
  type StorageEnvOf = Awaited<ReturnType<typeof dmStorageEnv>>;
  let base: StorageEnvOf;
  beforeAll(async () => {
    base = await dmStorageEnv(null);
  });
  const photoSetup = async () => {
    const env: StorageEnvOf = { ...base, DB: t.d1 as StorageEnvOf['DB'] };
    const a = await createUser(t.db);
    const b = await createUser(t.db);
    const conversationId = await createConversation(t.db, a, b);
    const headers = await sessionHeadersFor(t.db, env, a);
    return { env, a, b, conversationId, headers };
  };
  const sendPhoto = (
    s: Awaited<ReturnType<typeof photoSetup>>,
    mediaKey: string,
    extra: { clientRequestId?: string; now?: number } = {},
  ) =>
    sendMessage(
      {
        conversationId: s.conversationId,
        kind: 'image',
        mediaKey,
        width: 640,
        height: 480,
        thumbhash: 'YTkGJwaRhWUIt4lbgnhZl3ZYZ4h/CIc=',
        clientRequestId: extra.clientRequestId ?? crypto.randomUUID(),
      },
      { env: s.env, headers: s.headers, now: extra.now },
    );

  it('保存した写真を送ると、キーを含まない view を返す', async () => {
    const s = await photoSetup();
    const key = photoKey(s.a.id);
    await putPrivatePhoto(s.env, key);
    const view = await sendPhoto(s, key);
    expect(view).toMatchObject({ kind: 'image', body: '', mine: true });
    expect(view.image).toEqual({
      width: 640,
      height: 480,
      thumbhash: 'YTkGJwaRhWUIt4lbgnhZl3ZYZ4h/CIc=',
      srcset: {
        w320: `/api/direct/media/${view.id}/w320`,
        w640: `/api/direct/media/${view.id}/w640`,
        w1080: `/api/direct/media/${view.id}/w1080`,
      },
    });
    expect(JSON.stringify(view)).not.toContain('dm/');
  });

  it('他人のキーや使われたキーを渡すと VALIDATION を返す', async () => {
    const s = await photoSetup();
    const mine = photoKey(s.a.id);
    const theirs = photoKey(s.b.id);
    const publicBucket = `media/${s.a.id}/${crypto.randomUUID()}`;
    const missing = photoKey(s.a.id);
    const notWebp = photoKey(s.a.id);
    await putPrivatePhoto(s.env, mine);
    await putPrivatePhoto(s.env, theirs);
    for (const name of ['orig', 'w320', 'w640', 'w1080']) {
      await putPrivateObject(s.env, `${notWebp}/${name}.webp`, new Uint8Array(4), 'image/png');
    }
    const partial = photoKey(s.a.id);
    await putPrivateObject(s.env, `${partial}/orig.webp`, new Uint8Array(4));

    await sendPhoto(s, mine);
    expect(await rowCount()).toBe(1);
    for (const key of [theirs, publicBucket, missing, notWebp, partial, mine]) {
      const err = await sendPhoto(s, key).catch((e) => e);
      expect(err, key).toMatchObject({
        code: 'VALIDATION',
        fieldErrors: { mediaKey: ['写真を選び直してください'] },
      });
    }
    expect(await rowCount()).toBe(1);
  });

  it('テキストと写真を合わせて 301 通目は RATE_LIMITED を返す', async () => {
    const s = await photoSetup();
    const now = 1_700_000_000_000;
    await t.db.insert(rateLimits).values({
      key: `message:user:${s.a.id}`,
      windowStart: Math.floor(now / 3_600_000) * 3_600_000,
      count: 299,
    });
    await sendMessage(
      { conversationId: s.conversationId, body: '300', clientRequestId: crypto.randomUUID() },
      { env: s.env, headers: s.headers, now },
    );
    const key = photoKey(s.a.id);
    await putPrivatePhoto(s.env, key);
    const err = await sendPhoto(s, key, { now }).catch((e) => e);
    expect(err).toMatchObject({ code: 'RATE_LIMITED' });
    expect(await rowCount()).toBe(1);
  });

  it('写真の再送は 1 通だけ保存される', async () => {
    const s = await photoSetup();
    const key = photoKey(s.a.id);
    await putPrivatePhoto(s.env, key);
    const clientRequestId = crypto.randomUUID();
    const first = await sendPhoto(s, key, { clientRequestId });
    const second = await sendPhoto(s, key, { clientRequestId });
    expect(second.id).toBe(first.id);
    expect(await rowCount()).toBe(1);
  });

  it('写真の項目の形を拒む', async () => {
    const s = await photoSetup();
    const base = {
      conversationId: s.conversationId,
      kind: 'image',
      mediaKey: photoKey(s.a.id),
      width: 640,
      height: 480,
      thumbhash: 'abc',
    };
    for (const over of [
      { width: 0 },
      { height: 2049 },
      { thumbhash: '' },
      { thumbhash: 'a'.repeat(101) },
      { body: 'x' },
    ]) {
      const err = await sendMessage(
        { ...base, ...over, clientRequestId: crypto.randomUUID() },
        { env: s.env, headers: s.headers },
      ).catch((e) => e);
      expect(err, JSON.stringify(over)).toMatchObject({ code: 'VALIDATION' });
    }
    expect(await rowCount()).toBe(0);
  });
});

describe('sendMessage: 投稿の共有', () => {
  const sharePost = (
    s: Awaited<ReturnType<typeof setup>>,
    postId: unknown,
    extra: { clientRequestId?: string; now?: number; body?: string } = {},
  ) =>
    sendMessage(
      {
        conversationId: s.conversationId,
        kind: 'post',
        postId,
        ...(extra.body === undefined ? {} : { body: extra.body }),
        clientRequestId: extra.clientRequestId ?? crypto.randomUUID(),
      },
      { env: s.env, headers: s.headers, now: extra.now },
    );

  it('投稿を送ると、投稿のカードを持つ view を返す', async () => {
    const s = await setup();
    const post = await createPost(t.db, s.b.id, { caption: 'ひるね' });
    const view = await sharePost(s, post.id);
    expect(view).toMatchObject({
      kind: 'post',
      body: '',
      mine: true,
      sharedPost: { postId: post.id, authorUsername: s.b.username, captionExcerpt: 'ひるね' },
    });
    expect(await rowCount()).toBe(1);
  });

  it('存在しない投稿の共有は NOT_FOUND を返す', async () => {
    const s = await setup();
    for (const postId of [crypto.randomUUID(), 'not-a-uuid']) {
      const err = await sharePost(s, postId).catch((e) => e);
      expect(err, String(postId)).toMatchObject({ code: 'NOT_FOUND' });
    }
    expect(await rowCount()).toBe(0);
    const counts = await t.db.select().from(rateLimits).orderBy(desc(rateLimits.count));
    expect(counts[0]?.count ?? 0).toBe(0);
  });

  it('投稿の共有に body を付けると VALIDATION を返す', async () => {
    const s = await setup();
    const post = await createPost(t.db, s.b.id);
    const err = await sharePost(s, post.id, { body: 'x' }).catch((e) => e);
    expect(err).toMatchObject({ code: 'VALIDATION' });
    expect(await rowCount()).toBe(0);
  });

  it('投稿を合わせて 301 通目は RATE_LIMITED を返す', async () => {
    const s = await setup();
    const post = await createPost(t.db, s.b.id);
    const now = 1_700_000_000_000;
    await t.db.insert(rateLimits).values({
      key: `message:user:${s.a.id}`,
      windowStart: Math.floor(now / 3_600_000) * 3_600_000,
      count: 299,
    });
    await send(s, '300', { now });
    const err = await sharePost(s, post.id, { now }).catch((e) => e);
    expect(err).toMatchObject({ code: 'RATE_LIMITED' });
    expect(await rowCount()).toBe(1);
  });

  it('投稿の共有の再送は 1 通だけ保存される', async () => {
    const s = await setup();
    const post = await createPost(t.db, s.b.id);
    const clientRequestId = crypto.randomUUID();
    const first = await sharePost(s, post.id, { clientRequestId });
    const second = await sharePost(s, post.id, { clientRequestId });
    expect(second.id).toBe(first.id);
    expect(await rowCount()).toBe(1);
  });
});
