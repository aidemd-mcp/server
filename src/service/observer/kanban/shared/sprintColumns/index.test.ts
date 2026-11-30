import { describe, it, expect } from "vitest";
import SPRINT_COLUMNS from "./index.js";

describe("SPRINT_COLUMNS", () => {
	it("lists the four sprint columns, in order, with ids and labels", () => {
		expect(SPRINT_COLUMNS).toEqual([
			{ id: "todo", label: "Todo" },
			{ id: "in-progress", label: "In Progress" },
			{ id: "in-review", label: "In Review" },
			{ id: "done", label: "Done" },
		]);
	});

	it("does not include backlog or archive", () => {
		const ids: string[] = SPRINT_COLUMNS.map((column) => column.id);
		expect(ids).not.toContain("backlog");
		expect(ids).not.toContain("archive");
	});
});
