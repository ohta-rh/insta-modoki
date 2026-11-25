import { eq } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import { useTestDb } from '../../../../tests/helpers/db';
import { sessionHeadersFor, testAuthEnv } from '../../../../tests/helpers/session';
import { createUser } from '../../../../tests/helpers/users';
import { messages, rateLimits } from '../../../shared/db/schema';
import { sendMessage } from './send-message';
import { createConversation } from './test-support';

const t = useTestDb();

const setup = async () => {
  const env = testAuthEnv(t.d1);
  const a = await createUser(t.db);
  const b = await createUser(t.db);
  const conversationId = await createConversation(t.db, a, b);
  const headers = await sessionHeadersFor(t.db, env, a);
  return { env, a, b, conversationId, headers };
};
const send = (
  s: Awaited<ReturnType<typeof setup>>,
  body: string,
  extra: { clientRequestId?: string; now?: number } = {},
) =>
  sendMessage(
    {
      conversationId: s.conversationId,
      body,
      clientRequestId: extra.clientRequestId ?? crypto.randomUUID(),
    },
    { env: s.env, headers: s.headers, now: extra.now },
  );
const rowCount = async () => (await t.db.select().from(messages)).length;

describe('sendMessage: 本文', () => {
  it('1,000 字のとき保存される', async () => {
    const s = await setup();
    const view = await send(s, 'あ'.repeat(1000));
    expect(view).toMatchObject({ kind: 'text', mine: true, conversationId: s.conversationId });
    expect(view.body).toHaveLength(1000);
    expect(await rowCount()).toBe(1);
  });

  it('1,001 字のとき VALIDATION を返す', async () => {
    const s = await setup();
    const err = await send(s, 'あ'.repeat(1001)).catch((e) => e);
    expect(err).toMatchObject({
      code: 'VALIDATION',
      fieldErrors: { body: ['1〜1,000 字で入力してください'] },
    });
    expect(await rowCount()).toBe(0);
  });

  it('空白だけのとき VALIDATION を返す', async () => {
    const s = await setup();
    for (const body of ['', '   ', '　　', '\n\t  ']) {
      const err = await send(s, body).catch((e) => e);
      expect(err, JSON.stringify(body)).toMatchObject({
        code: 'VALIDATION',
        fieldErrors: { body: ['1〜1,000 字で入力してください'] },
      });
    }
    expect(await rowCount()).toBe(0);
  });
});

const counted = async () =>
  (await t.db.select().from(rateLimits)).reduce((sum, r) => sum + r.count, 0);

describe('sendMessage: 再送と回数制限', () => {
  it('同じ clientRequestId の 2 回目は同じ結果を返し、行を増やさない', async () => {
    const s = await setup();
    const clientRequestId = crypto.randomUUID();
    const first = await send(s, 'こんにちは', { clientRequestId });
    const second = await send(s, 'こんにちは', { clientRequestId });
    expect(second).toEqual(first);
    expect(await rowCount()).toBe(1);
    expect(await counted()).toBe(1);

    // Two calls at once: still one row, and the limit counts once.
    const other = crypto.randomUUID();
    const [x, y] = await Promise.all([
      send(s, 'もう一通', { clientRequestId: other }),
      send(s, 'もう一通', { clientRequestId: other }),
    ]);
    expect(x.id).toBe(y.id);
    expect(await rowCount()).toBe(2);
    expect(await counted()).toBe(2);
  });

  it('別の会話で使った clientRequestId は VALIDATION を返す', async () => {
    const s = await setup();
    const c = await createUser(t.db);
    const other = await createConversation(t.db, s.a, c);
    const clientRequestId = crypto.randomUUID();
    await send(s, 'one', { clientRequestId });
    const err = await sendMessage(
      { conversationId: other, body: 'two', clientRequestId },
      { env: s.env, headers: s.headers },
    ).catch((e) => e);
    expect(err).toMatchObject({ code: 'VALIDATION' });
    expect(await rowCount()).toBe(1);
  });

  it('1 時間に 300 通目は成功し、301 通目は RATE_LIMITED を返す', async () => {
    const s = await setup();
    const now = 1_700_000_000_000;
    await t.db
      .insert(rateLimits)
      .values({
        key: `message:user:${s.a.id}`,
        windowStart: Math.floor(now / 3_600_000) * 3_600_000,
        count: 299,
      });
    await send(s, '300', { now });
    expect(await rowCount()).toBe(1);
    const err = await send(s, '301', { now }).catch((e) => e);
    expect(err).toMatchObject({ code: 'RATE_LIMITED' });
    expect(err.retryAfterSec).toBeGreaterThanOrEqual(1);
    expect(await rowCount()).toBe(1);
  });
});

describe('sendMessage: 参加者と入力の形', () => {
  it('参加者でない利用者・UUID でない id・余計な項目を拒む', async () => {
    const s = await setup();
    const c = await createUser(t.db);
    const stranger = await sessionHeadersFor(t.db, s.env, c);
    const call = (input: unknown, headers = s.headers) =>
      sendMessage(input, { env: s.env, headers }).catch((e) => e);
    const ok = {
      conversationId: s.conversationId,
      body: 'x',
      clientRequestId: crypto.randomUUID(),
    };
    expect(await call(ok, stranger)).toMatchObject({ code: 'NOT_FOUND' });
    expect(await call({ ...ok, conversationId: 'abc' })).toMatchObject({ code: 'NOT_FOUND' });
    expect(await call({ ...ok, conversationId: crypto.randomUUID() })).toMatchObject({
      code: 'NOT_FOUND',
    });
    expect(await call({ ...ok, senderId: s.b.id })).toMatchObject({ code: 'VALIDATION' });
    expect(await call(ok, new Headers())).toMatchObject({ code: 'UNAUTHENTICATED' });
    expect(await rowCount()).toBe(0);
  });
});
