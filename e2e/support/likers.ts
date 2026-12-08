import { harness } from './harness';

const HOUR = 60 * 60 * 1000;
/** The harness's `seedLikers` takes at most this many likers per call (`.max(50)`). */
export const HARNESS_LIKER_LIMIT = 50;

/** Splits `items` into pieces of at most `size`. */
export function chunk<T>(items: readonly T[], size: number): T[][] {
  const pieces: T[][] = [];
  for (let i = 0; i < items.length; i += size) pieces.push(items.slice(i, i + size));
  return pieces;
}

/**
 * Makes `n` new users like the post (the app's own harness writes the rows and the counter).
 * The harness caps one call at 50 likers, so more are sent in several calls.
 */
export function seedLikers(postId: string, n: number): void {
  const stamp = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const likers = Array.from({ length: n }, (_, i) => ({
    username: `e2e_l${stamp}${i}`,
    email: `e2e_l${stamp}${i}@example.com`,
    likedAt: Date.now() - HOUR + i * 1000,
  }));
  for (const part of chunk(likers, HARNESS_LIKER_LIMIT)) {
    harness({ op: 'seedLikers', postId, likers: part });
  }
}
