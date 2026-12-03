import { describe, expect, it } from 'vitest';
import { reelKeyAction } from './keys';

const key = (k: string, over: Record<string, unknown> = {}) =>
  reelKeyAction({ key: k, ctrlKey: false, metaKey: false, altKey: false, target: 'body', ...over });

describe('reelKeyAction', () => {
  it('↓ と J は次、↑ と K は前、Space は再生と一時停止、M は音の切り替え', () => {
    expect(key('ArrowDown')).toBe('next');
    expect(key('j')).toBe('next');
    expect(key('J')).toBe('next');
    expect(key('ArrowUp')).toBe('prev');
    expect(key('k')).toBe('prev');
    expect(key(' ')).toBe('toggle-play');
    expect(key('m')).toBe('toggle-mute');
    expect(key('M')).toBe('toggle-mute');
    expect(key('x')).toBeNull();
  });

  it('入力欄・選択・編集できる要素の中と、修飾キーつきは無視する', () => {
    for (const target of ['input', 'textarea', 'select', 'editable']) {
      expect(key('ArrowDown', { target }), target).toBeNull();
    }
    expect(key('j', { ctrlKey: true })).toBeNull();
    expect(key('j', { metaKey: true })).toBeNull();
    expect(key('j', { altKey: true })).toBeNull();
  });

  it('ボタンとリンクの上の Space は押下に任せる（再生の切り替えにしない）', () => {
    expect(key(' ', { target: 'button' })).toBeNull();
    expect(key(' ', { target: 'link' })).toBeNull();
    expect(key('ArrowDown', { target: 'button' })).toBe('next');
    expect(key('m', { target: 'button' })).toBe('toggle-mute');
  });
});
