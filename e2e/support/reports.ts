import { withDb } from './db';
import { harness } from './harness';

export type ReportReason = 'spam' | 'inappropriate' | 'copyright' | 'other';

/** Writes an open report of `postId` by `reporterUsername`, through the app's harness. */
export function seedReport(options: {
  postId: string;
  reporterUsername: string;
  reason?: ReportReason;
  createdAt?: number;
}): string {
  const reportId = crypto.randomUUID();
  harness({
    op: 'seedReport',
    reportId,
    postId: options.postId,
    reporterUsername: options.reporterUsername,
    reason: options.reason ?? 'spam',
    createdAt: options.createdAt ?? Date.now(),
  });
  return reportId;
}

/** Closes every open report, so a list starts from nothing. */
export function closeReports(): void {
  harness({ op: 'closeReports' });
}

export function reportRowsOf(postId: string): Record<string, unknown>[] {
  return withDb((db) =>
    db.prepare('SELECT * FROM reports WHERE post_id = ?').all(postId),
  ) as Record<string, unknown>[];
}

export function reportRow(id: string): Record<string, unknown> | undefined {
  return withDb((db) => db.prepare('SELECT * FROM reports WHERE id = ?').get(id)) as
    Record<string, unknown> | undefined;
}

export function adminActionRows(targetId: string): { action: string }[] {
  return withDb((db) =>
    db.prepare('SELECT action FROM admin_actions WHERE target_id = ?').all(targetId),
  ) as { action: string }[];
}
