// A copy of `cloudflare-node` from `@opennextjs/aws` (4.1.15 and 4.2.2 have the same code), with one change
// in `write`: a chunk that arrives after the reader has gone is dropped instead of failing the Writable
// (#154, ADR-0091). Delete this file when upstream fixes it. Types are local because `@opennextjs/aws` is
// not a direct dependency of this app.
import { Writable } from 'node:stream';

// Response with null body status (101, 204, 205, or 304) cannot have a body.
const NULL_BODY_STATUSES = new Set([101, 204, 205, 304]);

type Prelude = { statusCode: number; cookies: string[]; headers: Record<string, string> };
type StreamCreator = {
  writeHeaders(prelude: Prelude): Writable;
  abortSignal?: AbortSignal;
  retainChunks?: boolean;
};
type OpenNextHandler = (
  event: unknown,
  options: { streamCreator: StreamCreator; waitUntil: (promise: Promise<unknown>) => void },
) => Promise<unknown>;
type Converter = { convertFrom(request: Request): Promise<unknown> };
type Env = Record<string, unknown>;
type Ctx = { waitUntil(promise: Promise<unknown>): void };

const handler =
  (openNextHandler: OpenNextHandler, converter: Converter) =>
  async (request: Request, env: Env, ctx: Ctx, abortSignal?: AbortSignal): Promise<Response> => {
    (globalThis as { process?: unknown }).process = process;
    // Cloudflare suggests not overriding process.env but applying the values to it.
    for (const [key, value] of Object.entries(env)) {
      if (typeof value === 'string') {
        process.env[key] = value;
      }
    }

    const internalEvent = await converter.convertFrom(request);
    const url = new URL(request.url);
    const { promise: promiseResponse, resolve: resolveResponse } =
      Promise.withResolvers<Response>();

    const streamCreator: StreamCreator = {
      writeHeaders(prelude) {
        const { statusCode, cookies, headers } = prelude;
        const responseHeaders = new Headers(headers);
        for (const cookie of cookies) {
          responseHeaders.append('Set-Cookie', cookie);
        }

        // Workaround to make PPR work with `wrangler dev` (cloudflare/workers-sdk#8004).
        if (url.hostname === 'localhost') {
          responseHeaders.set('Content-Encoding', 'identity');
        }

        if (NULL_BODY_STATUSES.has(statusCode)) {
          resolveResponse(new Response(null, { status: statusCode, headers: responseHeaders }));
          // A no-op Writable that discards all data.
          return new Writable({
            write(_chunk, _encoding, callback) {
              callback();
            },
          });
        }

        let controller!: ReadableStreamDefaultController<unknown>;
        const readable = new ReadableStream({
          start(c) {
            controller = c;
          },
        });
        resolveResponse(new Response(readable, { status: statusCode, headers: responseHeaders }));

        return new Writable({
          write(chunk, _encoding, callback) {
            // desiredSize is null once the stream is closed or errored: the reader has gone (it
            // cancelled, or the client disconnected). Drop the chunk; failing the Writable here would
            // throw an uncaught error that stops the worker.
            if (controller.desiredSize === null) {
              return callback();
            }
            try {
              controller.enqueue(chunk);
            } catch {
              // Closed between the check and the enqueue: same case.
            }
            callback();
          },
          final(callback) {
            controller.close();
            callback();
          },
          destroy(error, callback) {
            if (error) {
              controller.error(error);
            } else {
              try {
                controller.close();
              } catch {
                // Ignore "This ReadableStream is closed" error.
              }
            }
            callback(error);
          },
        });
      },
      // The original abort signal of the request, so `request.signal.onabort` works in route handlers.
      abortSignal,
      // No need to retain the chunks pushed to the response stream.
      retainChunks: false,
    };

    ctx.waitUntil(
      openNextHandler(internalEvent, { streamCreator, waitUntil: ctx.waitUntil.bind(ctx) }),
    );

    return promiseResponse;
  };

export default {
  wrapper: handler,
  name: 'cloudflare-node',
  supportStreaming: true,
};
