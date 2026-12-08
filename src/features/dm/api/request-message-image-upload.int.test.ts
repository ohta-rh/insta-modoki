import { beforeAll, describe, expect, it } from 'vitest';
import { useTestDb } from '../../../../tests/helpers/db';
import { sessionHeadersFor } from '../../../../tests/helpers/session';
import { headObject } from '../../../../tests/helpers/storage';
import { createUser } from '../../../../tests/helpers/users';
import { requestMessageImageUpload } from './request-message-image-upload';
import { createConversation, dmStorageEnv } from './test-support';

const t = useTestDb();
type Env = Awaited<ReturnType<typeof dmStorageEnv>>;
let base: Env;
beforeAll(async () => {
  base = await dmStorageEnv(null);
});

const file = (over: Record<string, unknown> = {}) => ({
  contentType: 'image/jpeg',
  size: 1000,
  width: 800,
  height: 600,
  variantSizes: { orig: 40, w320: 10, w640: 20, w1080: 30 },
  ...over,
});

async function setup() {
  const env: Env = { ...base, DB: t.d1 as Env['DB'] };
  const a = await createUser(t.db);
  const b = await createUser(t.db);
  const c = await createUser(t.db);
  const conversationId = await createConversation(t.db, a, b);
  const headers = await sessionHeadersFor(t.db, env, a);
  return { env, a, b, c, conversationId, headers };
}

describe('requestMessageImageUpload', () => {
  it('10MB を超えると PAYLOAD_TOO_LARGE を返す', async () => {
    const s = await setup();
    const call = (over: Record<string, unknown>) =>
      requestMessageImageUpload(
        { conversationId: s.conversationId, file: file(over) },
        { env: s.env, headers: s.headers },
      );
    expect((await call({ size: 10_485_760 })).uploads).toHaveLength(1);
    const err = await call({ size: 10_485_761 }).catch((e) => e);
    expect(err).toMatchObject({
      code: 'PAYLOAD_TOO_LARGE',
      message: 'ファイルが大きすぎます（1 枚 10MB まで）',
    });
  });

  it('許可外の形式は VALIDATION を返す', async () => {
    const s = await setup();
    const err = await requestMessageImageUpload(
      { conversationId: s.conversationId, file: file({ contentType: 'image/gif' }) },
      { env: s.env, headers: s.headers },
    ).catch((e) => e);
    expect(err).toMatchObject({ code: 'VALIDATION' });
  });

  it('未ログインのとき UNAUTHENTICATED を返す', async () => {
    const s = await setup();
    const err = await requestMessageImageUpload(
      { conversationId: s.conversationId, file: file() },
      { env: s.env, headers: new Headers() },
    ).catch((e) => e);
    expect(err).toMatchObject({ code: 'UNAUTHENTICATED' });
  });

  it('参加者でないとき NOT_FOUND を返す', async () => {
    const s = await setup();
    const headers = await sessionHeadersFor(t.db, s.env, s.c);
    for (const conversationId of [s.conversationId, 'abc', crypto.randomUUID()]) {
      const err = await requestMessageImageUpload(
        { conversationId, file: file() },
        { env: s.env, headers },
      ).catch((e) => e);
      expect(err, conversationId).toMatchObject({ code: 'NOT_FOUND' });
    }
  });

  it('1 時間に 300 枚を超える呼び出しを RATE_LIMITED で拒む（投稿と同じ枠）', async () => {
    const s = await setup();
    const now = 1_700_000_000_000;
    const call = () =>
      requestMessageImageUpload(
        { conversationId: s.conversationId, file: file() },
        { env: s.env, headers: s.headers, now },
      );
    for (let i = 0; i < 300; i += 1) await call();
    expect(await call().catch((e) => e)).toMatchObject({ code: 'RATE_LIMITED' });
  }, 120_000);

  it('キーは自分の dm/ で、非公開のバケットを指す', async () => {
    const s = await setup();
    const { uploads } = await requestMessageImageUpload(
      { conversationId: s.conversationId, file: { ...file(), key: 'dm/someone/x' } },
      { env: s.env, headers: s.headers },
    );
    const u = uploads[0]!;
    expect(u.key).toMatch(
      new RegExp(`^dm/${s.a.id}/[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[0-9a-f]{4}-[0-9a-f]{12}$`),
    );
    const sizes = { orig: 40, w320: 10, w640: 20, w1080: 30 };
    for (const name of ['orig', 'w320', 'w640', 'w1080'] as const) {
      const url = new URL(u.putUrls[name]);
      expect(url.pathname).toBe(`/${s.env.S3_PRIVATE_BUCKET}/${u.key}/${name}.webp`);
      expect(url.searchParams.get('X-Amz-Expires')).toBe('300');
      const res = await fetch(url, {
        method: 'PUT',
        body: new Uint8Array(sizes[name]),
        headers: { 'Content-Type': 'image/webp' },
      });
      expect(res.status, name).toBe(200);
      expect(
        await headObject(
          { ...s.env, S3_BUCKET: s.env.S3_PRIVATE_BUCKET! },
          `${u.key}/${name}.webp`,
        ),
      ).toEqual({ size: sizes[name], contentType: 'image/webp' });
    }
  });
});
