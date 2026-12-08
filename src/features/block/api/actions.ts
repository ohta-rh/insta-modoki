'use server';

import { headers } from 'next/headers';
import { failure } from '../../../shared/action';
import type { ErrorBody } from '../../../shared/errors';
import { blockUser } from './block-user';
import { listBlockedUsers, type BlockedPage } from './list-blocked-users';
import { unblockUser } from './unblock-user';

export type BlockActionResult = { ok: true; blocked: boolean } | { ok: false; error: ErrorBody };
export type BlockedListActionResult =
  { ok: true; page: BlockedPage } | { ok: false; error: ErrorBody };

/** The Server Action of the block dialog. It never throws to the client; it returns the error body. */
export async function blockUserAction(input: unknown): Promise<BlockActionResult> {
  try {
    return { ok: true, ...(await blockUser(input, { headers: await headers() })) };
  } catch (error) {
    return failure('blockUser', error);
  }
}

/** The Server Action of the blocked list's 「ブロックを解除」. */
export async function unblockUserAction(input: unknown): Promise<BlockActionResult> {
  try {
    return { ok: true, ...(await unblockUser(input, { headers: await headers() })) };
  } catch (error) {
    return failure('unblockUser', error);
  }
}

export async function listBlockedUsersAction(input: unknown): Promise<BlockedListActionResult> {
  try {
    return { ok: true, page: await listBlockedUsers(input, { headers: await headers() }) };
  } catch (error) {
    return failure('listBlockedUsers', error);
  }
}
