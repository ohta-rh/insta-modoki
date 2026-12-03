import { describe, expect, it } from 'vitest';
import { encodeDmEvent, parseDmEvent } from './live';

describe('dm のイベント', () => {
  it('dm のイベントを作って読む', () => {
    const text = encodeDmEvent({ lastMessageAt: 1700000000000, peerReadAt: null });
    expect(text).toBe('event: dm\ndata: {"lastMessageAt":1700000000000,"peerReadAt":null}\n\n');
    const data = text.split('data: ')[1]!.trim();
    expect(parseDmEvent(data)).toEqual({ lastMessageAt: 1700000000000, peerReadAt: null });
    expect(parseDmEvent('{"lastMessageAt":null,"peerReadAt":5}')).toEqual({
      lastMessageAt: null,
      peerReadAt: 5,
    });
  });

  it('壊れたイベントは null', () => {
    for (const bad of [
      'not json',
      'null',
      '"x"',
      '{}',
      '{"lastMessageAt":-1,"peerReadAt":null}',
      '{"lastMessageAt":1.5,"peerReadAt":null}',
      '{"lastMessageAt":"1","peerReadAt":null}',
      '{"lastMessageAt":1,"peerReadAt":"2"}',
      '{"lastMessageAt":1}',
    ]) {
      expect(parseDmEvent(bad)).toBeNull();
    }
  });
});
