import { newId } from '../../src/shared/db/id';
import { reports } from '../../src/shared/db/schema';
import type { Db } from '../../src/shared/db/client';

export type CreateReportOptions = {
  reason?: 'spam' | 'inappropriate' | 'copyright' | 'other';
  status?: 'open' | 'dismissed';
  createdAt?: Date;
};

/** Inserts a report row directly (default: an open report for spam, made now). */
export async function createReport(
  db: Db,
  reporterId: string,
  postId: string,
  options: CreateReportOptions = {},
): Promise<{ id: string }> {
  const id = newId();
  await db.insert(reports).values({
    id,
    reporterId,
    postId,
    reason: options.reason ?? 'spam',
    status: options.status ?? 'open',
    createdAt: options.createdAt ?? new Date(),
    resolvedAt: options.status === 'dismissed' ? new Date() : null,
  });
  return { id };
}
