'use client';

import { useRef, useState } from 'react';
import { INTERNAL_MESSAGE } from '../../../shared/errors';
import { formatRelativeTime } from '../../../shared/time/relative-time';
import { REASON_LABELS } from '../../report/ui';
import { listReportsAction, resolveReportAction } from '../api/actions';
import type { ReportView } from '../model/schema';
import { AdminConfirmDialog } from './AdminConfirmDialog';
import { useDeleteFlow } from './useDeleteFlow';

const BUTTON =
  'min-h-[var(--tap-min)] min-w-[var(--tap-min)] rounded-lg px-4 text-[length:var(--font-size-sm)] font-bold';
const labelOf = (r: ReportView) => `@${r.authorUsername} の投稿`;

type Props = { initialItems: ReportView[]; initialCursor: string | null };

/**
 * The open reports, newest first: the post's cover, its author, the reason, the reporter and the
 * time, with 「投稿を削除」 (behind the confirmation) and 「却下」. A settled report leaves the list.
 */
export function ReportList({ initialItems, initialCursor }: Props) {
  const { snapshot, controller } = useDeleteFlow<ReportView>({
    rows: initialItems,
    keyOf: (r) => r.id,
    labelOf,
    remove: async (id) => {
      const result = await resolveReportAction({ reportId: id, action: 'remove' });
      if (!result.ok) return result;
      // The post is gone, and so are all its reports (CASCADE): leave none of them in the list.
      const postId = controller.snapshot().rows.find((r) => r.id === id)?.post.id;
      if (postId) controller.setRows((rows) => rows.filter((r) => r.post.id !== postId));
      return { ok: true, data: { deleted: true } };
    },
    fallbackMessage: INTERNAL_MESSAGE,
  });
  const [cursor, setCursor] = useState(initialCursor);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const inFlight = useRef(false);
  const panel = useRef<HTMLDivElement>(null);
  const target = snapshot.rows.find((r) => r.id === snapshot.target);
  const shownError = error ?? snapshot.error;

  const dismiss = async (report: ReportView) => {
    if (inFlight.current) return;
    inFlight.current = true;
    setError(null);
    try {
      const result = await resolveReportAction({ reportId: report.id, action: 'dismiss' });
      if (result.ok) controller.setRows((rows) => rows.filter((r) => r.id !== report.id));
      else setError(result.error.message);
    } catch {
      setError(INTERNAL_MESSAGE);
    }
    inFlight.current = false;
  };

  const more = async () => {
    if (inFlight.current || cursor === null) return;
    inFlight.current = true;
    setLoading(true);
    setError(null);
    try {
      const result = await listReportsAction({ cursor });
      if (result.ok) {
        controller.setRows((rows) => [
          ...rows,
          ...result.data.items.filter((i) => !rows.some((r) => r.id === i.id)),
        ]);
        setCursor(result.data.nextCursor);
      } else setError(result.error.message);
    } catch {
      setError(INTERNAL_MESSAGE);
    }
    inFlight.current = false;
    setLoading(false);
  };

  return (
    <div ref={panel} tabIndex={-1} className="outline-none">
      {shownError ? (
        <p role="alert" className="mb-2 text-[length:var(--font-size-sm)] text-danger">
          {shownError}
        </p>
      ) : null}
      <p role="status" className="mb-2 text-[length:var(--font-size-sm)] text-text-secondary">
        {snapshot.notice}
      </p>
      {snapshot.rows.length === 0 ? (
        <p className="text-[length:var(--font-size-sm)] text-text-secondary">
          未対応の通報はありません
        </p>
      ) : (
        <ul className="flex flex-col">
          {snapshot.rows.map((r) => (
            <li
              key={r.id}
              className="flex flex-wrap items-start gap-3 border-b border-border py-3 text-[length:var(--font-size-sm)]"
            >
              <a href={`/p/${r.post.id}`} className="shrink-0">
                <img
                  src={r.post.cover.srcset.w320}
                  alt={r.post.cover.altText || labelOf(r)}
                  width={64}
                  height={64}
                  className="h-16 w-16 rounded-md bg-surface object-cover"
                />
              </a>
              <div className="min-w-0 flex-1 basis-40 break-all">
                <p>
                  <a href={`/${r.authorUsername}`} className="font-bold underline">
                    @{r.authorUsername}
                  </a>{' '}
                  の投稿
                </p>
                <p>理由: {REASON_LABELS[r.reason]}</p>
                <p className="text-text-secondary">
                  通報者: {r.reporter.displayName}（@{r.reporter.username}）
                </p>
                <p className="text-text-secondary">
                  <time dateTime={new Date(r.createdAt).toISOString()} suppressHydrationWarning>
                    {formatRelativeTime(new Date(r.createdAt), Date.now())}
                  </time>
                </p>
              </div>
              <div className="flex shrink-0 gap-2">
                <button
                  type="button"
                  onClick={() => controller.ask(r.id)}
                  aria-label={`${labelOf(r)}を削除（通報者 @${r.reporter.username}）`}
                  className={`${BUTTON} text-danger hover:bg-wash`}
                >
                  投稿を削除
                </button>
                <button
                  type="button"
                  onClick={() => void dismiss(r)}
                  aria-label={`${labelOf(r)}への通報を却下（通報者 @${r.reporter.username}）`}
                  className={`${BUTTON} border border-border hover:bg-surface`}
                >
                  却下
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {cursor !== null ? (
        <button
          type="button"
          onClick={more}
          aria-disabled={loading || undefined}
          className={`${BUTTON} mt-3 border border-border hover:bg-surface aria-disabled:opacity-50`}
        >
          もっと見る
        </button>
      ) : null}
      <AdminConfirmDialog
        open={snapshot.target !== null}
        title={target ? labelOf(target) : ''}
        message="この投稿を削除します。元に戻せません"
        busy={snapshot.busy}
        onConfirm={() => void controller.confirm()}
        onCancel={controller.cancel}
        fallbackFocus={panel}
      />
    </div>
  );
}
