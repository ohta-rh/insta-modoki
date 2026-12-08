import { describe, expect, it } from 'vitest';
import { useTestDb } from '../../../../tests/helpers/db';
import { countQueries } from '../../../../tests/helpers/count-queries';
import { sessionHeadersFor } from '../../../../tests/helpers/session';
import { createUser } from '../../../../tests/helpers/users';
import { listNewMessages } from './list-new-messages';
import { dmEnv, createConversation, insertMessage } from './test-support';

const t = useTestDb();

describe('listNewMessages', () => {
  it('afterId より新しいものを古い順に 100 通ずつ返す', async () => {
    const env = dmEnv(t.d1);
    const a = await createUser(t.db);
    const b = await createUser(t.db);
    const conversationId = await createConversation(t.db, a, b);
    const ids: string[] = [];
    for (let i = 1; i <= 105; i += 1) {
      ids.push(
        await insertMessage(
          t.db,
          conversationId,
          i % 2 ? a.id : b.id,
          `m${i}`,
          new Date(1_000 * i),
        ),
      );
    }
    const headers = await sessionHeadersFor(t.db, env, a);
    const first = await listNewMessages({ conversationId, afterId: ids[2] }, { env, headers });
    expect(first.hasMore).toBe(true);
    expect(first.items).toHaveLength(100);
    expect(first.items[0]!.body).toBe('m4');
    expect(first.items[99]!.body).toBe('m103');
    const rest = await listNewMessages(
      { conversationId, afterId: first.items[99]!.id },
      { env, headers },
    );
    expect(rest.items.map((m) => m.body)).toEqual(['m104', 'm105']);
    expect(rest.hasMore).toBe(false);
    const none = await listNewMessages({ conversationId, afterId: ids[104] }, { env, headers });
    expect(none).toEqual({ items: [], hasMore: false });

    const spy = countQueries(t.d1 as never);
    await listNewMessages(
      { conversationId, afterId: ids[2] },
      { env: { ...env, DB: spy.d1 as never }, headers },
    );
    expect(spy.count()).toBe(4);
  });

  it('別の会話の afterId は VALIDATION を返す', async () => {
    const env = dmEnv(t.d1);
    const a = await createUser(t.db);
    const conversationId = await createConversation(t.db, a, await createUser(t.db));
    const otherConversation = await createConversation(t.db, a, await createUser(t.db));
    const foreign = await insertMessage(t.db, otherConversation, a.id, 'x', new Date(1_000));
    const headers = await sessionHeadersFor(t.db, env, a);
    for (const afterId of [foreign, crypto.randomUUID(), 'abc', 7]) {
      const err = await listNewMessages({ conversationId, afterId }, { env, headers }).catch(
        (e) => e,
      );
      expect(err, String(afterId)).toMatchObject({ code: 'VALIDATION' });
    }
  });
});
