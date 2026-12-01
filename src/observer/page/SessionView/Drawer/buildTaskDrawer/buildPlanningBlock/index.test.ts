import { describe, expect, it } from "vitest";
import type { TaskNote } from "@/observer/page/types/index.js";
import buildPlanningBlock from "./index.js";

type Readable = Extract<TaskNote["task"], { state: "readable" }>;

function readable(fields: Partial<Readable>): TaskNote["task"] {
	return { state: "readable", slug: "t", column: "todo", title: "T", priority: "p2", tags: [], inSession: false, ...fields };
}

describe("buildPlanningBlock", () => {
	it("is null when no planning field is set", () => {
		expect(buildPlanningBlock({ task: readable({}), missingRefs: [] })).toBeNull();
	});

	it("is null for an empty reference list", () => {
		expect(buildPlanningBlock({ task: readable({ blockedBy: [], related: [] }), missingRefs: [] })).toBeNull();
	});

	it("is null for an unreadable note", () => {
		const task: TaskNote["task"] = { state: "unreadable", slug: "t", column: "todo", reason: "bad", inSession: false };
		expect(buildPlanningBlock({ task, missingRefs: [] })).toBeNull();
	});

	it.each<[string, Partial<Readable>, object]>([
		["sprint", { sprint: "Sprint 4" }, { key: "Sprint", value: "Sprint 4", mono: false }],
		["epic", { epic: "auth" }, { key: "Epic", value: "auth", mono: false }],
		["target", { target: "2026-12-31" }, { key: "Target", value: "2026-12-31", mono: false }],
		["blocked-by", { blockedBy: ["a"] }, { key: "Blocked by", refs: [{ slug: "a", missing: false }] }],
		["related", { related: ["b"] }, { key: "Related", refs: [{ slug: "b", missing: false }] }],
	])("shows %s alone as the one row", (_name, fields, row) => {
		expect(buildPlanningBlock({ task: readable({ ...fields }), missingRefs: [] })).toEqual({
			heading: "Planning",
			icon: "flag",
			badge: null,
			type: "kv",
			rows: [row],
		});
	});

	it("shows every set field in order", () => {
		const block = buildPlanningBlock({
			task: readable({ sprint: "S", epic: "e", target: "soon", blockedBy: ["a"], related: ["b"] }),
			missingRefs: [],
		});
		expect(block).toMatchObject({ type: "kv" });
		expect(block && "rows" in block ? block.rows.map((row) => row.key) : []).toEqual(["Sprint", "Epic", "Target", "Blocked by", "Related"]);
	});

	it("marks a reference named in missingRefs as missing and the others as present", () => {
		const block = buildPlanningBlock({ task: readable({ blockedBy: ["a", "gone"], related: ["gone"] }), missingRefs: ["gone"] });
		expect(block).toMatchObject({
			rows: [
				{ key: "Blocked by", refs: [{ slug: "a", missing: false }, { slug: "gone", missing: true }] },
				{ key: "Related", refs: [{ slug: "gone", missing: true }] },
			],
		});
	});
});
