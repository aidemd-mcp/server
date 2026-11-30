import { describe, expect, it } from "vitest";
import type { TaskMark } from "@/types/index.js";
import describeMarks from "./index.js";

describe("describeMarks", () => {
	it.each([
		["out-of-sprint", "Not in this sprint"],
		["duplicated", "Duplicate"],
		["unknown-sprint", "Unknown sprint"],
		["unknown-epic", "Unknown epic"],
		["unranked", "Unranked"],
	] as const)("words %s as %s", (mark, text) => {
		expect(describeMarks([mark])).toEqual([text]);
	});

	it("gives no chips for no marks", () => {
		expect(describeMarks(undefined)).toEqual([]);
		expect(describeMarks([])).toEqual([]);
	});

	it("names one chip per blocker when a task is ranked above blockers", () => {
		expect(describeMarks(["above-blocker"], ["api", "schema"])).toEqual(["Above its blocker api", "Above its blocker schema"]);
	});

	it("says Above its blocker alone when no blocker is named", () => {
		expect(describeMarks(["above-blocker"])).toEqual(["Above its blocker"]);
		expect(describeMarks(["above-blocker"], [])).toEqual(["Above its blocker"]);
	});

	it("keeps the reader's order across marks", () => {
		const marks: TaskMark[] = ["unranked", "above-blocker", "duplicated"];
		expect(describeMarks(marks, ["api"])).toEqual(["Unranked", "Above its blocker api", "Duplicate"]);
	});
});
