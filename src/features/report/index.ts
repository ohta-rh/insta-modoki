// The report slice's public entry (ADR-0014): the user's report only. Its screens are in
// ./ui/index.ts. It never imports the post slice (the post slice's menu imports it); the
// administrator's list and resolution are in the admin slice.
export { reportPost } from './api/report-post';
export { REASON_LABELS, REPORT_REASONS, type ReportReason } from './model/reasons';
