import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMarkReader } from './useMarkRead';

/** A stand-in for `document`: a visibility state and `visibilitychange` events. */
function fakeDocument(visibilityState: 'visible' | 'hidden') {
  const target = new EventTarget();
  const doc = Object.assign(target, { visibilityState });
  const show = () => {
    doc.visibilityState = 'visible';
    doc.dispatchEvent(new Event('visibilitychange'));
  };
  return { doc, show };
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('createMarkReader', () => {
  it('タブが見えていないときは既読にせず、見えたときに既読にする', () => {
    const mark = vi.fn();
    const { doc, show } = fakeDocument('hidden');
    const reader = createMarkReader({ doc, mark });
    // Opened and a message arrived while the tab is hidden: nothing is marked, even after a while.
    reader.request();
    reader.request();
    vi.advanceTimersByTime(5_000);
    expect(mark).not.toHaveBeenCalled();
    // The tab becomes visible: marked once.
    show();
    vi.advanceTimersByTime(5_000);
    expect(mark).toHaveBeenCalledTimes(1);
    reader.stop();
  });

  it('見えているときは開いた時と新着の時に既読にし、1 秒の間引きで続けて呼ばない', () => {
    const mark = vi.fn();
    const { doc } = fakeDocument('visible');
    const reader = createMarkReader({ doc, mark });
    reader.request();
    expect(mark).toHaveBeenCalledTimes(1);
    // Three arrivals within the second make one more call, at the end of it.
    vi.advanceTimersByTime(300);
    reader.request();
    reader.request();
    reader.request();
    expect(mark).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(699);
    expect(mark).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(1);
    expect(mark).toHaveBeenCalledTimes(2);
    // After a quiet second the next arrival is marked at once.
    vi.advanceTimersByTime(1_000);
    reader.request();
    expect(mark).toHaveBeenCalledTimes(3);
    reader.stop();
  });

  it('止めたあとは呼ばず、見えなくなった間の予約も取り消す', () => {
    const mark = vi.fn();
    const { doc, show } = fakeDocument('visible');
    const reader = createMarkReader({ doc, mark });
    reader.request();
    reader.request(); // pending for the end of the window
    doc.visibilityState = 'hidden';
    vi.advanceTimersByTime(1_000);
    expect(mark).toHaveBeenCalledTimes(1);
    reader.stop();
    show();
    vi.advanceTimersByTime(5_000);
    expect(mark).toHaveBeenCalledTimes(1);
  });
});
