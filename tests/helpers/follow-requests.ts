import { followRequests } from '../../src/features/follow/db/schema';
import type { Db } from '../../src/shared/db/client';

/** Inserts a pending follow request directly: `requesterId` asked to follow `targetId`. */
export async function createFollowRequest(
  db: Db,
  requesterId: string,
  targetId: string,
  createdAt: Date = new Date(),
): Promise<void> {
  await db.insert(followRequests).values({ requesterId, targetId, createdAt });
}

const CHUNK = 50;

/** Inserts pending follow requests from `requesterId` to every id in `targetIds`, 50 statements per batch. */
export async function createFollowRequests(
  db: Db,
  requesterId: string,
  targetIds: string[],
  createdAt: Date = new Date(),
): Promise<void> {
  for (let i = 0; i < targetIds.length; i += CHUNK) {
    const statements = targetIds
      .slice(i, i + CHUNK)
      .map((targetId) => db.insert(followRequests).values({ requesterId, targetId, createdAt }));
    await db.batch(statements as [(typeof statements)[number], ...typeof statements]);
  }
}
