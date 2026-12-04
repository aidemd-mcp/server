import type { PingResult } from "@/service/telemetry/types/index.js";

const ATTEMPT_LIMIT_MS = 4000;

/**
 * Makes one POST of `body` to `endpoint` within 4000 ms (brief commitment 14):
 * JSON content type, `User-Agent: aidemd-mcp`, no credentials, and a redirect
 * is an error rather than followed, so the payload cannot reach a host the
 * endpoint constant does not name. The response body is cancelled so the
 * socket is freed.
 *
 * Never throws. Error codes:
 * - `REJECTED`: the listener answered with a status outside 2xx.
 * - `TIMEOUT`: the request ran past its limit or was aborted.
 * - `UNREACHABLE`: any other failure to complete the request (DNS, refused connection, redirect, TLS).
 */
export default async function attemptPost({
	endpoint,
	body,
	fetch,
}: {
	endpoint: string;
	body: string;
	fetch: typeof globalThis.fetch;
}): Promise<PingResult> {
	try {
		const response = await fetch(endpoint, {
			method: "POST",
			headers: { "Content-Type": "application/json", "User-Agent": "aidemd-mcp" },
			body,
			credentials: "omit",
			redirect: "error",
			signal: AbortSignal.timeout(ATTEMPT_LIMIT_MS),
		});
		await response.body?.cancel().catch(() => undefined);
		if (response.status >= 200 && response.status < 300) return { data: { status: response.status } };
		return { error: { code: "REJECTED", message: `The listener answered ${response.status}.` } };
	} catch (cause) {
		const name = cause instanceof Error ? cause.name : "";
		if (name === "TimeoutError" || name === "AbortError") {
			return { error: { code: "TIMEOUT", message: `The listener did not answer within ${ATTEMPT_LIMIT_MS} ms.` } };
		}
		return { error: { code: "UNREACHABLE", message: "The listener could not be reached." } };
	}
}
