import type { UserSummary } from '../../post';

/** The photo, or the first letter of the username in a circle. Decorative: the name is next to it. */
export function Avatar({ user, size }: { user: UserSummary; size: 32 | 56 }) {
  const box = size === 56 ? 'h-14 w-14' : 'h-8 w-8';
  return user.avatarUrl ? (
    <img
      src={user.avatarUrl}
      alt=""
      width={size}
      height={size}
      className={`${box} shrink-0 rounded-full bg-surface object-cover`}
    />
  ) : (
    <span
      aria-hidden="true"
      className={`${box} flex shrink-0 items-center justify-center rounded-full bg-surface font-semibold text-text`}
    >
      {Array.from(user.username)[0]?.toUpperCase()}
    </span>
  );
}
