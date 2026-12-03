import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Page } from '@playwright/test';
import { userRow } from './db';
import { harness } from './harness';
import { fileKeysOf, makeWebp } from './posts';
import { putObject } from './storage';

const THUMBHASH = 'YJqGPQw7sFlslqhFafSE+Q6oJ1h2iHB2Rw==';

/** The e2e video materials (`e2e/fixtures/reel-<n>s.mp4`): VP9 in MP4, 360 x 640. */
export const reelFixture = (seconds: 3 | 60 | 61): string =>
  join(process.cwd(), 'e2e/fixtures', `reel-${seconds}s.mp4`);

/** The reels a test made; the spec removes them afterwards (the feed is the same for every user). */
export const madeReels: string[] = [];

/** Deletes the rows of every reel this worker made (the stored files go with the slot). */
export function removeMadeReels(): void {
  for (const postId of madeReels.splice(0)) harness({ op: 'deletePost', postId });
}

export type InsertedReel = { id: string; storageKey: string };

/**
 * Makes a reel for `authorUsername` the way `createReel` leaves it: a post with one video row, the
 * poster's four WebP files and the 3 s MP4 in storage. `minutesAgo` orders the reels (newest first).
 */
export async function insertReel(
  page: Page,
  options: {
    authorUsername: string;
    minutesAgo: number;
    caption?: string;
    altText?: string;
  },
): Promise<InsertedReel> {
  const author = userRow(options.authorUsername);
  if (!author) throw new Error(`利用者がいません: ${options.authorUsername}`);
  const id = crypto.randomUUID();
  const storageKey = `media/${author.id as string}/${crypto.randomUUID()}`;
  harness({
    op: 'insertPost',
    id,
    authorId: author.id as string,
    caption: options.caption ?? '',
    createdAt: Date.now() - options.minutesAgo * 60_000,
    media: [
      {
        id: crypto.randomUUID(),
        position: 0,
        storageKey,
        width: 360,
        height: 640,
        altText: options.altText ?? '',
        thumbhash: THUMBHASH,
        type: 'video',
        durationMs: 3000,
      },
    ],
  });
  madeReels.push(id);
  const poster = await makeWebp(page, 90, 160, 200);
  for (const key of fileKeysOf(storageKey)) await putObject(key, poster);
  await putObject(
    `${storageKey}/orig.mp4`,
    new Uint8Array(readFileSync(reelFixture(3))),
    'video/mp4',
  );
  return { id, storageKey };
}
