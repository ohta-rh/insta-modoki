import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { isUnauthenticated, requireUser } from '@/features/auth';
import { BlockedPage } from '@/features/block/ui';

export const metadata = { title: 'ブロックした利用者' };

// Under (app) the layout already sends visitors to the login screen, but the read checks the
// session itself (ADR-0031). Built per viewer, never cached.
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ blocked?: string | string[] }>;
}) {
  try {
    await requireUser(await headers());
  } catch (error) {
    if (!isUnauthenticated(error)) throw error;
    redirect('/accounts/login');
  }
  const { blocked } = await searchParams;
  return <BlockedPage justBlocked={typeof blocked === 'string' ? blocked : undefined} />;
}
