import { and, eq, ne } from 'drizzle-orm';
import { getSessionUser } from '../../auth';
import type { AuthEnv } from '../../auth/api/auth-env';
import { getDb } from '../../../shared/db/client';
import { getRequestEnv } from '../../../shared/db/request';
import { alias } from 'drizzle-orm/sqlite-core';
import { conversationMembers, messages } from '../../../shared/db/schema';
import { profileVisibleCondition } from '../../../shared/db/visibility';
import { AppError, toErrorResponse } from '../../../shared/errors';
import { getObject, getPrivateStorageClient, type StorageEnv } from '../../../shared/storage';
import { isId } from '../model/schema';

export type GetMessageImageDeps = { env?: AuthEnv & StorageEnv; headers: Headers };

const SIZES = new Set(['w320', 'w640', 'w1080']);

const failure = (error: AppError) => {
  const { status, body } = toErrorResponse(error);
  return Response.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } });
};

/**
 * `GET /api/direct/media/<messageId>/<size>`: the bytes of a DM photo for a member of its
 * conversation (ADR-0083). 401 without a session; 404, with no body about the photo, for a
 * stranger, a message that is no photo, a size other than w320 / w640 / w1080 and a non-UUID id.
 * One join reads the message and the viewer's membership; the file comes from the private bucket.
 * A photo of a conversation with a person the viewer is blocked with is a 404 too (ADR-0081).
 */
export async function getMessageImage(
  input: { messageId: string; size: string },
  deps: GetMessageImageDeps,
): Promise<Response> {
  const env = deps.env ?? (await getRequestEnv<AuthEnv & StorageEnv>());
  const user = await getSessionUser(deps.headers, { env });
  if (!user) return failure(new AppError('UNAUTHENTICATED'));
  if (!SIZES.has(input.size) || !isId(input.messageId)) return failure(new AppError('NOT_FOUND'));

  const peer = alias(conversationMembers, 'peer');
  const [row] = await getDb(env)
    .select({ mediaKey: messages.mediaKey })
    .from(messages)
    .innerJoin(
      conversationMembers,
      and(
        eq(conversationMembers.conversationId, messages.conversationId),
        eq(conversationMembers.userId, user.id),
      ),
    )
    .innerJoin(
      peer,
      and(eq(peer.conversationId, messages.conversationId), ne(peer.userId, user.id)),
    )
    .where(
      and(
        eq(messages.id, input.messageId),
        eq(messages.kind, 'image'),
        profileVisibleCondition(user.id, peer.userId),
      ),
    )
    .limit(1);
  if (!row?.mediaKey) return failure(new AppError('NOT_FOUND'));

  const file = await getObject(getPrivateStorageClient(env), `${row.mediaKey}/${input.size}.webp`);
  if (!file) return failure(new AppError('NOT_FOUND'));
  return new Response(file.body, {
    status: 200,
    headers: { 'Content-Type': 'image/webp', 'Cache-Control': 'private, no-store' },
  });
}
