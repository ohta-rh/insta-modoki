import { eq } from 'drizzle-orm';
import { beforeAll, describe, expect, it } from 'vitest';
import { useTestDb } from '../../../../tests/helpers/db';
import { createAdmin } from '../../../../tests/helpers/invites';
import { createPost } from '../../../../tests/helpers/posts';
import { createReport } from '../../../../tests/helpers/reports';
import { sessionHeadersFor, testAuthEnv } from '../../../../tests/helpers/session';
import { loadStorageEnv } from '../../../../tests/helpers/storage';
import { createUser } from '../../../../tests/helpers/users';
import { adminActions, posts, reports, users } from '../../../shared/db/schema';
import type { StorageEnv } from '../../../shared/storage';
import { listReports } from './list-reports';
import { resolveReport } from './resolve-report';

const t = useTestDb();

let storage: StorageEnv;
beforeAll(async () => {
  storage = await loadStorageEnv();
});

const outcome = (run: () => Promise<unknown>) =>
  run().then(
    () => 'ok',
    (e: { code?: string }) => `${e.code}`,
  );

async function setup() {
  const env = { ...testAuthEnv(t.d1), ...storage };
  const author = await createUser(t.db);
  const post = await createPost(t.db, author.id);
  const report = await createReport(t.db, (await createUser(t.db)).id, post.id);
  return { env, post, report };
}

const calls = (env: Awaited<ReturnType<typeof setup>>['env'], headers: Headers, reportId: string) =>
  [
    () => listReports({}, { env, headers }),
    () => resolveReport({ reportId, action: 'remove' }, { env, headers }),
    () => resolveReport({ reportId, action: 'dismiss' }, { env, headers }),
  ] as const;

const untouched = async (reportId: string) => {
  expect(await t.db.select().from(posts)).toHaveLength(1);
  const [row] = await t.db.select().from(reports).where(eq(reports.id, reportId));
  expect(row).toMatchObject({ status: 'open', resolvedAt: null });
  expect(await t.db.select().from(adminActions)).toHaveLength(0);
};

describe('通報の管理の権限', () => {
  it('管理者でない利用者は一覧も対応もできない', async () => {
    const { env, report } = await setup();
    const member = await createUser(t.db);
    const memberHeaders = await sessionHeadersFor(t.db, env, member);
    for (const call of calls(env, memberHeaders, report.id)) {
      expect(await outcome(call)).toBe('FORBIDDEN');
    }
    for (const call of calls(env, new Headers(), report.id)) {
      expect(await outcome(call)).toBe('UNAUTHENTICATED');
    }
    await untouched(report.id);
  });

  it('role を降格した直後の呼び出しが拒まれる', async () => {
    const { env, report } = await setup();
    const admin = await createAdmin(t.db);
    const headers = await sessionHeadersFor(t.db, env, admin);
    expect(await outcome(() => listReports({}, { env, headers }))).toBe('ok');

    await t.db.update(users).set({ role: 'user' }).where(eq(users.id, admin.id));

    for (const call of calls(env, headers, report.id)) {
      expect(await outcome(call)).toBe('FORBIDDEN');
    }
    await untouched(report.id);
  });
});
