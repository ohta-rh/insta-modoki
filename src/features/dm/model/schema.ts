import { z } from 'zod';
import type { MediaView, UserSummary } from '../../post';
import { charLength } from '../../../shared/text';

export const MAX_BODY = 1000;
export const CONVERSATIONS_PAGE_SIZE = 20;
export const MESSAGES_PAGE_SIZE = 30;
export const NEW_MESSAGES_LIMIT = 100;
/** 300 messages per hour per user (docs/architecture/conventions.md "上限とレート制限"). */
export const HOURLY_LIMIT = 300;

export const BODY_MESSAGE = '1〜1,000 字で入力してください';
export const SELF_MESSAGE = '自分自身にはメッセージを送れません';

const uuid = z.uuid();
/** Anything but a UUID can never name a row, so it is NOT_FOUND without a query. */
export const isId = (value: unknown): value is string => uuid.safeParse(value).success;

export const startConversationInput = z.strictObject({
  username: z.string().min(1).max(30),
});

const sendBase = { conversationId: z.string(), clientRequestId: z.uuid() };

export const MEDIA_KEY_MESSAGE = '写真を選び直してください';
/** `dm/<user id>/<UUID>`: the shape only; who owns it and whether the files exist is checked on send. */
export const mediaKeyPattern = /^dm\/[0-9a-f-]{36}\/[0-9a-f-]{36}$/;

const textInput = z.strictObject({
  ...sendBase,
  kind: z.literal('text').optional(),
  // Leading and trailing white space is not part of the message: it is cut off before counting.
  body: z
    .string()
    .transform((s) => s.trim())
    .pipe(
      z
        .string()
        .refine((s) => s !== '' && charLength(s) <= MAX_BODY && !s.includes('\0'), BODY_MESSAGE),
    ),
});
const edge = z.number().int().min(1).max(2048);
const imageInput = z.strictObject({
  ...sendBase,
  kind: z.literal('image'),
  mediaKey: z.string().regex(mediaKeyPattern, MEDIA_KEY_MESSAGE),
  width: edge,
  height: edge,
  thumbhash: z.string().min(1).max(100),
});
/** An existing post of this app, by id; whether it exists is checked on send (a non-UUID is NOT_FOUND there). */
const postInput = z.strictObject({
  ...sendBase,
  kind: z.literal('post'),
  postId: z.string(),
});
const inputFor = (input: unknown) => {
  const kind = typeof input === 'object' && input !== null && 'kind' in input ? input.kind : null;
  return kind === 'image' ? imageInput : kind === 'post' ? postInput : textInput;
};
/** A text message (`kind` may be left out), a photo or a shared post: `kind` picks the shape, so errors name their field. */
export const sendMessageInput = {
  safeParse: (input: unknown) => inputFor(input).safeParse(input),
};
export type SendMessageInput =
  z.infer<typeof textInput> | z.infer<typeof imageInput> | z.infer<typeof postInput>;

export const SELF_STORY_MESSAGE = '自分のストーリーには返信できません';

/** The text of a story reply: the same trim and 1〜1,000 characters as a text message. */
const replyBody = z
  .string()
  .transform((s) => s.trim())
  .pipe(
    z
      .string()
      .refine((s) => s !== '' && charLength(s) <= MAX_BODY && !s.includes('\0'), BODY_MESSAGE),
  );
/** `storyId` is a plain string here: anything but a live story's UUID is NOT_FOUND, checked in the call. */
export const replyToStoryInput = z.strictObject({
  storyId: z.unknown(),
  body: replyBody,
  clientRequestId: z.uuid(),
});

export const requestMessageImageUploadInput = z.strictObject({
  conversationId: z.string(),
  file: z.unknown(),
});

const cursor = z.string().optional();
export const listConversationsInput = z.strictObject({ cursor });
export const listMessagesInput = z.strictObject({ conversationId: z.string(), cursor });
export const listNewMessagesInput = z.strictObject({
  conversationId: z.string(),
  afterId: z.string(),
});

/** Field errors keyed by field name, for AppError('VALIDATION'). */
export function fieldErrorsOf(error: z.ZodError): Record<string, string[]> {
  const fieldErrors: Record<string, string[]> = {};
  for (const issue of error.issues) {
    const path = issue.path.join('.') || 'input';
    (fieldErrors[path] ??= []).push(issue.message);
  }
  return fieldErrors;
}

// The shapes handed to screens (docs/architecture/conventions.md "画面に返す形").
export type MessageKind = 'text' | 'image' | 'post' | 'story_reply';
export type MessageImage = {
  width: number;
  height: number;
  thumbhash: string;
  srcset: { w320: string; w640: string; w1080: string };
};
/**
 * A shared post as the conversation shows it; `{ deleted: true }` once the post is gone, and
 * `{ hidden: true }` when its author is blocked with the viewer (nothing of the post is returned).
 */
export type SharedPost =
  | { postId: string; cover: MediaView; authorUsername: string; captionExcerpt: string }
  | { deleted: true }
  | { hidden: true };
export type MessageView = {
  id: string;
  conversationId: string;
  sender: UserSummary;
  kind: MessageKind;
  body: string;
  /** Set for a photo; the URLs are the app's own route, never a storage key (ADR-0083). */
  image: MessageImage | null;
  /** Set for `kind = 'post'` only. */
  sharedPost: SharedPost | null;
  /** ISO 8601, UTC. */
  createdAt: string;
  mine: boolean;
};
export type ConversationSummary = {
  id: string;
  peer: UserSummary;
  lastMessage: { kind: MessageKind; body: string; createdAt: string; mine: boolean } | null;
  lastMessageAt: string | null;
  /** The peer's messages after my last read, 0 to 100 (100 means 100 or more). */
  unreadCount: number;
};
/** `getConversation`: the summary and when the peer last read the conversation (ISO, or null). */
export type ConversationDetail = ConversationSummary & { peerLastReadAt: string | null };
export type Page<T> = { items: T[]; nextCursor: string | null };
