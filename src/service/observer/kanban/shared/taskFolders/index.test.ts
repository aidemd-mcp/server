import { describe, it, expect } from "vitest";
import TASK_FOLDERS from "./index.js";

describe("TASK_FOLDERS", () => {
	it("lists the sprint layout's folders in lookup order, columns first, then backlog, then archive", () => {
		expect(TASK_FOLDERS.sprint).toEqual(["todo", "in-progress", "in-review", "done", "backlog", "archive"]);
	});

	it("lists the legacy layout's five columns, backlog first, with no archive", () => {
		expect(TASK_FOLDERS.legacy).toEqual(["backlog", "todo", "in-progress", "in-review", "done"]);
		expect(TASK_FOLDERS.legacy).not.toContain("archive");
	});
});
