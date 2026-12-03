import { beforeAll, describe, expect, it } from 'vitest';
import { loadStorageEnv, putPrivateObject } from '../../../tests/helpers/storage';
import { getPrivateStorageClient, type StorageEnv } from './client';
import { getObject } from './get-object';

let env: StorageEnv;
beforeAll(async () => {
  env = await loadStorageEnv();
});

describe('getObject', () => {
  it('署名つきの GET で本文を返し、無いキーは null、認証の失敗は投げる', async () => {
    const key = `dm/get-object-test/${crypto.randomUUID()}/w320.webp`;
    await putPrivateObject(env, key, new Uint8Array([1, 2, 3]));
    const client = getPrivateStorageClient(env);
    const res = await getObject(client, key);
    expect([...new Uint8Array(await res!.arrayBuffer())]).toEqual([1, 2, 3]);
    expect(
      await getObject(client, `dm/get-object-test/${crypto.randomUUID()}/none.webp`),
    ).toBeNull();
    const bad = getPrivateStorageClient({ ...env, S3_SECRET_KEY: 'wrong-secret' });
    await expect(getObject(bad, key)).rejects.toThrow('オブジェクトを読めませんでした');
  });

  it('S3_PRIVATE_BUCKET が無いとき設定が無いと投げる', () => {
    expect(() => getPrivateStorageClient({ ...env, S3_PRIVATE_BUCKET: undefined })).toThrow(
      'ストレージの設定がありません: S3_PRIVATE_BUCKET',
    );
  });
});
