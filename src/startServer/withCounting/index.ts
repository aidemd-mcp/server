import count from "@/service/telemetry/recordToolCall/count/index.js";

/**
 * Wraps the server's tool-call handler so each call it answers is counted for
 * usage telemetry, and nothing else about the call changes.
 *
 * The count starts after the handler has settled, a reply, a refusal reply or
 * a thrown error alike, and is never awaited: the reply (or the error) goes
 * out as the very same value, however slow or broken the tally store is. It
 * writes nothing to stdout or stderr.
 */
export default function withCounting<Request extends { params: { name: string } }, Reply>(
	handle: (request: Request) => Promise<Reply>,
): (request: Request) => Promise<Reply> {
	return async (request) => {
		try {
			return await handle(request);
		} finally {
			count({ tool: request.params.name }).catch(() => undefined);
		}
	};
}
