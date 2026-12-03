import { beforeAll, describe, expect, it } from 'vitest';
import { useTestDb } from '../../../../tests/helpers/db';
import { createPost, fileKeysOf } from '../../../../tests/helpers/posts';
import { sessionHeadersFor, testAuthEnv } from '../../../../tests/helpers/session';
import {
  headObject,
  loadStorageEnv,
  putObject,
  putObjects,
} from '../../../../tests/helpers/storage';
import { createUser } from '../../../../tests/helpers/users';
import { media, posts } from '../../../shared/db/schema';
import type { StorageEnv } from '../../../shared/storage';
import { deletePost } from './delete-post';
import { photoFileKeys } from './remove-post';

const t = useTestDb();
let storage: StorageEnv;
beforeAll(async () => {
  storage = await loadStorageEnv();
});

describe('removePost', () => {
  it('動画の投稿を消すと、orig.mp4 とポスターのファイルも消える', async () => {
    const env = { ...testAuthEnv(t.d1), ...storage };
    const owner = await createUser(t.db);
    const reel = await createPost(t.db, owner.id, { videoMs: 3000 });
    const key = reel.media[0]!.storageKey;
    const posterKeys = fileKeysOf(key);
    await putObjects(storage, posterKeys);
    await putObject(storage, `${key}/orig.mp4`, new Uint8Array(5), 'video/mp4');
    // A photo post of the same user is left alone.
    const photo = await createPost(t.db, owner.id);
    const photoKeys = fileKeysOf(photo.media[0]!.storageKey);
    await putObjects(storage, photoKeys);
    expect(await headObject(storage, `${key}/orig.mp4`)).not.toBeNull();

    const headers = await sessionHeadersFor(t.db, env, owner);
    await deletePost({ postId: reel.id }, { env, headers });

    expect((await t.db.select().from(posts)).map((p) => p.id)).toEqual([photo.id]);
    expect(await t.db.select().from(media)).toHaveLength(1);
    for (const k of [...posterKeys, `${key}/orig.mp4`]) {
      expect(await headObject(storage, k), k).toBeNull();
    }
    for (const k of photoKeys) expect(await headObject(storage, k), k).not.toBeNull();
  });

  it('photoFileKeys は写真の 4 つの WebP だけを返す', () => {
    expect(photoFileKeys('media/u/x')).toEqual([
      'media/u/x/orig.webp',
      'media/u/x/w320.webp',
      'media/u/x/w640.webp',
      'media/u/x/w1080.webp',
    ]);
  });
});
