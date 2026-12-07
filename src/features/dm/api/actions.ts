'use server';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { failure, formFailure, run, type ActionResult } from '../../../shared/action';
import type { ErrorBody } from '../../../shared/errors';
import type { ConversationDetail, ConversationSummary, MessageView, Page } from '../model/schema';
import { getConversation } from './get-conversation';
import { listConversations } from './list-conversations';
import { markConversationRead } from './mark-conversation-read';
import { listMessages } from './list-messages';
import { listNewMessages } from './list-new-messages';
import { requestMessageImageUpload, type MessageImageSlot } from './request-message-image-upload';
import { replyToStory } from './reply-to-story';
import { sendMessage } from './send-message';
import { startConversation } from './start-conversation';

export type SendMessageActionResult = ActionResult<MessageView>;

export async function startConversationAction(
  input: unknown,
): Promise<ActionResult<{ conversationId: string }>> {
  return run('startConversation', (headers) => startConversation(input, { headers }));
}

export async function sendMessageAction(input: unknown): Promise<SendMessageActionResult> {
  return run('sendMessage', (headers) => sendMessage(input, { headers }));
}

export type RequestMessageImageUploadResult =
  { ok: true; uploads: MessageImageSlot[] } | { ok: false; error: ErrorBody };

/**
 * The shape `uploadImages` expects of `requestUrls`: it passes `{ files: [file] }` and gets
 * `{ ok: true, uploads }` or `{ ok: false, error }`; it never throws to the client.
 */
export async function requestMessageImageUploadAction(
  conversationId: string,
  input: unknown,
): Promise<RequestMessageImageUploadResult> {
  const files = (input as { files?: unknown[] } | null)?.files;
  try {
    return {
      ok: true,
      ...(await requestMessageImageUpload(
        { conversationId, file: files?.[0] },
        { headers: await headers() },
      )),
    };
  } catch (error) {
    return failure('requestMessageImageUpload', error);
  }
}

export async function replyToStoryAction(input: unknown): Promise<ActionResult<MessageView>> {
  return run('replyToStory', (headers) => replyToStory(input, { headers }));
}

export async function markConversationReadAction(
  input: unknown,
): Promise<ActionResult<{ lastReadAt: string }>> {
  return run('markConversationRead', (headers) => markConversationRead(input, { headers }));
}

export async function getConversationAction(
  input: unknown,
): Promise<ActionResult<ConversationDetail>> {
  return run('getConversation', (headers) => getConversation(input, { headers }));
}

export async function listMessagesAction(input: unknown): Promise<ActionResult<Page<MessageView>>> {
  return run('listMessages', (headers) => listMessages(input, { headers }));
}

export async function listConversationsAction(
  input: unknown,
): Promise<ActionResult<Page<ConversationSummary>>> {
  return run('listConversations', (headers) => listConversations(input, { headers }));
}

export async function listNewMessagesAction(
  input: unknown,
): Promise<ActionResult<{ items: MessageView[]; hasMore: boolean }>> {
  return run('listNewMessages', (headers) => listNewMessages(input, { headers }));
}

/**
 * The `<form action>` of the profile's メッセージ button. It works before the page is hydrated:
 * the browser posts `username` and lands on the conversation.
 */
export async function startConversationFormAction(formData: FormData): Promise<void> {
  let conversationId: string;
  try {
    ({ conversationId } = await startConversation(
      { username: formData.get('username') },
      { headers: await headers() },
    ));
  } catch (error) {
    formFailure(error, 'startConversation');
  }
  redirect(`/direct/${conversationId}`);
}

/** The no-script path of the composer: it posts the form and lands on the same conversation. */
export async function sendMessageFormAction(formData: FormData): Promise<void> {
  let conversationId: string;
  try {
    ({ conversationId } = await sendMessage(
      {
        conversationId: formData.get('conversationId'),
        body: formData.get('body'),
        clientRequestId: formData.get('clientRequestId'),
      },
      { headers: await headers() },
    ));
  } catch (error) {
    formFailure(error, 'sendMessage');
  }
  redirect(`/direct/${conversationId}`);
}
