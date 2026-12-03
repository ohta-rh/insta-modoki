import { beforeAll, describe, expect, it } from 'vitest';
import { useTestDb } from '../../../../tests/helpers/db';
import { createPost } from '../../../../tests/helpers/posts';
import { sessionHeadersFor, testAuthEnv } from '../../../../tests/helpers/session';
import { loadStorageEnv } from '../../../../tests/helpers/storage';
import { createUser } from '../../../../tests/helpers/users';
import { AppError } from '../../../shared/errors';
import type { StorageEnv } from '../../../shared/storage';
import { listReels } from './list-reels';

const t = useTestDb();
let storage: StorageEnv;
beforeAll(async () => {
  storage = await loadStorageEnv();
});

const T = Date.UTC(2026, 11, 1, 12);
const MIN = 60_000;

async function setup() {
  const env = { ...testAuthEnv(t.d1), ...storage };
  const viewer = await createUser(t.db);
  const headers = await sessionHeadersFor(t.db, env, viewer);
  const author = await createUser(t.db, { displayName: 'リール太郎' });
  return { env, viewer, headers, author };
}

const reelAt = (authorId: string, minutesAgo: number, caption = '') =>
  createPost(t.db, authorId, { videoMs: 3000, createdAt: new Date(T - minutesAgo * MIN), caption });
const ids = (page: { items: { id: string }[] }) => page.items.map((i) => i.id);

async function rejection(run: () => Promise<unknown>): Promise<AppError> {
  try {
    await run();
  } catch (e) {
    if (e instanceof AppError) return e;
    throw e;
  }
  throw new Error('AppError にならなかった');
}

describe('listReels', () => {
  it('動画の投稿だけを新しい順に 5 件ずつ返す', async () => {
    const s = await setup();
    const photo = await createPost(t.db, s.author.id, { createdAt: new Date(T - MIN) });
    const reels = [];
    for (let i = 0; i < 7; i += 1) reels.push(await reelAt(s.author.id, i + 2, `caption ${i}`));
    // The same time as the 3rd newest: ties break on the id, newest id first.
    const twin = await reelAt(s.author.id, 4, 'twin');

    const first = await listReels({}, { env: s.env, headers: s.headers });
    expect(first.items).toHaveLength(5);
    expect(ids(first)).not.toContain(photo.id);
    expect(first.nextCursor).not.toBeNull();
    const [hi, lo] = [reels[2]!.id, twin.id].sort().reverse() as [string, string];
    expect(ids(first)).toEqual([reels[0]!.id, reels[1]!.id, hi, lo, reels[3]!.id]);

    const second = await listReels(
      { cursor: first.nextCursor },
      { env: s.env, headers: s.headers },
    );
    expect(ids(second)).toEqual([reels[4]!.id, reels[5]!.id, reels[6]!.id]);
    expect(second.nextCursor).toBeNull();

    const [item] = first.items;
    expect(item).toMatchObject({
      id: reels[0]!.id,
      caption: 'caption 0',
      createdAt: new Date(T - 2 * MIN).toISOString(),
      author: { username: s.author.username, displayName: 'リール太郎', avatarUrl: null },
      video: { durationMs: 3000, width: 1200, height: 800 },
    });
    const storageKey = reels[0]!.media[0]!.storageKey;
    expect(item!.video.src).toBe(
      `${storage.S3_PUBLIC_BASE_URL!.replace(/\/+$/, '')}/${storageKey}/orig.mp4`,
    );
    expect(item!.video.poster.srcset.w640).toContain(`${storageKey}/w640.webp`);
    expect(item!.video.poster.type).toBe('image');
    // No storage key is handed to the screen.
    expect(JSON.stringify(item)).not.toContain(`"storageKey"`);
  });

  it('ちょうど 5 件のとき nextCursor は null', async () => {
    const s = await setup();
    for (let i = 0; i < 5; i += 1) await reelAt(s.author.id, i);
    const page = await listReels({}, { env: s.env, headers: s.headers });
    expect(page.items).toHaveLength(5);
    expect(page.nextCursor).toBeNull();
  });

  it('壊れたカーソルのとき VALIDATION を返す', async () => {
    const s = await setup();
    for (const cursor of ['%%%', 5, {}, Buffer.from('nope').toString('base64url')]) {
      const err = await rejection(() => listReels({ cursor }, { env: s.env, headers: s.headers }));
      expect(err.code, String(cursor)).toBe('VALIDATION');
    }
  });

  it('ログインしていないとき UNAUTHENTICATED を返す', async () => {
    const s = await setup();
    const err = await rejection(() => listReels({}, { env: s.env, headers: new Headers() }));
    expect(err.code).toBe('UNAUTHENTICATED');
  });
});
