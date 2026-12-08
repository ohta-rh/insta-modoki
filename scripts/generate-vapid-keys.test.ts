import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { test } from 'vitest';
import { generateVapidKeys } from './generate-vapid-keys.mjs';

const script = fileURLToPath(new URL('./generate-vapid-keys.mjs', import.meta.url));

test('87 字の公開鍵と 43 字の秘密鍵を作り、署名に使える', async () => {
  const { publicKey, privateKey } = generateVapidKeys();
  assert.equal(publicKey.length, 87);
  assert.equal(privateKey.length, 43);
  const point = Buffer.from(publicKey, 'base64url');
  assert.equal(point.length, 65);
  assert.equal(point[0], 0x04);
  const key = await crypto.subtle.importKey(
    'jwk',
    {
      kty: 'EC',
      crv: 'P-256',
      x: point.subarray(1, 33).toString('base64url'),
      y: point.subarray(33).toString('base64url'),
      d: privateKey,
    },
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['sign'],
  );
  assert.equal(key.type, 'private');
});

test('実行すると 2 行を標準出力へ出し、毎回違う鍵を作る', () => {
  const run = () => spawnSync(process.execPath, [script], { encoding: 'utf8' });
  const a = run();
  const b = run();
  assert.equal(a.status, 0);
  const lines = a.stdout.trim().split('\n');
  assert.equal(lines.length, 2);
  assert.match(lines[0], /^VAPID_PUBLIC_KEY=[A-Za-z0-9_-]{87}$/);
  assert.match(lines[1], /^VAPID_PRIVATE_KEY=[A-Za-z0-9_-]{43}$/);
  assert.notEqual(a.stdout, b.stdout);
});
