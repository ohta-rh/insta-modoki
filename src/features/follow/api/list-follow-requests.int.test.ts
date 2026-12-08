import { beforeAll, describe, expect, it } from 'vitest';
import { createBlock } from '../../../../tests/helpers/blocks';
import { createFollowRequest } from '../../../../tests/helpers/follow-requests';
import { useTestDb } from '../../../../tests/helpers/db';
import { sessionHeadersFor, testAuthEnv } from '../../../../tests/helpers/session';
import { loadStorageEnv } from '../../../../tests/helpers/storage';
import { createUser } from '../../../../tests/helpers/users';
import type { StorageEnv } from '../../../shared/storage';
import { listFollowRequests } from './list-follow-requests';

const t = useTestDb();
let storage: StorageEnv;
beforeAll(async () => {
  storage = await loadStorageEnv();
});

describe('listFollowRequests', () => {
  it('21 件のとき 20 件と nextCursor を返す', async () => {
    const env = { ...testAuthEnv(t.d1), ...storage };
    const a = await createUser(t.db);
    const requesters = [];
    for (let i = 0; i < 21; i += 1) {
      const u = await createUser(t.db);
      requesters.push(u);
      await createFollowRequest(t.db, u.id, a.id, new Date(Date.UTC(2026, 0, 1, 0, 0, i)));
    }
    const headers = await sessionHeadersFor(t.db, env, a);
    const first = await listFollowRequests({}, { env, headers });
    expect(first.items).toHaveLength(20);
    expect(first.nextCursor).not.toBeNull();
    // Newest request first.
    expect(first.items[0]!.username).toBe(requesters[20]!.username);
    const second = await listFollowRequests({ cursor: first.nextCursor }, { env, headers });
    expect(second.items.map((i) => i.username)).toEqual([requesters[0]!.username]);
    expect(second.nextCursor).toBeNull();
  });

  it('壊れたカーソルのとき VALIDATION を返す', async () => {
    const env = { ...testAuthEnv(t.d1), ...storage };
    const a = await createUser(t.db);
    const headers = await sessionHeadersFor(t.db, env, a);
    for (const cursor of ['!!!', 7, 'bm90LWEtY3Vyc29y']) {
      const err = await listFollowRequests({ cursor }, { env, headers }).catch((e) => e);
      expect(err, String(cursor)).toMatchObject({ code: 'VALIDATION' });
    }
  });

  it('自分宛てだけを返し、ブロックの相手のものは出ない。ログインしていないとき UNAUTHENTICATED', async () => {
    const env = { ...testAuthEnv(t.d1), ...storage };
    const a = await createUser(t.db);
    const other = await createUser(t.db);
    const b = await createUser(t.db);
    const blocked = await createUser(t.db);
    await createFollowRequest(t.db, b.id, a.id);
    await createFollowRequest(t.db, blocked.id, a.id);
    await createFollowRequest(t.db, b.id, other.id);
    await createBlock(t.db, a.id, blocked.id);
    const headers = await sessionHeadersFor(t.db, env, a);
    const page = await listFollowRequests({}, { env, headers });
    expect(page.items.map((i) => i.username)).toEqual([b.username]);
    expect(page.items[0]).toEqual({
      username: b.username,
      displayName: b.displayName,
      avatarUrl: null,
    });
    const err = await listFollowRequests({}, { env, headers: new Headers() }).catch((e) => e);
    expect(err).toMatchObject({ code: 'UNAUTHENTICATED' });
  });
});
