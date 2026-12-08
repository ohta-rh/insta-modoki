import type { ActionResult } from '../../../shared/action';
import type { ConversationSummary, Page } from './schema';

export type ShareTargets = { items: ConversationSummary[]; nextCursor: string | null };

/**
 * One more page of the conversations a post can be sent to: the first page when `prev` is null,
 * else the page after `prev`, appended (a conversation already listed is not added twice).
 */
export async function loadTargets(
  load: (input: { cursor?: string }) => Promise<ActionResult<Page<ConversationSummary>>>,
  prev: ShareTargets | null,
): Promise<{ ok: true; targets: ShareTargets } | { ok: false; message: string }> {
  const result = await load(prev?.nextCursor ? { cursor: prev.nextCursor } : {});
  if (!result.ok) return { ok: false, message: result.error.message };
  const seen = new Set(prev?.items.map((i) => i.id));
  return {
    ok: true,
    targets: {
      items: [...(prev?.items ?? []), ...result.data.items.filter((i) => !seen.has(i.id))],
      nextCursor: result.data.nextCursor,
    },
  };
}
