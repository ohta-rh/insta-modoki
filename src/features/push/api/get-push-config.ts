import { requireUser } from '../../auth';
import { getRequestEnv } from '../../../shared/db/request';
import { AppError } from '../../../shared/errors';
import { readVapidConfig, type PushEnv } from '../model/config';
import { noInput } from '../model/schema';

export type PushConfigDeps = { env?: PushEnv; headers: Headers };

/** The VAPID public key the browser subscribes with, or null while the keys are not set. */
export async function getPushConfig(
  input: unknown,
  deps: PushConfigDeps,
): Promise<{ publicKey: string | null }> {
  const env = deps.env ?? (await getRequestEnv<PushEnv>());
  await requireUser(deps.headers, { env });
  if (!noInput.safeParse(input ?? {}).success) throw new AppError('VALIDATION');
  return { publicKey: readVapidConfig(env)?.publicKey ?? null };
}
