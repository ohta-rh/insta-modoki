import { eq } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import { useTestDb } from '../../../tests/helpers/db';
import { createUser } from '../../../tests/helpers/users';
import { blocks, users } from './schema';
import {
  canViewContent,
  canViewProfile,
  contentVisibleCondition,
  profileVisibleCondition,
} from './visibility';

const t = useTestDb();

const block = (blockerId: string, blockedId: string) =>
  t.db.insert(blocks).values({ blockerId, blockedId, createdAt: new Date() });

/** The ids the viewer can see among `ids`, through the SQL condition. */
async function visibleIds(
  viewerId: string | null,
  ids: string[],
  kind: 'profile' | 'content',
): Promise<string[]> {
  const cond = kind === 'profile' ? profileVisibleCondition : contentVisibleCondition;
  const rows = await t.db
    .select({ id: users.id })
    .from(users)
    .where(cond(viewerId, users.id));
  return rows.map((r) => r.id).filter((id) => ids.includes(id));
}

describe('可視性の条件', () => {
  it('どちら向きのブロックでも見えず、未ログインと自分自身は見える', async () => {
    const a = await createUser(t.db);
    const b = await createUser(t.db);
    const c = await createUser(t.db);
    await block(a.id, b.id);
    const all = [a.id, b.id, c.id];

    for (const kind of ['profile', 'content'] as const) {
      // Nobody signed in sees everyone.
      expect((await visibleIds(null, all, kind)).sort(), kind).toEqual([...all].sort());
      // A blocked B: A sees A and C, not B.
      expect((await visibleIds(a.id, all, kind)).sort(), kind).toEqual([a.id, c.id].sort());
      // B is blocked by A: B sees B and C, not A (the other direction).
      expect((await visibleIds(b.id, all, kind)).sort(), kind).toEqual([b.id, c.id].sort());
      // A third party sees everyone.
      expect((await visibleIds(c.id, all, kind)).sort(), kind).toEqual([...all].sort());
    }

    expect(await canViewProfile(t.db, null, b.id)).toBe(true);
    expect(await canViewProfile(t.db, a.id, a.id)).toBe(true);
    expect(await canViewProfile(t.db, a.id, b.id)).toBe(false);
    expect(await canViewProfile(t.db, b.id, a.id)).toBe(false);
    expect(await canViewProfile(t.db, c.id, a.id)).toBe(true);
    expect(await canViewContent(t.db, null, b.id)).toBe(true);
    expect(await canViewContent(t.db, a.id, a.id)).toBe(true);
    expect(await canViewContent(t.db, a.id, b.id)).toBe(false);
    expect(await canViewContent(t.db, b.id, a.id)).toBe(false);
    expect(await canViewContent(t.db, c.id, b.id)).toBe(true);

    // Blocking each other both ways is still not visible; deleting the rows restores it.
    await block(b.id, a.id);
    expect(await canViewProfile(t.db, a.id, b.id)).toBe(false);
    await t.db.delete(blocks).where(eq(blocks.blockerId, a.id));
    await t.db.delete(blocks).where(eq(blocks.blockerId, b.id));
    expect(await canViewProfile(t.db, a.id, b.id)).toBe(true);
  });
});
