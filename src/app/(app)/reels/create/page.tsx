import type { Metadata } from 'next';
import { ReelComposer } from '@/features/reels/ui';

export const metadata: Metadata = { title: 'リールを作成' };

export default function CreateReelPage() {
  return <ReelComposer />;
}
