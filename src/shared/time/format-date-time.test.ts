import { afterEach, describe, expect, it } from 'vitest';
import { formatDateTime } from './format-date-time';

describe('formatDateTime', () => {
  const original = process.env.TZ;
  afterEach(() => {
    if (original === undefined) delete process.env.TZ;
    else process.env.TZ = original;
  });

  it('日本時間で書き、タイムゾーンの設定に左右されない', () => {
    const at = '2026-12-07T17:31:00Z';
    for (const tz of ['UTC', 'America/Los_Angeles', 'Asia/Tokyo']) {
      process.env.TZ = tz;
      expect(formatDateTime(new Date(at))).toBe('2026/12/08 2:31');
    }
  });

  it('Date・文字列・ミリ秒を同じ文字にする', () => {
    const ms = Date.UTC(2026, 11, 7, 17, 31);
    expect(formatDateTime(ms)).toBe('2026/12/08 2:31');
    expect(formatDateTime(new Date(ms).toISOString())).toBe('2026/12/08 2:31');
  });
});
