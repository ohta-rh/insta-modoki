import { beforeAll, describe, expect, it } from 'vitest';
import { useTestDb } from '../../../../tests/helpers/db';
import { sessionHeadersFor, testAuthEnv } from '../../../../tests/helpers/session';
import { headObject, loadStorageEnv } from '../../../../tests/helpers/storage';
import { createUser } from '../../../../tests/helpers/users';
import { newId } from '../../../shared/db/id';
import { media, posts } from '../../../shared/db/schema';
import { AppError } from '../../../shared/errors';
import { consume } from '../../../shared/security/rate-limit';
import type { StorageEnv } from '../../../shared/storage';
import { requestReelVideoUpload } from './request-reel-video-upload';

const t = useTestDb();
let storage: StorageEnv;
beforeAll(async () => {
  storage = await loadStorageEnv();
});

const NOW = 1_700_000_000_000;
const MB50 = 52_428_800;

async function signedIn() {
  const env = { ...testAuthEnv(t.d1), ...storage };
  const user = await createUser(t.db);
  return { env, user, headers: await sessionHeadersFor(t.db, env, user) };
}
type Session = Awaited<ReturnType<typeof signedIn>>;
const call = (s: Session, input: unknown) =>
  requestReelVideoUpload(input, { env: s.env, headers: s.headers, now: NOW });
const own = (s: Session) => `media/${s.user.id}/${newId()}`;
const request = (key: string, over: Record<string, unknown> = {}) => ({
  key,
  contentType: 'video/mp4',
  size: 1000,
  ...over,
});

async function rejection(run: () => Promise<unknown>): Promise<AppError> {
  try {
    await run();
  } catch (e) {
    if (e instanceof AppError) return e;
    throw e;
  }
  throw new Error('AppError にならなかった');
}

describe('requestReelVideoUpload', () => {
  it('動画は 50MB ちょうどが成功し、50MB と 1 バイトは PAYLOAD_TOO_LARGE', async () => {
    const s = await signedIn();
    const key = own(s);
    const { putUrl } = await call(s, request(key, { size: MB50 }));
    expect(putUrl).toContain(`/${key}/orig.mp4?`);
    expect(new URL(putUrl).searchParams.get('X-Amz-Expires')).toBe('300');

    const err = await rejection(() => call(s, request(key, { size: MB50 + 1 })));
    expect(err.code).toBe('PAYLOAD_TOO_LARGE');
    expect(err.message).toBe('動画が大きすぎます（50MB まで）');
    expect((await rejection(() => call(s, request(key, { size: 0 })))).code).toBe('VALIDATION');
  });

  it('video/mp4 以外は VALIDATION を返す', async () => {
    const s = await signedIn();
    for (const contentType of ['video/webm', 'image/webp', '']) {
      const err = await rejection(() => call(s, request(own(s), { contentType })));
      expect(err.code, contentType).toBe('VALIDATION');
      expect(err.fieldErrors?.video).toEqual(['MP4 の動画を選んでください']);
    }
  });

  it('他人のキーは VALIDATION を返す', async () => {
    const s = await signedIn();
    const other = await createUser(t.db);
    const bad = [
      `media/${other.id}/${newId()}`,
      `stories/${s.user.id}/${newId()}`,
      `media/${s.user.id}/not-a-uuid`,
      `media/${s.user.id}/${newId()}/orig.mp4`,
      `media/${s.user.id}/../${other.id}/${newId()}`,
    ];
    for (const key of bad) {
      const err = await rejection(() => call(s, request(key)));
      expect(err.code, key).toBe('VALIDATION');
      expect(err.fieldErrors?.video, key).toEqual(['動画を選び直してください']);
    }
  });

  it('どれかの投稿が使っているキーは VALIDATION を返す', async () => {
    const s = await signedIn();
    const key = own(s);
    const postId = newId();
    await t.db.insert(posts).values({ id: postId, authorId: s.user.id, createdAt: new Date(NOW) });
    await t.db.insert(media).values({
      id: newId(),
      postId,
      position: 0,
      type: 'video',
      storageKey: key,
      width: 360,
      height: 640,
      thumbhash: 'x',
      durationMs: 3000,
    });
    const err = await rejection(() => call(s, request(key)));
    expect(err.code).toBe('VALIDATION');
    expect(err.fieldErrors?.video).toEqual(['動画を選び直してください']);
  });

  it('ログインしていないとき UNAUTHENTICATED を返す', async () => {
    const s = await signedIn();
    const err = await rejection(() =>
      requestReelVideoUpload(request(own(s)), {
        env: s.env,
        headers: new Headers(),
        now: NOW,
      }),
    );
    expect(err.code).toBe('UNAUTHENTICATED');
  });

  it('アップロードの枠を写真と共有し 301 回目は RATE_LIMITED を返す', async () => {
    const s = await signedIn();
    await consume(`upload:user:${s.user.id}`, 300, 3600, 300, { db: t.db, now: NOW });
    const err = await rejection(() => call(s, request(own(s))));
    expect(err.code).toBe('RATE_LIMITED');
    const other = await signedIn();
    expect((await call(other, request(own(other)))).putUrl).toBeTruthy();
  });

  it('発行された URL へ 宣言どおりの形式と大きさで PUT できる', async () => {
    const s = await signedIn();
    const key = own(s);
    // The real clock: the storage refuses a URL signed with a date far from now.
    const { putUrl } = await requestReelVideoUpload(request(key, { size: 20 }), {
      env: s.env,
      headers: s.headers,
    });
    const put = (body: Uint8Array<ArrayBuffer>, type = 'video/mp4') =>
      fetch(putUrl, { method: 'PUT', body, headers: { 'Content-Type': type } });
    expect((await put(new Uint8Array(21))).status).toBe(403);
    expect((await put(new Uint8Array(20), 'video/webm')).status).toBe(403);
    expect(await headObject(storage, `${key}/orig.mp4`)).toBeNull();
    expect((await put(new Uint8Array(20))).status).toBe(200);
    expect(await headObject(storage, `${key}/orig.mp4`)).toEqual({
      size: 20,
      contentType: 'video/mp4',
    });
  });
});
