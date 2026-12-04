import { describe, it, expect, vi } from "vitest";
import attemptPost from "./index.js";

const call = (fetch: typeof globalThis.fetch) =>
	attemptPost({ endpoint: "https://listener.test/ping", body: '{"a":1}', fetch });

const answering = (status: number) => vi.fn(async () => new Response(null, { status })) as unknown as typeof globalThis.fetch;
const rejecting = (error: unknown) =>
	vi.fn(async () => {
		throw error;
	}) as unknown as typeof globalThis.fetch;

describe("attemptPost", () => {
	it.each([200, 201, 204, 299])("returns the status for %i", async (status) => {
		expect(await call(answering(status))).toEqual({ data: { status } });
	});

	it.each([302, 400, 404, 503])("returns REJECTED for %i", async (status) => {
		const result = await call(answering(status));
		expect(result.error?.code).toBe("REJECTED");
		expect(result.data).toBeUndefined();
	});

	it("returns TIMEOUT when the signal times out", async () => {
		const result = await call(rejecting(new DOMException("timed out", "TimeoutError")));
		expect(result.error?.code).toBe("TIMEOUT");
	});

	it("returns TIMEOUT on an abort", async () => {
		const result = await call(rejecting(new DOMException("aborted", "AbortError")));
		expect(result.error?.code).toBe("TIMEOUT");
	});

	it.each(["ENOTFOUND", "ECONNREFUSED", "redirect mode is set to error", "TLS failure"])(
		"returns UNREACHABLE for a %s rejection",
		async (message) => {
			const result = await call(rejecting(new TypeError(message)));
			expect(result.error?.code).toBe("UNREACHABLE");
		},
	);

	it("returns UNREACHABLE for a rejection that is not an Error", async () => {
		expect((await call(rejecting("boom"))).error?.code).toBe("UNREACHABLE");
	});

	it("does not throw when fetch throws synchronously", async () => {
		const fetch = vi.fn(() => {
			throw new Error("sync");
		}) as unknown as typeof globalThis.fetch;
		expect((await call(fetch)).error?.code).toBe("UNREACHABLE");
	});

	it("sends the JSON content type and user agent, no credentials, no redirect following and a signal", async () => {
		const fetch = vi.fn(async () => new Response(null, { status: 200 }));
		await call(fetch as unknown as typeof globalThis.fetch);
		const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
		expect(url).toBe("https://listener.test/ping");
		expect(init.method).toBe("POST");
		expect(init.body).toBe('{"a":1}');
		expect(init.headers).toEqual({ "Content-Type": "application/json", "User-Agent": "aidemd-mcp" });
		expect(init.credentials).toBe("omit");
		expect(init.redirect).toBe("error");
		expect(init.signal).toBeInstanceOf(AbortSignal);
	});

	it("limits the attempt with AbortSignal.timeout(4000)", async () => {
		const timeout = vi.spyOn(AbortSignal, "timeout");
		await call(answering(200));
		expect(timeout).toHaveBeenCalledWith(4000);
		timeout.mockRestore();
	});

	it("cancels the response body", async () => {
		const cancel = vi.fn(async () => undefined);
		const fetch = vi.fn(async () => ({ status: 200, body: { cancel } })) as unknown as typeof globalThis.fetch;
		await call(fetch);
		expect(cancel).toHaveBeenCalledOnce();
	});
});
