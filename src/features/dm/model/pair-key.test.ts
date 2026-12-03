import { describe, expect, it } from 'vitest';
import { pairKey } from './pair-key';

describe('pairKey', () => {
  it('どちらの順で渡しても同じで、小さい id が先に来る', () => {
    expect(pairKey('b', 'a')).toBe('a:b');
    expect(pairKey('a', 'b')).toBe('a:b');
  });
});
