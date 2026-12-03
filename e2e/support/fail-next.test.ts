import type { Page, Route } from '@playwright/test';
import { describe, expect, it } from 'vitest';
import { failNextActions } from './fail-next';

type Handler = (route: Route) => unknown;

/** A page that records the one route handler, and routes that record what was done to them. */
function fakePage() {
  const registered: { match: unknown; handler: Handler }[] = [];
  const page = {
    route: async (match: unknown, handler: Handler) => {
      registered.push({ match, handler });
    },
  } as unknown as Page;
  const send = async (method: string, postData: string | null = null) => {
    const done: string[] = [];
    const route = {
      request: () => ({ method: () => method, postData: () => postData }),
      fulfill: async (o: { status: number }) => done.push(`fulfill ${o.status}`),
      abort: async () => done.push('abort'),
      continue: async () => done.push('continue'),
    } as unknown as Route;
    await registered[0]!.handler(route);
    return done;
  };
  return { page, registered, send };
}

describe('failNextActions', () => {
  it('arm の後の 1 回だけ 500 を返し、その後は通す', async () => {
    const { page, registered, send } = fakePage();
    const { arm } = await failNextActions(page, '**/x');
    expect(registered).toHaveLength(1);
    expect(registered[0]!.match).toBe('**/x');
    expect(await send('POST')).toEqual(['continue']);
    arm();
    expect(await send('GET')).toEqual(['continue']);
    expect(await send('POST')).toEqual(['fulfill 500']);
    expect(await send('POST')).toEqual(['continue']);
  });

  it('arm を 2 回呼べば、その分の 2 回目も失敗させる', async () => {
    const { page, send } = fakePage();
    const { arm } = await failNextActions(page, '**/x');
    arm();
    expect(await send('POST')).toEqual(['fulfill 500']);
    arm();
    expect(await send('POST')).toEqual(['fulfill 500']);
  });

  it('ignore に当たる POST は数えずに通す', async () => {
    const { page, send } = fakePage();
    const { arm } = await failNextActions(page, '**/x', {
      ignore: (request) => request.postData() === '[]',
    });
    arm();
    expect(await send('POST', '[]')).toEqual(['continue']);
    expect(await send('POST', '["a"]')).toEqual(['fulfill 500']);
  });

  it('abort を選ぶと 500 の代わりに接続を切る', async () => {
    const { page, send } = fakePage();
    const { arm } = await failNextActions(page, '**/x', { abort: true });
    arm();
    expect(await send('POST')).toEqual(['abort']);
    expect(await send('POST')).toEqual(['continue']);
  });
});
