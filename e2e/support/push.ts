import { createDecipheriv, createECDH, hkdfSync, randomBytes } from 'node:crypto';
import { createServer, type IncomingHttpHeaders, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';

/** A subscription's keys, made at run time: a P-256 pair and a 16-byte secret (base64url). */
export type SubscriptionKeys = { p256dh: string; auth: string; privateKey: string };

export function makeSubscriptionKeys(): SubscriptionKeys {
  const ecdh = createECDH('prime256v1');
  ecdh.generateKeys();
  return {
    p256dh: ecdh.getPublicKey().toString('base64url'),
    auth: randomBytes(16).toString('base64url'),
    privateKey: ecdh.getPrivateKey().toString('base64url'),
  };
}

const info = (label: string) => Buffer.from(`${label}\0`, 'utf8');

/** RFC 8291 / RFC 8188 `aes128gcm` the other way round: the JSON a push body carries. */
export function decryptPayload(body: Buffer, keys: SubscriptionKeys): unknown {
  const salt = body.subarray(0, 16);
  const idLength = body[20] as number;
  const senderPublic = body.subarray(21, 21 + idLength);
  const cipher = body.subarray(21 + idLength);

  const ecdh = createECDH('prime256v1');
  ecdh.setPrivateKey(Buffer.from(keys.privateKey, 'base64url'));
  const shared = ecdh.computeSecret(senderPublic);
  const uaPublic = Buffer.from(keys.p256dh, 'base64url');
  const ikm = Buffer.from(
    hkdfSync(
      'sha256',
      shared,
      Buffer.from(keys.auth, 'base64url'),
      Buffer.concat([info('WebPush: info'), uaPublic, senderPublic]),
      32,
    ),
  );
  const cek = Buffer.from(hkdfSync('sha256', ikm, salt, info('Content-Encoding: aes128gcm'), 16));
  const nonce = Buffer.from(hkdfSync('sha256', ikm, salt, info('Content-Encoding: nonce'), 12));

  const decipher = createDecipheriv('aes-128-gcm', cek, nonce);
  decipher.setAuthTag(cipher.subarray(cipher.length - 16));
  const record = Buffer.concat([
    decipher.update(cipher.subarray(0, cipher.length - 16)),
    decipher.final(),
  ]);
  let end = record.length;
  while (end > 0 && record[end - 1] === 0) end -= 1;
  if (record[end - 1] !== 2) throw new Error('bad record delimiter');
  return JSON.parse(record.subarray(0, end - 1).toString('utf8'));
}

export type PushRequest = { path: string; headers: IncomingHttpHeaders; body: Buffer };
export type FakePushService = {
  origin: string;
  requests: PushRequest[];
  /** What `path` answers; the default is 201. `'hang'` never answers. */
  respond(path: string, answer: number | { status: number; location: string } | 'hang'): void;
  close(): Promise<void>;
};

/**
 * A stand-in for a browser's push service (no real one is reachable from a test): it records
 * every POST and answers 201 unless told otherwise. Port 0 picks a free port.
 */
export async function startFakePushService(
  port = 0,
  /** `null` listens on every address and names the origin `localhost` (what a slot's allowed origin says). */
  host: string | null = '127.0.0.1',
): Promise<FakePushService> {
  const requests: PushRequest[] = [];
  const answers = new Map<string, number | { status: number; location: string } | 'hang'>();
  const sockets = new Set<import('node:net').Socket>();
  const server: Server = createServer((req, res) => {
    const chunks: Buffer[] = [];
    req.on('data', (c: Buffer) => chunks.push(c));
    req.on('end', () => {
      const path = req.url ?? '';
      requests.push({ path, headers: req.headers, body: Buffer.concat(chunks) });
      const answer = answers.get(path) ?? 201;
      if (answer === 'hang') return;
      if (typeof answer === 'number') res.writeHead(answer).end();
      else res.writeHead(answer.status, { location: answer.location }).end();
    });
  });
  server.on('connection', (s) => {
    sockets.add(s);
    s.on('close', () => sockets.delete(s));
  });
  await new Promise<void>((resolve) => server.listen(port, host ?? undefined, resolve));
  const bound = (server.address() as AddressInfo).port;
  return {
    origin: `http://${host ?? 'localhost'}:${bound}`,
    requests,
    respond: (path, answer) => void answers.set(path, answer),
    close: () =>
      new Promise<void>((resolve) => {
        for (const s of sockets) s.destroy();
        server.close(() => resolve());
      }),
  };
}
