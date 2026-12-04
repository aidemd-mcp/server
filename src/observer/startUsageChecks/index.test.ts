import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../runUsagePass/index.js", () => ({ default: vi.fn().mockResolvedValue(undefined) }));

import runUsagePass from "../runUsagePass/index.js";
import startUsageChecks from "./index.js";

const HOUR = 3_600_000;

beforeEach(() => {
	vi.useFakeTimers();
});

afterEach(() => {
	vi.useRealTimers();
});

describe("startUsageChecks", () => {
	it("runs one pass at start", () => {
		const runPass = vi.fn().mockResolvedValue(undefined);
		const { stop } = startUsageChecks({ runPass });
		expect(runPass).toHaveBeenCalledTimes(1);
		stop();
	});

	it("runs a pass at each hour after", async () => {
		const runPass = vi.fn().mockResolvedValue(undefined);
		const { stop } = startUsageChecks({ runPass });
		await vi.advanceTimersByTimeAsync(HOUR);
		expect(runPass).toHaveBeenCalledTimes(2);
		await vi.advanceTimersByTimeAsync(HOUR);
		expect(runPass).toHaveBeenCalledTimes(3);
		stop();
	});

	it("skips a tick while the previous pass is still pending", async () => {
		let release: () => void = () => undefined;
		const runPass = vi.fn().mockImplementation(() => new Promise<void>((resolve) => (release = resolve)));
		const { stop } = startUsageChecks({ runPass });
		await vi.advanceTimersByTimeAsync(HOUR * 2);
		expect(runPass).toHaveBeenCalledTimes(1);
		release();
		await vi.advanceTimersByTimeAsync(HOUR);
		expect(runPass).toHaveBeenCalledTimes(2);
		stop();
	});

	it("does not keep the process alive", () => {
		const spy = vi.spyOn(globalThis, "setInterval");
		const { stop } = startUsageChecks({ runPass: vi.fn().mockResolvedValue(undefined) });
		const timer = spy.mock.results[0]!.value as { hasRef: () => boolean };
		expect(timer.hasRef()).toBe(false);
		stop();
		spy.mockRestore();
	});

	it("stops running passes after stop()", async () => {
		const runPass = vi.fn().mockResolvedValue(undefined);
		const { stop } = startUsageChecks({ runPass });
		stop();
		await vi.advanceTimersByTimeAsync(HOUR * 3);
		expect(runPass).toHaveBeenCalledTimes(1);
	});

	it("keeps ticking after a pass rejects", async () => {
		const runPass = vi.fn().mockRejectedValue(new Error("boom"));
		const { stop } = startUsageChecks({ runPass });
		await vi.advanceTimersByTimeAsync(HOUR * 2);
		expect(runPass).toHaveBeenCalledTimes(3);
		stop();
	});

	it("defaults to the real pass and an hourly interval", async () => {
		const mockPass = runUsagePass as ReturnType<typeof vi.fn>;
		mockPass.mockClear();
		const { stop } = startUsageChecks();
		expect(mockPass).toHaveBeenCalledTimes(1);
		await vi.advanceTimersByTimeAsync(HOUR);
		expect(mockPass).toHaveBeenCalledTimes(2);
		stop();
	});
});
