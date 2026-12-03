import { describe, expect, it } from 'vitest';
import { useTestDb } from '../../../../tests/helpers/db';
import { countQueries } from '../../../../tests/helpers/count-queries';
import { sessionHeadersFor, testAuthEnv } from '../../../../tests/helpers/session';
import { createUser } from '../../../../tests/helpers/users';
import { pushSubscriptions } from '../../../shared/db/schema';
import { subscribePush } from './subscribe-push';
import { unsubscribePush } from './unsubscribe-push';
import { FCM, newSubscriptionKeys } from './test-support';

const t = useTestDb();
const rows = () => t.db.select().from(pushSubscriptions);

const twoUsers = async () => {
  const env = testAuthEnv(t.d1);
  const a = await createUser(t.db);
  const b = await createUser(t.db);
  return {
    env,
    a,
    b,
    ha: await sessionHeadersFor(t.db, env, a),
    hb: await sessionHeadersFor(t.db, env, b),
  };
};

describe('unsubscribePush', () => {
  it('自分の endpoint を消し、何度呼んでも同じ結果を返す', async () => {
    const s = await twoUsers();
    await subscribePush(
      { endpoint: `${FCM}a`, keys: await newSubscriptionKeys() },
      { env: s.env, headers: s.ha },
    );
    expect(await unsubscribePush({ endpoint: `${FCM}a` }, { env: s.env, headers: s.ha })).toEqual({
      subscribed: false,
    });
    expect(await rows()).toHaveLength(0);
    expect(await unsubscribePush({ endpoint: `${FCM}a` }, { env: s.env, headers: s.ha })).toEqual({
      subscribed: false,
    });
  });

  it('他人の endpoint を渡しても消えない', async () => {
    const s = await twoUsers();
    await subscribePush(
      { endpoint: `${FCM}a`, keys: await newSubscriptionKeys() },
      { env: s.env, headers: s.ha },
    );
    expect(await unsubscribePush({ endpoint: `${FCM}a` }, { env: s.env, headers: s.hb })).toEqual({
      subscribed: false,
    });
    expect(await rows()).toMatchObject([{ userId: s.a.id, endpoint: `${FCM}a` }]);
  });

  it('ログインしていないとき UNAUTHENTICATED を返す', async () => {
    const env = testAuthEnv(t.d1);
    const err = await unsubscribePush(
      { endpoint: `${FCM}a` },
      { env, headers: new Headers() },
    ).catch((e) => e);
    expect(err).toMatchObject({ code: 'UNAUTHENTICATED' });
  });

  it('形が違うとき VALIDATION を返す', async () => {
    const s = await twoUsers();
    for (const input of [{}, { endpoint: '' }, { endpoint: 'a'.repeat(2049) }, { endpoint: 1 }]) {
      const err = await unsubscribePush(input, { env: s.env, headers: s.ha }).catch((e) => e);
      expect(err, JSON.stringify(input)).toMatchObject({ code: 'VALIDATION' });
    }
  });

  it('D1 への問い合わせは 3 回', async () => {
    const counted = countQueries(t.d1 as Parameters<typeof countQueries>[0]);
    const env = testAuthEnv(counted.d1);
    const user = await createUser(t.db);
    const headers = await sessionHeadersFor(t.db, env, user);
    const before = counted.count();
    await unsubscribePush({ endpoint: `${FCM}a` }, { env, headers });
    expect(counted.count() - before).toBe(3);
  });
});
