import { DirectConversationPage } from '@/features/dm/ui';

export const metadata = { title: 'メッセージ' };

export default async function Page({ params }: { params: Promise<{ conversationId: string }> }) {
  return <DirectConversationPage conversationId={(await params).conversationId} />;
}
