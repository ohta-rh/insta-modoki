import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { MessageComposer } from './MessageComposer';

const html = renderToStaticMarkup(
  <MessageComposer
    conversationId="0198a0f0-0000-7000-8000-000000000001"
    initialRequestId="0198a0f0-0000-7000-8000-000000000002"
    onSend={() => {}}
  />,
);

describe('MessageComposer', () => {
  it('入力欄は名前「メッセージ」の textarea で、JS の前でも送れる form の項目を持つ', () => {
    expect(html).toContain('<textarea');
    expect(html).toContain('aria-label="メッセージ"');
    expect(html).toContain('name="conversationId"');
    expect(html).toContain('value="0198a0f0-0000-7000-8000-000000000002"');
    expect(html).toContain('name="clientRequestId"');
    // The button is enabled before hydration, so the native post stays usable.
    expect(html).not.toMatch(/<button[^>]*\sdisabled(=|\s|>)/);
  });
});
