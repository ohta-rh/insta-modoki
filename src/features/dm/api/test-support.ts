import { newId } from '../../../shared/db/id';
import type { Db } from '../../../shared/db/client';
import { conversationMembers, conversations, messages } from '../../../shared/db/schema';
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
