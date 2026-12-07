// Built once: constructing an Intl.DateTimeFormat is costly, and one formatter keeps every screen identical.
const FORMAT = new Intl.DateTimeFormat('ja-JP', {
  timeZone: 'Asia/Tokyo',
  dateStyle: 'medium',
  timeStyle: 'short',
});

/**
 * "2026/12/08 2:31": an absolute date and time in Japan time, the audience's own clock (same
 * assumption as `relative-time.ts`). The zone is fixed so the Worker (UTC) and the browser write the
 * same text; a client component using the runtime's zone makes React throw error #418 on hydration.
 */
export function formatDateTime(d: Date | string | number): string {
  return FORMAT.format(new Date(d));
}
