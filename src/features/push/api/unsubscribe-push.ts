import { and, eq } from 'drizzle-orm';
import { requireUser } from '../../auth';
import { getDb } from '../../../shared/db/client';
import { getRequestEnv } from '../../../shared/db/request';
import { pushSubscriptions } from '../../../shared/db/schema';
import { AppError } from '../../../shared/errors';
import type { PushEnv } from '../model/config';
import { fieldErrorsOf, unsubscribePushInput } from '../model/schema';

export type UnsubscribePushDeps = { env?: PushEnv; headers: Headers };

/** Removes the signed-in user's own row for `endpoint`; another person's row is never touched. */
export async function unsubscribePush(
  input: unknown,
  deps: UnsubscribePushDeps,
): Promise<{ subscribed: false }> {
  const env = deps.env ?? (await getRequestEnv<PushEnv>());
  const user = await requireUser(deps.headers, { env });
  const parsed = unsubscribePushInput.safeParse(input);
  if (!parsed.success) {
    const fieldErrors = fieldErrorsOf(parsed.error);
    throw new AppError('VALIDATION', { fieldErrors });
  }
  await getDb(env)
    .delete(pushSubscriptions)
    .where(
      and(
        eq(pushSubscriptions.endpoint, parsed.data.endpoint),
        eq(pushSubscriptions.userId, user.id),
      ),
    );
  return { subscribed: false };
}
