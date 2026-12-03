import { z } from 'zod';

/**
 * The input of blockUser / unblockUser. `.strict()`: the person who blocks is always the session's
 * user, so a `blockerId` (or any other key) is refused as VALIDATION. `username` is not checked
 * here: a name that can never be a user is NOT_FOUND (like every profile read).
 */
export const blockInput = z.strictObject({ username: z.unknown() });

export const listBlockedInput = z.strictObject({ cursor: z.unknown().optional() });

export type BlockResult = { blocked: boolean };

/** The page size of the blocked list (docs/architecture/routes.md). */
export const BLOCKED_PAGE_SIZE = 20;

/** Blocks and unblocks together per user per hour (docs/architecture/conventions.md). */
export const BLOCK_HOURLY_LIMIT = 60;

export const SELF_BLOCK_MESSAGE = '自分自身はブロックできません';
