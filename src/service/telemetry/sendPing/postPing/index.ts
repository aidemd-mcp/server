import listenerEndpoint from "@/service/telemetry/sendPing/listenerEndpoint/index.js";
import attemptPost from "@/service/telemetry/sendPing/postPing/attemptPost/index.js";
import type { PingResult, UsagePayload } from "@/service/telemetry/types/index.js";

const RETRY_PAUSE_MS = 1000;

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Posts one day's payload to the listener: one try, then, on any failure, one
 * retry after 1000 ms, and the last result is returned (brief commitment 14).
 * Nothing is queued or written; a failed day is dropped by the caller.
 *
 * With no endpoint in this build (`listenerEndpoint` is `null`, commitment 30)
 * no request is made. `fetch` and `wait` are injectable for tests.
 *
 * Never throws. Error codes (from the last attempt, or `UNREACHABLE` with no endpoint):
 * - `TIMEOUT`: the attempt ran past its 4000 ms limit.
 * - `UNREACHABLE`: no listener in this build, or the request could not be completed.
 * - `REJECTED`: the listener answered with a non-2xx status.
 */
export default async function postPing({
	payload,
	fetch = globalThis.fetch,
	wait = sleep,
}: {
	payload: UsagePayload;
	fetch?: typeof globalThis.fetch;
	wait?: (ms: number) => Promise<void>;
}): Promise<PingResult> {
	if (listenerEndpoint === null) {
		return { error: { code: "UNREACHABLE", message: "No listener endpoint in this build." } };
	}
	const body = JSON.stringify(payload);
	const first = await attemptPost({ endpoint: listenerEndpoint, body, fetch });
	if (first.error === undefined) return first;
	await wait(RETRY_PAUSE_MS);
	return attemptPost({ endpoint: listenerEndpoint, body, fetch });
}
