import { blocks } from '../../src/shared/db/schema';
import type { Db } from '../../src/shared/db/client';

/** Inserts a block row directly: `blockerId` blocked `blockedId`. */
export async function createBlock(
  db: Db,
  blockerId: string,
  blockedId: string,
  createdAt: Date = new Date(),
): Promise<void> {
  await db.insert(blocks).values({ blockerId, blockedId, createdAt });
}
