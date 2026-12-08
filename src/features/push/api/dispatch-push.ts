import { and, eq, inArray, type SQL } from 'drizzle-orm';
import { logUnexpected } from '../../../shared/action';
import { getDb } from '../../../shared/db/client';
import { comments, notifications, pushSubscriptions, users } from '../../../shared/db/schema';
import { isAllowedEndpoint } from '../model/allowed-origins';
import { readVapidConfig, type PushEnv } from '../model/config';
import { buildPayload, type PayloadInput } from '../model/payload';
import { encryptPayload, vapidAuthorization, type VapidKeys } from '../model/webpush';

/** The notification row the like, comment or follow process just made (`now` is its created_at). */
export type PushRef =
  | { type: 'like'; actorId: string; postId: string; now: number }
  | { type: 'comment'; actorId: string; postId: string; commentId: string; now: number }
  | { type: 'follow'; actorId: string; followeeId: string; now: number };

export type DispatchDeps = {
  fetch?: typeof fetch;
  now?: number;
  timeoutMs?: number;
  vapidAuthorization?: typeof vapidAuthorization;
};

const MAX_SUBSCRIPTIONS = 10;
const SEND_TIMEOUT_MS = 5000;
const TTL_SECONDS = '3600';
const utf8 = new TextEncoder();

type Outcome = 'keep' | 'gone';

/**
 * Sends the push of one notification to every subscription of its recipient (after the response,
 * ADR-0084). It never throws: a failure is logged by name only (no endpoint, no person) and the
 * caller's result stays as it was. Steps: settings, the notification row, the subscriptions,
 * encrypt and send in parallel (a 404 or 410 means the subscription is gone), one delete.
 */
export async function dispatchPushForNotification(
  env: PushEnv,
  ref: PushRef,
  deps: DispatchDeps = {},
): Promise<void> {
  try {
    const vapid = readVapidConfig(env);
    if (!vapid) return;
    const db = getDb(env);

    const where: SQL[] = [
      eq(notifications.actorId, ref.actorId),
      eq(notifications.type, ref.type),
      eq(notifications.createdAt, new Date(ref.now)),
    ];
    if (ref.type === 'like') where.push(eq(notifications.postId, ref.postId));
    if (ref.type === 'comment') where.push(eq(notifications.commentId, ref.commentId));
    if (ref.type === 'follow') where.push(eq(notifications.recipientId, ref.followeeId));
    const [row] = await db
      .select({
        recipientId: notifications.recipientId,
        actorName: users.displayName,
        actorUsername: users.username,
        commentBody: comments.body,
      })
      .from(notifications)
      .innerJoin(users, eq(users.id, notifications.actorId))
      .leftJoin(comments, eq(comments.id, notifications.commentId))
      .where(and(...where))
      .limit(1);
    if (!row) return;

    const subscriptions = await db
      .select({
        id: pushSubscriptions.id,
        endpoint: pushSubscriptions.endpoint,
        p256dh: pushSubscriptions.p256dh,
        auth: pushSubscriptions.auth,
      })
      .from(pushSubscriptions)
      .where(eq(pushSubscriptions.userId, row.recipientId))
      .limit(MAX_SUBSCRIPTIONS);
    if (subscriptions.length === 0) return;

    const input: PayloadInput =
      ref.type === 'like'
        ? { type: 'like', actorName: row.actorName, postId: ref.postId }
        : ref.type === 'comment'
          ? {
              type: 'comment',
              actorName: row.actorName,
              postId: ref.postId,
              commentId: ref.commentId,
              commentBody: row.commentBody ?? '',
            }
          : {
              type: 'follow',
              actorName: row.actorName,
              actorId: ref.actorId,
              actorUsername: row.actorUsername,
            };
    const plaintext = utf8.encode(JSON.stringify(buildPayload(input)));

    const sign = deps.vapidAuthorization ?? vapidAuthorization;
    const now = deps.now ?? Date.now();
    // One signature per push service (origin), shared by that service's subscriptions.
    const signatures = new Map<string, Promise<string>>();
    const authorize = (endpoint: string, keys: VapidKeys) => {
      const origin = new URL(endpoint).origin;
      let signed = signatures.get(origin);
      if (!signed) {
        signed = sign(endpoint, keys, now);
        signatures.set(origin, signed);
      }
      return signed;
    };

    const outcomes = await Promise.all(
      subscriptions.map(async (sub): Promise<Outcome> => {
        // Checked again here: a row could have been written some other way than subscribePush.
        if (!isAllowedEndpoint(sub.endpoint, env)) return 'gone';
        try {
          const body = await encryptPayload(plaintext, sub);
          const res = await (deps.fetch ?? fetch)(sub.endpoint, {
            method: 'POST',
            headers: {
              'Content-Encoding': 'aes128gcm',
              'Content-Type': 'application/octet-stream',
              TTL: TTL_SECONDS,
              Urgency: 'normal',
              Authorization: await authorize(sub.endpoint, vapid),
            },
            body: body as BodyInit,
            // A redirect is never followed: its target was not checked against the allowed list.
            redirect: 'manual',
            signal: AbortSignal.timeout(deps.timeoutMs ?? SEND_TIMEOUT_MS),
          });
          if (res.status === 404 || res.status === 410) return 'gone';
          if (!res.ok) throw new Error('push service refused');
          return 'keep';
        } catch (e) {
          logUnexpected('dispatchPush', e);
          return 'keep';
        }
      }),
    );

    const gone = subscriptions.filter((_, i) => outcomes[i] === 'gone').map((s) => s.id);
    if (gone.length > 0)
      await db.delete(pushSubscriptions).where(inArray(pushSubscriptions.id, gone));
  } catch (e) {
    logUnexpected('dispatchPush', e);
  }
}
