import { and, eq } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import { createBlock } from '../../../../tests/helpers/blocks';
import { createFollowRequest } from '../../../../tests/helpers/follow-requests';
import { useTestDb } from '../../../../tests/helpers/db';
import { sessionHeadersFor, testAuthEnv } from '../../../../tests/helpers/session';
import { createUser } from '../../../../tests/helpers/users';
import { followRequests, follows, notifications } from '../../../shared/db/schema';
import { approveFollowRequest } from './approve-follow-request';

const t = useTestDb();

async function setup() {
  const env = testAuthEnv(t.d1);
  const a = await createUser(t.db);
  const b = await createUser(t.db);
  const c = await createUser(t.db);
  await createFollowRequest(t.db, b.id, a.id);
  return { env, a, b, c, headers: await sessionHeadersFor(t.db, env, a) };
}
const followRows = (follower: string, followee: string) =>
  t.db
    .select()
    .from(follows)
    .where(and(eq(follows.followerId, follower), eq(follows.followeeId, followee)));

describe('approveFollowRequest', () => {
  it('承認すると follows に入り、リクエストが消え、通知は作られない', async () => {
    const { env, a, b, headers } = await setup();
    const result = await approveFollowRequest({ username: b.username }, { env, headers });
    expect(result).toEqual({ approved: true, followerCount: 1 });
    expect(await followRows(b.id, a.id)).toHaveLength(1);
    expect(await t.db.select().from(followRequests)).toHaveLength(0);
    expect(await t.db.select().from(notifications)).toHaveLength(0);
  });

  it('他人宛てのリクエストは承認できない', async () => {
    const { env, a, b, c } = await setup();
    const asC = await sessionHeadersFor(t.db, env, c);
    const err = await approveFollowRequest({ username: b.username }, { env, headers: asC }).catch(
      (e) => e,
    );
    expect(err).toMatchObject({ code: 'NOT_FOUND' });
    expect(await t.db.select().from(follows)).toHaveLength(0);
    expect(await t.db.select().from(followRequests)).toHaveLength(1);
    expect(a.id).not.toBe(c.id);
  });

  it('承認を 2 回呼んでも同じ結果になる', async () => {
    const { env, a, b, headers } = await setup();
    await approveFollowRequest({ username: b.username }, { env, headers });
    const again = await approveFollowRequest({ username: b.username }, { env, headers });
    expect(again).toEqual({ approved: true, followerCount: 1 });
    expect(await followRows(b.id, a.id)).toHaveLength(1);
  });

  it('リクエストも関係も無い相手のとき NOT_FOUND を返す', async () => {
    const { env, c, headers } = await setup();
    for (const username of [c.username, 'nobody_here', 7, undefined]) {
      const err = await approveFollowRequest({ username }, { env, headers }).catch((e) => e);
      expect(err, String(username)).toMatchObject({ code: 'NOT_FOUND' });
    }
  });

  it('ログインしていないとき UNAUTHENTICATED を返す', async () => {
    const { env, b } = await setup();
    const err = await approveFollowRequest(
      { username: b.username },
      { env, headers: new Headers() },
    ).catch((e) => e);
    expect(err).toMatchObject({ code: 'UNAUTHENTICATED' });
    expect(await t.db.select().from(follows)).toHaveLength(0);
  });

  it('余計な項目があるとき VALIDATION を返す', async () => {
    const { env, b, c, headers } = await setup();
    const err = await approveFollowRequest(
      { username: b.username, requesterId: c.id },
      { env, headers },
    ).catch((e) => e);
    expect(err).toMatchObject({ code: 'VALIDATION' });
  });

  it('ブロックの関係の相手のリクエストは NOT_FOUND を返す', async () => {
    const { env, a, b, headers } = await setup();
    await createBlock(t.db, a.id, b.id);
    const err = await approveFollowRequest({ username: b.username }, { env, headers }).catch(
      (e) => e,
    );
    expect(err).toMatchObject({ code: 'NOT_FOUND' });
    expect(await t.db.select().from(follows)).toHaveLength(0);
  });
});
