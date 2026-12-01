import { Text } from "ink";
import { render } from "ink-testing-library";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import LANDING_LIMIT from "@/observer/page/__fixtures__/LANDING_LIMIT/index.js";
import type { PlanningViews } from "@/observer/page/types/index.js";
import usePlanningViews from "./index.js";

/** Mounts the hook and exposes the latest value it returned. */
function mount() {
	const latest: { views: PlanningViews | null } = { views: null };
	function Probe() {
		latest.views = usePlanningViews();
		return createElement(Text, null, "views");
	}
	const view = render(createElement(Probe));
	return {
		view,
		get views(): PlanningViews {
			if (latest.views === null) throw new Error("hook did not run");
			return latest.views;
		},
	};
}

describe("usePlanningViews", () => {
	it("starts with epics collapsed, Done off, every sprint status on, nothing chosen, Months", () => {
		const probe = mount();

		expect(probe.views.roadmap).toEqual({
			hierarchy: "epics",
			toggled: {},
			epicStatuses: ["backlog", "in-progress"],
			sprintStatuses: ["planned", "active", "closed", "unknown"],
			epics: [],
			sprints: [],
			scale: "months",
		});
		expect(probe.views.backlog).toEqual({ epics: [], sort: "created" });
		expect(probe.views.scroll.current).toEqual({ centre: null, top: 0 });
		probe.view.unmount();
	});

	it("an update of one half keeps the other half and the scroll ref", async () => {
		const probe = mount();
		const scroll = probe.views.scroll;
		scroll.current = { centre: "2026-12-01", top: 40 };
		const backlogBefore = probe.views.backlog;

		probe.views.setRoadmap({ ...probe.views.roadmap, scale: "weeks", epics: ["auth"] });
		await expect.poll(() => probe.views.roadmap.scale, LANDING_LIMIT).toBe("weeks");
		expect(probe.views.roadmap.epics).toEqual(["auth"]);
		expect(probe.views.backlog).toBe(backlogBefore);

		const roadmapBefore = probe.views.roadmap;
		probe.views.setBacklog({ epics: [""], sort: "priority" });
		await expect.poll(() => probe.views.backlog, LANDING_LIMIT).toEqual({ epics: [""], sort: "priority" });
		expect(probe.views.roadmap).toBe(roadmapBefore);
		expect(probe.views.scroll).toBe(scroll);
		expect(probe.views.scroll.current).toEqual({ centre: "2026-12-01", top: 40 });
		probe.view.unmount();
	});
});
