import { describe, expect, it } from 'vitest';
import { draftState, enterSends } from './composer';

describe('draftState', () => {
  it('1,001 字は送れず、「1,000 字までです（1,001 字）」を出す', () => {
    expect(draftState('あ'.repeat(1000))).toMatchObject({ tooLong: false, message: null });
    expect(draftState('あ'.repeat(1001))).toMatchObject({
      tooLong: true,
      length: 1001,
      message: '1,000 字までです（1,001 字）',
    });
  });
  it('空白だけは空として数える', () => {
    expect(draftState(' \n　').empty).toBe(true);
    expect(draftState('a').empty).toBe(false);
  });
});

describe('enterSends', () => {
  const base = { key: 'Enter', shiftKey: false, isComposing: false, composing: false };
  it('Enter は送信、Shift+Enter は改行', () => {
    expect(enterSends(base)).toBe(true);
    expect(enterSends({ ...base, shiftKey: true })).toBe(false);
    expect(enterSends({ ...base, key: 'a' })).toBe(false);
  });
  it('変換中の Enter では送信されない', () => {
    expect(enterSends({ ...base, composing: true })).toBe(false);
    expect(enterSends({ ...base, isComposing: true })).toBe(false);
    expect(enterSends({ ...base, keyCode: 229 })).toBe(false);
  });
});
