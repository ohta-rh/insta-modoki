import type { BrowserContext, Page, Response } from '@playwright/test';

/**
 * Resolves with the response of the next successful Server Action (a POST carrying `next-action`).
 *
 * The screen shows a write at once (optimistic update), so a spec that waits only for the label
 * moves on before the row is saved and fails on a loaded machine (#145, same shape as #136).
 * Create it BEFORE the click, `await` it after.
 *
 * A screen also fires other actions on its own (mark as read, list again) whose answers can arrive
 * first, and under `E2E_SLOW_ACTION_MS` they do. Pass `bodyIncludes`, text only this action's
 * arguments carry (the message text, an id), to wait for that one.
 */
export function serverAction(page: Page, bodyIncludes?: string): Promise<Response> {
  return page.waitForResponse(
    (r) =>
      r.request().method() === 'POST' &&
      !!r.request().headers()['next-action'] &&
      r.ok() &&
      (bodyIncludes === undefined || (r.request().postData() ?? '').includes(bodyIncludes)),
  );
}

const slowed = new WeakSet<BrowserContext>();

/**
 * Reproduction tool (#148): with `E2E_SLOW_ACTION_MS` set to a positive number, every Server Action
 * POST of the context waits that long before it goes on, as on a loaded machine. Unset, nothing is
 * delayed. It is on the context, so pages a spec opens later are covered; install it once per context
 * (a second call is a no-op). Never a fixed sleep in a spec: use `serverAction(page)` to wait.
 */
export async function slowServerActions(context: BrowserContext): Promise<void> {
  const ms = Number(process.env.E2E_SLOW_ACTION_MS ?? 0);
  if (!(ms > 0) || slowed.has(context)) return;
  slowed.add(context);
  await context.route('**/*', async (route) => {
    const request = route.request();
    if (request.method() === 'POST' && request.headers()['next-action']) {
      await new Promise((resolve) => setTimeout(resolve, ms));
    }
    await route.continue();
  });
}

/**
 * `ms` for a step whose clock includes Server Actions the screen fires on its own (a reader's
 * mark-as-read before a sender sees 既読): with `E2E_SLOW_ACTION_MS` set, five delayed actions more (Next runs a page's actions one after another).
 * The limit on the product's own latency is unchanged when the variable is unset.
 */
export function withSlowAllowance(ms: number): number {
  const slow = Number(process.env.E2E_SLOW_ACTION_MS ?? 0);
  return ms + (slow > 0 ? slow * 5 : 0);
}
