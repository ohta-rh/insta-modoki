import { getMessageImage } from '../../../../../../features/dm/ui';

// A DM photo, served only to the members of its conversation. Never cached or prerendered.
export const dynamic = 'force-dynamic';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ messageId: string; size: string }> },
): Promise<Response> {
  return getMessageImage(await params, { headers: request.headers });
}
