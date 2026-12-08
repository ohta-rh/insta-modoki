import { afterEach, describe, expect, it, vi } from 'vitest';
import { eq } from 'drizzle-orm';
import { useTestDb } from '../../../../tests/helpers/db';
import { sessionHeadersFor } from '../../../../tests/helpers/session';
import { createUser } from '../../../../tests/helpers/users';
import { conversationMembers, conversations } from '../../../shared/db/schema';
import { streamDirect } from './stream-direct';
import { createConversation, dmEnv, insertMessage } from './test-support';

const t = useTestDb();
afterEach(() => vi.restoreAllMocks());

const URL_ = 'https://app.test/api/direct/stream';
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Reads a streamed body: `text` grows as chunks arrive, `done` flips when the response ends. */
function listen(response: Response) {
  const reader = response.body!.getReader();
  const decoder = new TextDecoder();
  const state = { text: '', done: false };
  void (async () => {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) {
        state.done = true;
        return;
      }
      state.text += decoder.decode(value, { stream: true });
    }
  })().catch(() => {
    state.done = true;
  });
  const until = async (check: () => boolean, timeoutMs = 3000) => {
    const start = Date.now();
    while (!check()) {
      if (Date.now() - start > timeoutMs)
        throw new Error(`timeout; got ${JSON.stringify(state.text)}`);
      await sleep(5);
    }
  };
  return { state, until, cancel: () => reader.cancel() };
}

const countEvents = (text: string) => (text.match(/event: dm\n/g) ?? []).length;
const dataLines = (text: string) => [...text.matchAll(/^data: (.*)$/gm)].map((m) => m[1]!);

/** Stores a message and moves `last_message_at`, as `sendMessage` does. */
async function say(conversationId: string, senderId: string, at: number) {
  await insertMessage(t.db, conversationId, senderId, 'ひみつの本文', new Date(at));
  await t.db
    .update(conversations)
    .set({ lastMessageAt: new Date(at) })
    .where(eq(conversations.id, conversationId));
}

/** The test D1 with a switch that makes every query throw. */
function flaky(d1: unknown) {
  const control = { fail: false, calls: 0 };
  const proxy = new Proxy(d1 as object, {
    get(target, prop, receiver) {
      if (prop === 'prepare' || prop === 'batch') {
        return (...args: unknown[]) => {
          control.calls += 1;
          if (control.fail) throw new Error('SELECT secret FROM /private/path failed');
          return (Reflect.get(target, prop, receiver) as (...a: unknown[]) => unknown).apply(
            target,
            args,
          );
        };
      }
      const v = Reflect.get(target, prop, receiver);
      return typeof v === 'function' ? v.bind(target) : v;
    },
  });
  return { d1: proxy, control };
}

describe('streamDirect', () => {
  it('ログインしていないとき 401 を返し、イベントを流さない', async () => {
    const env = dmEnv(t.d1);
    for (const cookie of [undefined, 'better-auth.session_token=broken.value']) {
      const headers = new Headers(cookie ? { cookie } : {});
      const response = await streamDirect(new Request(URL_, { headers }), { env });
      expect(response.status).toBe(401);
      expect(response.headers.get('content-type')).not.toContain('text/event-stream');
      expect(await response.json()).toEqual({
        code: 'UNAUTHENTICATED',
        message: 'ログインしてください',
      });
    }
  });

  it('自分の会話が変わったときだけイベントを送り、他人の会話では送らない', async () => {
    const env = dmEnv(t.d1);
    const a = await createUser(t.db);
    const b = await createUser(t.db);
    const c = await createUser(t.db);
    const d = await createUser(t.db);
    const mine = await createConversation(t.db, a, b);
    const others = await createConversation(t.db, c, d);
    const headers = await sessionHeadersFor(t.db, env, b);

    const started = Date.now();
    const response = await streamDirect(new Request(URL_, { headers }), {
      env,
      intervals: { tickMs: 20, pingMs: 60, windowMs: 1200 },
    });
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe('text/event-stream; charset=utf-8');
    expect(response.headers.get('cache-control')).toBe('no-store');
    const s = listen(response);

    await s.until(() => countEvents(s.state.text) === 1);
    expect(s.state.text.startsWith('retry: 1000\n\nevent: dm\n')).toBe(true);
    expect(dataLines(s.state.text)).toEqual(['{"lastMessageAt":null,"peerReadAt":null}']);

    // Nothing changes: a ping line, and still one event.
    await s.until(() => s.state.text.includes(': ping\n\n'));
    expect(countEvents(s.state.text)).toBe(1);

    // A sends to B: one more event.
    await say(mine, a.id, 5_000);
    await s.until(() => countEvents(s.state.text) === 2);
    expect(dataLines(s.state.text)[1]).toBe('{"lastMessageAt":5000,"peerReadAt":null}');

    // C sends to D, a conversation B is not in: nothing.
    await say(others, c.id, 9_000);
    await sleep(150);
    expect(countEvents(s.state.text)).toBe(2);

    // The peer reads: the read time is sent.
    await t.db
      .update(conversationMembers)
      .set({ lastReadAt: new Date(6_000) })
      .where(eq(conversationMembers.userId, a.id));
    await s.until(() => countEvents(s.state.text) === 3);
    expect(dataLines(s.state.text)[2]).toBe('{"lastMessageAt":5000,"peerReadAt":6000}');

    // The response ends by itself when the window is over.
    await s.until(() => s.state.done, 4000);
    expect(Date.now() - started).toBeGreaterThanOrEqual(1200);
    expect(countEvents(s.state.text)).toBe(3);
  }, 15_000);

  it('イベントは時刻だけで本文を含まない', async () => {
    const env = dmEnv(t.d1);
    const a = await createUser(t.db);
    const b = await createUser(t.db);
    const conversationId = await createConversation(t.db, a, b);
    await say(conversationId, a.id, 7_000);
    const headers = await sessionHeadersFor(t.db, env, b);
    const response = await streamDirect(new Request(URL_, { headers }), {
      env,
      intervals: { tickMs: 20, pingMs: 1000, windowMs: 200 },
    });
    const s = listen(response);
    await s.until(() => s.state.done);
    for (const line of dataLines(s.state.text)) {
      expect(line).toMatch(/^\{"lastMessageAt":(\d+|null),"peerReadAt":(\d+|null)\}$/);
    }
    for (const secret of ['ひみつの本文', a.username, b.username, conversationId]) {
      expect(s.state.text).not.toContain(secret);
    }
  });

  it('問い合わせが失敗したら閉じる', async () => {
    const real = dmEnv(t.d1);
    const a = await createUser(t.db);
    const headers = await sessionHeadersFor(t.db, real, a);
    const { d1, control } = flaky(t.d1);
    const env = { ...real, DB: d1 as never };
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
    const response = await streamDirect(new Request(URL_, { headers }), {
      env,
      intervals: { tickMs: 20, pingMs: 1000, windowMs: 5000 },
    });
    const s = listen(response);
    await s.until(() => countEvents(s.state.text) === 1);
    control.fail = true;
    await s.until(() => s.state.done, 1000);
    expect(countEvents(s.state.text)).toBe(1);
    expect(logged).toHaveBeenCalledWith('streamDirect failed', 'Error');
    expect(JSON.stringify(logged.mock.calls)).not.toMatch(/SELECT|private|path|at /);
    expect(s.state.text).not.toMatch(/SELECT|private|error/i);
  });

  it('切断したら確認を止める', async () => {
    const real = dmEnv(t.d1);
    const a = await createUser(t.db);
    const headers = await sessionHeadersFor(t.db, real, a);
    const { d1, control } = flaky(t.d1);
    const env = { ...real, DB: d1 as never };
    const response = await streamDirect(new Request(URL_, { headers }), {
      env,
      intervals: { tickMs: 20, pingMs: 1000, windowMs: 5000 },
    });
    const s = listen(response);
    await s.until(() => countEvents(s.state.text) === 1);
    await s.cancel();
    await sleep(60);
    const after = control.calls;
    await sleep(150);
    expect(control.calls).toBe(after);
  });

  it('閉じたストリームに書こうとしても例外を出さず、timer を止める', async () => {
    const real = dmEnv(t.d1);
    const a = await createUser(t.db);
    const headers = await sessionHeadersFor(t.db, real, a);
    const { d1, control } = flaky(t.d1);
    const env = { ...real, DB: d1 as never };
    // The runtime closes the body without `cancel()` or the request's abort reaching us.
    const controllers: ReadableStreamDefaultController<Uint8Array>[] = [];
    const Real = globalThis.ReadableStream;
    class Spy<T> extends Real<T> {
      constructor(source?: UnderlyingDefaultSource<T>, strategy?: QueuingStrategy<T>) {
        const wrapped: UnderlyingDefaultSource<T> | undefined = source && {
          ...source,
          start: (c: ReadableStreamDefaultController<T>) => {
            controllers.push(c as never);
            return source.start?.(c);
          },
        };
        super(wrapped as never, strategy);
      }
    }
    vi.stubGlobal('ReadableStream', Spy);
    const started: { id: unknown; fn: () => unknown; ms: number }[] = [];
    const realSet = globalThis.setInterval;
    vi.spyOn(globalThis, 'setInterval').mockImplementation(((f: () => unknown, ms: number) => {
      const id = realSet(f, ms);
      started.push({ id, fn: f, ms });
      return id;
    }) as never);
    const cleared = vi.spyOn(globalThis, 'clearInterval');

    const response = await streamDirect(new Request(URL_, { headers }), {
      env,
      intervals: { tickMs: 20, pingMs: 30, windowMs: 5000 },
    });
    vi.unstubAllGlobals();
    const s = listen(response);
    await s.until(() => countEvents(s.state.text) === 1);
    controllers.at(-1)!.close();
    const ping = started.find((x) => x.ms === 30)!;
    expect(() => ping.fn()).not.toThrow();
    expect(started).toHaveLength(3);
    for (const x of started) expect(cleared).toHaveBeenCalledWith(x.id);
    const calls = control.calls;
    await sleep(80);
    expect(control.calls).toBe(calls);
  });
});
