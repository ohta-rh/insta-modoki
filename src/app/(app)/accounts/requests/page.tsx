import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { isUnauthenticated } from '@/features/auth';
import { listFollowRequests } from '@/features/follow';
import { FollowRequestList } from '@/features/follow/ui';

export const metadata = { title: 'フォローリクエスト' };

// Under (app) the layout already sends visitors to the login screen, but the read checks the
// session itself (ADR-0031). The requests are the session user's own; built per viewer, never cached.
export default async function Page() {
  let page;
  try {
    page = await listFollowRequests({}, { headers: await headers() });
  } catch (error) {
    if (!isUnauthenticated(error)) throw error;
    redirect('/accounts/login');
  }
  return (
    <div className="mx-auto w-full max-w-[var(--content-max)]">
      <h1 className="px-4 py-4 text-[length:var(--font-size-lg)] font-bold">フォローリクエスト</h1>
      <FollowRequestList initialItems={page.items} initialCursor={page.nextCursor} />
    </div>
  );
}
