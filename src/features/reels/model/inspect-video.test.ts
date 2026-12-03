import { describe, expect, it } from 'vitest';
import { checkDuration, checkPickedFile, secondsToMs } from './inspect-video';

const file = (over: Partial<{ name: string; type: string; size: number }> = {}) => ({
  name: 'a.mp4',
  type: 'video/mp4',
  size: 1000,
  ...over,
});

describe('checkPickedFile', () => {
  it('video/mp4 の 50MB ちょうどは通り、50MB と 1 バイトは大きすぎる', () => {
    expect(checkPickedFile(file({ size: 52_428_800 }))).toEqual({ ok: true });
    expect(checkPickedFile(file({ size: 52_428_801 }))).toEqual({
      ok: false,
      message: '動画が大きすぎます（50MB まで）',
    });
  });

  it('MP4 でない形式と空のファイルを断る（型が空のときは拡張子で決める）', () => {
    const notMp4 = { ok: false, message: 'MP4 の動画を選んでください' };
    expect(checkPickedFile(file({ type: 'video/webm', name: 'a.webm' }))).toEqual(notMp4);
    expect(checkPickedFile(file({ type: 'image/png', name: 'a.png' }))).toEqual(notMp4);
    expect(checkPickedFile(file({ type: '', name: 'a.mov' }))).toEqual(notMp4);
    expect(checkPickedFile(file({ type: '', name: 'A.MP4' }))).toEqual({ ok: true });
    expect(checkPickedFile(file({ size: 0 }))).toEqual(notMp4);
  });
});

describe('checkDuration', () => {
  it('60,000 ms ちょうどは通り、60,001 ms は 60 秒までです', () => {
    expect(checkDuration(60_000)).toEqual({ ok: true });
    expect(checkDuration(60_001)).toEqual({ ok: false, message: '動画は 60 秒までです' });
    expect(checkDuration(1)).toEqual({ ok: true });
  });

  it('0 以下と数でない長さは読めない動画として断る', () => {
    for (const ms of [0, -1, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(checkDuration(ms), String(ms)).toEqual({
        ok: false,
        message: '動画を読み込めませんでした',
      });
    }
  });
});

describe('secondsToMs', () => {
  it('秒を四捨五入したミリ秒にする（60.0004 秒は 60,000 ms）', () => {
    expect(secondsToMs(60)).toBe(60_000);
    expect(secondsToMs(60.0004)).toBe(60_000);
    expect(secondsToMs(60.0006)).toBe(60_001);
  });
});
