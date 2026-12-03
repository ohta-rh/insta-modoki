import { z } from 'zod';

/**
 * The input of reportPost. `.strict()`: the reporter is always the session's user. `postId` and
 * `reason` are checked by the process (a postId that can never name a post is NOT_FOUND, a bad
 * reason is VALIDATION), so both are `unknown` here.
 */
export const reportInput = z.strictObject({ postId: z.unknown(), reason: z.unknown() });

/** Reports per user per hour (docs/architecture/conventions.md). */
export const REPORT_HOURLY_LIMIT = 20;

export const OWN_POST_MESSAGE = '自分の投稿は通報できません';
export const REASON_MESSAGE = '通報の理由を選んでください';

export type ReportResult = { reported: true };
