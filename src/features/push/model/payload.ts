import { BRAND } from '../../../shared/ui/brand';
import { MAX_PLAINTEXT } from './webpush';

/** What the notification is about, already read from the database. */
export type PayloadInput =
  | { type: 'like'; actorName: string; postId: string }
  | { type: 'comment'; actorName: string; postId: string; commentId: string; commentBody: string }
  | { type: 'follow'; actorName: string; actorId: string; actorUsername: string };

export type PushPayload = { title: string; body: string; url: string; tag: string };

const COMMENT_PREVIEW = 40;
const NAME_LIMIT = 100;
const utf8 = new TextEncoder();

/** The first `max` characters (code points, so an emoji is never cut in half), with "…" if cut. */
function clip(value: string, max: number): string {
  const chars = Array.from(value);
  return chars.length <= max ? value : `${chars.slice(0, max).join('')}…`;
}

function build(input: PayloadInput, nameLimit: number): PushPayload {
  const name = Array.from(input.actorName).slice(0, nameLimit).join('');
  switch (input.type) {
    case 'like':
      return {
        title: BRAND.name,
        body: `${name} さんがあなたの投稿にいいねしました`,
        url: `/p/${input.postId}`,
        tag: `like:${input.postId}`,
      };
    case 'comment':
      return {
        title: BRAND.name,
        body: `${name} さんがあなたの投稿にコメントしました: ${clip(input.commentBody, COMMENT_PREVIEW)}`,
        url: `/p/${input.postId}`,
        tag: `comment:${input.commentId}`,
      };
    case 'follow':
      return {
        title: BRAND.name,
        body: `${name} さんがあなたをフォローしました`,
        url: `/${input.actorUsername}`,
        tag: `follow:${input.actorId}`,
      };
  }
}

/** The title, text, link and tag of a push; its JSON always fits one encrypted record. */
export function buildPayload(input: PayloadInput): PushPayload {
  let limit = NAME_LIMIT;
  let payload = build(input, limit);
  while (utf8.encode(JSON.stringify(payload)).length > MAX_PLAINTEXT && limit > 0) {
    limit = Math.floor(limit / 2);
    payload = build(input, limit);
  }
  return payload;
}
