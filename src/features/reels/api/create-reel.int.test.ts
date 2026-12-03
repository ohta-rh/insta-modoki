import { eq } from 'drizzle-orm';
import { beforeAll, describe, expect, it } from 'vitest';
import { useTestDb } from '../../../../tests/helpers/db';
import { buildMp4, concat } from '../../../../tests/helpers/mp4';
import { sessionHeadersFor, testAuthEnv } from '../../../../tests/helpers/session';
import { loadStorageEnv, putObject, putPhoto } from '../../../../tests/helpers/storage';
import { createUser } from '../../../../tests/helpers/users';
import { newId } from '../../../shared/db/id';
import { count } from 'drizzle-orm';
import { media, posts, rateLimits } from '../../../shared/db/schema';
import { AppError } from '../../../shared/errors';
import { consume } from '../../../shared/security/rate-limit';
import type { StorageEnv } from '../../../shared/storage';
import { createReel } from './create-reel';

const t = useTestDb();
let storage: StorageEnv;
beforeAll(async () => {
  storage = await loadStorageEnv();
});

// A fixed time: the rate limit uses a fixed window, so a real clock could cross its edge mid-test.
const NOW = 1_700_000_000_000;
const REPICK = '動画を選び直してください';

async function signedIn() {
  const env = { ...testAuthEnv(t.d1), ...storage };
  const user = await createUser(t.db);
  return { env, user, headers: await sessionHeadersFor(t.db, env, user) };
}
type Session = Awaited<ReturnType<typeof signedIn>>;

/** A MP4 whose `mvhd` says `durationMs`, 360 x 640 pixels. */
const mp4 = (durationMs: number) =>
  buildMp4({ timescale: 1000, duration: durationMs, width: 360, height: 640 });

type Stored = { bytes?: Uint8Array<ArrayBuffer>; poster?: boolean; type?: string };
/** A key under the user's own area with the video (and the poster's four files) in storage. */
async function uploaded(userId: string, durationMs = 3000, o: Stored = {}): Promise<string> {
  const key = `media/${userId}/${newId()}`;
  if (o.poster !== false) await putPhoto(storage, key);
  await putObject(storage, `${key}/orig.mp4`, o.bytes ?? mp4(durationMs), o.type ?? 'video/mp4');
  return key;
}
const reel = (key: string, over: Record<string, unknown> = {}, video: object = {}) => ({
  caption: '',
  video: {
    key,
    durationMs: 3000,
    altText: '',
    thumbhash: 'YJqGPQw7sFlslqhFafSE+Q6oJ1h2iHB2Rw==',
    ...video,
  },
  clientRequestId: crypto.randomUUID(),
  ...over,
});
const call = (s: Session, input: unknown, now = NOW) =>
  createReel(input, { env: s.env, headers: s.headers, now });

async function rejection(run: () => Promise<unknown>): Promise<AppError> {
  try {
    await run();
  } catch (e) {
    if (e instanceof AppError) return e;
    throw e;
  }
  throw new Error('AppError にならなかった');
}
const postCount = async () => (await t.db.select({ n: count() }).from(posts))[0]!.n;
const mediaCount = async () => (await t.db.select({ n: count() }).from(media))[0]!.n;

describe('createReel', () => {
  it('60 秒を超える動画は VALIDATION を返す', async () => {
    const s = await signedIn();
    const ok = await call(s, reel(await uploaded(s.user.id, 60_000), {}, { durationMs: 60_000 }));
    expect(ok.postId).toBeTruthy();

    const key = await uploaded(s.user.id, 60_001);
    const err = await rejection(() => call(s, reel(key, {}, { durationMs: 60_001 })));
    expect(err.code).toBe('VALIDATION');
    expect(err.fieldErrors?.video).toEqual(['動画は 60 秒までです']);
    expect(await postCount()).toBe(1);
    expect(await mediaCount()).toBe(1);
  });

  it('MP4 でないファイルは VALIDATION を返す', async () => {
    const s = await signedIn();
    const noMoov = await uploaded(s.user.id, 3000, { bytes: new Uint8Array(64) });
    const err = await rejection(() => call(s, reel(noMoov)));
    expect(err.code).toBe('VALIDATION');
    expect(err.fieldErrors?.video).toEqual(['MP4 の動画を選んでください']);
    expect(await postCount()).toBe(0);
    expect(await mediaCount()).toBe(0);
  });

  it('申告の長さが実際と 500 ミリ秒を超えて違うとき VALIDATION を返す', async () => {
    const s = await signedIn();
    const key = await uploaded(s.user.id, 3000);
    const err = await rejection(() => call(s, reel(key, {}, { durationMs: 3501 })));
    expect(err.code).toBe('VALIDATION');
    expect(err.fieldErrors?.video).toEqual([REPICK]);
    const under = await rejection(() => call(s, reel(key, {}, { durationMs: 2499 })));
    expect(under.fieldErrors?.video).toEqual([REPICK]);
    expect(await postCount()).toBe(0);
    // Exactly 500 ms apart still passes.
    await call(s, reel(key, {}, { durationMs: 3500 }));
    expect(await postCount()).toBe(1);
  });

  it('実際のファイルが 50MB を超えるとき PAYLOAD_TOO_LARGE を返す', async () => {
    const s = await signedIn();
    const huge = await uploaded(s.user.id, 3000, {
      bytes: concat(mp4(3000), new Uint8Array(52_428_801 - mp4(3000).length)),
    });
    expect(
      (await rejection(() => call(s, reel(huge)))).code,
    ).toBe('PAYLOAD_TOO_LARGE');
    expect((await rejection(() => call(s, reel(huge)))).message).toBe(
      '動画が大きすぎます（50MB まで）',
    );
    expect(await postCount()).toBe(0);
  });

  it('動画の種類が video/mp4 でないファイルとポスターが揃わないキーと他人のキーを VALIDATION で拒む', async () => {
    const s = await signedIn();
    const other = await createUser(t.db);
    const cases: [string, string][] = [
      ['型', await uploaded(s.user.id, 3000, { type: 'video/webm' })],
      ['ポスター無し', await uploaded(s.user.id, 3000, { poster: false })],
      ['動画無し', `media/${s.user.id}/${newId()}`],
      ['他人', await uploaded(other.id)],
    ];
    await putPhoto(storage, cases[2]![1]);
    for (const [name, key] of cases) {
      const err = await rejection(() => call(s, reel(key)));
      expect(err.code, name).toBe('VALIDATION');
      expect(err.fieldErrors?.video, name).toEqual([REPICK]);
    }
    expect(await postCount()).toBe(0);
    expect(await mediaCount()).toBe(0);
  });

  it('長さはサーバーが読んだ値を保存する', async () => {
    const s = await signedIn();
    const key = await uploaded(s.user.id, 12_345);
    const { postId } = await call(
      s,
      reel(key, { caption: 'はじめての #リール' }, { durationMs: 12_600, altText: '猫が歩く' }),
    );
    const [post] = await t.db.select().from(posts).where(eq(posts.id, postId));
    expect(post).toMatchObject({ authorId: s.user.id, caption: 'はじめての #リール' });
    expect(post?.createdAt.getTime()).toBe(NOW);
    const rows = await t.db.select().from(media).where(eq(media.postId, postId));
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      position: 0,
      type: 'video',
      storageKey: key,
      width: 360,
      height: 640,
      altText: '猫が歩く',
      durationMs: 12_345,
    });
  });

  it('ログインしていないとき UNAUTHENTICATED を返す', async () => {
    const s = await signedIn();
    const input = reel(await uploaded(s.user.id));
    const err = await rejection(() =>
      createReel(input, { env: s.env, headers: new Headers(), now: NOW }),
    );
    expect(err.code).toBe('UNAUTHENTICATED');
    expect(await postCount()).toBe(0);
  });

  it('31 件目は RATE_LIMITED を返す', async () => {
    const s = await signedIn();
    // 29 posts are already counted in this hour (photos and reels share the count).
    await consume(`post:user:${s.user.id}`, 30, 3600, 29, { db: t.db, now: NOW });
    await call(s, reel(await uploaded(s.user.id)));
    const err = await rejection(async () => call(s, reel(await uploaded(s.user.id))));
    expect(err.code).toBe('RATE_LIMITED');
    expect(await postCount()).toBe(1);
  });

  it('同じ clientRequestId の 2 回目は同じ postId を返す', async () => {
    const s = await signedIn();
    const input = reel(await uploaded(s.user.id));
    const first = await call(s, input);
    const second = await call(s, input);
    expect(second.postId).toBe(first.postId);
    expect(await postCount()).toBe(1);
    expect(await mediaCount()).toBe(1);
    const [limit] = await t.db.select().from(rateLimits);
    expect(limit?.count).toBe(1);
  });

  it('使われているキーと入力の形の違いを VALIDATION で拒む', async () => {
    const s = await signedIn();
    const key = await uploaded(s.user.id);
    await call(s, reel(key));
    const again = await rejection(() => call(s, reel(key)));
    expect(again.code).toBe('VALIDATION');
    expect(again.fieldErrors?.video).toEqual([REPICK]);

    const fresh = await uploaded(s.user.id);
    const caption = await rejection(() => call(s, reel(fresh, { caption: 'あ'.repeat(2201) })));
    expect(caption.fieldErrors?.caption).toEqual(['キャプションは 2,200 字までです']);
    const alt = await rejection(() => call(s, reel(fresh, {}, { altText: 'あ'.repeat(501) })));
    expect(alt.code).toBe('VALIDATION');
    expect((await rejection(() => call(s, reel(fresh, { clientRequestId: 'x' })))).code).toBe(
      'VALIDATION',
    );
    expect(await postCount()).toBe(1);
  });
});
