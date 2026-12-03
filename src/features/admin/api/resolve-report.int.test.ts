import { eq } from 'drizzle-orm';
import { beforeAll, describe, expect, it } from 'vitest';
import { useTestDb } from '../../../../tests/helpers/db';
import { createAdmin } from '../../../../tests/helpers/invites';
import { createPost, fileKeysOf } from '../../../../tests/helpers/posts';
import { createReport } from '../../../../tests/helpers/reports';
import { sessionHeadersFor, testAuthEnv } from '../../../../tests/helpers/session';
import { headObject, loadStorageEnv, putObjects } from '../../../../tests/helpers/storage';
import { createUser } from '../../../../tests/helpers/users';
import { adminActions, posts, reports } from '../../../shared/db/schema';
import type { StorageEnv } from '../../../shared/storage';
import { resolveReport } from './resolve-report';

const t = useTestDb();

let storage: StorageEnv;
beforeAll(async () => {
  storage = await loadStorageEnv();
});

async function setup() {
  const env = { ...testAuthEnv(t.d1), ...storage };
  const admin = await createAdmin(t.db);
  const headers = await sessionHeadersFor(t.db, env, admin);
  const author = await createUser(t.db);
  const r1 = await createUser(t.db);
  const r2 = await createUser(t.db);
  const post = await createPost(t.db, author.id, { mediaCount: 2 });
  const keys = post.media.flatMap((m) => fileKeysOf(m.storageKey));
  await putObjects(storage, keys);
  const first = await createReport(t.db, r1.id, post.id);
  const second = await createReport(t.db, r2.id, post.id);
  return { env, admin, headers, author, post, keys, first, second, r1 };
}

describe('resolveReport', () => {
  it('remove のとき、投稿と画像のファイルが消え、admin_actions に 2 行が残る', async () => {
    const { env, admin, headers, post, keys, first } = await setup();
    const now = 1_700_000_000_000;

    expect(
      await resolveReport({ reportId: first.id, action: 'remove' }, { env, headers, now }),
    ).toEqual({ resolved: true });

    expect(await t.db.select().from(posts)).toHaveLength(0);
    // The other report of the same post goes with it (CASCADE).
    expect(await t.db.select().from(reports)).toHaveLength(0);
    for (const key of keys) expect(await headObject(storage, key), key).toBeNull();
    const actions = await t.db.select().from(adminActions);
    expect(actions.map((a) => [a.action, a.targetId, a.adminId]).sort()).toEqual(
      [
        ['delete_post', post.id, admin.id],
        ['resolve_report', first.id, admin.id],
      ].sort(),
    );
  });

  it('dismiss のとき、通報だけが閉じ、投稿は残る', async () => {
    const { env, admin, headers, post, first, second } = await setup();
    const now = 1_700_000_000_000;

    expect(
      await resolveReport({ reportId: first.id, action: 'dismiss' }, { env, headers, now }),
    ).toEqual({ resolved: true });

    expect(await t.db.select().from(posts)).toHaveLength(1);
    const [closed] = await t.db.select().from(reports).where(eq(reports.id, first.id));
    expect(closed).toMatchObject({ status: 'dismissed' });
    expect(closed!.resolvedAt?.getTime()).toBe(now);
    const [other] = await t.db.select().from(reports).where(eq(reports.id, second.id));
    expect(other).toMatchObject({ status: 'open', resolvedAt: null });
    const actions = await t.db.select().from(adminActions);
    expect(actions).toHaveLength(1);
    expect(actions[0]).toMatchObject({
      action: 'resolve_report',
      targetId: first.id,
      adminId: admin.id,
    });
    expect(post.id).toBeTruthy();
  });

  it('閉じた通報をもう一度解決すると NOT_FOUND を返す', async () => {
    const { env, headers, first, second } = await setup();
    const now = 1_700_000_000_000;
    await resolveReport({ reportId: first.id, action: 'dismiss' }, { env, headers, now });
    expect(await t.db.select().from(adminActions)).toHaveLength(1);

    // The same call again (even in the same millisecond), and the other action.
    for (const action of ['dismiss', 'remove'] as const) {
      const err = await resolveReport({ reportId: first.id, action }, { env, headers, now }).catch(
        (e) => e,
      );
      expect(err, action).toMatchObject({ code: 'NOT_FOUND' });
    }
    expect(await t.db.select().from(adminActions)).toHaveLength(1);
    expect(await t.db.select().from(posts)).toHaveLength(1);

    // A report that went with its post's removal is closed too.
    await resolveReport({ reportId: second.id, action: 'remove' }, { env, headers, now });
    expect(await t.db.select().from(adminActions)).toHaveLength(3);
    const again = await resolveReport(
      { reportId: second.id, action: 'dismiss' },
      { env, headers },
    ).catch((e) => e);
    expect(again).toMatchObject({ code: 'NOT_FOUND' });
    expect(await t.db.select().from(adminActions)).toHaveLength(3);
  });

  it('存在しない通報と許可外の action', async () => {
    const { env, headers, first } = await setup();
    for (const reportId of [crypto.randomUUID(), 'abc', '', 42, undefined]) {
      const err = await resolveReport({ reportId, action: 'dismiss' }, { env, headers }).catch(
        (e) => e,
      );
      expect(err, String(reportId)).toMatchObject({ code: 'NOT_FOUND' });
    }
    for (const action of ['delete', '', undefined, null]) {
      const err = await resolveReport({ reportId: first.id, action }, { env, headers }).catch(
        (e) => e,
      );
      expect(err, String(action)).toMatchObject({ code: 'VALIDATION' });
    }
    expect(await t.db.select().from(adminActions)).toHaveLength(0);
  });
});
