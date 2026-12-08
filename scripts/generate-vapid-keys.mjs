#!/usr/bin/env node
// Makes a VAPID key pair (P-256) for Web Push and prints it as two lines on standard output:
//   VAPID_PUBLIC_KEY=<87 characters: the uncompressed point, base64url>
//   VAPID_PRIVATE_KEY=<43 characters: the private scalar d, base64url>
// It writes no file. The slot script uses it for .dev.vars; for production the user registers the
// two values as Cloudflare secrets (ADR-0078).
import { generateKeyPairSync } from 'node:crypto';
import { pathToFileURL } from 'node:url';

/** @returns {{ publicKey: string, privateKey: string }} */
export function generateVapidKeys() {
  const { privateKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
  const jwk = privateKey.export({ format: 'jwk' });
  const point = Buffer.concat([
    Buffer.from([0x04]),
    Buffer.from(jwk.x, 'base64url'),
    Buffer.from(jwk.y, 'base64url'),
  ]);
  return { publicKey: point.toString('base64url'), privateKey: jwk.d };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { publicKey, privateKey } = generateVapidKeys();
  process.stdout.write(`VAPID_PUBLIC_KEY=${publicKey}\nVAPID_PRIVATE_KEY=${privateKey}\n`);
}
