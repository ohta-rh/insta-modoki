import type { Page, Request } from '@playwright/test';

type Match = Parameters<Page['route']>[0];

export type FailNextOptions = {
  /** Requests the helper never counts or fails (for example a poll that shares the URL). */
  ignore?: (request: Request) => boolean;
  /** Cut the connection instead of answering 500. */
  abort?: boolean;
};

/**
 * Makes the next POST to `match` fail, without adding a route right before the action: a route
 * added just before a click can miss the request that click sends (#140, ADR-0086).
 *
 * Call it BEFORE `page.goto` (the route is registered once, there); call `arm()` right before
 * the action. Each `arm()` fails exactly one following POST; every other request goes through.
 */
export async function failNextActions(page: Page, match: Match, options: FailNextOptions = {}) {
  let armed = 0;
  await page.route(match, (route) => {
    const request = route.request();
    if (armed > 0 && request.method() === 'POST' && !options.ignore?.(request)) {
      armed -= 1;
      return options.abort ? route.abort() : route.fulfill({ status: 500, body: '' });
    }
    return route.continue();
  });
  return {
    arm: () => {
      armed += 1;
    },
  };
}
