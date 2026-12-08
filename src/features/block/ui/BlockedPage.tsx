import { headers } from 'next/headers';
import { connection } from 'next/server';
import { listBlockedUsers } from '../api/list-blocked-users';
import { BlockedUserList } from './BlockedUserList';

/**
 * `/accounts/blocked`: the people the user blocked, with a way to lift each block. After a block
 * the dialog sends the user here with `?blocked=<username>`; if that person is in the first page
 * the screen says so in `role="status"`.
 */
export async function BlockedPage({ justBlocked }: { justBlocked?: string }) {
  await connection();
  const page = await listBlockedUsers({}, { headers: await headers() });
  const name = justBlocked?.toLowerCase();
  const shown = name !== undefined && page.items.some((u) => u.username === name) ? name : null;
  return (
    <div className="mx-auto w-full max-w-[var(--content-max)]">
      <h1 className="px-4 py-4 text-[length:var(--font-size-lg)] font-bold">ブロックした利用者</h1>
      {shown !== null && (
        <p
          role="status"
          className="px-4 pb-2 break-all text-[length:var(--font-size-sm)] text-text-secondary"
        >
          {shown} さんをブロックしました
        </p>
      )}
      <BlockedUserList initialItems={page.items} initialCursor={page.nextCursor} />
    </div>
  );
}
