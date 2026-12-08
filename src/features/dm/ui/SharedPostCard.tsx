import { photoAlt, thumbhashDataUrl } from '../../post';
import type { SharedPost } from '../model/schema';

/**
 * A shared post in a conversation: its first photo, the author's username and the start of the
 * caption, the whole card a link to the post. A deleted post, and a post that cannot be shown (its
 * author is blocked with the viewer), are a frame with one sentence and no link.
 */
export function SharedPostCard({ post }: { post: SharedPost }) {
  if ('deleted' in post || 'hidden' in post) {
    return (
      <p className="max-w-[75%] rounded-3xl border border-border bg-highlight px-4 py-2 text-[length:var(--font-size-sm)] text-text">
        {'deleted' in post ? 'この投稿は削除されました' : 'この投稿は表示できません'}
      </p>
    );
  }
  const placeholder = thumbhashDataUrl(post.cover.thumbhash);
  return (
    <a
      href={`/p/${post.postId}`}
      className="block w-[min(75vw,320px)] max-w-full overflow-hidden rounded-3xl border border-border bg-bg text-text"
    >
      <img
        src={post.cover.srcset.w320}
        srcSet={`${post.cover.srcset.w320} 320w, ${post.cover.srcset.w640} 640w`}
        sizes="(max-width: 767px) 75vw, 320px"
        width={post.cover.width}
        height={post.cover.height}
        alt={photoAlt({
          altText: post.cover.altText,
          username: post.authorUsername,
          position: 1,
          count: 1,
        })}
        loading="lazy"
        decoding="async"
        className="block h-auto w-full bg-cover"
        style={{
          aspectRatio: `${post.cover.width} / ${post.cover.height}`,
          backgroundImage: placeholder ? `url("${placeholder}")` : undefined,
        }}
      />
      <span className="block px-3 py-2">
        <span className="block truncate font-semibold">
          {post.authorUsername}
          <span className="sr-only"> の投稿</span>
        </span>
        {post.captionExcerpt ? (
          <span className="block break-words text-[length:var(--font-size-sm)] text-text-secondary">
            {post.captionExcerpt}
          </span>
        ) : null}
      </span>
    </a>
  );
}
