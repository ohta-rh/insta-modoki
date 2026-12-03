import { eq } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import { useTestDb } from '../../../../tests/helpers/db';
import { countQueries } from '../../../../tests/helpers/count-queries';
import { sessionHeadersFor, testAuthEnv } from '../../../../tests/helpers/session';
import { createUser } from '../../../../tests/helpers/users';
import { pushSubscriptions } from '../../../shared/db/schema';
import { subscribePush } from './subscribe-push';
import { FCM, newSubscriptionKeys } from './test-support';

const t = useTestDb();

const setup = async (extraEnv: object = {}) => {
  const env = { ...testAuthEnv(t.d1), ...extraEnv };
  const user = await createUser(t.db);
  const headers = await sessionHeadersFor(t.db, env, user);
  return { env, user, headers };
};
type S = Awaited<ReturnType<typeof setup>>;
const sub = async (s: S, endpoint: string, keys?: unknown, now?: number) =>
  subscribePush(
    { endpoint, keys: keys ?? (await newSubscriptionKeys()) },
    { env: s.env, headers: s.headers, now },
  );
const rows = () => t.db.select().from(pushSubscriptions);

describe('subscribePush: endpoint', () => {
  it('許可する origin のとき保存される', async () => {
    const s = await setup();
    const keys = await newSubscriptionKeys();
    expect(await sub(s, `${FCM}a`, keys)).toEqual({ subscribed: true });
    expect(await rows()).toMatchObject([{ userId: s.user.id, endpoint: `${FCM}a`, ...keys }]);
  });

  it('許可する origin 以外は VALIDATION を返す', async () => {
    const s = await setup();
    for (const endpoint of [
      'https://evil.example/x',
      'http://fcm.googleapis.com/x',
      'ftp://fcm.googleapis.com/x',
      'not a url',
      'http://localhost:3201/x', // not listed
    ]) {
      const err = await sub(s, endpoint).catch((e) => e);
      expect(err, endpoint).toMatchObject({
        code: 'VALIDATION',
        fieldErrors: { endpoint: ['この通知の届け先は登録できません'] },
      });
    }
    expect(await rows()).toHaveLength(0);
  });

  it('PUSH_ALLOWED_ORIGINS の origin は通る', async () => {
    const s = await setup({ PUSH_ALLOWED_ORIGINS: 'http://localhost:3201' });
    expect(await sub(s, 'http://localhost:3201/push/1')).toEqual({ subscribed: true });
  });

  it('本番では http の localhost を拒む', async () => {
    const s = await setup({ PUSH_ALLOWED_ORIGINS: 'http://localhost:3201', APP_ENV: 'production' });
    const err = await sub(s, 'http://localhost:3201/push/1').catch((e) => e);
    expect(err).toMatchObject({
      code: 'VALIDATION',
      fieldErrors: { endpoint: ['この通知の届け先は登録できません'] },
    });
  });

  it('endpoint が 2,048 字のとき成功し、2,049 字のとき VALIDATION を返す', async () => {
    const s = await setup();
    const exact = FCM + 'a'.repeat(2048 - FCM.length);
    expect(exact).toHaveLength(2048);
    expect(await sub(s, exact)).toEqual({ subscribed: true });
    const err = await sub(s, exact + 'a').catch((e) => e);
    expect(err).toMatchObject({
      code: 'VALIDATION',
      fieldErrors: { endpoint: ['この通知の届け先は登録できません'] },
    });
    expect(await rows()).toHaveLength(1);
  });
});

describe('subscribePush: 鍵', () => {
  it('鍵の形が違うとき VALIDATION を返す', async () => {
    const s = await setup();
    const good = await newSubscriptionKeys();
    const cases: unknown[] = [
      { p256dh: good.p256dh.slice(1), auth: good.auth },
      { p256dh: 'A' + good.p256dh.slice(1), auth: good.auth }, // first byte is not 0x04
      { p256dh: good.p256dh.replace(/.$/, '+'), auth: good.auth }, // not base64url
      { p256dh: good.p256dh, auth: good.auth.slice(1) },
      { p256dh: good.p256dh, auth: good.auth + 'A' },
      { p256dh: good.p256dh },
      { p256dh: good.p256dh, auth: good.auth, extra: 1 },
      'x',
    ];
    for (const keys of cases) {
      const err = await sub(s, `${FCM}k`, keys).catch((e) => e);
      expect(err, JSON.stringify(keys)).toMatchObject({
        code: 'VALIDATION',
        fieldErrors: { keys: ['購読の鍵の形が正しくありません'] },
      });
    }
    expect(await rows()).toHaveLength(0);
  });

  it('余計な値があるとき VALIDATION を返す', async () => {
    const s = await setup();
    const err = await subscribePush(
      { endpoint: `${FCM}a`, keys: await newSubscriptionKeys(), userId: 'x' },
      { env: s.env, headers: s.headers },
    ).catch((e) => e);
    expect(err).toMatchObject({ code: 'VALIDATION' });
  });
});

describe('subscribePush: 台数と回数', () => {
  it('10 台目は成功し、11 台目は VALIDATION を返す', async () => {
    const s = await setup();
    for (let i = 0; i < 10; i++) await sub(s, `${FCM}d${i}`);
    expect(await rows()).toHaveLength(10);
    const err = await sub(s, `${FCM}d10`).catch((e) => e);
    expect(err).toMatchObject({
      code: 'VALIDATION',
      fieldErrors: { endpoint: ['登録できる端末は 10 台までです'] },
    });
    expect(await rows()).toHaveLength(10);
    // an already registered endpoint is still accepted at the limit
    expect(await sub(s, `${FCM}d3`)).toEqual({ subscribed: true });
  });

  it('同じ endpoint の再登録は 1 行のまま', async () => {
    const s = await setup();
    await sub(s, `${FCM}same`);
    const keys = await newSubscriptionKeys();
    await sub(s, `${FCM}same`, keys);
    expect(await rows()).toMatchObject([{ endpoint: `${FCM}same`, ...keys }]);
  });

  it('31 回目は RATE_LIMITED を返す', async () => {
    const s = await setup();
    const now = Date.UTC(2026, 11, 3, 0, 10);
    const keys = await newSubscriptionKeys();
    for (let i = 0; i < 30; i++) await sub(s, `${FCM}same`, keys, now);
    const err = await sub(s, `${FCM}same`, keys, now).catch((e) => e);
    expect(err).toMatchObject({ code: 'RATE_LIMITED' });
    // the next hour counts again
    expect(await sub(s, `${FCM}same`, keys, now + 3600_000)).toEqual({ subscribed: true });
  });
});

describe('subscribePush: 持ち主と認証', () => {
  it('endpoint の持ち主が、後からログインした利用者に移る', async () => {
    const a = await setup();
    const env = a.env;
    const b = await createUser(t.db);
    const headersB = await sessionHeadersFor(t.db, env, b);
    const keys = await newSubscriptionKeys();
    await sub(a, `${FCM}shared`);
    await subscribePush({ endpoint: `${FCM}shared`, keys }, { env, headers: headersB });
    const [row] = await t.db
      .select()
      .from(pushSubscriptions)
      .where(eq(pushSubscriptions.endpoint, `${FCM}shared`));
    expect(row).toMatchObject({ userId: b.id, ...keys });
    expect(await rows()).toHaveLength(1);
  });

  it('ログインしていないとき UNAUTHENTICATED を返す', async () => {
    const env = testAuthEnv(t.d1);
    const err = await subscribePush(
      { endpoint: `${FCM}a`, keys: await newSubscriptionKeys() },
      { env, headers: new Headers() },
    ).catch((e) => e);
    expect(err).toMatchObject({ code: 'UNAUTHENTICATED' });
  });

  it('D1 への問い合わせは 5 回', async () => {
    const counted = countQueries(t.d1 as Parameters<typeof countQueries>[0]);
    const env = testAuthEnv(counted.d1);
    const user = await createUser(t.db);
    const headers = await sessionHeadersFor(t.db, env, user);
    const before = counted.count();
    await subscribePush(
      { endpoint: `${FCM}q`, keys: await newSubscriptionKeys() },
      { env, headers },
    );
    expect(counted.count() - before).toBe(5);
  });
});
