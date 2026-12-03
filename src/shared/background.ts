export type WaitUntil = (promise: Promise<unknown>) => void;

/**
 * Hands work to continue after the response has gone out (ADR-0011, ADR-0084): Workers stop the
 * request's work when the response is sent unless it is given to `ctx.waitUntil`. The work's
 * failure never reaches the caller: the promise handed over has its rejection swallowed.
 */
export async function runAfterResponse(
  task: () => Promise<void>,
  deps: { waitUntil?: WaitUntil } = {},
): Promise<void> {
  let waitUntil = deps.waitUntil;
  if (!waitUntil) {
    try {
      const { getCloudflareContext } = await import('@opennextjs/cloudflare');
      const { ctx } = await getCloudflareContext({ async: true });
      waitUntil = (promise) => ctx.waitUntil(promise);
    } catch {
      console.error('runAfterResponse failed', 'no context');
      return;
    }
  }
  const run = async () => {
    try {
      await task();
    } catch {
      // The caller's result must not change; the task logs its own failures.
    }
  };
  waitUntil(run());
}
