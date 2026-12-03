import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { listReels } from '@/features/reels';
import { ReelFeed } from '@/features/reels/ui';
import { AppError } from '@/shared/errors';

export const metadata: Metadata = { title: 'リール' };

// The first page is read here, the rest by the feed's Server Action. The (app) layout already
// sends a visitor to the login screen; listReels enforces the session again.
export default async function ReelsRoute() {
  let page;
  try {
    page = await listReels({}, { headers: await headers() });
  } catch (error) {
    if (error instanceof AppError && error.code === 'UNAUTHENTICATED') redirect('/accounts/login');
    throw error;
  }
  return <ReelFeed initialItems={page.items} initialCursor={page.nextCursor} />;
}
