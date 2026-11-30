import { describe, expect, it } from "vitest";
import deriveBlocks from "@/service/observer/kanban/roadmap/read/deriveBlocks/index.js";
import type { BoardTask } from "@/service/observer/kanban/types/index.js";

/** A readable task with the given overrides. */
function makeTask(slug: string, overrides: Partial<Extract<BoardTask, { state: "readable" }>> = {}): BoardTask {
	return { state: "readable", slug, column: "todo", title: slug, priority: "p2", tags: [], inSession: false, ...overrides };
}

describe("deriveBlocks", () => {
	it("maps each blocker back to the tasks it blocks, sorted and unique", () => {
		const blocks = deriveBlocks([
			makeTask("export-csv", { blockedBy: ["schema-v2"] }),
			makeTask("audit-log", { blockedBy: ["schema-v2", "schema-v2"] }),
			makeTask("schema-v2"),
		]);

		expect(blocks.get("schema-v2")).toEqual(["audit-log", "export-csv"]);
		expect(blocks.has("export-csv")).toBe(false);
	});

	it("ignores unreadable tasks and tasks with no blockers", () => {
		const blocks = deriveBlocks([
			{ state: "unreadable", slug: "broken", column: "todo", reason: "no frontmatter", inSession: false },
			makeTask("free"),
		]);

		expect(blocks.size).toBe(0);
	});

	it("keeps a blocker that names no task in the board", () => {
		expect(deriveBlocks([makeTask("a", { blockedBy: ["ghost"] })]).get("ghost")).toEqual(["a"]);
	});
});
