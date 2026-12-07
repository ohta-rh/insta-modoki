'use client';

import { useState } from 'react';
import { INTERNAL_MESSAGE } from '../../../shared/errors';
import { setAccountPrivacyAction } from '../api/actions';

/**
 * The 「非公開アカウント」 switch of /accounts/edit (#66). Pressing it shows the new state at once and
 * saves it with `setAccountPrivacy`; a refusal puts the switch back and says why in `role="alert"`,
 * and a saved change is told in `role="status"`. Going public accepts every waiting follow request.
 */
export function PrivacySwitch({ initialIsPrivate }: { initialIsPrivate: boolean }) {
  const [checked, setChecked] = useState(initialIsPrivate);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState('');

  async function toggle() {
    if (busy) return;
    const next = !checked;
    setChecked(next);
    setBusy(true);
    setError(null);
    setSaved('');
    try {
      const result = await setAccountPrivacyAction({ isPrivate: next });
      if (result.ok) {
        setSaved(next ? '非公開にしました' : '公開にしました');
      } else {
        setChecked(!next);
        setError(result.error.message);
      }
    } catch {
      setChecked(!next);
      setError(INTERNAL_MESSAGE);
    }
    setBusy(false);
  }

  return (
    <section className="mx-auto flex w-full max-w-[640px] flex-col gap-2 border-t border-border p-4">
      <div className="flex items-center justify-between gap-4">
        <span id="privacy-label" className="text-[length:var(--font-size-md)] font-bold">
          非公開アカウント
        </span>
        <button
          type="button"
          role="switch"
          aria-checked={checked}
          aria-labelledby="privacy-label"
          aria-describedby="privacy-hint"
          disabled={busy}
          onClick={() => void toggle()}
          className="inline-flex min-h-[var(--tap-min)] min-w-[var(--tap-min)] shrink-0 items-center justify-center disabled:opacity-60"
        >
          <span
            aria-hidden="true"
            className={`relative inline-block h-7 w-12 rounded-full transition-colors ${checked ? 'bg-indigo' : 'bg-text-secondary'}`}
          >
            <span
              className={`absolute top-1 h-5 w-5 rounded-full bg-white transition-all ${checked ? 'left-6' : 'left-1'}`}
            />
          </span>
        </button>
      </div>
      <p id="privacy-hint" className="text-[length:var(--font-size-sm)] text-text-secondary">
        非公開にすると、承認したフォロワーだけが投稿を見られます。公開に戻すと、承認待ちのリクエストは全て承認されます。
      </p>
      {error && (
        <p role="alert" className="text-[length:var(--font-size-sm)] text-danger">
          {error}
        </p>
      )}
      <p role="status" className="text-[length:var(--font-size-sm)] text-text-secondary">
        {saved}
      </p>
    </section>
  );
}
