import { newId } from '../../../shared/db/id';
import type { Db } from '../../../shared/db/client';
import { conversationMembers, conversations, messages } from '../../../shared/db/schema';
import { testAuthEnv } from '../../../../tests/helpers/session';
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
