import type { AuthEnv } from '../../auth/api/auth-env';
import { base64urlDecode, type VapidKeys } from './webpush';
import type { AllowedOriginsEnv } from './allowed-origins';

/** The settings the push slice reads (.dev.vars locally, secrets in production). */
export type PushEnv = AuthEnv &
  AllowedOriginsEnv & {
    VAPID_PUBLIC_KEY?: string;
    VAPID_PRIVATE_KEY?: string;
    VAPID_SUBJECT?: string;
  };

const BASE64URL = /^[A-Za-z0-9_-]+$/;

function isKey(value: string | undefined, length: number, bytes: number): value is string {
  if (value === undefined || value.length !== length || !BASE64URL.test(value)) return false;
  return base64urlDecode(value).length === bytes;
}

/** The VAPID keys and subject, or null when either key is missing or malformed. */
export function readVapidConfig(env: PushEnv): VapidKeys | null {
  if (!isKey(env.VAPID_PUBLIC_KEY, 87, 65) || !isKey(env.VAPID_PRIVATE_KEY, 43, 32)) return null;
  let subject = env.VAPID_SUBJECT;
  if (!subject) {
    try {
      subject = new URL(env.BETTER_AUTH_URL).origin;
    } catch {
      return null;
    }
  }
  return { publicKey: env.VAPID_PUBLIC_KEY, privateKey: env.VAPID_PRIVATE_KEY, subject };
}
