// Limits and messages the client also needs. No zod here (ADR-0046).
export const MAX_VIDEO_BYTES = 52_428_800;
export const MAX_VIDEO_MS = 60_000;
/** How far the length the client says may differ from the one read from the file. */
export const DURATION_TOLERANCE_MS = 500;
export const REELS_PAGE_SIZE = 5;
/** The same 30 an hour as photo posts (they share `post:user:<id>`). */
export const HOURLY_POST_LIMIT = 30;
export const MAX_CAPTION = 2200;
export const MAX_ALT_TEXT = 500;

export const VIDEO_TOO_LONG = '動画は 60 秒までです';
export const VIDEO_TOO_LARGE = '動画が大きすぎます（50MB まで）';
export const VIDEO_NOT_MP4 = 'MP4 の動画を選んでください';
export const VIDEO_REPICK = '動画を選び直してください';
export const CAPTION_MESSAGE = 'キャプションは 2,200 字までです';
export const ALT_TEXT_MESSAGE = '動画の説明は 500 字までです';
export const POST_FAILED = '投稿できませんでした。もう一度お試しください';
export const VIDEO_UNREADABLE = '動画を読み込めませんでした';
