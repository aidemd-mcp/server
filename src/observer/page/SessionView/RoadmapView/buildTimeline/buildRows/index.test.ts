import { describe, expect, it } from "vitest";
import type { AvailableRoadmap } from "@/types/index.js";
import type { RoadmapViewState } from "@/observer/page/types/index.js";
import makeRoadmap from "@/observer/page/__fixtures__/makeRoadmap/index.js";
import makeRoadmapRow from "@/observer/page/__fixtures__/makeRoadmapRow/index.js";
import makeRoadmapSprint from "@/observer/page/__fixtures__/makeRoadmapSprint/index.js";
import makeRoadmapView from "@/observer/page/__fixtures__/makeRoadmapView/index.js";
import buildAxis from "../buildAxis/index.js";
import buildRows from "./index.js";

const TODAY = "2026-12-01";

function rowsOf({ result = makeRoadmap(), view = makeRoadmapView() }: { result?: AvailableRoadmap; view?: RoadmapViewState } = {}) {
	const axis = buildAxis({ sprints: result.sprints, today: TODAY, scale: view.scale });
	return buildRows({ result, view, axis, today: TODAY });
}

const keys = (rows: { key: string }[]) => rows.map((row) => row.key);

describe("buildRows", () => {
	it("draws the spec's auth example: In Progress, 9 Nov to 6 Dec, 4/6", () => {
		const { rows } = rowsOf();
		expect(rows[0]).toMatchObject({
			kind: "epic",
			key: "auth",
			title: "Auth",
			progress: "4/6",
			open: false,
			canOpen: true,
			status: "In Progress",
			start: "9 Nov",
			end: "6 Dec",
			undated: null,
			reason: null,
		});
		expect(rows[0].bar).toMatchObject({ tone: "progress" });
	});

	it("opens every epic at the Epics and sprints hierarchy, sprint rows right after their epic, No epic last", () => {
		const { rows } = rowsOf({ view: makeRoadmapView({ hierarchy: "sprints" }) });
		expect(keys(rows)).toEqual(["auth", "auth/s3", "auth/s4", "scoring", "scoring/s4", "someday", "", "/s4"]);
	});

	it("words a sprint under an epic: progress, status, dates, label, bar", () => {
		const { rows } = rowsOf({ view: makeRoadmapView({ toggled: { auth: true } }) });
		expect(rows[2]).toMatchObject({
			kind: "sprint",
			key: "auth/s4",
			name: "s4",
			epic: "auth",
			progress: "1/3 done",
			status: "Active",
			start: "23 Nov",
			end: "6 Dec",
			label: "s4, Active, 23 Nov to 6 Dec, 1 of 3 done",
		});
		expect(rows[1]).toMatchObject({ progress: "3/3 done", status: "Closed", label: "s3, Closed, 9 Nov to 22 Nov, 3 of 3 done" });
	});

	it("keeps a sprint under two epics and under No epic as separate rows with separate keys and counts", () => {
		const { rows } = rowsOf({ view: makeRoadmapView({ hierarchy: "sprints" }) });
		const s4 = rows.flatMap((row) => (row.kind === "sprint" && row.name === "s4" ? [row] : []));
		expect(s4.map((row) => [row.key, row.epic, row.progress])).toEqual([
			["auth/s4", "auth", "1/3 done"],
			["scoring/s4", "scoring", "0/2 done"],
			["/s4", null, "0/1 done"],
		]);
	});

	it("puts the No epic row last, with no status, dates, progress or bar", () => {
		const { rows } = rowsOf();
		expect(rows.at(-1)).toEqual({
			kind: "epic",
			key: "",
			title: "No epic",
			progress: null,
			open: false,
			canOpen: true,
			status: null,
			start: null,
			end: null,
			undated: null,
			bar: null,
			reason: null,
		});
	});

	it("has no No epic row when it has no sprints", () => {
		expect(keys(rowsOf({ result: makeRoadmap({ noEpic: [] }) }).rows)).not.toContain("");
	});

	it("says Not scheduled for an epic with no dates and No dates for a sprint with none", () => {
		const result = makeRoadmap({
			rows: [
				makeRoadmapRow({
					slug: "plan",
					sprints: [makeRoadmapSprint({ name: "later", status: "planned", span: null, total: 2, done: 0 })],
					total: 2,
				}),
			],
			noEpic: [],
		});
		const { rows } = rowsOf({ result, view: makeRoadmapView({ hierarchy: "sprints" }) });
		expect(rows[0]).toMatchObject({ undated: "Not scheduled", start: null, end: null, bar: null });
		expect(rows[1]).toMatchObject({ undated: "No dates", start: null, end: null, bar: null, label: "later, Planned, no dates, 0 of 2 done" });
	});

	it("lets a single toggle override the hierarchy, and an emptied toggle list gives the hierarchy back", () => {
		const overridden = rowsOf({ view: makeRoadmapView({ hierarchy: "sprints", toggled: { auth: false } }) }).rows;
		expect(keys(overridden)).toEqual(["auth", "scoring", "scoring/s4", "someday", "", "/s4"]);
		expect(overridden[0]).toMatchObject({ open: false });
		const cleared = rowsOf({ view: makeRoadmapView({ hierarchy: "sprints", toggled: {} }) }).rows;
		expect(keys(cleared)).toContain("auth/s3");
	});

	it("hides Done epics at first and counts them; Done on shows them and counts none", () => {
		const first = rowsOf();
		expect(keys(first.rows)).not.toContain("legacy");
		expect(first.hidden).toBe(1);
		const shown = rowsOf({ view: makeRoadmapView({ epicStatuses: ["backlog", "in-progress", "done"] }) });
		expect(keys(shown.rows)).toContain("legacy");
		expect(shown.hidden).toBe(0);
	});

	it("counts the rows that would be drawn at the hierarchy, and not the sprints of a closed epic", () => {
		expect(rowsOf({ view: makeRoadmapView({ hierarchy: "sprints" }) }).hidden).toBe(2);
		expect(rowsOf({ view: makeRoadmapView({ epics: ["auth"] }) }).hidden).toBe(4);
	});

	it("counts the sprint rows a sprint filter removes under an open epic", () => {
		const view = makeRoadmapView({ toggled: { auth: true }, sprintStatuses: ["planned", "active", "unknown"] });
		const { rows, hidden } = rowsOf({ view });
		expect(keys(rows)).toEqual(["auth", "auth/s4", "scoring", ""]);
		expect(hidden).toBe(3);
	});

	it("gives each filter its effect: epic, sprint, status", () => {
		expect(keys(rowsOf({ view: makeRoadmapView({ epics: ["scoring"] }) }).rows)).toEqual(["scoring"]);
		expect(keys(rowsOf({ view: makeRoadmapView({ sprints: ["s3"], hierarchy: "sprints" }) }).rows)).toEqual(["auth", "auth/s3"]);
		expect(keys(rowsOf({ view: makeRoadmapView({ epicStatuses: ["done"] }) }).rows)).toEqual(["legacy", ""]);
	});

	it("leaves an epic with nothing scheduled out under a sprint filter", () => {
		const { rows } = rowsOf({ view: makeRoadmapView({ sprintStatuses: ["active"] }) });
		expect(keys(rows)).not.toContain("someday");
	});

	it("shows an unreadable epic by its slug and an unreadable sprint with the reason", () => {
		const result = makeRoadmap({
			rows: [
				makeRoadmapRow({
					slug: "broken",
					unreadable: "bad yaml",
					sprints: [makeRoadmapSprint({ name: "torn", status: "unknown", span: null, unreadable: "no frontmatter", total: 1, done: 0 })],
					total: 1,
				}),
			],
			noEpic: [],
		});
		const { rows } = rowsOf({ result, view: makeRoadmapView({ hierarchy: "sprints" }) });
		expect(rows[0]).toMatchObject({ title: "broken", reason: "bad yaml", undated: "Not scheduled" });
		expect(rows[1]).toMatchObject({ name: "torn", status: "Unknown status", reason: "no frontmatter", undated: "No dates", bar: null });
	});

	it("measures a bar from the axis start, the end day included, at least 4px wide", () => {
		const result = makeRoadmap({
			rows: [makeRoadmapRow({ slug: "e", sprints: [makeRoadmapSprint({ span: { start: "2026-12-03", end: "2026-12-03" }, total: 1, done: 0 })] })],
			noEpic: [],
			sprints: [{ name: "s1", status: "active", start: "2026-12-03", end: "2026-12-03" }],
		});
		const { rows } = rowsOf({ result, view: makeRoadmapView({ scale: "quarters" }) });
		// Quarters start 1 Oct, 63 days before 3 Dec, 2px a day; one day is 2px, raised to 4.
		expect(rows[0].bar).toEqual({ left: 126, width: 4, tone: "backlog" });
	});

	it("draws nothing and hides nothing for an empty read", () => {
		expect(rowsOf({ result: makeRoadmap({ rows: [], noEpic: [], sprints: [] }) })).toEqual({ rows: [], hidden: 0 });
	});
});
