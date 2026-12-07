import { describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { useTestDb } from '../../../../tests/helpers/db';
import { countQueries } from '../../../../tests/helpers/count-queries';
import { sessionHeadersFor } from '../../../../tests/helpers/session';
import { createUser } from '../../../../tests/helpers/users';
import { newId } from '../../../shared/db/id';
import {
  conversationMembers,
  conversations,
  messages,
  rateLimits,
  stories,
} from '../../../shared/db/schema';
import { replyToStory } from './reply-to-story';
import { createConversation, dmEnv } from './test-support';

const t = useTestDb();

const NOW = 1_800_000_000_000;
const DAY = 86_400_000;

async function addStory(authorId: string, over: { createdAt?: number; expiresAt?: number } = {}) {
  const createdAt = over.createdAt ?? NOW - 60_000;
  const id = newId();
  await t.db.insert(stories).values({
    id,
    authorId,
    type: 'image',
    storageKey: `stories/${authorId}/${newId()}`,
    width: 1080,
    height: 1920,
    createdAt: new Date(createdAt),
    expiresAt: new Date(over.expiresAt ?? createdAt + DAY),
  });
  return id;
}

const setup = async () => {
  const env = dmEnv(t.d1);
  const a = await createUser(t.db); // the story's author
  const b = await createUser(t.db); // the replier
  const storyId = await addStory(a.id);
  return { env, a, b, storyId, headers: await sessionHeadersFor(t.db, env, b, { now: NOW }) };
};
type S = Awaited<ReturnType<typeof setup>>;
const reply = (
  s: S,
  body: string,
  extra: { clientRequestId?: string; now?: number; storyId?: unknown; headers?: Headers } = {},
) =>
  replyToStory(
    {
      storyId: 'storyId' in extra ? extra.storyId : s.storyId,
      body,
      clientRequestId: extra.clientRequestId ?? crypto.randomUUID(),
    },
    { env: s.env, headers: extra.headers ?? s.headers, now: extra.now ?? NOW },
  );
const rowCount = async () => (await t.db.select().from(messages)).length;

describe('replyToStory: 本文', () => {
  it('1,000 字のとき保存される', async () => {
    const s = await setup();
    const view = await reply(s, 'あ'.repeat(1000));
    expect(view).toMatchObject({ kind: 'story_reply', mine: true, sharedPost: null, image: null });
    expect(view.body).toHaveLength(1000);
    // No conversation existed: it was made, with both members, and carries the message.
    const convs = await t.db.select().from(conversations);
    expect(convs).toHaveLength(1);
    expect(convs[0]!.lastMessageAt?.getTime()).toBe(NOW);
    expect(view.conversationId).toBe(convs[0]!.id);
    expect(await t.db.select().from(conversationMembers)).toHaveLength(2);
    const [row] = await t.db.select().from(messages);
    expect(row).toMatchObject({ kind: 'story_reply', storyId: s.storyId, senderId: s.b.id });
  });

  it('前後の空白を除いて保存し、既にある会話に入る', async () => {
    const s = await setup();
    const existing = await createConversation(t.db, s.a, s.b);
    const view = await reply(s, '  いいね！\n ');
    expect(view.body).toBe('いいね！');
    expect(view.conversationId).toBe(existing);
    expect(await t.db.select().from(conversations)).toHaveLength(1);
    expect(await t.db.select().from(conversationMembers)).toHaveLength(2);
  });

  it('1,001 字のとき VALIDATION を返す', async () => {
    const s = await setup();
    const err = await reply(s, 'あ'.repeat(1001)).catch((e) => e);
    expect(err).toMatchObject({
      code: 'VALIDATION',
      fieldErrors: { body: ['1〜1,000 字で入力してください'] },
    });
    expect(await rowCount()).toBe(0);
    expect(await t.db.select().from(conversations)).toHaveLength(0);
  });

  it('空と空白だけのとき VALIDATION を返す', async () => {
    const s = await setup();
    for (const body of ['', '   ', '　　', '\n\t  ']) {
      const err = await reply(s, body).catch((e) => e);
      expect(err, JSON.stringify(body)).toMatchObject({
        code: 'VALIDATION',
        fieldErrors: { body: ['1〜1,000 字で入力してください'] },
      });
    }
    expect(await rowCount()).toBe(0);
  });

  it('自分のストーリーへの返信は VALIDATION を返す', async () => {
    const s = await setup();
    const headersA = await sessionHeadersFor(t.db, s.env, s.a, { now: NOW });
    const err = await reply(s, 'hi', { headers: headersA }).catch((e) => e);
    expect(err).toMatchObject({
      code: 'VALIDATION',
      fieldErrors: { storyId: ['自分のストーリーには返信できません'] },
    });
    expect(await rowCount()).toBe(0);
    expect(await t.db.select().from(conversations)).toHaveLength(0);
  });
});

describe('replyToStory: ストーリーと入力の形', () => {
  it('期限の 1 ミリ秒前は成功し、期限ちょうどは NOT_FOUND を返す', async () => {
    const s = await setup();
    const expiresAt = NOW + 5_000;
    const story = await addStory(s.a.id, { createdAt: expiresAt - DAY, expiresAt });
    expect(await reply(s, 'ok', { storyId: story, now: expiresAt - 1 })).toMatchObject({
      kind: 'story_reply',
    });
    for (const storyId of [story, newId(), 'not-a-uuid', 42, undefined]) {
      const err = await reply(s, 'late', { storyId, now: expiresAt }).catch((e) => e);
      expect(err, String(storyId)).toMatchObject({ code: 'NOT_FOUND' });
    }
    expect(await rowCount()).toBe(1);
  });

  it('ログインしていないとき UNAUTHENTICATED を返す', async () => {
    const s = await setup();
    const err = await reply(s, 'hi', { headers: new Headers() }).catch((e) => e);
    expect(err).toMatchObject({ code: 'UNAUTHENTICATED' });
    expect(await rowCount()).toBe(0);
  });

  it('余計な項目と clientRequestId が UUID でない入力を拒む', async () => {
    const s = await setup();
    const deps = { env: s.env, headers: s.headers, now: NOW };
    const base = { storyId: s.storyId, body: 'hi', clientRequestId: crypto.randomUUID() };
    for (const input of [{ ...base, extra: 1 }, { ...base, clientRequestId: 'x' }, null]) {
      const err = await replyToStory(input, deps).catch((e) => e);
      expect(err, JSON.stringify(input)).toMatchObject({ code: 'VALIDATION' });
    }
    expect(await rowCount()).toBe(0);
  });
});

describe('replyToStory: 重複と回数制限', () => {
  const counted = async () =>
    (await t.db.select().from(rateLimits)).reduce((sum, r) => sum + r.count, 0);

  it('同じ clientRequestId の 2 回目は行を増やさない', async () => {
    const s = await setup();
    const clientRequestId = crypto.randomUUID();
    const first = await reply(s, 'こんにちは', { clientRequestId });
    const second = await reply(s, 'こんにちは', { clientRequestId });
    expect(second).toEqual(first);
    expect(await rowCount()).toBe(1);
    expect(await counted()).toBe(1);
  });

  it('同時の 2 回は 1 行で、数えるのは 1 通', async () => {
    const s = await setup();
    const clientRequestId = crypto.randomUUID();
    const [x, y] = await Promise.all([
      reply(s, 'race', { clientRequestId }),
      reply(s, 'race', { clientRequestId }),
    ]);
    expect(x.id).toBe(y.id);
    expect(await rowCount()).toBe(1);
    expect(await t.db.select().from(conversations)).toHaveLength(1);
    expect(await counted()).toBe(1);
  });

  it('301 通目は RATE_LIMITED を返す', async () => {
    const s = await setup();
    await t.db.insert(rateLimits).values({
      key: `message:user:${s.b.id}`,
      windowStart: Math.floor(NOW / 3_600_000) * 3_600_000,
      count: 299,
    });
    await reply(s, '300');
    expect(await rowCount()).toBe(1);
    const err = await reply(s, '301').catch((e) => e);
    expect(err).toMatchObject({ code: 'RATE_LIMITED' });
    expect(err.retryAfterSec).toBeGreaterThanOrEqual(1);
    expect(await rowCount()).toBe(1);
  });

  it('D1 への問い合わせは 6 回', async () => {
    const s = await setup();
    const headers = await sessionHeadersFor(t.db, s.env, s.b);
    const spy = countQueries(t.d1 as never);
    await replyToStory(
      { storyId: s.storyId, body: 'hi', clientRequestId: crypto.randomUUID() },
      { env: { ...s.env, DB: spy.d1 as never }, headers, now: NOW },
    );
    expect(spy.count()).toBe(6);
  });

  it('消えたストーリーの返信は、会話の行を作らない', async () => {
    const s = await setup();
    await t.db.delete(stories).where(eq(stories.id, s.storyId));
    const err = await reply(s, 'hi').catch((e) => e);
    expect(err).toMatchObject({ code: 'NOT_FOUND' });
    expect(await t.db.select().from(conversations)).toHaveLength(0);
  });
});
