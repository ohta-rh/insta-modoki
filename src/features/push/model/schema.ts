import { z } from 'zod';
import { base64urlDecode } from './webpush';

export const MAX_ENDPOINT_LENGTH = 2048;
/** One person's devices (subscriptions), and how often they may register one. */
export const MAX_SUBSCRIPTIONS = 10;
export const HOURLY_LIMIT = 30;

export const MESSAGES = {
  endpoint: 'この通知の届け先は登録できません',
  keys: '購読の鍵の形が正しくありません',
  tooMany: '登録できる端末は 10 台までです',
} as const;

/** `.strict()`: the owner is always the session's user, so any other key is VALIDATION. */
export const subscribePushInput = z.strictObject({
  endpoint: z.string(),
  keys: z.strictObject({ p256dh: z.string(), auth: z.string() }),
});
export const unsubscribePushInput = z.strictObject({
  endpoint: z.string().min(1).max(MAX_ENDPOINT_LENGTH),
});
export const noInput = z.strictObject({});

/** Field errors keyed by the top-level field, with the screen's wording. */
export function fieldErrorsOf(error: z.ZodError): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const issue of error.issues) {
    const field = String(issue.path[0] ?? 'input');
    out[field] = [field in MESSAGES ? MESSAGES[field as 'endpoint' | 'keys'] : issue.message];
  }
  return out;
}

/** base64url, 87 characters = 65 bytes, the first of them 0x04 (an uncompressed P-256 point). */
export function isP256dh(value: string): boolean {
  if (value.length !== 87 || !/^[A-Za-z0-9_-]+$/.test(value)) return false;
  const bytes = base64urlDecode(value);
  return bytes.length === 65 && bytes[0] === 0x04;
}

/** base64url, 22 characters = 16 bytes. */
export function isAuthSecret(value: string): boolean {
  return value.length === 22 && /^[A-Za-z0-9_-]+$/.test(value);
}
