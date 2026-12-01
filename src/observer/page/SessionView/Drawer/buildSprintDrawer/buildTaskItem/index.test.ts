import { describe, expect, it } from "vitest";
import type { BoardTask, SprintBlocker, SprintTask, TaskFolderId } from "@/types/index.js";
import buildTaskItem from "./index.js";

function entry({ column = "todo", blockers = [], marks }: { column?: TaskFolderId; blockers?: SprintBlocker[]; marks?: BoardTask["marks"] } = {}): SprintTask {
	return { task: { state: "readable", slug: "wire-up", column, title: "Wire it up", priority: "p1", tags: [], inSession: false, epic: "auth", marks }, blockers };
}

describe("buildTaskItem", () => {
	it("gives the folder label as the state and drops the epic", () => {
		const item = buildTaskItem({ entry: entry({ column: "in-review" }) });
		expect(item.state).toBe("In Review");
		expect(item.row).toMatchObject({ slug: "wire-up", title: "Wire it up", priority: "p1", epic: null, chips: [], unreadable: null });
	});

	it("keeps the epic slug of a task under No epic, whose note names an epic that has no note of its own", () => {
		expect(buildTaskItem({ entry: entry(), keepEpic: true }).row.epic).toBe("auth");
		expect(buildTaskItem({ entry: entry(), keepEpic: false }).row.epic).toBeNull();
	});

	it("words the reader's marks first, then one Blocked by chip per open blocker and (missing) for a missing one", () => {
		const item = buildTaskItem({
			entry: entry({
				marks: ["duplicated"],
				blockers: [
					{ slug: "schema", state: "open" },
					{ slug: "gone", state: "missing" },
					{ slug: "shipped", state: "done" },
				],
			}),
		});
		expect(item.row.chips).toEqual(["Duplicate", "Blocked by schema", "Blocked by gone (missing)"]);
	});

	it.each(["done", "archive"] as const)("shows no blocker on a task in %s", (column) => {
		const item = buildTaskItem({
			entry: entry({
				column,
				blockers: [
					{ slug: "schema", state: "open" },
					{ slug: "gone", state: "missing" },
				],
			}),
		});
		expect(item.row.chips).toEqual([]);
	});

	it("keeps an unreadable note's reason and slug", () => {
		const task: BoardTask = { state: "unreadable", slug: "broken", column: "todo", reason: "bad frontmatter", inSession: false };
		const item = buildTaskItem({ entry: { task, blockers: [{ slug: "schema", state: "open" }] } });
		expect(item.row).toMatchObject({ slug: "broken", title: "broken", unreadable: "bad frontmatter", chips: ["Blocked by schema"] });
	});
});
