import { describe, expect, it } from "vitest";
import type { AvailableRoadmap, BoardTask, RoadmapEntry, RoadmapSection } from "@/types/index.js";
import buildRoadmapModel from "./index.js";

function task({ slug, column = "todo", ...rest }: Partial<Extract<BoardTask, { state: "readable" }>> & { slug: string }): BoardTask {
	return { state: "readable", slug, column, title: `Title of ${slug}`, priority: "p2", tags: [], inSession: false, ...rest };
}

function entry({ rank, task: item, blocks = [], aboveBlockers = [] }: { rank: number; task: BoardTask; blocks?: string[]; aboveBlockers?: string[] }): RoadmapEntry {
	return { kind: "task", rank, task: item, blocks, aboveBlockers };
}

function section(overrides: Partial<RoadmapSection> = {}): RoadmapSection {
	return { epic: { state: "readable", slug: "auth", title: "Auth", status: "open", done: 2, total: 5, target: "2026-12-31" }, ranked: true, entries: [], unranked: [], ...overrides };
}

function roadmap(overrides: Partial<AvailableRoadmap> = {}): AvailableRoadmap {
	return { state: "available", kanbanTag: "proj", sections: [], unplanned: [], unrankedUnplanned: [], ...overrides };
}

describe("buildRoadmapModel", () => {
	it("heads a section with the epic's title, progress and target", () => {
		const [block] = buildRoadmapModel({ result: roadmap({ sections: [section()] }) }).sections;
		expect(block).toMatchObject({ slug: "auth", heading: "Auth", progress: "2/5", target: "Target 2026-12-31", badge: null });
	});

	it("names an epic with no note by its slug and marks an unranked epic Not ranked", () => {
		const model = buildRoadmapModel({ result: roadmap({ sections: [section({ epic: { state: "missing", slug: "ghost" }, ranked: false })] }) });
		expect(model.sections[0]).toMatchObject({ heading: "ghost (no epic note)", progress: null, target: null, badge: "Not ranked" });
	});

	it("keeps an unreadable epic's slug as its heading with its counts", () => {
		const unreadable = { state: "unreadable" as const, slug: "bad", reason: "x", done: 1, total: 3 };
		expect(buildRoadmapModel({ result: roadmap({ sections: [section({ epic: unreadable })] }) }).sections[0]).toMatchObject({ heading: "bad", progress: "1/3", target: null });
	});

	it("builds a ranked task entry with its state label, target, relations and chips", () => {
		const item = task({ slug: "login", column: "in-review", target: "2026-12-01", blockedBy: ["schema"], related: ["docs"], marks: ["above-blocker"] });
		const model = buildRoadmapModel({ result: roadmap({ sections: [section({ entries: [entry({ rank: 1, task: item, blocks: ["logout"], aboveBlockers: ["schema"] })] })] }) });
		expect(model.sections[0]?.entries[0]).toEqual({
			kind: "task",
			rank: 1,
			task: { slug: "login", title: "Title of login", priority: "p2", epic: null, chips: ["Above its blocker schema"], unreadable: null },
			state: "In Review",
			target: "Target 2026-12-01",
			relations: [
				{ label: "Blocked by", slugs: ["schema"] },
				{ label: "Blocks", slugs: ["logout"] },
				{ label: "Related", slugs: ["docs"] },
			],
		});
	});

	it("omits a relation that names nothing and labels an archived task Archived", () => {
		const model = buildRoadmapModel({ result: roadmap({ sections: [section({ entries: [entry({ rank: 2, task: task({ slug: "old", column: "archive" }) })] })] }) });
		expect(model.sections[0]?.entries[0]).toMatchObject({ state: "Archived", target: null, relations: [] });
	});

	it("builds a missing entry as `<slug> — missing`, keeping its rank", () => {
		const model = buildRoadmapModel({ result: roadmap({ sections: [section({ entries: [{ kind: "missing", rank: 3, slug: "gone" }] })] }) });
		expect(model.sections[0]?.entries[0]).toEqual({ kind: "missing", rank: 3, slug: "gone", text: "gone — missing" });
	});

	it("follows a section's entries with its unranked rows, then the Unplanned list and its unranked rows", () => {
		const model = buildRoadmapModel({
			result: roadmap({
				sections: [section({ entries: [entry({ rank: 1, task: task({ slug: "a" }) })], unranked: [task({ slug: "b", marks: ["unranked"] })] })],
				unplanned: [entry({ rank: 1, task: task({ slug: "c" }) })],
				unrankedUnplanned: [task({ slug: "d", marks: ["unranked"] })],
			}),
		});
		expect(model.sections[0]?.unranked.map((row) => [row.slug, row.chips])).toEqual([["b", ["Unranked"]]]);
		expect(model.unplanned.map((item) => (item.kind === "task" ? item.task.slug : item.slug))).toEqual(["c"]);
		expect(model.unrankedUnplanned.map((row) => row.slug)).toEqual(["d"]);
	});

	it("gives an unreadable task no target or relations beyond what the read computed", () => {
		const broken: BoardTask = { state: "unreadable", slug: "broken", column: "todo", reason: "bad YAML", inSession: false };
		const model = buildRoadmapModel({ result: roadmap({ sections: [section({ entries: [entry({ rank: 1, task: broken, blocks: ["x"] })] })] }) });
		expect(model.sections[0]?.entries[0]).toMatchObject({ target: null, relations: [{ label: "Blocks", slugs: ["x"] }], task: { unreadable: "bad YAML" } });
	});
});
