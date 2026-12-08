import { z } from 'zod';

/**
 * The input of follow / unfollow. `.strict()`: the person who follows is always the session's
 * user, so a `followerId` (or any other key) in the input is refused as VALIDATION. `username` is
 * not checked here: a name that can never be a user is NOT_FOUND (like every profile read).
 */
export const followInput = z.strictObject({ username: z.unknown() });

/** approveFollowRequest / rejectFollowRequest: whose request (the person who asked); `.strict()`. */
export const requestAnswerInput = z.strictObject({ username: z.unknown() });

export const listFollowRequestsInput = z.strictObject({ cursor: z.string().optional() });

export const listFollowInput = z.strictObject({
  username: z.unknown(),
  cursor: z.string().optional(),
});

/** `requested`: a request to a private account is pending (then `following` is false). */
export type ApproveResult = { approved: true; followerCount: number };
export type RejectResult = { rejected: true };

export type FollowResult = { following: boolean; requested: boolean; followerCount: number };

/** The most follow requests one user may have pending at once (docs/architecture/conventions.md). */
export const MAX_PENDING_REQUESTS = 100;
export const TOO_MANY_REQUESTS_MESSAGE =
  'フォローリクエストが多すぎます。承認されるまでお待ちください';

/** The page size of the follower / following lists (docs/architecture/routes.md). */
export const FOLLOW_PAGE_SIZE = 20;

export const SELF_FOLLOW_MESSAGE = '自分自身はフォローできません';

export const listSuggestedUsersInput = z.strictObject({});

/** How many people the home's right column suggests. */
export const SUGGEST_LIMIT = 5;

export type SuggestedUser = {
  username: string;
  displayName: string;
  avatarUrl: string | null;
  reason: string;
};
