import { newId } from '../../../shared/db/id';
import type { Db } from '../../../shared/db/client';
import { conversationMembers, conversations, messages } from '../../../shared/db/schema';
import { testAuthEnv } from '../../../../tests/helpers/session';
import { loadStorageEnv } from '../../../../tests/helpers/storage';
import { pairKey } from '../model/pair-key';

/** Inserts a conversation between two users directly (tests only). */
export async function createConversation(
  db: Db,
  a: { id: string },
  b: { id: string },
): Promise<string> {
  const id = newId();
  await db
    .insert(conversations)
    .values({ id, pairKey: pairKey(a.id, b.id), createdAt: new Date() });
  await db.insert(conversationMembers).values([
    { conversationId: id, userId: a.id },
    { conversationId: id, userId: b.id },
  ]);
  return id;
}

/** Inserts a text message and moves the conversation's `last_message_at` (tests only). */
export async function insertMessage(
  db: Db,
  conversationId: string,
  senderId: string,
  body: string,
  createdAt: Date,
  id = newId(),
): Promise<string> {
  await db.insert(messages).values({
    id,
    conversationId,
    senderId,
    kind: 'text',
    body,
    clientRequestId: crypto.randomUUID(),
    createdAt,
  });
  return id;
}

/** An env for the DM tests: the test D1 and secrets and a storage config made up at runtime. */
export function dmEnv(d1: unknown) {
  return {
    ...testAuthEnv(d1),
    S3_ENDPOINT: 'http://storage.test',
    S3_REGION: 'auto',
    S3_ACCESS_KEY: crypto.randomUUID(),
    S3_SECRET_KEY: crypto.randomUUID(),
    S3_BUCKET: 'dm-test',
  };
}

/** An env with the slot's real storage (Garage, both buckets) for the tests that read and write files. */
export async function dmStorageEnv(d1: unknown) {
  return { ...testAuthEnv(d1), ...(await loadStorageEnv()) };
}

/** Inserts a photo message directly (tests only). The 4 files of `mediaKey` are the test's to store. */
export async function insertImageMessage(
  db: Db,
  conversationId: string,
  senderId: string,
  mediaKey: string,
  createdAt: Date,
  id = newId(),
): Promise<string> {
  await db.insert(messages).values({
    id,
    conversationId,
    senderId,
    kind: 'image',
    body: '',
    mediaKey,
    mediaWidth: 640,
    mediaHeight: 480,
    mediaThumbhash: 'YTkGJwaRhWUIt4lbgnhZl3ZYZ4h/CIc=',
    clientRequestId: crypto.randomUUID(),
    createdAt,
  });
  return id;
}

/** Inserts a shared-post message directly (tests only); `postId` null is a post that was deleted. */
export async function insertPostMessage(
  db: Db,
  conversationId: string,
  senderId: string,
  postId: string | null,
  createdAt: Date,
  id = newId(),
): Promise<string> {
  await db.insert(messages).values({
    id,
    conversationId,
    senderId,
    kind: 'post',
    body: '',
    postId,
    clientRequestId: crypto.randomUUID(),
    createdAt,
  });
  return id;
}

/** A fresh DM photo key of `userId`: `dm/<user>/<UUID>`. */
export const photoKey = (userId: string) => `dm/${userId}/${newId()}`;
