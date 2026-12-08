import { and, eq } from 'drizzle-orm';
import { requireUser } from '../../auth';
import type { AuthEnv } from '../../auth/api/auth-env';
import { getDb } from '../../../shared/db/client';
import { getRequestEnv } from '../../../shared/db/request';
import { followRequests, users } from '../../../shared/db/schema';
import { AppError } from '../../../shared/errors';
import { lookupUsername } from '../../profile';
import { requestAnswerInput, type RejectResult } from '../model/schema';

export type RejectFollowRequestDeps = { env?: AuthEnv; headers: Headers };

/**
 * The signed-in user deletes the follow request of `username` addressed to them. Only the
 * session's own requests are touched, and a request that is not there answers the same
 * (`{ rejected: true }`); a name that is nobody is NOT_FOUND.
 */
export async function rejectFollowRequest(
  input: unknown,
  deps: RejectFollowRequestDeps,
): Promise<RejectResult> {
  const env = deps.env ?? (await getRequestEnv<AuthEnv>());
  const user = await requireUser(deps.headers, { env });

  const parsed = requestAnswerInput.safeParse(input);
  if (!parsed.success) throw new AppError('VALIDATION');
  const username = lookupUsername(parsed.data.username);
  if (username === null) throw new AppError('NOT_FOUND');

  const db = getDb(env);
  const [requester] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.username, username));
  if (!requester) throw new AppError('NOT_FOUND');

  await db
    .delete(followRequests)
    .where(and(eq(followRequests.requesterId, requester.id), eq(followRequests.targetId, user.id)));
  return { rejected: true };
}
