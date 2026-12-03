import { and, count, eq, ne } from 'drizzle-orm';
import { requireUser } from '../../auth';
import { getDb } from '../../../shared/db/client';
import { newId } from '../../../shared/db/id';
import { getRequestEnv } from '../../../shared/db/request';
import { pushSubscriptions } from '../../../shared/db/schema';
import { AppError } from '../../../shared/errors';
import { consume } from '../../../shared/security/rate-limit';
import { isAllowedEndpoint } from '../model/allowed-origins';
import type { PushEnv } from '../model/config';
import {
  fieldErrorsOf,
  HOURLY_LIMIT,
  isAuthSecret,
  isP256dh,
  MAX_ENDPOINT_LENGTH,
  MAX_SUBSCRIPTIONS,
  MESSAGES,
  subscribePushInput,
} from '../model/schema';

export type SubscribePushDeps = { env?: PushEnv; headers: Headers; now?: number };

const WINDOW_SEC = 3600;

const invalid = (fieldErrors: Record<string, string[]>) =>
  new AppError('VALIDATION', { fieldErrors, message: Object.values(fieldErrors)[0]?.[0] });

/**
 * Saves the browser's subscription for the signed-in user. Order: login, input shape, the
 * endpoint's origin and the key shapes (VALIDATION), the hourly limit, the person's device count,
 * then one upsert on `endpoint`: a browser another person signs in on moves to that person.
 */
export async function subscribePush(
  input: unknown,
  deps: SubscribePushDeps,
): Promise<{ subscribed: true }> {
  const env = deps.env ?? (await getRequestEnv<PushEnv>());
  const user = await requireUser(deps.headers, { env });

  const parsed = subscribePushInput.safeParse(input);
  if (!parsed.success) throw invalid(fieldErrorsOf(parsed.error));
  const { endpoint, keys } = parsed.data;

  const fieldErrors: Record<string, string[]> = {};
  if (
    endpoint.length < 1 ||
    endpoint.length > MAX_ENDPOINT_LENGTH ||
    !isAllowedEndpoint(endpoint, env)
  ) {
    fieldErrors.endpoint = [MESSAGES.endpoint];
  }
  if (!isP256dh(keys.p256dh) || !isAuthSecret(keys.auth)) fieldErrors.keys = [MESSAGES.keys];
  if (Object.keys(fieldErrors).length > 0) throw invalid(fieldErrors);

  const db = getDb(env);
  const now = deps.now ?? Date.now();
  await consume(`push:user:${user.id}`, HOURLY_LIMIT, WINDOW_SEC, 1, { db, now });

  const [owned] = await db
    .select({ n: count() })
    .from(pushSubscriptions)
    .where(and(eq(pushSubscriptions.userId, user.id), ne(pushSubscriptions.endpoint, endpoint)));
  if ((owned?.n ?? 0) >= MAX_SUBSCRIPTIONS) throw invalid({ endpoint: [MESSAGES.tooMany] });

  await db
    .insert(pushSubscriptions)
    .values({
      id: newId(),
      userId: user.id,
      endpoint,
      p256dh: keys.p256dh,
      auth: keys.auth,
      createdAt: new Date(now),
    })
    .onConflictDoUpdate({
      target: pushSubscriptions.endpoint,
      set: {
        userId: user.id,
        p256dh: keys.p256dh,
        auth: keys.auth,
        createdAt: new Date(now),
      },
    });
  return { subscribed: true };
}
