import { describe, expect, it } from 'vitest';
import { useTestDb } from '../../../../tests/helpers/db';
import { countQueries } from '../../../../tests/helpers/count-queries';
import { sessionHeadersFor } from '../../../../tests/helpers/session';
import { createUser } from '../../../../tests/helpers/users';
import { listMessages } from './list-messages';
import { dmEnv, createConversation, insertMessage } from './test-support';

const t = useTestDb();

describe('listMessages', () => {
  it('31 通のとき、30 通と nextCursor を返す', async () => {
    const env = dmEnv(t.d1);
    const a = await createUser(t.db);
    const b = await createUser(t.db);
    const conversationId = await createConversation(t.db, a, b);
    for (let i = 1; i <= 31; i += 1) {
      await insertMessage(t.db, conversationId, i % 2 ? a.id : b.id, `m${i}`, new Date(1_000 * i));
    }
    const headers = await sessionHeadersFor(t.db, env, a);
    const first = await listMessages({ conversationId }, { env, headers });
    expect(first.items).toHaveLength(30);
    expect(first.items[0]).toMatchObject({ body: 'm31', mine: true, kind: 'text' });
    expect(first.items[29]!.body).toBe('m2');
    expect(first.nextCursor).not.toBeNull();
    const rest = await listMessages({ conversationId, cursor: first.nextCursor }, { env, headers });
    expect(rest.items.map((m) => m.body)).toEqual(['m1']);
    expect(rest.nextCursor).toBeNull();
    expect(first.items[0]!.sender).toEqual({
      username: a.username,
      displayName: a.displayName,
      avatarUrl: null,
    });

    const spy = countQueries(t.d1 as never);
    await listMessages({ conversationId }, { env: { ...env, DB: spy.d1 as never }, headers });
    expect(spy.count()).toBe(4);
  });

  it('壊れたカーソルのとき VALIDATION を返す', async () => {
    const env = dmEnv(t.d1);
    const a = await createUser(t.db);
    const conversationId = await createConversation(t.db, a, await createUser(t.db));
    const headers = await sessionHeadersFor(t.db, env, a);
    for (const cursor of ['!!', 'AAAA', 7]) {
      const err = await listMessages({ conversationId, cursor }, { env, headers }).catch((e) => e);
      expect(err, String(cursor)).toMatchObject({ code: 'VALIDATION' });
    }
  });
});
