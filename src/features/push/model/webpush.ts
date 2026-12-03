// Web Push on Web Crypto only (ADR-0078): RFC 8291 payload encryption (aes128gcm, RFC 8188) and
// RFC 8292 VAPID signatures. Pure functions; no Node API, so they run in Workers.

export type PushKeys = { p256dh: string; auth: string };
export type VapidKeys = { publicKey: string; privateKey: string; subject: string };
export type SenderKeys = { publicKey: string; privateKey: string };

const RECORD_SIZE = 4096;
const HEADER_LENGTH = 16 + 4 + 1 + 65;
const TAG_LENGTH = 16;
/** One record: header + plaintext + the 0x02 delimiter + the GCM tag must fit in RECORD_SIZE. */
export const MAX_PLAINTEXT = RECORD_SIZE - HEADER_LENGTH - 1 - TAG_LENGTH;
const VAPID_LIFETIME_SEC = 12 * 60 * 60;

const text = new TextEncoder();

export function base64urlDecode(value: string): Uint8Array {
  const std = value.replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(std + '='.repeat((4 - (std.length % 4)) % 4));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

export function base64urlEncode(bytes: Uint8Array): string {
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

const concat = (...parts: Uint8Array[]): Uint8Array => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
};

async function hkdf(
  salt: Uint8Array,
  ikm: Uint8Array,
  info: Uint8Array,
  length: number,
): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey('raw', ikm as BufferSource, 'HKDF', false, [
    'deriveBits',
  ]);
  const bits = await crypto.subtle.deriveBits(
    { name: 'HKDF', hash: 'SHA-256', salt: salt as BufferSource, info: info as BufferSource },
    key,
    length * 8,
  );
  return new Uint8Array(bits);
}

const publicJwk = (point: Uint8Array): JsonWebKey => ({
  kty: 'EC',
  crv: 'P-256',
  x: base64urlEncode(point.slice(1, 33)),
  y: base64urlEncode(point.slice(33, 65)),
  ext: true,
});

/**
 * RFC 8291 `aes128gcm`: a single record (plaintext + 0x02) under a key derived from the ECDH secret
 * of an ephemeral sender key and the receiver's `p256dh`, mixed with the `auth` secret.
 */
export async function encryptPayload(
  plaintext: Uint8Array,
  sub: PushKeys,
  deps: { salt?: Uint8Array; senderKeys?: SenderKeys } = {},
): Promise<Uint8Array> {
  if (plaintext.length > MAX_PLAINTEXT) throw new Error('payload too large');
  const uaPublic = base64urlDecode(sub.p256dh);
  const authSecret = base64urlDecode(sub.auth);
  const salt = deps.salt ?? crypto.getRandomValues(new Uint8Array(16));

  let asPublic: Uint8Array;
  let asPrivateKey: CryptoKey;
  if (deps.senderKeys) {
    asPublic = base64urlDecode(deps.senderKeys.publicKey);
    asPrivateKey = await crypto.subtle.importKey(
      'jwk',
      { ...publicJwk(asPublic), d: deps.senderKeys.privateKey },
      { name: 'ECDH', namedCurve: 'P-256' },
      false,
      ['deriveBits'],
    );
  } else {
    const pair = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, [
      'deriveBits',
    ]);
    asPublic = new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey));
    asPrivateKey = pair.privateKey;
  }

  const uaKey = await crypto.subtle.importKey(
    'jwk',
    publicJwk(uaPublic),
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    [],
  );
  const ecdh = new Uint8Array(
    await crypto.subtle.deriveBits({ name: 'ECDH', public: uaKey }, asPrivateKey, 256),
  );

  const keyInfo = concat(text.encode('WebPush: info\0'), uaPublic, asPublic);
  const ikm = await hkdf(authSecret, ecdh, keyInfo, 32);
  const cek = await hkdf(salt, ikm, text.encode('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hkdf(salt, ikm, text.encode('Content-Encoding: nonce\0'), 12);

  const aes = await crypto.subtle.importKey('raw', cek as BufferSource, 'AES-GCM', false, [
    'encrypt',
  ]);
  const record = concat(plaintext, new Uint8Array([2]));
  const cipher = new Uint8Array(
    await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv: nonce as BufferSource, tagLength: TAG_LENGTH * 8 },
      aes,
      record as BufferSource,
    ),
  );

  const rs = new Uint8Array(4);
  new DataView(rs.buffer).setUint32(0, RECORD_SIZE);
  return concat(salt, rs, new Uint8Array([asPublic.length]), asPublic, cipher);
}

/** RFC 8292: `vapid t=<ES256 JWT>, k=<public key>` for the push service that owns `endpoint`. */
export async function vapidAuthorization(
  endpoint: string,
  keys: VapidKeys,
  now: number,
): Promise<string> {
  const publicPoint = base64urlDecode(keys.publicKey);
  const key = await crypto.subtle.importKey(
    'jwk',
    { ...publicJwk(publicPoint), d: keys.privateKey },
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['sign'],
  );
  const part = (value: object) => base64urlEncode(text.encode(JSON.stringify(value)));
  const signingInput = `${part({ typ: 'JWT', alg: 'ES256' })}.${part({
    aud: new URL(endpoint).origin,
    exp: Math.floor(now / 1000) + VAPID_LIFETIME_SEC,
    sub: keys.subject,
  })}`;
  const signature = new Uint8Array(
    await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, text.encode(signingInput)),
  );
  return `vapid t=${signingInput}.${base64urlEncode(signature)}, k=${keys.publicKey}`;
}
