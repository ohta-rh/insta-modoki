import type { Page, Response } from '@playwright/test';

/**
 * Resolves with the response of the next successful Server Action (a POST carrying `next-action`).
 *
 * The screen shows a write at once (optimistic update), so a spec that waits only for the label
 * moves on before the row is saved and fails on a loaded machine (#145, same shape as #136).
 * Create it BEFORE the click, `await` it after.
 */
export function serverAction(page: Page): Promise<Response> {
  return page.waitForResponse(
    (r) => r.request().method() === 'POST' && !!r.request().headers()['next-action'] && r.ok(),
  );
}
