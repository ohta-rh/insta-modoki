import { headers } from 'next/headers';
import { connection } from 'next/server';
import { listConversations } from '../api/list-conversations';
import { ConversationList } from './ConversationList';
import { DirectLiveProvider } from './DirectLiveProvider';

/** `/direct`: the conversation list; from 768px a hint takes the place of the open conversation. */
export async function DirectInboxPage() {
  await connection();
  const page = await listConversations({}, { headers: await headers() });
  return (
    <DirectLiveProvider>
      <div data-page-width="wide" className="flex w-full">
        <section
          aria-labelledby="direct-title"
          className="w-full nav:w-[var(--side-panel-width)] nav:shrink-0 nav:border-r nav:border-border"
        >
          <h1 id="direct-title" className="px-4 py-4 text-[length:var(--font-size-lg)] font-bold">
            メッセージ
          </h1>
          <ConversationList
            initialItems={page.items}
            initialCursor={page.nextCursor}
            now={Date.now()}
          />
        </section>
        <div className="hidden flex-1 items-center justify-center nav:flex">
          <p className="text-text-secondary">メッセージを選んでください</p>
        </div>
      </div>
    </DirectLiveProvider>
  );
}
