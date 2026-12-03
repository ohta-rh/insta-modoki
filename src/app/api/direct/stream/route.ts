import { streamDirect } from '../../../../features/dm/ui';

// The DM change signal as server-sent events (ADR-0050). Never cached or prerendered.
export const dynamic = 'force-dynamic';

export function GET(request: Request): Promise<Response> {
  return streamDirect(request);
}
