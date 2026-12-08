import { beforeEach, describe, expect, it, vi } from 'vitest';
import { harness } from './harness';
import { chunk, seedLikers } from './likers';

vi.mock('./harness', () => ({ harness: vi.fn() }));

type Call = { op: string; postId: string; likers: { username: string; email: string }[] };
const calls = () =>
  vi.mocked(harness).mock.calls.map(([operation]) => operation as unknown as Call);

describe('chunk', () => {
  it('splits a list into pieces of at most the size', () => {
    expect(chunk([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
    expect(chunk([], 2)).toEqual([]);
  });
});

describe('seedLikers', () => {
  beforeEach(() => vi.mocked(harness).mockReset());

  it('50 人を超えるいいねは 50 人ずつ分けて送る', () => {
    seedLikers('post-1', 120);
    const sent = calls();
    expect(sent.map((c) => c.likers.length)).toEqual([50, 50, 20]);
    expect(sent.every((c) => c.op === 'seedLikers' && c.postId === 'post-1')).toBe(true);
    const names = sent.flatMap((c) => c.likers.map((l) => l.username));
    expect(new Set(names).size).toBe(120);
  });

  it('50 人以下なら 1 回で送る', () => {
    seedLikers('post-1', 50);
    expect(calls().map((c) => c.likers.length)).toEqual([50]);
  });
});
