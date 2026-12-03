import { describe, expect, it } from 'vitest';
import { encryptPayload, vapidAuthorization } from './webpush';

const b64u = {
  decode(s: string): Uint8Array {
    const clean = s.replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/');
    return Uint8Array.from(atob(clean + '='.repeat((4 - (clean.length % 4)) % 4)), (c) =>
      c.charCodeAt(0),
    );
  },
  encode(bytes: Uint8Array): string {
    return btoa(String.fromCharCode(...bytes))
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');
  },
};

// RFC 8291 Appendix A (and the Section 5 body built from it).
const A = {
  plaintext: 'V2hlbiBJIGdyb3cgdXAsIEkgd2FudCB0byBiZSBhIHdhdGVybWVsb24',
  asPublic:
    'BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8',
  asPrivate: 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw',
  uaPublic:
    'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4',
  salt: 'DGv6ra1nlYgDCS1FRnbzlw',
  auth: 'BTBZMqHH6r4Tts7J_aSIgg',
  body:
    'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27ml' +
    'mlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPT' +
    'pK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN',
};

describe('encryptPayload', () => {
  it('RFC 8291 の付録 A の例と同じ暗号文を作る', async () => {
    const out = await encryptPayload(
      b64u.decode(A.plaintext),
      { p256dh: A.uaPublic, auth: A.auth },
      {
        salt: b64u.decode(A.salt),
        senderKeys: { publicKey: A.asPublic, privateKey: A.asPrivate },
      },
    );
    expect(Array.from(out)).toEqual(Array.from(b64u.decode(A.body)));
  });

  it('鍵を渡さないとき、毎回違う salt と送信者の鍵で作り、長さは平文 + 103 バイト', async () => {
    const sub = { p256dh: A.uaPublic, auth: A.auth };
    const a = await encryptPayload(new Uint8Array([1, 2, 3]), sub);
    const b = await encryptPayload(new Uint8Array([1, 2, 3]), sub);
    expect(a).toHaveLength(86 + 3 + 1 + 16);
    expect(Array.from(a)).not.toEqual(Array.from(b));
    expect(a[16]).toBe(0);
    expect(a[17]).toBe(0);
    expect(a[18]).toBe(0x10);
    expect(a[19]).toBe(0);
    expect(a[20]).toBe(65);
  });

  it('平文は 3,993 バイトまで。超えたら例外', async () => {
    const sub = { p256dh: A.uaPublic, auth: A.auth };
    await expect(encryptPayload(new Uint8Array(3993), sub)).resolves.toBeInstanceOf(Uint8Array);
    await expect(encryptPayload(new Uint8Array(3994), sub)).rejects.toThrow();
  });
});

describe('vapidAuthorization', () => {
  it('VAPID の JWT の aud と exp が正しく、公開鍵で検証できる', async () => {
    const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, [
      'sign',
      'verify',
    ]);
    const jwk = await crypto.subtle.exportKey('jwk', pair.privateKey);
    const raw = new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey));
    const keys = {
      publicKey: b64u.encode(raw),
      privateKey: jwk.d as string,
      subject: 'mailto:dev@localhost.invalid',
    };
    const now = Date.UTC(2026, 11, 3, 0, 0, 0);
    const header = await vapidAuthorization('https://fcm.googleapis.com/fcm/send/abc', keys, now);
    const m = /^vapid t=([^.]+)\.([^.]+)\.([^,]+), k=(.+)$/.exec(header);
    expect(m).not.toBeNull();
    const [, h, p, s, k] = m as RegExpExecArray;
    expect(k).toBe(keys.publicKey);
    const dec = (x: string) => JSON.parse(new TextDecoder().decode(b64u.decode(x)));
    expect(dec(h)).toEqual({ typ: 'JWT', alg: 'ES256' });
    expect(dec(p)).toEqual({
      aud: 'https://fcm.googleapis.com',
      exp: Math.floor(now / 1000) + 43200,
      sub: 'mailto:dev@localhost.invalid',
    });
    const sig = b64u.decode(s);
    expect(sig).toHaveLength(64);
    const ok = await crypto.subtle.verify(
      { name: 'ECDSA', hash: 'SHA-256' },
      pair.publicKey,
      sig as BufferSource,
      new TextEncoder().encode(`${h}.${p}`),
    );
    expect(ok).toBe(true);
  });
});
