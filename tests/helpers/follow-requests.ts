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
