import { getSessionUser } from '../../auth';
import type { AuthEnv } from '../../auth/api/auth-env';
import {
  PING_LINE,
  STREAM_PING_MS,
  STREAM_RETRY_MS,
  STREAM_TICK_MS,
  STREAM_WINDOW_MS,
} from '../../notification';
import { logUnexpected } from '../../../shared/action';
import { getDb } from '../../../shared/db/client';
import { getRequestEnv } from '../../../shared/db/request';
import { AppError, toErrorResponse } from '../../../shared/errors';
import { latestDmKey } from '../db/live';
import { encodeDmEvent } from '../model/live';

export type StreamDeps = {
  env?: AuthEnv;
  /** Overridable so tests can run the whole window in real time. */
  intervals?: { tickMs: number; pingMs: number; windowMs: number };
};

/**
 * `GET /api/direct/stream` (ADR-0050 for DM): the signed-in user's newest message time and the
 * newest time a peer read, as server-sent events. First event at once, then again only when a
 * value changes, a ping line every `pingMs`, closed after `windowMs` (EventSource reconnects).
 * The data carries two times only. All state is local to this one response.
 */
export async function streamDirect(request: Request, deps: StreamDeps = {}): Promise<Response> {
  const env = deps.env ?? (await getRequestEnv<AuthEnv>());
  const user = await getSessionUser(request.headers, { env });
  if (!user) {
    const { status, body } = toErrorResponse(new AppError('UNAUTHENTICATED'));
    return Response.json(body, { status });
  }
  const { tickMs, pingMs, windowMs } = deps.intervals ?? {
    tickMs: STREAM_TICK_MS,
    pingMs: STREAM_PING_MS,
    windowMs: STREAM_WINDOW_MS,
  };
  const db = getDb(env);
  const encoder = new TextEncoder();
  let stop = () => {};

  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      let closed = false;
      let busy = false;
      let key = { lastMessageAt: null as number | null, peerReadAt: null as number | null };
      const timers: ReturnType<typeof setInterval>[] = [];
      const write = (text: string) => {
        if (closed) return;
        // The runtime can close the body without `cancel()` or the abort reaching us (#152).
        if (controller.desiredSize === null) return stop();
        try {
          controller.enqueue(encoder.encode(text));
        } catch {
          stop();
        }
      };
      stop = () => {
        if (closed) return;
        closed = true;
        timers.forEach((t) => clearInterval(t));
        request.signal.removeEventListener('abort', stop);
        try {
          controller.close();
        } catch {
          // already cancelled by the reader
        }
      };
      request.signal.addEventListener('abort', stop);
      if (request.signal.aborted) return stop();

      try {
        key = await latestDmKey(db, user.id);
      } catch (error) {
        logUnexpected('streamDirect', error);
        return stop();
      }
      write(`retry: ${STREAM_RETRY_MS}\n\n${encodeDmEvent(key)}`);

      timers.push(
        setInterval(async () => {
          if (busy || closed) return;
          busy = true;
          try {
            const latest = await latestDmKey(db, user.id);
            if (
              latest.lastMessageAt !== key.lastMessageAt ||
              latest.peerReadAt !== key.peerReadAt
            ) {
              key = latest;
              write(encodeDmEvent(latest));
            }
          } catch (error) {
            logUnexpected('streamDirect', error);
            stop();
          } finally {
            busy = false;
          }
        }, tickMs),
        setInterval(() => write(PING_LINE), pingMs),
        // An interval, so that `stop` clears every timer the same way.
        setInterval(stop, windowMs),
      );
    },
    cancel() {
      stop();
    },
  });

  return new Response(body, {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Accel-Buffering': 'no',
    },
  });
}
