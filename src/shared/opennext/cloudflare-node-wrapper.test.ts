import type { Writable } from 'node:stream';
import { describe, expect, it, vi } from 'vitest';
import cloudflareNodeWrapper from './cloudflare-node-wrapper';

// Runs the wrapper with a handler that only opens the response and hands the Writable back.
async function open(): Promise<{ response: Response; writable: Writable }> {
  let writable!: Writable;
  const handler = async (
    _event: unknown,
    { streamCreator }: { streamCreator: { writeHeaders: (p: never) => Writable } },
  ) => {
    writable = streamCreator.writeHeaders({ statusCode: 200, cookies: [], headers: {} } as never);
  };
  const run = await cloudflareNodeWrapper.wrapper(handler as never, {
    convertFrom: async () => ({}),
  });
  const ctx = { waitUntil: vi.fn() };
  const response = await run(new Request('http://example.test/'), {}, ctx);
  await ctx.waitUntil.mock.calls[0][0];
  return { response, writable };
}

function write(writable: Writable, chunk: string): Promise<Error | undefined> {
  return new Promise((resolve) => writable.write(chunk, (error) => resolve(error ?? undefined)));
}

describe('cloudflare-node wrapper', () => {
  it('開いているストリームのとき chunk が読み手に届く', async () => {
    const { response, writable } = await open();
    const reader = response.body!.getReader();

    expect(await write(writable, 'abc')).toBeUndefined();

    const { value } = await reader.read();
    expect(new TextDecoder().decode(value)).toBe('abc');
  });

  it('読み手が閉じたあとに write しても callback はエラーなしで呼ばれ error イベントは出ない', async () => {
    const { response, writable } = await open();
    const onError = vi.fn();
    writable.on('error', onError);
    await response.body!.cancel();

    const error = await write(writable, 'late');

    expect(error).toBeUndefined();
    expect(onError).not.toHaveBeenCalled();
    expect(writable.destroyed).toBe(false);
  });

  it('読み手が閉じたあとに何度 write しても落ちない', async () => {
    const { response, writable } = await open();
    await response.body!.cancel();

    expect(await write(writable, 'a')).toBeUndefined();
    expect(await write(writable, 'b')).toBeUndefined();
  });
});
