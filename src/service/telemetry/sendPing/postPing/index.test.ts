import { describe, it, expect, vi, beforeEach } from "vitest";
import type { UsagePayload } from "@/service/telemetry/types/index.js";

const endpoint = vi.hoisted(() => ({ value: "https://listener.test/ping" as string | null }));
vi.mock("@/service/telemetry/sendPing/listenerEndpoint/index.js", () => ({
	get default() {
		return endpoint.value;
	},
}));

import postPing from "./index.js";

const payload = { schema: 1, installId: "id", day: "2026-12-02" } as UsagePayload;
const status = (code: number) => async () => new Response(null, { status: code });
const reject = (error: Error) => async () => {
	throw error;
};
const asFetch = (fn: unknown) => fn as typeof globalThis.fetch;
const noWait = async () => undefined;

beforeEach(() => {
	endpoint.value = "https://listener.test/ping";
});

describe("postPing", () => {
	it("makes one call when the first try answers 200", async () => {
		const fetch = vi.fn(status(200));
		const wait = vi.fn(noWait);

		const result = await postPing({ payload, fetch: asFetch(fetch), wait });

		expect(result).toEqual({ data: { status: 200 } });
		expect(fetch).toHaveBeenCalledTimes(1);
		expect(wait).not.toHaveBeenCalled();
		expect(fetch.mock.calls[0]).toEqual([
			"https://listener.test/ping",
			expect.objectContaining({ body: JSON.stringify(payload) }),
		]);
	});

	it("retries once after 1000 ms when the first try answers 503, and succeeds", async () => {
		const order: string[] = [];
		const fetch = vi.fn(async () => {
			order.push("fetch");
			return new Response(null, { status: order.length === 1 ? 503 : 200 });
		});
		const wait = vi.fn(async (ms: number) => {
			order.push(`wait ${ms}`);
		});

		const result = await postPing({ payload, fetch: asFetch(fetch), wait });

		expect(result).toEqual({ data: { status: 200 } });
		expect(order).toEqual(["fetch", "wait 1000", "fetch"]);
	});

	it("returns TIMEOUT after exactly two calls when both time out", async () => {
		const fetch = vi.fn(reject(new DOMException("timed out", "TimeoutError")));
		const wait = vi.fn(noWait);

		const result = await postPing({ payload, fetch: asFetch(fetch), wait });

		expect(result.error?.code).toBe("TIMEOUT");
		expect(fetch).toHaveBeenCalledTimes(2);
		expect(wait).toHaveBeenCalledTimes(1);
	});

	it("returns UNREACHABLE after two DNS rejections", async () => {
		const fetch = vi.fn(reject(new TypeError("getaddrinfo ENOTFOUND")));

		const result = await postPing({ payload, fetch: asFetch(fetch), wait: noWait });

		expect(result.error?.code).toBe("UNREACHABLE");
		expect(fetch).toHaveBeenCalledTimes(2);
	});

	it("returns the last result: REJECTED stays REJECTED after the retry", async () => {
		const fetch = vi.fn(status(500));
		const result = await postPing({ payload, fetch: asFetch(fetch), wait: noWait });
		expect(result.error?.code).toBe("REJECTED");
		expect(fetch).toHaveBeenCalledTimes(2);
	});

	it("does not follow a redirect: it asks fetch to error, and the rejection is UNREACHABLE", async () => {
		const fetch = vi.fn(reject(new TypeError("redirect mode is set to error")));

		const result = await postPing({ payload, fetch: asFetch(fetch), wait: noWait });

		const init = (fetch.mock.calls[0] as unknown as [string, RequestInit])[1];
		expect(init.redirect).toBe("error");
		expect(result.error?.code).toBe("UNREACHABLE");
	});

	it("sends the JSON content type and user agent and no cookie or authorization header", async () => {
		const fetch = vi.fn(status(200));
		await postPing({ payload, fetch: asFetch(fetch), wait: noWait });

		const init = (fetch.mock.calls[0] as unknown as [string, RequestInit])[1];
		const headers = init.headers as Record<string, string>;
		const names = Object.keys(headers).map((key) => key.toLowerCase());
		expect(headers["Content-Type"]).toBe("application/json");
		expect(headers["User-Agent"]).toBe("aidemd-mcp");
		expect(names).not.toContain("cookie");
		expect(names).not.toContain("authorization");
		expect(init.credentials).toBe("omit");
	});

	it("makes no request and answers UNREACHABLE when the endpoint is null", async () => {
		endpoint.value = null;
		const fetch = vi.fn(status(200));
		const wait = vi.fn(noWait);

		const result = await postPing({ payload, fetch: asFetch(fetch), wait });

		expect(result).toEqual({ error: { code: "UNREACHABLE", message: "No listener endpoint in this build." } });
		expect(fetch).not.toHaveBeenCalled();
		expect(wait).not.toHaveBeenCalled();
	});

	it("never rejects even when fetch throws synchronously", async () => {
		const fetch = vi.fn(() => {
			throw new Error("sync");
		});

		const result = await postPing({ payload, fetch: asFetch(fetch), wait: noWait });

		expect(result.error?.code).toBe("UNREACHABLE");
		expect(fetch).toHaveBeenCalledTimes(2);
	});
});
