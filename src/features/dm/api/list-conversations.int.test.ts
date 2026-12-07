import { describe, expect, it } from 'vitest';
import { useTestDb } from '../../../../tests/helpers/db';
import { countQueries } from '../../../../tests/helpers/count-queries';
import { sessionHeadersFor } from '../../../../tests/helpers/session';
import { createUser } from '../../../../tests/helpers/users';
import { conversationMembers, conversations } from '../../../shared/db/schema';
import { and, eq } from 'drizzle-orm';
import { getConversation } from './get-conversation';
import { listConversations } from './list-conversations';
import { dmEnv, createConversation, insertMessage } from './test-support';

const t = useTestDb();

/** A conversation with `a`, whose messages are given as [sender, body, ms]. */
async function talk(
  a: { id: string },
  b: { id: string },
  messages: Array<[{ id: string }, string, number]>,
) {
  const id = await createConversation(t.db, a, b);
  for (const [sender, body, ms] of messages) {
    await insertMessage(t.db, id, sender.id, body, new Date(ms));
  }
  const last = Math.max(0, ...messages.map((m) => m[2]));
  if (messages.length > 0) {
    await t.db
      .update(conversations)
      .set({ lastMessageAt: new Date(last) })
      .where(eq(conversations.id, id));
  }
  return id;
}

describe('listConversations', () => {
  it('メッセージの無い会話を出さず、新しい順に並べる', async () => {
    const env = dmEnv(t.d1);
    const a = await createUser(t.db);
    const [b, c, d] = [await createUser(t.db), await createUser(t.db), await createUser(t.db)];
    const withB = await talk(a, b, [
      [b, 'old', 1_000],
      [a, 'mine B', 2_000],
    ]);
    const withC = await talk(a, c, [[c, 'newer from C', 3_000]]);
    await talk(a, d, []);
    const headers = await sessionHeadersFor(t.db, env, a);

    const page = await listConversations({}, { env, headers });
    expect(page.nextCursor).toBeNull();
    expect(page.items.map((i) => i.id)).toEqual([withC, withB]);
    expect(page.items[0]).toMatchObject({
      peer: { username: c.username, displayName: c.displayName, avatarUrl: null },
      lastMessage: { kind: 'text', body: 'newer from C', mine: false },
      lastMessageAt: new Date(3_000).toISOString(),
    });
    expect(page.items[1]!.lastMessage).toMatchObject({ body: 'mine B', mine: true });

    const one = await getConversation({ conversationId: withB }, { env, headers });
    expect(one).toEqual({ ...page.items[1], peerLastReadAt: null });
    const empty = await getConversation(
      { conversationId: await talk(a, await createUser(t.db), []) },
      { env, headers },
    );
    expect(empty).toMatchObject({ lastMessage: null, lastMessageAt: null });

    const spy = countQueries(t.d1 as never);
    const spied = { env: { ...env, DB: spy.d1 as never }, headers };
    await listConversations({}, spied);
    expect(spy.count()).toBe(3);
    await getConversation({ conversationId: withB }, spied);
    expect(spy.count()).toBe(6);
    // The reply to the peer's read time rides on the same query.
    const peerRead = await getConversation({ conversationId: withB }, spied);
    expect(peerRead.peerLastReadAt).toBeNull();
    expect(spy.count()).toBe(9);
  });

  it('未読の数を返し、100 で頭打ちにする', async () => {
    const env = dmEnv(t.d1);
    const a = await createUser(t.db);
    const b = await createUser(t.db);
    const c = await createUser(t.db);
    const withB = await talk(a, b, [
      [b, 'b1', 1_000],
      [b, 'b2', 2_000],
      [b, 'b3', 3_000],
      [a, 'mine', 4_000],
    ]);
    const withC = await talk(a, c, [[c, 'c1', 5_000]]);
    const headers = await sessionHeadersFor(t.db, env, a);
    const unread = async () => {
      const page = await listConversations({}, { env, headers });
      return Object.fromEntries(page.items.map((i) => [i.id, i.unreadCount]));
    };
    // Never read: every message of the peer counts, mine do not.
    expect(await unread()).toEqual({ [withB]: 3, [withC]: 1 });
    expect((await getConversation({ conversationId: withB }, { env, headers })).unreadCount).toBe(
      3,
    );

    // Read up to 2,000: only the messages after it count (strictly later).
    const readTo = (id: string, userId: string, ms: number) =>
      t.db
        .update(conversationMembers)
        .set({ lastReadAt: new Date(ms) })
        .where(
          and(eq(conversationMembers.conversationId, id), eq(conversationMembers.userId, userId)),
        );
    await readTo(withB, a.id, 2_000);
    expect((await unread())[withB]).toBe(1);
    await readTo(withB, a.id, 3_000);
    expect((await unread())[withB]).toBe(0);
    // The peer's read time is not mine.
    await readTo(withC, c.id, 9_000);
    expect((await unread())[withC]).toBe(1);
    expect(
      (await getConversation({ conversationId: withC }, { env, headers })).peerLastReadAt,
    ).toBe(new Date(9_000).toISOString());

    // 99, 100 and 101 unread messages: the count stops at 100.
    const many = await talk(a, await createUser(t.db), []);
    const sender = (
      await t.db
        .select()
        .from(conversationMembers)
        .where(eq(conversationMembers.conversationId, many))
    ).find((m) => m.userId !== a.id)!;
    const { insertMessage } = await import('./test-support');
    for (let i = 0; i < 101; i += 1) {
      await insertMessage(t.db, many, sender.userId, `n${i}`, new Date(10_000 + i));
      if (i === 98 || i === 99 || i === 100) {
        await t.db
          .update(conversations)
          .set({ lastMessageAt: new Date(10_000 + i) })
          .where(eq(conversations.id, many));
        expect((await unread())[many]).toBe(Math.min(i + 1, 100));
      }
    }
    expect((await unread())[many]).toBe(100);
  });

  it('21 件のとき 20 件と nextCursor を返す', async () => {
    const env = dmEnv(t.d1);
    const a = await createUser(t.db);
    for (let i = 0; i < 21; i += 1) {
      await talk(a, await createUser(t.db), [[a, `m${i}`, 1_000 + i]]);
    }
    const headers = await sessionHeadersFor(t.db, env, a);
    const first = await listConversations({}, { env, headers });
    expect(first.items).toHaveLength(20);
    expect(first.nextCursor).not.toBeNull();
    expect(first.items[0]!.lastMessage!.body).toBe('m20');
    const second = await listConversations({ cursor: first.nextCursor }, { env, headers });
    expect(second.items).toHaveLength(1);
    expect(second.items[0]!.lastMessage!.body).toBe('m0');
    expect(second.nextCursor).toBeNull();
    const bad = await listConversations({ cursor: '!!' }, { env, headers }).catch((e) => e);
    expect(bad).toMatchObject({ code: 'VALIDATION' });
  });

  it('相手が退会した会話は出ない', async () => {
    const env = dmEnv(t.d1);
    const a = await createUser(t.db);
    const b = await createUser(t.db);
    const id = await talk(a, b, [[b, 'hi', 1_000]]);
    const { conversationMembers } = await import('../../../shared/db/schema');
    await t.db.delete(conversationMembers).where(eq(conversationMembers.userId, b.id));
    const headers = await sessionHeadersFor(t.db, env, a);
    expect((await listConversations({}, { env, headers })).items).toEqual([]);
    const err = await getConversation({ conversationId: id }, { env, headers }).catch((e) => e);
    expect(err).toMatchObject({ code: 'NOT_FOUND' });
  });
});
