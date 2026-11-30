import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import retryLocked from "./index.js";

function codeError(code: string): NodeJS.ErrnoException {
	return Object.assign(new Error(code), { code });
}

beforeEach(() => {
	vi.useFakeTimers();
});

afterEach(() => {
	vi.useRealTimers();
});

describe("retryLocked", () => {
	it("returns the result of an operation that succeeds at once, without waiting", async () => {
		const run = vi.fn().mockResolvedValue("done");
		expect(await retryLocked({ run })).toBe("done");
		expect(run).toHaveBeenCalledTimes(1);
	});

	it.each(["EPERM", "EACCES", "EBUSY"])("retries %s and succeeds on a later try", async (code) => {
		const run = vi.fn().mockRejectedValueOnce(codeError(code)).mockRejectedValueOnce(codeError(code)).mockResolvedValue("ok");
		const result = retryLocked({ run });
		await vi.runAllTimersAsync();
		expect(await result).toBe("ok");
		expect(run).toHaveBeenCalledTimes(3);
	});

	it("waits 100, 200 and 400 ms between tries", async () => {
		const run = vi.fn().mockRejectedValue(codeError("EBUSY"));
		const result = retryLocked({ run }).catch((error) => error);

		expect(run).toHaveBeenCalledTimes(1);
		await vi.advanceTimersByTimeAsync(99);
		expect(run).toHaveBeenCalledTimes(1);
		await vi.advanceTimersByTimeAsync(1);
		expect(run).toHaveBeenCalledTimes(2);
		await vi.advanceTimersByTimeAsync(199);
		expect(run).toHaveBeenCalledTimes(2);
		await vi.advanceTimersByTimeAsync(1);
		expect(run).toHaveBeenCalledTimes(3);
		await vi.advanceTimersByTimeAsync(399);
		expect(run).toHaveBeenCalledTimes(3);
		await vi.advanceTimersByTimeAsync(1);
		expect(run).toHaveBeenCalledTimes(4);

		expect(await result).toBeInstanceOf(Error);
	});

	it("tries four times at most and throws the last error", async () => {
		const errors = ["EPERM", "EACCES", "EBUSY", "EPERM"].map(codeError);
		const run = vi.fn();
		for (const error of errors) run.mockRejectedValueOnce(error);
		const result = retryLocked({ run }).catch((error) => error);
		await vi.runAllTimersAsync();
		expect(await result).toBe(errors[3]);
		expect(run).toHaveBeenCalledTimes(4);
	});

	it("throws any other error at once, without retrying", async () => {
		const error = codeError("ENOENT");
		const run = vi.fn().mockRejectedValue(error);
		await expect(retryLocked({ run })).rejects.toBe(error);
		expect(run).toHaveBeenCalledTimes(1);
	});

	it("throws an error without a code at once", async () => {
		const run = vi.fn().mockRejectedValue(new Error("plain"));
		await expect(retryLocked({ run })).rejects.toThrow("plain");
		expect(run).toHaveBeenCalledTimes(1);
	});
});
