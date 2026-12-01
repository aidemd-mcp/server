import { describe, it, expect } from "vitest";
import TASK_FOLDERS from "./index.js";

describe("TASK_FOLDERS", () => {
	it("lists the folders in lookup order, columns first, then backlog, then archive", () => {
		expect(TASK_FOLDERS).toEqual(["todo", "in-progress", "in-review", "done", "backlog", "archive"]);
	});
});
