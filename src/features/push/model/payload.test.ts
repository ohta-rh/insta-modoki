import { describe, expect, it } from 'vitest';
import { MAX_PLAINTEXT } from './webpush';
import { buildPayload, type PayloadInput } from './payload';

const bytes = (input: PayloadInput) =>
  new TextEncoder().encode(JSON.stringify(buildPayload(input))).length;

describe('buildPayload', () => {
  it('いいねは投稿の url と like:<postId> の tag になる', () => {
    expect(buildPayload({ type: 'like', actorName: 'Bさん', postId: 'p1' })).toEqual({
      title: 'Mado',
      body: 'Bさん さんがあなたの投稿にいいねしました',
      url: '/p/p1',
      tag: 'like:p1',
    });
  });

  it('コメントの本文は 40 字で切る', () => {
    const base = { type: 'comment', actorName: 'B', postId: 'p1', commentId: 'c1' } as const;
    const exact = 'あ'.repeat(40);
    expect(buildPayload({ ...base, commentBody: exact }).body).toBe(
      `B さんがあなたの投稿にコメントしました: ${exact}`,
    );
    expect(buildPayload({ ...base, commentBody: exact + 'い' }).body).toBe(
      `B さんがあなたの投稿にコメントしました: ${exact}…`,
    );
    expect(buildPayload({ ...base, commentBody: '😀'.repeat(41) }).body).toBe(
      `B さんがあなたの投稿にコメントしました: ${'😀'.repeat(40)}…`,
    );
    expect(buildPayload({ ...base, commentBody: 'x' }).url).toBe('/p/p1');
    expect(buildPayload({ ...base, commentBody: 'x' }).tag).toBe('comment:c1');
  });

  it('フォローの url はプロフィール', () => {
    expect(
      buildPayload({ type: 'follow', actorName: 'B', actorId: 'u1', actorUsername: 'bob_1' }),
    ).toEqual({
      title: 'Mado',
      body: 'B さんがあなたをフォローしました',
      url: '/bob_1',
      tag: 'follow:u1',
    });
  });

  it('どの入力でも 3,993 バイトを超えない', () => {
    for (const unit of ['😀', 'あ', 'a', '\u{20BB7}']) {
      const long = unit.repeat(5000);
      expect(bytes({ type: 'like', actorName: long, postId: 'p' })).toBeLessThanOrEqual(
        MAX_PLAINTEXT,
      );
      expect(
        bytes({ type: 'comment', actorName: long, postId: 'p', commentId: 'c', commentBody: long }),
      ).toBeLessThanOrEqual(MAX_PLAINTEXT);
      expect(
        bytes({ type: 'follow', actorName: long, actorId: 'u', actorUsername: 'x' }),
      ).toBeLessThanOrEqual(MAX_PLAINTEXT);
    }
  });
});
