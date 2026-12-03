'use server';

import { run, type ActionResult } from '../../../shared/action';
import { getPushConfig } from './get-push-config';
import { subscribePush } from './subscribe-push';
import { unsubscribePush } from './unsubscribe-push';

export async function getPushConfigAction(): Promise<ActionResult<{ publicKey: string | null }>> {
  return run('getPushConfig', (headers) => getPushConfig({}, { headers }));
}

export async function subscribePushAction(
  input: unknown,
): Promise<ActionResult<{ subscribed: true }>> {
  return run('subscribePush', (headers) => subscribePush(input, { headers }));
}

export async function unsubscribePushAction(
  endpoint: unknown,
): Promise<ActionResult<{ subscribed: false }>> {
  return run('unsubscribePush', (headers) => unsubscribePush({ endpoint }, { headers }));
}
