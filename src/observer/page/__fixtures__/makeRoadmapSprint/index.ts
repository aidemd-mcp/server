import type { RoadmapSprint } from "@/types/index.js";

/** A dated, active roadmap sprint of three tasks with one done, with the given overrides. */
export default function makeRoadmapSprint(overrides: Partial<RoadmapSprint> = {}): RoadmapSprint {
	return {
		name: "s1",
		status: "active",
		span: { start: "2026-11-23", end: "2026-12-06" },
		total: 3,
		done: 1,
		...overrides,
	};
}
