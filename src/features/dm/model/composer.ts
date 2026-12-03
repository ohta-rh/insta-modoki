import { charLength } from '../../../shared/text';
import { MAX_BODY } from './schema';

/** What the composer shows for a draft: the length that counts, and whether it can be sent. */
export function draftState(draft: string): {
  length: number;
  tooLong: boolean;
  empty: boolean;
  message: string | null;
} {
  const trimmed = draft.trim();
  const length = charLength(trimmed);
  const tooLong = length > MAX_BODY;
  return {
    length,
    tooLong,
    empty: trimmed === '',
    message: tooLong ? `1,000 字までです（${length.toLocaleString('en-US')} 字）` : null,
  };
}

/**
 * Whether an Enter keydown sends: plain Enter outside an IME composition. Shift+Enter is a line
 * break; Enter that confirms a conversion (`isComposing`, keyCode 229, or between
 * compositionstart and compositionend) is not a send.
 */
export function enterSends(event: {
  key: string;
  shiftKey: boolean;
  isComposing: boolean;
  keyCode?: number;
  composing: boolean;
}): boolean {
  if (event.key !== 'Enter' || event.shiftKey) return false;
  return !(event.composing || event.isComposing || event.keyCode === 229);
}
