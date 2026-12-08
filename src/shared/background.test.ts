import { describe, expect, it, vi } from 'vitest';
import { runAfterResponse } from './background';

describe('runAfterResponse', () => {
  it('waitUntil に仕事を渡し、例外を外に出さない', async () => {
    const handed: Promise<unknown>[] = [];
    const waitUntil = (p: Promise<unknown>) => void handed.push(p);
    let finished = false;

    await runAfterResponse(
      async () => {
        await Promise.resolve();
        finished = true;
      },
      { waitUntil },
    );
    expect(handed).toHaveLength(1);
    await handed[0];
    expect(finished).toBe(true);

    await runAfterResponse(
      async () => {
        throw new Error('boom');
      },
      { waitUntil },
    );
    await expect(handed[1]).resolves.toBeUndefined();
  });

  it('同期の例外も外に出さない', async () => {
    const waitUntil = vi.fn();
    const task = (() => {
      throw new Error('sync');
    }) as () => Promise<void>;
    await expect(runAfterResponse(task, { waitUntil })).resolves.toBeUndefined();
    await expect(waitUntil.mock.calls[0]?.[0]).resolves.toBeUndefined();
  });
});
