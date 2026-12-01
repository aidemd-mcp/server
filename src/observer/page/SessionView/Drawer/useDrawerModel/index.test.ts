import { Text } from "ink";
import { render } from "ink-testing-library";
import { createElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/observer/page/api/fetchFile/index.js", () => ({ default: vi.fn() }));
vi.mock("@/observer/page/api/fetchTask/index.js", () => ({ default: vi.fn() }));
vi.mock("@/observer/page/api/fetchSprint/index.js", () => ({ default: vi.fn() }));

import fetchFile from "@/observer/page/api/fetchFile/index.js";
import fetchSprint from "@/observer/page/api/fetchSprint/index.js";
import fetchTask from "@/observer/page/api/fetchTask/index.js";
import type { DrawerContext, DrawerItem, DrawerModel, Fetched } from "@/observer/page/types/index.js";
import LANDING_LIMIT from "@/observer/page/__fixtures__/LANDING_LIMIT/index.js";
import makeContext from "@/observer/page/__fixtures__/makeContext/index.js";
import makeEvent from "@/observer/page/__fixtures__/makeEvent/index.js";
import makeFence from "@/observer/page/__fixtures__/makeFence/index.js";
import makeStatus from "@/observer/page/__fixtures__/makeStatus/index.js";
import SCORE_NODE from "@/observer/page/__fixtures__/SCORE_NODE/index.js";
import useDrawerModel from "./index.js";

const file = fetchFile as ReturnType<typeof vi.fn>;
const task = fetchTask as ReturnType<typeof vi.fn>;
const sprint = fetchSprint as ReturnType<typeof vi.fn>;

/** Mounts `useDrawerModel` and exposes the latest value it returned. */
function mount({ item, context }: { item: DrawerItem; context: DrawerContext }) {
	const latest: { model: Fetched<DrawerModel> | null } = { model: null };
	function Probe() {
		latest.model = useDrawerModel({ item, context });
		return createElement(Text, null, latest.model.state);
	}
	const view = render(createElement(Probe));
	return {
		view,
		get model(): Fetched<DrawerModel> {
			if (latest.model === null) throw new Error("hook did not run");
			return latest.model;
		},
	};
}

const WITH_TREE = makeContext({ status: makeStatus({ tree: [SCORE_NODE] }) });

beforeEach(() => {
	vi.clearAllMocks();
	file.mockImplementation(({ path }: { path: string }) => Promise.resolve({ ok: true, data: { path, text: path.endsWith("plan.aide") ? "### 1. First\n\n- [ ] First\n" : path.endsWith("todo.aide") ? "- [ ] a.ts:1 — broken\n" : "" } }));
});

describe("useDrawerModel", () => {
	it("reads a module's listed files with the link's token and project, loading until they arrive, then builds the drawer", async () => {
		const probe = mount({ item: { kind: "module", folder: "src/tools/score" }, context: WITH_TREE });
		expect(probe.model).toEqual({ state: "loading" });

		await expect.poll(() => probe.model, LANDING_LIMIT).toMatchObject({ state: "ready", data: { kind: "Module", title: "src/tools/score" } });
		expect(file).toHaveBeenCalledTimes(3);
		for (const path of ["src/tools/score/.aide", "src/tools/score/plan.aide", "src/tools/score/todo.aide"]) {
			expect(file).toHaveBeenCalledWith({ token: "tok", projectKey: "proj", path });
		}
		probe.view.unmount();
	});

	it("opens an AIDE file as its module, with that file open first", async () => {
		const probe = mount({ item: { kind: "file", path: "src/tools/score/todo.aide" }, context: WITH_TREE });
		await expect.poll(() => probe.model, LANDING_LIMIT).toMatchObject({ state: "ready", data: { kind: "Module", sections: { open: "todo" } } });
		probe.view.unmount();
	});

	it("reads a task through fetchTask", async () => {
		task.mockResolvedValue({
			ok: true,
			data: { slug: "fix-it", column: "todo", markdown: "# Fix it\n", task: { state: "readable", slug: "fix-it", column: "todo", title: "Fix it", priority: "p2", tags: [], inSession: false } },
		});
		const probe = mount({ item: { kind: "task", slug: "fix-it" }, context: WITH_TREE });
		await expect.poll(() => probe.model, LANDING_LIMIT).toMatchObject({ state: "ready", data: { kind: "Task", title: "Fix it", meta: "fix-it", taskChips: { column: "Todo", priority: "p2", type: null } } });
		expect(task).toHaveBeenCalledWith({ token: "tok", projectKey: "proj", slug: "fix-it" });
		probe.view.unmount();
	});

	it("shows the observer's message as the drawer's one block when a read fails, not an error state", async () => {
		task.mockResolvedValue({ ok: false, status: 404, message: "Task not found" });
		const probe = mount({ item: { kind: "task", slug: "gone" }, context: WITH_TREE });
		await expect.poll(() => probe.model, LANDING_LIMIT).toEqual({
			state: "ready",
			data: { kind: "Task", title: "gone", titleMono: false, meta: null, blocks: [{ heading: "Message", icon: "error", badge: null, type: "pre", text: "Task not found" }] },
		});
		probe.view.unmount();
	});

	it("is ready at once, fetching nothing, for an event with nothing to read", () => {
		const events = [makeEvent({ seq: 1, ts: "2026-11-23T14:00:00.000Z", kind: "release", version: "1.0.0" })];
		const probe = mount({ item: { kind: "event", sessionId: "s1", seq: 1 }, context: makeContext({ events }) });
		expect(probe.model).toMatchObject({ state: "ready", data: { kind: "Release" } });
		expect(file).not.toHaveBeenCalled();
		probe.view.unmount();
	});

	it("shows a QA verdict at once and adds its todo issues when the file arrives", async () => {
		file.mockResolvedValue({ ok: true, data: { path: "src/tools/score/todo.aide", text: "- [ ] a.ts:1 — broken\n" } });
		const events = [makeEvent({ seq: 1, ts: "2026-11-23T14:00:00.000Z", kind: "qa_verdict", module: "src/tools/score", verdict: "issues", open: 1 })];
		const probe = mount({ item: { kind: "event", sessionId: "s1", seq: 1 }, context: makeContext({ status: makeStatus({ tree: [SCORE_NODE] }), events }) });

		expect(probe.model).toMatchObject({ state: "ready", data: { kind: "QA verdict", blocks: [] } });
		await expect.poll(() => probe.model, LANDING_LIMIT).toMatchObject({ state: "ready", data: { blocks: [{ heading: "Issues" }] } });
		expect(file).toHaveBeenCalledWith({ token: "tok", projectKey: "proj", path: "src/tools/score/todo.aide" });
		probe.view.unmount();
	});

	it("is ready with an empty module for one the tree does not list, reading nothing", () => {
		const probe = mount({ item: { kind: "module", folder: "src/none" }, context: WITH_TREE });
		expect(probe.model).toMatchObject({ state: "ready", data: { kind: "Module", title: "src/none", blocks: [] } });
		expect(file).not.toHaveBeenCalled();
		probe.view.unmount();
	});
});

/** A sprint answer whose goal names the call, so a test can tell reads apart. */
function sprintAnswer(goal: string) {
	return { ok: true, data: { state: "available", kanbanTag: "demo", sprint: { name: "s4", goal, status: "active" }, groups: [] } };
}

/** The goal row of a built sprint drawer, or null when it is not one. */
function goalOf(model: Fetched<DrawerModel>): string | null {
	if (model.state !== "ready") return null;
	const block = model.data.blocks[0];
	if (block?.type !== "kv") return null;
	const row = block.rows.find((entry) => entry.key === "Goal");
	return row !== undefined && "value" in row ? row.value : null;
}

describe("useDrawerModel, a sprint", () => {
	const SPRINT: DrawerItem = { kind: "sprint", name: "s4", epic: "auth" };

	/** Mounts the hook for one item with a status frame at `generatedAt`; `frame` re-renders with a later one, and `settle` waits, in real time, until every update so far has landed. */
	function mountAt({ item, generatedAt }: { item: DrawerItem; generatedAt: string }) {
		const latest: { model: Fetched<DrawerModel> | null } = { model: null };
		const fence = makeFence();
		const contextAt = (at: string) => makeContext({ status: makeStatus({ tree: [SCORE_NODE], generatedAt: at }) });
		function Probe({ at }: { at: string }) {
			latest.model = useDrawerModel({ item, context: contextAt(at) });
			fence.useFence();
			return createElement(Text, null, latest.model.state);
		}
		const view = render(createElement(Probe, { at: generatedAt }));
		return {
			view,
			frame: (at: string) => view.rerender(createElement(Probe, { at })),
			settle: fence.settle,
			get model(): Fetched<DrawerModel> {
				if (latest.model === null) throw new Error("hook did not run");
				return latest.model;
			},
		};
	}

	beforeEach(() => {
		vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
		sprint.mockResolvedValue(sprintAnswer("first"));
	});

	afterEach(() => {
		vi.useRealTimers();
	});

	it("reads the sprint through fetchSprint with the link's token and project, loading until it arrives", async () => {
		const probe = mountAt({ item: SPRINT, generatedAt: "t0" });
		expect(probe.model).toEqual({ state: "loading" });

		await expect.poll(() => probe.model, LANDING_LIMIT).toMatchObject({ state: "ready", data: { kind: "Sprint", title: "s4" } });
		expect(sprint).toHaveBeenCalledTimes(1);
		expect(sprint).toHaveBeenCalledWith({ token: "tok", projectKey: "proj", name: "s4" });
		expect(goalOf(probe.model)).toBe("first");
		probe.view.unmount();
	});

	it("reads again once, at the end of the 2 000 ms window, for status frames 500 ms apart", async () => {
		const probe = mountAt({ item: SPRINT, generatedAt: "t0" });
		await expect.poll(() => goalOf(probe.model), LANDING_LIMIT).toBe("first");
		sprint.mockResolvedValue(sprintAnswer("second"));

		await vi.advanceTimersByTimeAsync(500);
		probe.frame("t1");
		await vi.advanceTimersByTimeAsync(500);
		probe.frame("t2");
		await probe.settle();
		expect(sprint).toHaveBeenCalledTimes(1);

		await vi.advanceTimersByTimeAsync(999);
		expect(sprint).toHaveBeenCalledTimes(1);
		await vi.advanceTimersByTimeAsync(1);
		await expect.poll(() => goalOf(probe.model), LANDING_LIMIT).toBe("second");
		expect(sprint).toHaveBeenCalledTimes(2);
		probe.view.unmount();
	});

	it("reads at once for a frame that arrives after the window", async () => {
		const probe = mountAt({ item: SPRINT, generatedAt: "t0" });
		await probe.settle();

		await vi.advanceTimersByTimeAsync(2500);
		probe.frame("t1");
		await probe.settle();
		expect(sprint).toHaveBeenCalledTimes(2);
		probe.view.unmount();
	});

	it("keeps the last drawer after a failed re-read", async () => {
		const probe = mountAt({ item: SPRINT, generatedAt: "t0" });
		await expect.poll(() => goalOf(probe.model), LANDING_LIMIT).toBe("first");
		sprint.mockResolvedValue({ ok: false, status: 500, message: "boom" });

		await vi.advanceTimersByTimeAsync(2500);
		probe.frame("t1");
		await expect.poll(() => sprint.mock.calls.length, LANDING_LIMIT).toBe(2);
		await probe.settle();
		expect(sprint).toHaveBeenCalledTimes(2);
		expect(goalOf(probe.model)).toBe("first");
		probe.view.unmount();
	});

	it("shows the observer's message when the first read fails", async () => {
		sprint.mockResolvedValue({ ok: false, status: 500, message: "boom" });
		const probe = mountAt({ item: SPRINT, generatedAt: "t0" });
		await expect.poll(() => probe.model, LANDING_LIMIT).toMatchObject({ state: "ready", data: { kind: "Sprint", blocks: [{ heading: "Message", type: "pre", text: "boom" }] } });
		probe.view.unmount();
	});

	it("does not re-read any other item on a later status frame", async () => {
		task.mockResolvedValue({
			ok: true,
			data: { slug: "fix-it", column: "todo", markdown: "# Fix it\n", task: { state: "readable", slug: "fix-it", column: "todo", title: "Fix it", priority: "p2", tags: [], inSession: false }, missingRefs: [] },
		});
		const probe = mountAt({ item: { kind: "task", slug: "fix-it" }, generatedAt: "t0" });
		await probe.settle();

		await vi.advanceTimersByTimeAsync(2500);
		probe.frame("t1");
		await probe.settle();
		expect(task).toHaveBeenCalledTimes(1);
		expect(sprint).not.toHaveBeenCalled();
		probe.view.unmount();
	});
});
