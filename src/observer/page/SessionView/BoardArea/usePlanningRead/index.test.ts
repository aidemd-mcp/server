import { Text } from "ink";
import { render } from "ink-testing-library";
import { createElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ApiResult, BoardView, PlanningData, PlanningState } from "@/observer/page/types/index.js";

vi.mock("@/observer/page/api/fetchBacklog/index.js", () => ({ default: vi.fn() }));
vi.mock("@/observer/page/api/fetchEpics/index.js", () => ({ default: vi.fn() }));
vi.mock("@/observer/page/api/fetchRoadmap/index.js", () => ({ default: vi.fn() }));

import fetchBacklog from "@/observer/page/api/fetchBacklog/index.js";
import fetchEpics from "@/observer/page/api/fetchEpics/index.js";
import fetchRoadmap from "@/observer/page/api/fetchRoadmap/index.js";
import LANDING_LIMIT from "@/observer/page/__fixtures__/LANDING_LIMIT/index.js";
import makeFence from "@/observer/page/__fixtures__/makeFence/index.js";
import usePlanningRead from "./index.js";

const mockBacklog = fetchBacklog as ReturnType<typeof vi.fn>;
const mockEpics = fetchEpics as ReturnType<typeof vi.fn>;
const mockRoadmap = fetchRoadmap as ReturnType<typeof vi.fn>;

type Props = { view: BoardView; statusAt: string | null };

/** An unavailable-board answer whose detail names the call, so tests can tell answers apart. */
function unavailable(detail: string): PlanningData {
	return { state: "unavailable", reason: "no-kanban-tag", detail, hint: "Report the folder." };
}

function makeAnswer(detail: string): ApiResult<PlanningData> {
	return { ok: true, data: unavailable(detail) };
}

/** Mounts `usePlanningRead` for one project and exposes the latest state. Timers and the clock are fake; `settle` waits, in real time, until every update so far has landed. */
function mount(initial: Props) {
	const latest: { state: PlanningState | null } = { state: null };
	const fence = makeFence();
	function Probe(props: Props) {
		latest.state = usePlanningRead({ ...props, token: "tok", projectKey: "demo" });
		fence.useFence();
		return createElement(Text, null, latest.state.state);
	}
	const view = render(createElement(Probe, initial));
	return {
		view,
		rerender: (next: Props) => view.rerender(createElement(Probe, next)),
		settle: fence.settle,
		get state(): PlanningState {
			if (latest.state === null) throw new Error("hook did not run");
			return latest.state;
		},
	};
}

describe("usePlanningRead", () => {
	beforeEach(() => {
		vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
		vi.clearAllMocks();
		mockBacklog.mockResolvedValue(makeAnswer("backlog"));
		mockEpics.mockResolvedValue(makeAnswer("epics"));
		mockRoadmap.mockResolvedValue(makeAnswer("roadmap"));
	});

	afterEach(() => {
		vi.useRealTimers();
	});

	it("fetches nothing for the board and stays idle", async () => {
		const probe = mount({ view: "board", statusAt: "t0" });
		await probe.settle();
		probe.rerender({ view: "board", statusAt: "t1" });
		await probe.settle();
		await vi.advanceTimersByTimeAsync(5000);

		expect(probe.state).toEqual({ state: "idle" });
		expect(mockBacklog).not.toHaveBeenCalled();
		expect(mockEpics).not.toHaveBeenCalled();
		expect(mockRoadmap).not.toHaveBeenCalled();
		probe.view.unmount();
	});

	it("fetches once when a view opens, loading first and ready with the data after", async () => {
		const probe = mount({ view: "backlog", statusAt: "t0" });
		expect(probe.state).toEqual({ state: "loading" });

		await expect.poll(() => probe.state, LANDING_LIMIT).toEqual({ state: "ready", data: unavailable("backlog"), refreshing: false });
		expect(mockBacklog).toHaveBeenCalledTimes(1);
		expect(mockBacklog).toHaveBeenCalledWith({ token: "tok", projectKey: "demo" });
		probe.view.unmount();
	});

	it.each([
		["epics", mockEpics],
		["roadmap", mockRoadmap],
	] as const)("reads the %s route for its view", async (view, mock) => {
		const probe = mount({ view, statusAt: null });
		await probe.settle();

		expect(mock).toHaveBeenCalledTimes(1);
		probe.view.unmount();
	});

	it("makes one trailing read for frames 500 ms apart, at the end of the 2 000 ms window", async () => {
		const probe = mount({ view: "backlog", statusAt: "t0" });
		await probe.settle();

		await vi.advanceTimersByTimeAsync(500);
		probe.rerender({ view: "backlog", statusAt: "t1" });
		await vi.advanceTimersByTimeAsync(500);
		probe.rerender({ view: "backlog", statusAt: "t2" });
		await probe.settle();
		expect(mockBacklog).toHaveBeenCalledTimes(1);

		await vi.advanceTimersByTimeAsync(999);
		expect(mockBacklog).toHaveBeenCalledTimes(1);
		await vi.advanceTimersByTimeAsync(1);
		await probe.settle();
		expect(mockBacklog).toHaveBeenCalledTimes(2);
		probe.view.unmount();
	});

	it("reads at once for a frame that arrives after the window", async () => {
		const probe = mount({ view: "backlog", statusAt: "t0" });
		await probe.settle();

		await vi.advanceTimersByTimeAsync(2500);
		probe.rerender({ view: "backlog", statusAt: "t1" });
		await probe.settle();

		expect(mockBacklog).toHaveBeenCalledTimes(2);
		probe.view.unmount();
	});

	it("keeps the last data on screen, refreshing, while a re-read is in flight", async () => {
		const probe = mount({ view: "backlog", statusAt: "t0" });
		await expect.poll(() => probe.state, LANDING_LIMIT).toEqual({ state: "ready", data: unavailable("backlog"), refreshing: false });
		let resolveSecond: (result: ApiResult<PlanningData>) => void = () => {};
		mockBacklog.mockReturnValueOnce(new Promise((resolve) => (resolveSecond = resolve)));

		await vi.advanceTimersByTimeAsync(2500);
		probe.rerender({ view: "backlog", statusAt: "t1" });
		await expect.poll(() => probe.state, LANDING_LIMIT).toEqual({ state: "ready", data: unavailable("backlog"), refreshing: true });

		resolveSecond(makeAnswer("second"));
		await expect.poll(() => probe.state, LANDING_LIMIT).toEqual({ state: "ready", data: unavailable("second"), refreshing: false });
		probe.view.unmount();
	});

	it("keeps the last data in the error state when a re-read fails", async () => {
		const probe = mount({ view: "backlog", statusAt: "t0" });
		await expect.poll(() => probe.state, LANDING_LIMIT).toEqual({ state: "ready", data: unavailable("backlog"), refreshing: false });
		mockBacklog.mockResolvedValueOnce({ ok: false, status: 500, message: "boom" });

		await vi.advanceTimersByTimeAsync(2500);
		probe.rerender({ view: "backlog", statusAt: "t1" });
		await expect.poll(() => probe.state, LANDING_LIMIT).toEqual({ state: "error", message: "boom", data: unavailable("backlog") });
		probe.view.unmount();
	});

	it("reports an error with no data when the first read fails", async () => {
		mockBacklog.mockResolvedValueOnce({ ok: false, status: 0, message: "The observer could not be reached." });
		const probe = mount({ view: "backlog", statusAt: null });
		await expect.poll(() => probe.state, LANDING_LIMIT).toEqual({ state: "error", message: "The observer could not be reached.", data: null });
		probe.view.unmount();
	});

	it("ignores a late response after the view switched, and cancels the pending trailing read", async () => {
		let resolveBacklog: (result: ApiResult<PlanningData>) => void = () => {};
		mockBacklog.mockReturnValueOnce(new Promise((resolve) => (resolveBacklog = resolve)));
		const probe = mount({ view: "backlog", statusAt: "t0" });
		await probe.settle();

		probe.rerender({ view: "backlog", statusAt: "t1" });
		probe.rerender({ view: "epics", statusAt: "t1" });
		await expect.poll(() => probe.state, LANDING_LIMIT).toEqual({ state: "ready", data: unavailable("epics"), refreshing: false });
		resolveBacklog(makeAnswer("late backlog"));
		await probe.settle();

		expect(probe.state).toEqual({ state: "ready", data: unavailable("epics"), refreshing: false });
		await vi.advanceTimersByTimeAsync(5000);
		expect(mockBacklog).toHaveBeenCalledTimes(1);
		probe.view.unmount();
	});

	it("goes idle and stops reading when the view returns to the board", async () => {
		const probe = mount({ view: "roadmap", statusAt: "t0" });
		await probe.settle();

		probe.rerender({ view: "board", statusAt: "t0" });
		probe.rerender({ view: "board", statusAt: "t1" });
		await vi.advanceTimersByTimeAsync(5000);

		expect(probe.state).toEqual({ state: "idle" });
		expect(mockRoadmap).toHaveBeenCalledTimes(1);
		probe.view.unmount();
	});
});
