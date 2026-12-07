import { LockIcon } from '../../../shared/ui/icons';

/**
 * Shown instead of the post grid when the profile's account is private and the viewer is not an
 * approved follower (#66): a padlock (an image named 「非公開」) and the way to see the photos.
 */
export function PrivateNotice() {
  return (
    <section className="flex flex-col items-center gap-3 border-t border-border px-4 py-12 text-center">
      <span role="img" aria-label="非公開" className="text-text">
        <LockIcon size={48} />
      </span>
      <p className="max-w-[420px] break-words text-[length:var(--font-size-md)] font-bold">
        このアカウントは非公開です。写真を見るにはフォローをリクエストしてください
      </p>
    </section>
  );
}
