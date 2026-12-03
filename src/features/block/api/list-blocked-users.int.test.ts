import { beforeAll, describe, expect, it } from 'vitest';
import { createBlock } from '../../../../tests/helpers/blocks';
import { useTestDb } from '../../../../tests/helpers/db';
import { sessionHeadersFor, testAuthEnv } from '../../../../tests/helpers/session';
import { loadStorageEnv } from '../../../../tests/helpers/storage';
import { createUser } from '../../../../tests/helpers/users';
import type { StorageEnv } from '../../../shared/storage';
import { listBlockedUsers } from './list-blocked-users';

const t = useTestDb();

let storage: StorageEnv;
beforeAll(async () => {
  storage = await loadStorageEnv();
});

const at = (n: number) => new Date(Date.UTC(2026, 10, 1, 0, 0, n));

describe('listBlockedUsers', () => {
  it('21 人のとき 20 人と nextCursor を返す', async () => {
    const env = { ...testAuthEnv(t.d1), ...storage };
    const me = await createUser(t.db);
    const other = await createUser(t.db);
    const names: string[] = [];
    for (let i = 0; i < 21; i += 1) {
      const u = await createUser(t.db, { username: `blocked_${String(i).padStart(2, '0')}` });
      names.push(u.username);
      await createBlock(t.db, me.id, u.id, at(i));
    }
    // Someone else's block, and a block of me by someone, are not in my list.
    await createBlock(t.db, other.id, me.id, at(50));
    const x = await createUser(t.db);
    await createBlock(t.db, x.id, me.id, at(51));
    const headers = await sessionHeadersFor(t.db, env, me);

    const first = await listBlockedUsers({}, { env, headers });
    expect(first.items.map((i) => i.username)).toEqual(names.slice(1).reverse());
    expect(first.items[0]).toEqual({
      username: 'blocked_20',
      displayName: expect.any(String),
      avatarUrl: null,
    });
    expect(first.nextCursor).toEqual(expect.any(String));
    const second = await listBlockedUsers({ cursor: first.nextCursor! }, { env, headers });
    expect(second.items.map((i) => i.username)).toEqual(['blocked_00']);
    expect(second.nextCursor).toBeNull();
  });

  it('壊れたカーソルのとき VALIDATION を返す', async () => {
    const env = { ...testAuthEnv(t.d1), ...storage };
    const me = await createUser(t.db);
    const headers = await sessionHeadersFor(t.db, env, me);
    for (const cursor of ['%%%', 'abc', 7]) {
      const err = await listBlockedUsers({ cursor }, { env, headers }).catch((e) => e);
      expect(err, String(cursor)).toMatchObject({ code: 'VALIDATION' });
    }
  });

  it('ログインしていないとき UNAUTHENTICATED を返す', async () => {
    const env = { ...testAuthEnv(t.d1), ...storage };
    const err = await listBlockedUsers({}, { env, headers: new Headers() }).catch((e) => e);
    expect(err).toMatchObject({ code: 'UNAUTHENTICATED' });
  });
});
