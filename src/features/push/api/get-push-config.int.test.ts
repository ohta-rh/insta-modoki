import { describe, expect, it } from 'vitest';
import { useTestDb } from '../../../../tests/helpers/db';
import { countQueries } from '../../../../tests/helpers/count-queries';
import { sessionHeadersFor, testAuthEnv } from '../../../../tests/helpers/session';
import { createUser } from '../../../../tests/helpers/users';
import { newVapidKeys } from './test-support';
import { getPushConfig } from './get-push-config';

const t = useTestDb();

describe('getPushConfig', () => {
  it('鍵が未設定のとき publicKey は null', async () => {
    const env = testAuthEnv(t.d1);
    const user = await createUser(t.db);
    const headers = await sessionHeadersFor(t.db, env, user);
    expect(await getPushConfig({}, { env, headers })).toEqual({ publicKey: null });
    const half = { ...env, VAPID_PUBLIC_KEY: (await newVapidKeys()).VAPID_PUBLIC_KEY };
    expect(await getPushConfig({}, { env: half, headers })).toEqual({ publicKey: null });
    const bad = { ...env, ...(await newVapidKeys()), VAPID_PRIVATE_KEY: 'short' };
    expect(await getPushConfig({}, { env: bad, headers })).toEqual({ publicKey: null });
  });

  it('鍵があるとき公開鍵を返す', async () => {
    const keys = await newVapidKeys();
    const env = { ...testAuthEnv(t.d1), ...keys };
    const user = await createUser(t.db);
    const headers = await sessionHeadersFor(t.db, env, user);
    expect(await getPushConfig({}, { env, headers })).toEqual({ publicKey: keys.VAPID_PUBLIC_KEY });
  });

  it('ログインしていないとき UNAUTHENTICATED を返す', async () => {
    const env = testAuthEnv(t.d1);
    const err = await getPushConfig({}, { env, headers: new Headers() }).catch((e) => e);
    expect(err).toMatchObject({ code: 'UNAUTHENTICATED' });
  });

  it('入力に余計な値があるとき VALIDATION を返す', async () => {
    const env = testAuthEnv(t.d1);
    const user = await createUser(t.db);
    const headers = await sessionHeadersFor(t.db, env, user);
    const err = await getPushConfig({ x: 1 }, { env, headers }).catch((e) => e);
    expect(err).toMatchObject({ code: 'VALIDATION' });
  });

  it('D1 への問い合わせは 2 回（セッションだけ）', async () => {
    const counted = countQueries(t.d1 as Parameters<typeof countQueries>[0]);
    const env = { ...testAuthEnv(counted.d1), ...(await newVapidKeys()) };
    const user = await createUser(t.db);
    const headers = await sessionHeadersFor(t.db, env, user);
    const before = counted.count();
    await getPushConfig({}, { env, headers });
    expect(counted.count() - before).toBe(2);
  });
});
