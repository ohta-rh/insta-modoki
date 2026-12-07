import { newId } from '../../src/shared/db/id';
import { users } from '../../src/shared/db/schema';
import type { Db } from '../../src/shared/db/client';

let counter = 0;

export type TestUser = { id: string; username: string; email: string; displayName: string };

/** Inserts a user row directly (no password). Unique username and email unless overridden. */
export async function createUser(db: Db, overrides: Partial<TestUser> = {}): Promise<TestUser> {
  counter += 1;
  const n = `${Date.now().toString(36)}${counter}`;
  const user: TestUser = {
    id: newId(),
    username: `user_${n}`,
    email: `user_${n}@example.com`,
    displayName: `User ${n}`,
    ...overrides,
  };
  const now = new Date();
  await db.insert(users).values({ ...user, createdAt: now, updatedAt: now });
  return user;
}

const CHUNK = 50;

/** Inserts `count` user rows in batches of 50 statements (one round trip per batch). Same row shape as `createUser`. */
export async function createUsers(
  db: Db,
  count: number,
  overrides: Partial<typeof users.$inferInsert> = {},
): Promise<TestUser[]> {
  const now = new Date();
  const made = Array.from({ length: count }, () => {
    counter += 1;
    const n = `${Date.now().toString(36)}${counter}`;
    const user: TestUser = {
      id: newId(),
      username: `user_${n}`,
      email: `user_${n}@example.com`,
      displayName: `User ${n}`,
    };
    return user;
  });
  // D1 allows 100 bound variables per statement, so one insert per row, 50 statements per batch.
  for (let i = 0; i < made.length; i += CHUNK) {
    const statements = made
      .slice(i, i + CHUNK)
      .map((u) => db.insert(users).values({ ...u, createdAt: now, updatedAt: now, ...overrides }));
    await db.batch(statements as [(typeof statements)[number], ...typeof statements]);
  }
  return made;
}
