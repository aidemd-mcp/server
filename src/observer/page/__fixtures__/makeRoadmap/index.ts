import type { AvailableRoadmap } from "@/types/index.js";
import makeRoadmapRow from "@/observer/page/__fixtures__/makeRoadmapRow/index.js";
import makeRoadmapSprint from "@/observer/page/__fixtures__/makeRoadmapSprint/index.js";

const S3 = { name: "s3", status: "closed", span: { start: "2026-11-09", end: "2026-11-22" } } as const;
const S4 = { name: "s4", status: "active", span: { start: "2026-11-23", end: "2026-12-06" } } as const;

/**
 * The spec's roadmap: auth (In Progress, 9 Nov to 6 Dec) with s3 closed at 3 of 3 and s4 active at
 * 1 of 3, scoring (Backlog) sharing s4 at 0 of 2, a Done epic `legacy` with one closed sprint, an
 * epic nothing is scheduled for, and a sprint of tasks with no epic. Pass overrides to change any part.
 */
export default function makeRoadmap(overrides: Partial<AvailableRoadmap> = {}): AvailableRoadmap {
	const s3 = makeRoadmapSprint({ ...S3, total: 3, done: 3 });
	const s4 = makeRoadmapSprint({ ...S4, total: 3, done: 1 });
	return {
		state: "available",
		kanbanTag: "demo",
		rows: [
			makeRoadmapRow({ slug: "auth", title: "Auth", derived: "in-progress", sprints: [s3, s4], done: 4, total: 6 }),
			makeRoadmapRow({ slug: "scoring", title: "Scoring", derived: "backlog", sprints: [makeRoadmapSprint({ ...S4, total: 2, done: 0 })], done: 0, total: 2 }),
			makeRoadmapRow({
				slug: "legacy",
				title: "Legacy",
				derived: "done",
				sprints: [makeRoadmapSprint({ name: "s1", status: "closed", span: { start: "2026-10-05", end: "2026-10-18" }, total: 1, done: 1 })],
				done: 1,
				total: 1,
			}),
			makeRoadmapRow({ slug: "someday", title: "Someday", derived: "backlog" }),
		],
		noEpic: [makeRoadmapSprint({ name: "s4", status: "active", span: { start: "2026-11-23", end: "2026-12-06" }, total: 1, done: 0 })],
		sprints: [
			{ name: "s1", status: "closed", start: "2026-10-05", end: "2026-10-18" },
			{ name: "s3", status: "closed", start: "2026-11-09", end: "2026-11-22" },
			{ name: "s4", status: "active", start: "2026-11-23", end: "2026-12-06" },
		],
		...overrides,
	};
}
