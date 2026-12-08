import { eq } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import { useTestDb } from '../../../tests/helpers/db';
import { createUser } from '../../../tests/helpers/users';
import { blocks, follows, users } from './schema';
import {
  canViewContent,
  canViewProfile,
  contentVisibleCondition,
  contentVisibleSql,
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
  const rows = await t.db.select({ id: users.id }).from(users).where(cond(viewerId, users.id));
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

describe('非公開アカウントの可視性の条件', () => {
  it('非公開の利用者の内容は、本人と承認したフォロワーだけに見え、名前と数は誰にでも見える', async () => {
    const owner = await createUser(t.db);
    const approved = await createUser(t.db);
    const stranger = await createUser(t.db);
    const open = await createUser(t.db);
    await t.db.update(users).set({ isPrivate: true }).where(eq(users.id, owner.id));
    await t.db
      .insert(follows)
      .values({ followerId: approved.id, followeeId: owner.id, createdAt: new Date() });
    // Someone the owner follows does not get to see the owner.
    await t.db
      .insert(follows)
      .values({ followerId: owner.id, followeeId: stranger.id, createdAt: new Date() });
    const all = [owner.id, approved.id, stranger.id, open.id];

    // The profile is visible to everybody.
    for (const viewer of [null, owner.id, approved.id, stranger.id]) {
      expect((await visibleIds(viewer, all, 'profile')).sort(), String(viewer)).toEqual(
        [...all].sort(),
      );
    }
    // The content of the private account is not.
    const without = (id: string) => all.filter((x) => x !== id).sort();
    expect((await visibleIds(null, all, 'content')).sort()).toEqual(without(owner.id));
    expect((await visibleIds(stranger.id, all, 'content')).sort()).toEqual(without(owner.id));
    expect((await visibleIds(approved.id, all, 'content')).sort()).toEqual([...all].sort());
    expect((await visibleIds(owner.id, all, 'content')).sort()).toEqual([...all].sort());

    expect(await canViewContent(t.db, null, owner.id)).toBe(false);
    expect(await canViewContent(t.db, stranger.id, owner.id)).toBe(false);
    expect(await canViewContent(t.db, approved.id, owner.id)).toBe(true);
    expect(await canViewContent(t.db, owner.id, owner.id)).toBe(true);
    expect(await canViewContent(t.db, null, open.id)).toBe(true);
    expect(await canViewProfile(t.db, null, owner.id)).toBe(true);

    // The hand-written form of the same condition gives the same answers.
    // (the viewer id is a UUID made here, so inlining it as a literal is safe in a test)
    const sqlRows = async (viewer: string) =>
      (
        await t.d1
          .prepare(`SELECT id FROM users u WHERE ${contentVisibleSql(`'${viewer}'`, 'u.id')}`)
          .all<{ id: string }>()
      ).results.map((r) => r.id);
    expect(await sqlRows(stranger.id)).not.toContain(owner.id);
    expect(await sqlRows(approved.id)).toContain(owner.id);

    // Losing the follow takes the content away at once.
    await t.db.delete(follows).where(eq(follows.followerId, approved.id));
    expect(await canViewContent(t.db, approved.id, owner.id)).toBe(false);
  });

  it('ブロックと非公開が重なっても、ブロックが勝つ', async () => {
    const owner = await createUser(t.db);
    const viewer = await createUser(t.db);
    await t.db.update(users).set({ isPrivate: true }).where(eq(users.id, owner.id));
    await t.db
      .insert(follows)
      .values({ followerId: viewer.id, followeeId: owner.id, createdAt: new Date() });
    await block(owner.id, viewer.id);
    expect(await canViewContent(t.db, viewer.id, owner.id)).toBe(false);
  });
});
