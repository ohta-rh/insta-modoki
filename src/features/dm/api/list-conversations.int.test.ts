import { describe, expect, it } from 'vitest';
import { useTestDb } from '../../../../tests/helpers/db';
import { countQueries } from '../../../../tests/helpers/count-queries';
import { sessionHeadersFor } from '../../../../tests/helpers/session';
import { createUser } from '../../../../tests/helpers/users';
import { conversations } from '../../../shared/db/schema';
import { eq } from 'drizzle-orm';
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
    expect(one).toEqual(page.items[1]);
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
