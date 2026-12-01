import type { RoadmapViewState } from "@/observer/page/types/index.js";

/** The Roadmap view's starting state (epics collapsed, Done epics off, no choices, Months) with the given overrides. */
export default function makeRoadmapView(overrides: Partial<RoadmapViewState> = {}): RoadmapViewState {
	return {
		hierarchy: "epics",
		toggled: {},
		epicStatuses: ["backlog", "in-progress"],
		sprintStatuses: ["planned", "active", "closed", "unknown"],
		epics: [],
		sprints: [],
		scale: "months",
		...overrides,
	};
}
