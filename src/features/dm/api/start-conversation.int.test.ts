import { describe, expect, it } from 'vitest';
import { useTestDb } from '../../../../tests/helpers/db';
import { countQueries } from '../../../../tests/helpers/count-queries';
import { sessionHeadersFor } from '../../../../tests/helpers/session';
import { createUser } from '../../../../tests/helpers/users';
import { conversationMembers, conversations } from '../../../shared/db/schema';
import { startConversation } from './start-conversation';

import { dmEnv } from './test-support';
const t = useTestDb();

const setup = async () => {
  const env = dmEnv(t.d1);
  const a = await createUser(t.db);
  const b = await createUser(t.db);
  return {
    env,
    a,
    b,
    headersA: await sessionHeadersFor(t.db, env, a),
    headersB: await sessionHeadersFor(t.db, env, b),
  };
};
const counts = async () => ({
  conversations: (await t.db.select().from(conversations)).length,
  members: (await t.db.select().from(conversationMembers)).length,
});

describe('startConversation', () => {
  it('同じ 2 人の組では、どちらから始めても同じ会話を返す', async () => {
    const s = await setup();
    const fromA = await startConversation(
      { username: s.b.username },
      { env: s.env, headers: s.headersA },
    );
    const fromB = await startConversation(
      { username: s.a.username.toUpperCase() },
      { env: s.env, headers: s.headersB },
    );
    const again = await startConversation(
      { username: s.b.username },
      { env: s.env, headers: s.headersA },
    );
    expect(fromB).toEqual(fromA);
    expect(again).toEqual(fromA);
    expect(fromA.conversationId).toMatch(/^[0-9a-f-]{36}$/);
    expect(await counts()).toEqual({ conversations: 1, members: 2 });
  });

  it('同時に 2 回呼んでも会話は 1 つだけ', async () => {
    const s = await setup();
    const [x, y, z] = await Promise.all([
      startConversation({ username: s.b.username }, { env: s.env, headers: s.headersA }),
      startConversation({ username: s.a.username }, { env: s.env, headers: s.headersB }),
      startConversation({ username: s.b.username }, { env: s.env, headers: s.headersA }),
    ]);
    expect(y).toEqual(x);
    expect(z).toEqual(x);
    expect(await counts()).toEqual({ conversations: 1, members: 2 });
  });

  it('自分自身のとき VALIDATION を返す', async () => {
    const s = await setup();
    const err = await startConversation(
      { username: s.a.username },
      { env: s.env, headers: s.headersA },
    ).catch((e) => e);
    expect(err).toMatchObject({
      code: 'VALIDATION',
      fieldErrors: { username: ['自分自身にはメッセージを送れません'] },
    });
    expect(await counts()).toEqual({ conversations: 0, members: 0 });
  });

  it('存在しないユーザー名のとき NOT_FOUND を返す', async () => {
    const s = await setup();
    const err = await startConversation(
      { username: 'nobody_here' },
      { env: s.env, headers: s.headersA },
    ).catch((e) => e);
    expect(err).toMatchObject({ code: 'NOT_FOUND' });
    expect(await counts()).toEqual({ conversations: 0, members: 0 });
  });

  it('未ログイン・形の違う入力を拒み、D1 への問い合わせは 4 回で済む', async () => {
    const s = await setup();
    const call = (input: unknown, headers: Headers) =>
      startConversation(input, { env: s.env, headers }).catch((e) => e);
    expect(await call({ username: s.b.username }, new Headers())).toMatchObject({
      code: 'UNAUTHENTICATED',
    });
    expect(await call({ username: '' }, s.headersA)).toMatchObject({ code: 'VALIDATION' });
    expect(await call({ username: s.b.username, x: 1 }, s.headersA)).toMatchObject({
      code: 'VALIDATION',
    });
    expect(await call({ username: 7 }, s.headersA)).toMatchObject({ code: 'VALIDATION' });
    expect(await counts()).toEqual({ conversations: 0, members: 0 });

    const spy = countQueries(t.d1 as never);
    await startConversation(
      { username: s.b.username },
      { env: { ...s.env, DB: spy.d1 as never }, headers: s.headersA },
    );
    expect(spy.count()).toBe(4);
  });
});
