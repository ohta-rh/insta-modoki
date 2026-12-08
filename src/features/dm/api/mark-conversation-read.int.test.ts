import { describe, expect, it } from 'vitest';
import { and, eq } from 'drizzle-orm';
import { useTestDb } from '../../../../tests/helpers/db';
import { countQueries } from '../../../../tests/helpers/count-queries';
import { sessionHeadersFor } from '../../../../tests/helpers/session';
import { createUser } from '../../../../tests/helpers/users';
import { conversationMembers } from '../../../shared/db/schema';
import { markConversationRead } from './mark-conversation-read';
import { createConversation, dmEnv } from './test-support';

const t = useTestDb();

const setup = async () => {
  const env = dmEnv(t.d1);
  const a = await createUser(t.db);
  const b = await createUser(t.db);
  const conversationId = await createConversation(t.db, a, b);
  return { env, a, b, conversationId, headersA: await sessionHeadersFor(t.db, env, a) };
};
const readAt = async (conversationId: string, userId: string) => {
  const [row] = await t.db
    .select({ at: conversationMembers.lastReadAt })
    .from(conversationMembers)
    .where(
      and(
        eq(conversationMembers.conversationId, conversationId),
        eq(conversationMembers.userId, userId),
      ),
    );
  return row?.at?.getTime() ?? null;
};

describe('markConversationRead', () => {
  it('時刻が戻らない', async () => {
    const s = await setup();
    const deps = (now: number) => ({ env: s.env, headers: s.headersA, now });
    const input = { conversationId: s.conversationId };
    expect(await markConversationRead(input, deps(2_000))).toEqual({
      lastReadAt: new Date(2_000).toISOString(),
    });
    // The clock goes back: the stored time stays.
    expect(await markConversationRead(input, deps(1_000))).toEqual({
      lastReadAt: new Date(2_000).toISOString(),
    });
    expect(await readAt(s.conversationId, s.a.id)).toBe(2_000);
    // Calling again with the same time, then a later one.
    await markConversationRead(input, deps(2_000));
    expect(await readAt(s.conversationId, s.a.id)).toBe(2_000);
    await markConversationRead(input, deps(3_000));
    expect(await readAt(s.conversationId, s.a.id)).toBe(3_000);
    // The peer's own row was never touched.
    expect(await readAt(s.conversationId, s.b.id)).toBeNull();
  });

  it('参加者でない利用者は NOT_FOUND で、他人の既読を変えられない', async () => {
    const s = await setup();
    const stranger = await createUser(t.db);
    const headers = await sessionHeadersFor(t.db, s.env, stranger);
    const err = await markConversationRead(
      { conversationId: s.conversationId },
      { env: s.env, headers, now: 5_000 },
    ).catch((e) => e);
    expect(err).toMatchObject({ code: 'NOT_FOUND' });
    expect(await readAt(s.conversationId, s.a.id)).toBeNull();
    expect(await readAt(s.conversationId, s.b.id)).toBeNull();
    for (const conversationId of [crypto.randomUUID(), 'not-a-uuid', 42]) {
      const e2 = await markConversationRead(
        { conversationId },
        { env: s.env, headers: s.headersA, now: 5_000 },
      ).catch((e) => e);
      expect(e2, String(conversationId)).toMatchObject({ code: 'NOT_FOUND' });
    }
  });

  it('ログインしていないとき UNAUTHENTICATED を返す', async () => {
    const s = await setup();
    const err = await markConversationRead(
      { conversationId: s.conversationId },
      { env: s.env, headers: new Headers() },
    ).catch((e) => e);
    expect(err).toMatchObject({ code: 'UNAUTHENTICATED' });
    expect(await readAt(s.conversationId, s.a.id)).toBeNull();
  });

  it('D1 への問い合わせは 3 回', async () => {
    const s = await setup();
    const spy = countQueries(t.d1 as never);
    await markConversationRead(
      { conversationId: s.conversationId },
      { env: { ...s.env, DB: spy.d1 as never }, headers: s.headersA, now: 1_000 },
    );
    expect(spy.count()).toBe(3);
  });
});
