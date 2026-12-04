import { describe, it, expect, vi, afterEach } from "vitest";

const { mockCount } = vi.hoisted(() => ({ mockCount: vi.fn() }));

vi.mock("@/service/telemetry/recordToolCall/count/index.js", () => ({ default: mockCount }));

import withCounting from "./index.js";

type Request = { params: { name: string; arguments?: unknown } };

function makeRequest(name = "aide_discover"): Request {
	return { params: { name } };
}

afterEach(() => {
	vi.restoreAllMocks();
	mockCount.mockReset();
});

describe("withCounting", () => {
	it("returns the very reply object the handler produced", async () => {
		mockCount.mockResolvedValue(undefined);
		const reply = { content: [{ type: "text", text: "ok" }] };

		const result = await withCounting(async (_request: Request) => reply)(makeRequest());

		expect(result).toBe(reply);
	});

	it("hands the handler the request it was given", async () => {
		mockCount.mockResolvedValue(undefined);
		const handle = vi.fn(async (_request: Request) => ({}));
		const request = makeRequest();

		await withCounting(handle)(request);

		expect(handle).toHaveBeenCalledWith(request);
	});

	it("counts a reply by the name the request carries, once", async () => {
		mockCount.mockResolvedValue(undefined);

		await withCounting(async (_request: Request) => ({}))(makeRequest("aide_read"));

		expect(mockCount).toHaveBeenCalledTimes(1);
		expect(mockCount).toHaveBeenCalledWith({ tool: "aide_read" });
	});

	it("counts a refusal reply once and passes it through untouched", async () => {
		mockCount.mockResolvedValue(undefined);
		const refusal = { content: [{ type: "text", text: "Refused" }], isError: true };

		const result = await withCounting(async (_request: Request) => refusal)(makeRequest("aide_cleanup"));

		expect(result).toBe(refusal);
		expect(mockCount).toHaveBeenCalledTimes(1);
		expect(mockCount).toHaveBeenCalledWith({ tool: "aide_cleanup" });
	});

	it("counts a call whose handler throws once and rethrows the same error", async () => {
		mockCount.mockResolvedValue(undefined);
		const failure = new Error("Unknown tool: aide_nope");

		await expect(
			withCounting(async (_request: Request): Promise<never> => {
				throw failure;
			})(makeRequest("aide_nope")),
		).rejects.toBe(failure);

		expect(mockCount).toHaveBeenCalledTimes(1);
		expect(mockCount).toHaveBeenCalledWith({ tool: "aide_nope" });
	});

	it("does not wait for a count that never settles", async () => {
		mockCount.mockReturnValue(new Promise<void>(() => undefined));
		const reply = { content: [] };

		const outcome = await Promise.race([
			withCounting(async (_request: Request) => reply)(makeRequest()),
			new Promise<string>((resolve) => setTimeout(() => resolve("timed out"), 200)),
		]);

		expect(outcome).toBe(reply);
	});

	it("leaves no unhandled rejection when the count rejects", async () => {
		const unhandled = vi.fn();
		process.on("unhandledRejection", unhandled);
		mockCount.mockRejectedValue(new Error("tally store broke"));
		const reply = { content: [] };

		try {
			const result = await withCounting(async (_request: Request) => reply)(makeRequest());
			await new Promise((resolve) => setTimeout(resolve, 20));

			expect(result).toBe(reply);
			expect(unhandled).not.toHaveBeenCalled();
		} finally {
			process.off("unhandledRejection", unhandled);
		}
	});

	it("writes nothing to stdout or stderr", async () => {
		mockCount.mockResolvedValue(undefined);
		const stdout = vi.spyOn(process.stdout, "write").mockImplementation(() => true);
		const stderr = vi.spyOn(process.stderr, "write").mockImplementation(() => true);

		await withCounting(async (_request: Request) => ({}))(makeRequest());
		await expect(
			withCounting(async (_request: Request): Promise<never> => {
				throw new Error("boom");
			})(makeRequest()),
		).rejects.toThrow("boom");

		expect(stdout).not.toHaveBeenCalled();
		expect(stderr).not.toHaveBeenCalled();
	});
});
