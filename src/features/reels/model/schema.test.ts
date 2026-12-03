import { describe, expect, it } from 'vitest';
import { parseCreateReel, parseListReelsInput, parseReelUploadRequest } from './schema';

const valid = {
  caption: '',
  video: {
    key: 'media/u/k',
    durationMs: 3000,
    altText: '',
    thumbhash: 'YJqGPQw7sFlslqhFafSE+Q6oJ1h2iHB2Rw==',
  },
  clientRequestId: crypto.randomUUID(),
};

describe('parseReelUploadRequest', () => {
  it('動画以外の型は video の欄の誤り、0 バイトは size の欄の誤り', () => {
    const base = { key: 'media/u/k', contentType: 'video/mp4', size: 1 };
    expect(parseReelUploadRequest(base).ok).toBe(true);
    const type = parseReelUploadRequest({ ...base, contentType: 'video/webm' });
    expect(type).toEqual({ ok: false, fieldErrors: { video: ['MP4 の動画を選んでください'] } });
    const size = parseReelUploadRequest({ ...base, size: 0 });
    expect(size.ok === false && Object.keys(size.fieldErrors)).toEqual(['size']);
    expect(parseReelUploadRequest(null).ok).toBe(false);
  });
});

describe('parseCreateReel', () => {
  it('正しい入力を通し、文字数の上限と NUL とキーの形を欄ごとに断る', () => {
    expect(parseCreateReel(valid).ok).toBe(true);
    const errors = (input: unknown) => {
      const r = parseCreateReel(input);
      return r.ok ? null : r.fieldErrors;
    };
    expect(errors({ ...valid, caption: 'あ'.repeat(2201) })).toEqual({
      caption: ['キャプションは 2,200 字までです'],
    });
    expect(Object.keys(errors({ ...valid, caption: 'a\0' })!)).toEqual(['caption']);
    expect(errors({ ...valid, video: { ...valid.video, altText: 'あ'.repeat(501) } })).toEqual({
      altText: ['動画の説明は 500 字までです'],
    });
    expect(Object.keys(errors({ ...valid, video: { ...valid.video, durationMs: 0 } })!)).toEqual([
      'video',
    ]);
    expect(Object.keys(errors({ ...valid, clientRequestId: 'x' })!)).toEqual(['clientRequestId']);
    expect(Object.keys(errors({ ...valid, video: { ...valid.video, thumbhash: '***' } })!)).toEqual(
      ['video'],
    );
  });
});

describe('parseListReelsInput', () => {
  it('入力なしは先頭、壊れたカーソルは VALIDATION', () => {
    expect(parseListReelsInput(undefined)).toEqual({ cursor: null });
    expect(parseListReelsInput({})).toEqual({ cursor: null });
    expect(() => parseListReelsInput({ cursor: 5 })).toThrow();
    const cursor = Buffer.from('2026-12-01T00:00:00.000Z|abc').toString('base64url');
    expect(parseListReelsInput({ cursor }).cursor?.id).toBe('abc');
  });
});
