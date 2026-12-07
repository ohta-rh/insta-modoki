import { eq } from 'drizzle-orm';
import { beforeAll, describe, expect, it } from 'vitest';
import { createFollowRequest } from '../../../../tests/helpers/follow-requests';
import { useTestDb } from '../../../../tests/helpers/db';
import { createPost } from '../../../../tests/helpers/posts';
import { sessionHeadersFor, testAuthEnv } from '../../../../tests/helpers/session';
import { loadStorageEnv } from '../../../../tests/helpers/storage';
import { createUser } from '../../../../tests/helpers/users';
import { followRequests, follows, notifications, users } from '../../../shared/db/schema';
import type { StorageEnv } from '../../../shared/storage';
import { getPost } from '../../post/api/get-post';
import { getProfile } from './get-profile';
import { setAccountPrivacy } from './set-account-privacy';

const t = useTestDb();
let storage: StorageEnv;
beforeAll(async () => {
  storage = await loadStorageEnv();
});

async function setup() {
  const env = { ...testAuthEnv(t.d1), ...storage };
  const a = await createUser(t.db);
  return { env, a, headers: await sessionHeadersFor(t.db, env, a) };
}
const isPrivate = async (id: string) =>
  (await t.db.select({ p: users.isPrivate }).from(users).where(eq(users.id, id)))[0]!.p;

describe('setAccountPrivacy', () => {
  it('公開に戻すと、保留中のリクエストが全て承認される', async () => {
    const { env, a, headers } = await setup();
    await t.db.update(users).set({ isPrivate: true }).where(eq(users.id, a.id));
    const post = await createPost(t.db, a.id);
    const requesters = [await createUser(t.db), await createUser(t.db), await createUser(t.db)];
    for (const r of requesters) await createFollowRequest(t.db, r.id, a.id);
    // A request to someone else is left alone.
    const other = await createUser(t.db);
    await createFollowRequest(t.db, requesters[0]!.id, other.id);

    const view = await setAccountPrivacy({ isPrivate: false }, { env, headers });
    expect(view).toMatchObject({ isPrivate: false, isMe: true, followerCount: 3 });
    expect(await t.db.select().from(follows)).toHaveLength(3);
    const left = await t.db.select().from(followRequests);
    expect(left.map((r) => r.targetId)).toEqual([other.id]);
    expect(await t.db.select().from(notifications)).toHaveLength(0);
    expect(await isPrivate(a.id)).toBe(false);
    // Everybody can see the post now.
    expect((await getPost({ postId: post.id }, { env, headers: new Headers() })).id).toBe(post.id);
  });

  it('非公開にしても既存のフォロワーは見られる', async () => {
    const { env, a, headers } = await setup();
    const f = await createUser(t.db);
    const stranger = await createUser(t.db);
    await t.db
      .insert(follows)
      .values({ followerId: f.id, followeeId: a.id, createdAt: new Date() });
    const post = await createPost(t.db, a.id);

    const view = await setAccountPrivacy({ isPrivate: true }, { env, headers });
    expect(view).toMatchObject({ isPrivate: true, canViewPosts: true, followerCount: 1 });
    const asF = { env, headers: await sessionHeadersFor(t.db, env, f) };
    expect((await getPost({ postId: post.id }, asF)).id).toBe(post.id);
    const asStranger = { env, headers: await sessionHeadersFor(t.db, env, stranger) };
    await expect(getPost({ postId: post.id }, asStranger)).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });
    expect((await getProfile({ username: a.username }, asStranger)).canViewPosts).toBe(false);
  });

  it('同じ値で 2 回呼んでも同じ結果になる', async () => {
    const { env, a, headers } = await setup();
    const first = await setAccountPrivacy({ isPrivate: true }, { env, headers });
    const second = await setAccountPrivacy({ isPrivate: true }, { env, headers });
    expect(second).toEqual(first);
    expect(await isPrivate(a.id)).toBe(true);
    const off = await setAccountPrivacy({ isPrivate: false }, { env, headers });
    expect(await setAccountPrivacy({ isPrivate: false }, { env, headers })).toEqual(off);
    expect(await isPrivate(a.id)).toBe(false);
  });

  it('入力が違うとき VALIDATION を返す', async () => {
    const { env, a, headers } = await setup();
    for (const input of [
      {},
      { isPrivate: 'true' },
      { isPrivate: 1 },
      { isPrivate: null },
      { isPrivate: true, userId: 'x' },
      null,
      'x',
    ]) {
      const err = await setAccountPrivacy(input, { env, headers }).catch((e) => e);
      expect(err, JSON.stringify(input)).toMatchObject({ code: 'VALIDATION' });
    }
    expect(await isPrivate(a.id)).toBe(false);
  });

  it('ログインしていないとき UNAUTHENTICATED を返す', async () => {
    const { env } = await setup();
    const err = await setAccountPrivacy({ isPrivate: true }, { env, headers: new Headers() }).catch(
      (e) => e,
    );
    expect(err).toMatchObject({ code: 'UNAUTHENTICATED' });
  });
});
