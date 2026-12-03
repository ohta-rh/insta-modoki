'use server';

import { run, type ActionResult } from '../../../shared/action';
import type { ReportResult } from '../model/schema';
import { reportPost } from './report-post';

/** The Server Action of the report dialog. It never throws to the client; it returns the error body. */
export async function reportPostAction(input: unknown): Promise<ActionResult<ReportResult>> {
  return run('reportPost', (headers) => reportPost(input, { headers }));
}
