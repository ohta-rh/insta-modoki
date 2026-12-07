import { and, desc, eq } from 'drizzle-orm';
import { requireUser } from '../../auth';
import type { AuthEnv } from '../../auth/api/auth-env';
import type { Page } from '../../post';
import { getDb } from '../../../shared/db/client';
import { keysetBefore, toPage } from '../../../shared/db/cursor';
import { getRequestEnv } from '../../../shared/db/request';
import { media, posts, users } from '../../../shared/db/schema';
import { contentVisibleCondition } from '../../../shared/db/visibility';
import { avatarUrl, mediaSrcset, publicUrl, type StorageEnv } from '../../../shared/storage';
import { REELS_PAGE_SIZE } from '../model/limits';
import type { ReelView } from '../model/reel-view';
import { parseListReelsInput } from '../model/schema';

/**
 * One page (5) of reels, newest first: the posts whose media is a video. Signed-in users only; a
 * broken cursor is VALIDATION. One query joins the author and the video, so a page costs one read.
 */
export async function listReels(
  input: unknown,
  deps: { env?: AuthEnv & StorageEnv; headers: Headers },
): Promise<Page<ReelView>> {
  const env = deps.env ?? (await getRequestEnv<AuthEnv & StorageEnv>());
  const viewer = await requireUser(deps.headers, { env });
  const { cursor } = parseListReelsInput(input);

  const rows = await getDb(env)
    .select({
      id: posts.id,
      caption: posts.caption,
      createdAt: posts.createdAt,
      username: users.username,
      displayName: users.displayName,
      avatarKey: users.avatarKey,
      storageKey: media.storageKey,
      width: media.width,
      height: media.height,
      altText: media.altText,
      thumbhash: media.thumbhash,
      durationMs: media.durationMs,
    })
    .from(posts)
    .innerJoin(media, and(eq(media.postId, posts.id), eq(media.type, 'video')))
    .innerJoin(users, eq(users.id, posts.authorId))
    .where(
      and(
        keysetBefore(posts.createdAt, posts.id, cursor),
        contentVisibleCondition(viewer.id, posts.authorId),
      ),
    )
    .orderBy(desc(posts.createdAt), desc(posts.id))
    .limit(REELS_PAGE_SIZE + 1);

  const page = toPage(rows, REELS_PAGE_SIZE);
  return {
    items: page.items.map((r) => ({
      id: r.id,
      author: {
        username: r.username,
        displayName: r.displayName,
        avatarUrl: avatarUrl(env, r.avatarKey),
      },
      caption: r.caption,
      video: {
        src: publicUrl(env, `${r.storageKey}/orig.mp4`),
        durationMs: r.durationMs ?? 0,
        width: r.width,
        height: r.height,
        poster: {
          type: 'image',
          width: r.width,
          height: r.height,
          altText: r.altText,
          thumbhash: r.thumbhash,
          srcset: mediaSrcset(env, r.storageKey),
        },
      },
      createdAt: r.createdAt.toISOString(),
    })),
    nextCursor: page.nextCursor,
  };
}
