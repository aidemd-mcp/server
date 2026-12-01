import { Text } from "ink";
import { render } from "ink-testing-library";
import { createElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ApiResult, LiveRead } from "@/observer/page/types/index.js";
import LANDING_LIMIT from "@/observer/page/__fixtures__/LANDING_LIMIT/index.js";
import makeFence from "@/observer/page/__fixtures__/makeFence/index.js";
import useLiveRead from "./index.js";

type Props = { readKey: string | null; refreshAt: string | null };

const load = vi.fn<(key: string) => Promise<ApiResult<string>>>();

/** Mounts `useLiveRead` and exposes the latest state. Timers and the clock are fake; `settle` waits, in real time, until every update so far has landed. */
function mount(initial: Props) {
	const latest: { state: LiveRead<string> | null } = { state: null };
	const fence = makeFence();
	function Probe(props: Props) {
		latest.state = useLiveRead({ key: props.readKey, load: () => load(props.readKey ?? ""), refreshAt: props.refreshAt });
		fence.useFence();
		return createElement(Text, null, latest.state.state);
	}
	const view = render(createElement(Probe, initial));
	return {
		view,
		rerender: (next: Props) => view.rerender(createElement(Probe, next)),
		settle: fence.settle,
		get state(): LiveRead<string> {
			if (latest.state === null) throw new Error("hook did not run");
			return latest.state;
		},
	};
}

describe("useLiveRead", () => {
	beforeEach(() => {
		vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
		vi.clearAllMocks();
		load.mockImplementation((key) => Promise.resolve({ ok: true, data: `data of ${key}` }));
	});

	afterEach(() => {
		vi.useRealTimers();
	});

	it("reads nothing and stays idle for a null key, however many frames arrive", async () => {
		const probe = mount({ readKey: null, refreshAt: "t0" });
		await probe.settle();
		probe.rerender({ readKey: null, refreshAt: "t1" });
		await probe.settle();
		await vi.advanceTimersByTimeAsync(5000);

		expect(probe.state).toEqual({ state: "idle" });
		expect(load).not.toHaveBeenCalled();
		probe.view.unmount();
	});

	it("reads when the key first shows and again when a frame moves after the window", async () => {
		const probe = mount({ readKey: "a", refreshAt: "t0" });
		expect(probe.state).toEqual({ state: "loading" });
		await expect.poll(() => probe.state, LANDING_LIMIT).toEqual({ state: "ready", data: "data of a", refreshing: false });

		await vi.advanceTimersByTimeAsync(2500);
		probe.rerender({ readKey: "a", refreshAt: "t1" });
		await probe.settle();

		expect(load).toHaveBeenCalledTimes(2);
		probe.view.unmount();
	});

	it("drops the old data and reads again when the key changes, ignoring the old key's late answer", async () => {
		let resolveA: (result: ApiResult<string>) => void = () => {};
		load.mockReturnValueOnce(new Promise((resolve) => (resolveA = resolve)));
		const probe = mount({ readKey: "a", refreshAt: null });
		await probe.settle();

		probe.rerender({ readKey: "b", refreshAt: null });
		expect(probe.state).toEqual({ state: "loading" });
		await expect.poll(() => probe.state, LANDING_LIMIT).toEqual({ state: "ready", data: "data of b", refreshing: false });
		resolveA({ ok: true, data: "late a" });
		await probe.settle();

		expect(probe.state).toEqual({ state: "ready", data: "data of b", refreshing: false });
		expect(load).toHaveBeenCalledTimes(2);
		probe.view.unmount();
	});

	it("goes idle and stops reading when the key becomes null, cancelling the trailing read", async () => {
		const probe = mount({ readKey: "a", refreshAt: "t0" });
		await probe.settle();
		probe.rerender({ readKey: "a", refreshAt: "t1" });

		probe.rerender({ readKey: null, refreshAt: "t1" });
		await vi.advanceTimersByTimeAsync(5000);

		expect(probe.state).toEqual({ state: "idle" });
		expect(load).toHaveBeenCalledTimes(1);
		probe.view.unmount();
	});

	it("keeps the last data in the error state when a re-read fails", async () => {
		const probe = mount({ readKey: "a", refreshAt: "t0" });
		await expect.poll(() => probe.state, LANDING_LIMIT).toEqual({ state: "ready", data: "data of a", refreshing: false });
		load.mockResolvedValueOnce({ ok: false, status: 500, message: "boom" });

		await vi.advanceTimersByTimeAsync(2500);
		probe.rerender({ readKey: "a", refreshAt: "t1" });
		await expect.poll(() => probe.state, LANDING_LIMIT).toEqual({ state: "error", message: "boom", data: "data of a" });
		probe.view.unmount();
	});
});
