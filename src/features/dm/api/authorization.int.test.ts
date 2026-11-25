import { describe, expect, it } from 'vitest';
import { useTestDb } from '../../../../tests/helpers/db';
import { sessionHeadersFor } from '../../../../tests/helpers/session';
import { createUser } from '../../../../tests/helpers/users';
import { messages } from '../../../shared/db/schema';
import { getConversation } from './get-conversation';
import { listMessages } from './list-messages';
import { listNewMessages } from './list-new-messages';
import { listConversations } from './list-conversations';
import { sendMessage } from './send-message';
import { dmEnv, createConversation, insertMessage } from './test-support';

const t = useTestDb();

describe('DM の認可', () => {
  it('参加者でない利用者は、会話の取得も送信もできない', async () => {
    const env = dmEnv(t.d1);
    const a = await createUser(t.db);
    const b = await createUser(t.db);
    const c = await createUser(t.db);
    const conversationId = await createConversation(t.db, a, b);
    const first = await insertMessage(t.db, conversationId, a.id, 'secret', new Date(1_000));
    const headers = await sessionHeadersFor(t.db, env, c);
    const deps = { env, headers };
    const results = await Promise.all([
      getConversation({ conversationId }, deps).catch((e) => e),
      listMessages({ conversationId }, deps).catch((e) => e),
      listNewMessages({ conversationId, afterId: first }, deps).catch((e) => e),
      sendMessage({ conversationId, body: 'hi', clientRequestId: crypto.randomUUID() }, deps).catch(
        (e) => e,
      ),
    ]);
    for (const r of results) expect(r).toMatchObject({ code: 'NOT_FOUND' });
    expect((await t.db.select().from(messages)).length).toBe(1);
    expect((await listConversations({}, deps)).items).toEqual([]);
    // a non-UUID id never reaches the database
    const bad = await getConversation({ conversationId: 'abc' }, deps).catch((e) => e);
    expect(bad).toMatchObject({ code: 'NOT_FOUND' });
  });

  it('ログインしていないとき UNAUTHENTICATED を返す', async () => {
    const env = dmEnv(t.d1);
    const a = await createUser(t.db);
    const conversationId = await createConversation(t.db, a, await createUser(t.db));
    const deps = { env, headers: new Headers() };
    const results = await Promise.all([
      getConversation({ conversationId }, deps).catch((e) => e),
      listConversations({}, deps).catch((e) => e),
      listMessages({ conversationId }, deps).catch((e) => e),
      listNewMessages({ conversationId, afterId: crypto.randomUUID() }, deps).catch((e) => e),
      sendMessage({ conversationId, body: 'hi', clientRequestId: crypto.randomUUID() }, deps).catch(
        (e) => e,
      ),
    ]);
    for (const r of results) expect(r).toMatchObject({ code: 'UNAUTHENTICATED' });
  });
});
