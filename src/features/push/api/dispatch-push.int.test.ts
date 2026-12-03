import { eq } from 'drizzle-orm';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useTestDb } from '../../../../tests/helpers/db';
import { createPost } from '../../../../tests/helpers/posts';
import { testAuthEnv } from '../../../../tests/helpers/session';
import { createUser } from '../../../../tests/helpers/users';
import {
  decryptPayload,
  makeSubscriptionKeys,
  startFakePushService,
  type FakePushService,
  type SubscriptionKeys,
} from '../../../../e2e/support/push';
import { newId } from '../../../shared/db/id';
import { comments, notifications, pushSubscriptions } from '../../../shared/db/schema';
import { vapidAuthorization } from '../model/webpush';
import { dispatchPushForNotification } from './dispatch-push';
import { newVapidKeys } from './test-support';

const t = useTestDb();
const NOW = Date.UTC(2026, 11, 3, 0, 0, 0);
const services: FakePushService[] = [];

afterEach(async () => {
  vi.restoreAllMocks();
  await Promise.all(services.splice(0).map((s) => s.close()));
});

const fake = async () => {
  const s = await startFakePushService();
  services.push(s);
  return s;
};

/** B likes A's post: the rows the like process leaves, and A's subscriptions. */
async function setup(origins: FakePushService[], opts: { withVapid?: boolean } = {}) {
  const vapid = await newVapidKeys();
  const env = {
    ...testAuthEnv(t.d1),
    ...(opts.withVapid === false ? {} : vapid),
    PUSH_ALLOWED_ORIGINS: origins.map((o) => o.origin).join(','),
  };
  const a = await createUser(t.db);
  const b = await createUser(t.db, { displayName: 'ボブ' });
  const post = await createPost(t.db, a.id);
  await t.db.insert(notifications).values({
    id: newId(),
    recipientId: a.id,
    actorId: b.id,
    type: 'like',
    postId: post.id,
    commentId: null,
    readAt: null,
    createdAt: new Date(NOW),
  });
  return { env, vapid, a, b, post };
}
type S = Awaited<ReturnType<typeof setup>>;

async function subscribe(userId: string, endpoint: string): Promise<SubscriptionKeys> {
  const keys = makeSubscriptionKeys();
  await t.db.insert(pushSubscriptions).values({
    id: newId(),
    userId,
    endpoint,
    p256dh: keys.p256dh,
    auth: keys.auth,
    createdAt: new Date(NOW),
  });
  return keys;
}
const likeRef = (s: S, now = NOW) =>
  ({ type: 'like', actorId: s.b.id, postId: s.post.id, now }) as const;
const subRows = () => t.db.select().from(pushSubscriptions);

describe('dispatchPushForNotification', () => {
  it('いいねの通知で、購読の endpoint に暗号化された通知が 1 回届く', async () => {
    const service = await fake();
    const s = await setup([service]);
    const keys = await subscribe(s.a.id, `${service.origin}/push/one`);

    await dispatchPushForNotification(s.env, likeRef(s), { now: NOW });

    expect(service.requests).toHaveLength(1);
    const req = service.requests[0]!;
    expect(req.path).toBe('/push/one');
    expect(req.headers['content-encoding']).toBe('aes128gcm');
    expect(req.headers['content-type']).toBe('application/octet-stream');
    expect(req.headers['ttl']).toBe('3600');
    expect(req.headers['urgency']).toBe('normal');
    expect(req.headers['authorization']).toMatch(
      new RegExp(`^vapid t=[\\w-]+\\.[\\w-]+\\.[\\w-]+, k=${s.vapid.VAPID_PUBLIC_KEY}$`),
    );
    expect(decryptPayload(req.body, keys)).toEqual({
      title: 'Mado',
      body: 'ボブ さんがあなたの投稿にいいねしました',
      url: `/p/${s.post.id}`,
      tag: `like:${s.post.id}`,
    });
  });

  it('コメントの通知は本文の先頭を載せ、フォローの通知はプロフィールへ向ける', async () => {
    const service = await fake();
    const s = await setup([service]);
    const keys = await subscribe(s.a.id, `${service.origin}/push/c`);
    const commentId = newId();
    await t.db.insert(comments).values({
      id: commentId,
      postId: s.post.id,
      authorId: s.b.id,
      body: 'あ'.repeat(41),
      createdAt: new Date(NOW),
    });
    await t.db.insert(notifications).values([
      {
        id: newId(),
        recipientId: s.a.id,
        actorId: s.b.id,
        type: 'comment',
        postId: s.post.id,
        commentId,
        createdAt: new Date(NOW + 1),
      },
      {
        id: newId(),
        recipientId: s.a.id,
        actorId: s.b.id,
        type: 'follow',
        postId: null,
        commentId: null,
        createdAt: new Date(NOW + 2),
      },
    ]);

    await dispatchPushForNotification(
      s.env,
      { type: 'comment', actorId: s.b.id, postId: s.post.id, commentId, now: NOW + 1 },
      { now: NOW },
    );
    await dispatchPushForNotification(
      s.env,
      { type: 'follow', actorId: s.b.id, followeeId: s.a.id, now: NOW + 2 },
      { now: NOW },
    );

    const [c, f] = service.requests.map((r) => decryptPayload(r.body, keys));
    expect(c).toEqual({
      title: 'Mado',
      body: `ボブ さんがあなたの投稿にコメントしました: ${'あ'.repeat(40)}…`,
      url: `/p/${s.post.id}`,
      tag: `comment:${commentId}`,
    });
    expect(f).toMatchObject({
      body: 'ボブ さんがあなたをフォローしました',
      tag: `follow:${s.b.id}`,
    });
  });

  it('購読が無いとき、送信は 0 回', async () => {
    const service = await fake();
    const s = await setup([service]);
    const spy = vi.fn(fetch);
    await dispatchPushForNotification(s.env, likeRef(s), { now: NOW, fetch: spy });
    expect(spy).not.toHaveBeenCalled();
    expect(service.requests).toHaveLength(0);
  });

  it('鍵が未設定のとき何もしない', async () => {
    const service = await fake();
    const s = await setup([service], { withVapid: false });
    await subscribe(s.a.id, `${service.origin}/push/x`);
    await dispatchPushForNotification(s.env, likeRef(s), { now: NOW });
    expect(service.requests).toHaveLength(0);
  });

  it('通知の行が増えなかったとき送らない', async () => {
    const service = await fake();
    const s = await setup([service]);
    await subscribe(s.a.id, `${service.origin}/push/x`);
    // A resend (a different time), the actor's own post (no row), a ref for nothing.
    await dispatchPushForNotification(s.env, likeRef(s, NOW + 5), { now: NOW });
    await dispatchPushForNotification(
      s.env,
      { type: 'like', actorId: s.a.id, postId: s.post.id, now: NOW },
      { now: NOW },
    );
    expect(service.requests).toHaveLength(0);
  });

  it('404 と 410 のとき購読を消す', async () => {
    const service = await fake();
    const s = await setup([service]);
    await subscribe(s.a.id, `${service.origin}/push/gone`);
    await subscribe(s.a.id, `${service.origin}/push/missing`);
    await subscribe(s.a.id, `${service.origin}/push/fine`);
    service.respond('/push/gone', 410);
    service.respond('/push/missing', 404);

    await dispatchPushForNotification(s.env, likeRef(s), { now: NOW });

    expect(service.requests).toHaveLength(3);
    expect((await subRows()).map((r) => r.endpoint)).toEqual([`${service.origin}/push/fine`]);
  });

  it('500 とタイムアウトのとき購読を残し、いいねは成功する', async () => {
    const service = await fake();
    const s = await setup([service]);
    await subscribe(s.a.id, `${service.origin}/push/err`);
    await subscribe(s.a.id, `${service.origin}/push/slow`);
    service.respond('/push/err', 500);
    service.respond('/push/slow', 'hang');
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});

    await expect(
      dispatchPushForNotification(s.env, likeRef(s), { now: NOW, timeoutMs: 150 }),
    ).resolves.toBeUndefined();

    expect(await subRows()).toHaveLength(2);
    const lines = log.mock.calls.map((c) => c.join(' '));
    expect(lines.some((l) => l.startsWith('dispatchPush failed'))).toBe(true);
    expect(lines.join('\n')).not.toContain(service.origin);
  });

  it('全ての購読へ送り、同じ origin の署名は使い回す', async () => {
    const one = await fake();
    const two = await fake();
    const s = await setup([one, two]);
    await subscribe(s.a.id, `${one.origin}/push/1`);
    await subscribe(s.a.id, `${one.origin}/push/2`);
    await subscribe(s.a.id, `${two.origin}/push/3`);
    const sign = vi.fn(vapidAuthorization);

    await dispatchPushForNotification(s.env, likeRef(s), { now: NOW, vapidAuthorization: sign });

    expect(one.requests).toHaveLength(2);
    expect(two.requests).toHaveLength(1);
    expect(sign).toHaveBeenCalledTimes(2);
  });

  it('許可リストに無い endpoint へは送らずに消す', async () => {
    const allowed = await fake();
    const outside = await fake(); // listed nowhere
    const s = await setup([allowed]);
    await subscribe(s.a.id, `${outside.origin}/push/evil`);
    await subscribe(s.a.id, `${allowed.origin}/push/ok`);

    await dispatchPushForNotification(s.env, likeRef(s), { now: NOW });

    expect(outside.requests).toHaveLength(0);
    expect(allowed.requests).toHaveLength(1);
    expect((await subRows()).map((r) => r.endpoint)).toEqual([`${allowed.origin}/push/ok`]);
  });

  it('リダイレクトの行き先へは送らない', async () => {
    const service = await fake();
    const target = await fake();
    const s = await setup([service, target]);
    await subscribe(s.a.id, `${service.origin}/push/hop`);
    service.respond('/push/hop', { status: 307, location: `${target.origin}/push/landing` });

    await dispatchPushForNotification(s.env, likeRef(s), { now: NOW });

    expect(service.requests).toHaveLength(1);
    expect(target.requests).toHaveLength(0);
    expect(await subRows()).toHaveLength(1);
  });

  it('購読は 1 人 10 件まで読む', async () => {
    const service = await fake();
    const s = await setup([service]);
    for (let i = 0; i < 12; i += 1) await subscribe(s.a.id, `${service.origin}/push/${i}`);
    await dispatchPushForNotification(s.env, likeRef(s), { now: NOW });
    expect(service.requests).toHaveLength(10);
    expect(
      await t.db.select().from(pushSubscriptions).where(eq(pushSubscriptions.userId, s.a.id)),
    ).toHaveLength(12);
  }, 30_000);
});
