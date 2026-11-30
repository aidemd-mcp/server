import { describe, it, expect } from "vitest";
import FOLDER_LABELS from "./index.js";

describe("FOLDER_LABELS", () => {
	it("labels every task folder", () => {
		expect(FOLDER_LABELS).toEqual({
			backlog: "Backlog",
			todo: "Todo",
			"in-progress": "In Progress",
			"in-review": "In Review",
			done: "Done",
			archive: "Archived",
		});
	});
});
