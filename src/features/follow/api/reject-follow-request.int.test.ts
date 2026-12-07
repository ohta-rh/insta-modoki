import { describe, expect, it } from 'vitest';
import { createFollowRequest } from '../../../../tests/helpers/follow-requests';
import { useTestDb } from '../../../../tests/helpers/db';
import { sessionHeadersFor, testAuthEnv } from '../../../../tests/helpers/session';
import { createUser } from '../../../../tests/helpers/users';
import { followRequests, follows } from '../../../shared/db/schema';
import { rejectFollowRequest } from './reject-follow-request';

const t = useTestDb();

async function setup() {
  const env = testAuthEnv(t.d1);
  const a = await createUser(t.db);
  const b = await createUser(t.db);
  const c = await createUser(t.db);
  await createFollowRequest(t.db, b.id, a.id);
  return { env, a, b, c, headers: await sessionHeadersFor(t.db, env, a) };
}

describe('rejectFollowRequest', () => {
  it('削除するとリクエストが消え、フォローは作られない。何度呼んでも同じ', async () => {
    const { env, b, headers } = await setup();
    expect(await rejectFollowRequest({ username: b.username }, { env, headers })).toEqual({
      rejected: true,
    });
    expect(await rejectFollowRequest({ username: b.username }, { env, headers })).toEqual({
      rejected: true,
    });
    expect(await t.db.select().from(followRequests)).toHaveLength(0);
    expect(await t.db.select().from(follows)).toHaveLength(0);
  });

  it('他人宛てのリクエストは消せない', async () => {
    const { env, b, c } = await setup();
    const asC = await sessionHeadersFor(t.db, env, c);
    expect(await rejectFollowRequest({ username: b.username }, { env, headers: asC })).toEqual({
      rejected: true,
    });
    expect(await t.db.select().from(followRequests)).toHaveLength(1);
  });

  it('存在しない利用者のとき NOT_FOUND、ログインしていないとき UNAUTHENTICATED を返す', async () => {
    const { env, b, headers } = await setup();
    expect(
      await rejectFollowRequest({ username: 'nobody_here' }, { env, headers }).catch((e) => e),
    ).toMatchObject({ code: 'NOT_FOUND' });
    expect(
      await rejectFollowRequest({ username: b.username }, { env, headers: new Headers() }).catch(
        (e) => e,
      ),
    ).toMatchObject({ code: 'UNAUTHENTICATED' });
    expect(await t.db.select().from(followRequests)).toHaveLength(1);
  });
});
