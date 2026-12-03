import { beforeAll, describe, expect, it } from 'vitest';
import { useTestDb } from '../../../../tests/helpers/db';
import { createAdmin } from '../../../../tests/helpers/invites';
import { createPost } from '../../../../tests/helpers/posts';
import { createReport } from '../../../../tests/helpers/reports';
import { sessionHeadersFor, testAuthEnv } from '../../../../tests/helpers/session';
import { loadStorageEnv } from '../../../../tests/helpers/storage';
import { createUser } from '../../../../tests/helpers/users';
import type { StorageEnv } from '../../../shared/storage';
import { listReports } from './list-reports';

const t = useTestDb();

let storage: StorageEnv;
beforeAll(async () => {
  storage = await loadStorageEnv();
});

async function setup() {
  const env = { ...testAuthEnv(t.d1), ...storage };
  const admin = await createAdmin(t.db);
  const headers = await sessionHeadersFor(t.db, env, admin);
  const author = await createUser(t.db, { username: 'author_lr' });
  const reporter = await createUser(t.db, { username: 'reporter_lr', displayName: '通報者' });
  return { env, headers, author, reporter };
}

describe('listReports', () => {
  it('未対応の通報だけを新しい順に、表紙・投稿者・理由・通報者つきで返す', async () => {
    const { env, headers, author, reporter } = await setup();
    const a = await createPost(t.db, author.id, { mediaCount: 2 });
    const b = await createPost(t.db, author.id);
    const old = await createReport(t.db, reporter.id, a.id, {
      reason: 'spam',
      createdAt: new Date('2026-12-01T00:00:00Z'),
    });
    const fresh = await createReport(t.db, reporter.id, b.id, {
      reason: 'copyright',
      createdAt: new Date('2026-12-02T00:00:00Z'),
    });
    const closed = await createPost(t.db, author.id);
    await createReport(t.db, reporter.id, closed.id, { status: 'dismissed' });

    const page = await listReports({}, { env, headers });

    expect(page.nextCursor).toBeNull();
    expect(page.items.map((r) => r.id)).toEqual([fresh.id, old.id]);
    expect(page.items[1]).toMatchObject({
      id: old.id,
      reason: 'spam',
      authorUsername: 'author_lr',
      reporter: { username: 'reporter_lr', displayName: '通報者' },
      post: { id: a.id, mediaCount: 2, cover: { type: 'image', width: 1200 } },
    });
    expect(page.items[1]!.post.cover.srcset.w320).toContain(a.media[0]!.storageKey);
    expect(page.items[1]!.createdAt.toISOString()).toBe('2026-12-01T00:00:00.000Z');
  });

  it('21 件のとき 20 件と nextCursor を返す', async () => {
    const { env, headers, author, reporter } = await setup();
    const base = Date.UTC(2026, 11, 1);
    for (let i = 0; i < 21; i++) {
      const post = await createPost(t.db, author.id);
      await createReport(t.db, reporter.id, post.id, { createdAt: new Date(base + i * 1000) });
    }
    const first = await listReports({}, { env, headers });
    expect(first.items).toHaveLength(20);
    expect(first.nextCursor).not.toBeNull();
    const second = await listReports({ cursor: first.nextCursor! }, { env, headers });
    expect(second.items).toHaveLength(1);
    expect(second.nextCursor).toBeNull();
    const ids = [...first.items, ...second.items].map((r) => r.id);
    expect(new Set(ids).size).toBe(21);
  }, 60_000);

  it('壊れたカーソルのとき VALIDATION を返す', async () => {
    const { env, headers } = await setup();
    for (const cursor of ['!!', 'abc', 42]) {
      const err = await listReports({ cursor }, { env, headers }).catch((e) => e);
      expect(err, String(cursor)).toMatchObject({ code: 'VALIDATION' });
    }
  });
});
