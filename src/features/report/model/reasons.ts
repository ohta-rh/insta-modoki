/** The four reasons of a report, and the names a screen shows (#65). */
export const REPORT_REASONS = ['spam', 'inappropriate', 'copyright', 'other'] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];

export const REASON_LABELS: Record<ReportReason, string> = {
  spam: 'スパム',
  inappropriate: '不適切な内容',
  copyright: '著作権の侵害',
  other: 'その他',
};

export const isReportReason = (value: unknown): value is ReportReason =>
  typeof value === 'string' && (REPORT_REASONS as readonly string[]).includes(value);
