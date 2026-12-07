import { and, eq } from 'drizzle-orm';
import { beforeAll, describe, expect, it } from 'vitest';
import { createBlock } from '../../../../tests/helpers/blocks';
import { useTestDb } from '../../../../tests/helpers/db';
import { createPost } from '../../../../tests/helpers/posts';
import { sessionHeadersFor, testAuthEnv } from '../../../../tests/helpers/session';
import { loadStorageEnv } from '../../../../tests/helpers/storage';
import { createUser, type TestUser } from '../../../../tests/helpers/users';
import { createFollowRequest } from '../../../../tests/helpers/follow-requests';
import { blocks, followRequests, follows } from '../../../shared/db/schema';
import type { StorageEnv } from '../../../shared/storage';
import { getPost } from '../../post/api/get-post';
import { getProfile } from '../../profile/api/get-profile';
import { blockUser } from './block-user';
import { unblockUser } from './unblock-user';

const t = useTestDb();

let storage: StorageEnv;
beforeAll(async () => {
  storage = await loadStorageEnv();
});

async function setup() {
  const env = { ...testAuthEnv(t.d1), ...storage };
  const a = await createUser(t.db, { username: 'alice_blk' });
  const b = await createUser(t.db, { username: 'bob_blk' });
  const headers = await sessionHeadersFor(t.db, env, a);
  return { env, a, b, headers, deps: { env, headers } };
}

const blockRows = (blocker: TestUser, blocked: TestUser) =>
  t.db
    .select()
    .from(blocks)
    .where(and(eq(blocks.blockerId, blocker.id), eq(blocks.blockedId, blocked.id)));

describe('blockUser / unblockUser', () => {
  it('解除すると見えるようになるが、フォローは戻らない', async () => {
    const { env, a, b, deps } = await setup();
    const post = await createPost(t.db, b.id);
    await t.db
      .insert(follows)
      .values({ followerId: a.id, followeeId: b.id, createdAt: new Date() });
    await t.db
      .insert(follows)
      .values({ followerId: b.id, followeeId: a.id, createdAt: new Date() });

    expect(await blockUser({ username: 'BOB_blk' }, deps)).toEqual({ blocked: true });
    expect(await blockRows(a, b)).toHaveLength(1);
    // Both follows are gone, in both directions.
    expect(await t.db.select().from(follows)).toHaveLength(0);
    // Neither sees the other.
    const asB = { env, headers: await sessionHeadersFor(t.db, env, b) };
    await expect(getProfile({ username: a.username }, asB)).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });
    await expect(getPost({ postId: post.id }, deps)).rejects.toMatchObject({ code: 'NOT_FOUND' });

    expect(await unblockUser({ username: b.username }, deps)).toEqual({ blocked: false });
    expect(await blockRows(a, b)).toHaveLength(0);
    expect((await getProfile({ username: a.username }, asB)).username).toBe(a.username);
    expect((await getPost({ postId: post.id }, deps)).id).toBe(post.id);
    // The follows do not come back.
    expect(await t.db.select().from(follows)).toHaveLength(0);
  });

  it('blockUser を 2 回呼んでも行は 1 つ', async () => {
    const { a, b, deps } = await setup();
    expect(await blockUser({ username: b.username }, deps)).toEqual({ blocked: true });
    expect(await blockUser({ username: b.username }, deps)).toEqual({ blocked: true });
    expect(await blockRows(a, b)).toHaveLength(1);
    expect(await unblockUser({ username: b.username }, deps)).toEqual({ blocked: false });
    expect(await unblockUser({ username: b.username }, deps)).toEqual({ blocked: false });
    expect(await blockRows(a, b)).toHaveLength(0);
  });

  it('自分自身のとき VALIDATION を返す', async () => {
    const { a, deps } = await setup();
    const err = await blockUser({ username: a.username }, deps).catch((e) => e);
    expect(err).toMatchObject({
      code: 'VALIDATION',
      fieldErrors: { username: ['自分自身はブロックできません'] },
    });
    expect(await t.db.select().from(blocks)).toHaveLength(0);
  });

  it('存在しないユーザー名のとき NOT_FOUND を返す', async () => {
    const { deps } = await setup();
    for (const username of ['nobody_here', '.abc', 'accounts', 7, undefined]) {
      for (const run of [blockUser, unblockUser]) {
        const err = await run({ username }, deps).catch((e) => e);
        expect(err, String(username)).toMatchObject({
          code: 'NOT_FOUND',
          message: 'ページが見つかりません',
        });
      }
    }
  });

  it('ログインしていないとき UNAUTHENTICATED を返す', async () => {
    const { env, b } = await setup();
    const none = { env, headers: new Headers() };
    for (const run of [blockUser, unblockUser]) {
      expect(await run({ username: b.username }, none).catch((e) => e)).toMatchObject({
        code: 'UNAUTHENTICATED',
      });
    }
    expect(await t.db.select().from(blocks)).toHaveLength(0);
  });

  it('相手にブロックされていてもブロックできる', async () => {
    const { a, b, deps } = await setup();
    await createBlock(t.db, b.id, a.id);
    expect(await blockUser({ username: b.username }, deps)).toEqual({ blocked: true });
    expect(await blockRows(a, b)).toHaveLength(1);
  });

  it('入力に他の鍵を足したとき VALIDATION を返す', async () => {
    const { b, deps } = await setup();
    const err = await blockUser({ username: b.username, blockerId: 'x' }, deps).catch((e) => e);
    expect(err).toMatchObject({ code: 'VALIDATION' });
  });

  it('61 回目は RATE_LIMITED を返す', async () => {
    const { a, b, deps } = await setup();
    for (let i = 0; i < 30; i += 1) {
      await blockUser({ username: b.username }, deps);
      await unblockUser({ username: b.username }, deps);
    }
    const err = await blockUser({ username: b.username }, deps).catch((e) => e);
    expect(err).toMatchObject({ code: 'RATE_LIMITED' });
    expect(await blockRows(a, b)).toHaveLength(0);
    // 61 sequential calls take over 2 s alone and more under load: the default 5 s is too tight.
  }, 30_000);
});

describe('ブロックと保留中のフォローリクエスト', () => {
  it('ブロックすると保留中のリクエストも消える', async () => {
    const { a, b, c, deps } = await (async () => {
      const s = await setup();
      return { ...s, c: await createUser(t.db) };
    })();
    // B -> A (the blocker is the target) and A -> B (the other direction); C's stays.
    await createFollowRequest(t.db, b.id, a.id);
    await createFollowRequest(t.db, a.id, b.id);
    await createFollowRequest(t.db, c.id, a.id);
    expect(await t.db.select().from(followRequests)).toHaveLength(3);

    await blockUser({ username: b.username }, deps);

    const left = await t.db.select().from(followRequests);
    expect(left.map((r) => r.requesterId)).toEqual([c.id]);
  });
});
