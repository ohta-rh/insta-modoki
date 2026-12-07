import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import { AppError } from '../../../shared/errors';
import { getConversation } from '../api/get-conversation';
import { listConversations } from '../api/list-conversations';
import { listMessages } from '../api/list-messages';
import { ConversationList } from './ConversationList';
import { ConversationView } from './ConversationView';
import { DirectLiveProvider } from './DirectLiveProvider';
import { Avatar } from './Avatar';

/**
 * `/direct/<id>`: the conversation. From 768px the list stays on the left; below, only the
 * conversation shows, with a link back. A stranger or an unknown id is the 404 page.
 */
export async function DirectConversationPage({ conversationId }: { conversationId: string }) {
  await connection();
  const h = await headers();
  let conversation, messages, list;
  try {
    [conversation, messages, list] = await Promise.all([
      getConversation({ conversationId }, { headers: h }),
      listMessages({ conversationId }, { headers: h }),
      listConversations({}, { headers: h }),
    ]);
  } catch (error) {
    if (error instanceof AppError && error.code === 'NOT_FOUND') notFound();
    throw error;
  }
  return (
    <DirectLiveProvider>
      <div data-page-width="wide" className="flex w-full">
        <section
          aria-label="会話の一覧"
          className="hidden w-[var(--side-panel-width)] shrink-0 border-r border-border nav:block"
        >
          <h2 className="px-4 py-4 text-[length:var(--font-size-lg)] font-bold">メッセージ</h2>
          <ConversationList
            initialItems={list.items}
            initialCursor={list.nextCursor}
            currentId={conversationId}
            now={Date.now()}
          />
        </section>
        <section aria-labelledby="conversation-title" className="min-w-0 flex-1">
          <header className="flex items-center gap-3 border-b border-border px-4 py-2">
            <a
              href="/direct"
              className="inline-flex min-h-[var(--tap-min)] min-w-[var(--tap-min)] items-center text-[length:var(--font-size-sm)] font-semibold nav:hidden"
            >
              戻る
            </a>
            <Avatar user={conversation.peer} size={32} />
            <h1
              id="conversation-title"
              className="min-w-0 truncate text-[length:var(--font-size-md)] font-bold"
            >
              {conversation.peer.displayName}
            </h1>
          </header>
          <ConversationView
            conversationId={conversationId}
            initial={messages}
            initialRequestId={crypto.randomUUID()}
            initialPeerReadAt={conversation.peerLastReadAt}
          />
        </section>
      </div>
    </DirectLiveProvider>
  );
}
