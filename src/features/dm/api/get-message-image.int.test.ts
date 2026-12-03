import { beforeAll, describe, expect, it } from 'vitest';
import { useTestDb } from '../../../../tests/helpers/db';
import { sessionHeadersFor } from '../../../../tests/helpers/session';
import { putPrivatePhoto, putPhoto } from '../../../../tests/helpers/storage';
import { createUser } from '../../../../tests/helpers/users';
import { getMessageImage } from './get-message-image';
import {
  createConversation,
  dmStorageEnv,
  insertImageMessage,
  insertMessage,
  photoKey,
} from './test-support';

const t = useTestDb();
type Env = Awaited<ReturnType<typeof dmStorageEnv>>;
let base: Env;
beforeAll(async () => {
  base = await dmStorageEnv(null);
});
const envOf = (): Env => ({ ...base, DB: t.d1 as Env['DB'] });

async function setup() {
  const env = envOf();
  const a = await createUser(t.db);
  const b = await createUser(t.db);
  const c = await createUser(t.db);
  const conversationId = await createConversation(t.db, a, b);
  const key = photoKey(a.id);
  await putPrivatePhoto(env, key);
  const messageId = await insertImageMessage(t.db, conversationId, a.id, key, new Date(1_000));
  const as = async (u: { id: string }) => ({
    env,
    headers: await sessionHeadersFor(t.db, env, u),
  });
  return { env, a, b, c, conversationId, key, messageId, as };
}

describe('getMessageImage', () => {
  it('参加者には画像を返し、参加者でない利用者には 404 を返す', async () => {
    const s = await setup();
    for (const user of [s.a, s.b]) {
      const res = await getMessageImage({ messageId: s.messageId, size: 'w640' }, await s.as(user));
      expect(res.status).toBe(200);
      expect(res.headers.get('content-type')).toBe('image/webp');
      expect(res.headers.get('cache-control')).toBe('private, no-store');
      expect([...new Uint8Array(await res.arrayBuffer())]).toEqual([82, 73, 70, 70]);
    }
    const res = await getMessageImage({ messageId: s.messageId, size: 'w640' }, await s.as(s.c));
    expect(res.status).toBe(404);
    expect(await res.text()).not.toContain('RIFF');
  });

  it('写真でないメッセージと許可外の大きさは 404', async () => {
    const s = await setup();
    const text = await insertMessage(t.db, s.conversationId, s.a.id, 'hi', new Date(2_000));
    const deps = await s.as(s.a);
    for (const [messageId, size] of [
      [text, 'w640'],
      [s.messageId, 'orig'],
      [s.messageId, 'w999'],
      [s.messageId, '../w640'],
      ['not-a-uuid', 'w640'],
      [crypto.randomUUID(), 'w640'],
    ] as const) {
      const res = await getMessageImage({ messageId, size }, deps);
      expect(res.status, `${messageId} ${size}`).toBe(404);
    }
    for (const size of ['w320', 'w640', 'w1080']) {
      expect((await getMessageImage({ messageId: s.messageId, size }, deps)).status).toBe(200);
    }
  });

  it('ログインしていないとき 401 を返す', async () => {
    const s = await setup();
    const res = await getMessageImage(
      { messageId: s.messageId, size: 'w640' },
      { env: s.env, headers: new Headers() },
    );
    expect(res.status).toBe(401);
  });

  it('署名なしでは、公開の配信からも S3 API からも DM の写真を読めない', async () => {
    const s = await setup();
    const env = s.env;
    // A public-bucket photo is readable anonymously, which proves the probe itself works.
    const publicKey = `media/anon-probe/${crypto.randomUUID()}`;
    await putPhoto(env, publicKey);
    const origin = env.S3_PUBLIC_BASE_URL!.replace(/\/$/, '');
    const probe = await fetch(`${origin}/${publicKey}/w320.webp`);
    expect(probe.status).toBe(200);

    const file = `${s.key}/w640.webp`;
    const viaWeb = await fetch(`${origin}/${file}`);
    expect(viaWeb.ok).toBe(false);
    expect(await viaWeb.text()).not.toContain('RIFF');
    const viaApi = await fetch(
      `${env.S3_ENDPOINT.replace(/\/$/, '')}/${env.S3_PRIVATE_BUCKET}/${file}`,
    );
    expect(viaApi.ok).toBe(false);
    expect(await viaApi.text()).not.toContain('RIFF');
  });
});
