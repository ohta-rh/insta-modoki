import { base64urlEncode } from '../model/webpush';

/** A fresh P-256 pair in the form the VAPID settings take (tests only; built at run time). */
export async function newVapidKeys(): Promise<{
  VAPID_PUBLIC_KEY: string;
  VAPID_PRIVATE_KEY: string;
}> {
  const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, [
    'sign',
    'verify',
  ]);
  const jwk = await crypto.subtle.exportKey('jwk', pair.privateKey);
  const raw = new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey));
  return { VAPID_PUBLIC_KEY: base64urlEncode(raw), VAPID_PRIVATE_KEY: jwk.d as string };
}

/** A browser subscription's keys (tests only): a real uncompressed point and a 16-byte secret. */
export async function newSubscriptionKeys(): Promise<{ p256dh: string; auth: string }> {
  const pair = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, [
    'deriveBits',
  ]);
  const raw = new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey));
  return {
    p256dh: base64urlEncode(raw),
    auth: base64urlEncode(crypto.getRandomValues(new Uint8Array(16))),
  };
}

export const FCM = 'https://fcm.googleapis.com/fcm/send/';
