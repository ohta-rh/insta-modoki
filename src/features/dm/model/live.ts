// The DM stream's event (ADR-0050 applied to DM). Pure and free of zod: the browser reads it.
// The data is two times and nothing else: no body, no user name, no conversation id.
export type DmEvent = { lastMessageAt: number | null; peerReadAt: number | null };

export const encodeDmEvent = ({ lastMessageAt, peerReadAt }: DmEvent): string =>
  `event: dm\ndata: ${JSON.stringify({ lastMessageAt, peerReadAt })}\n\n`;

const timeOrNull = (v: unknown): v is number | null =>
  v === null || (typeof v === 'number' && Number.isInteger(v) && v >= 0);

/** The two times in a `dm` event's data, or null for anything that is not exactly that. */
export function parseDmEvent(data: string): DmEvent | null {
  try {
    const v = JSON.parse(data) as Partial<DmEvent> | null;
    if (!v || typeof v !== 'object') return null;
    return timeOrNull(v.lastMessageAt) && timeOrNull(v.peerReadAt)
      ? { lastMessageAt: v.lastMessageAt, peerReadAt: v.peerReadAt }
      : null;
  } catch {
    return null;
  }
}
