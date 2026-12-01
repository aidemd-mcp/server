import { describe, expect, it } from "vitest";
import type { TaskMark } from "@/types/index.js";
import describeMarks from "./index.js";

describe("describeMarks", () => {
	it.each([
		["duplicated", "Duplicate"],
		["unknown-sprint", "Unknown sprint"],
		["unknown-epic", "Unknown epic"],
	] as const)("words %s as %s", (mark, text) => {
		expect(describeMarks([mark])).toEqual([text]);
	});

	it("gives no chips for no marks", () => {
		expect(describeMarks(undefined)).toEqual([]);
		expect(describeMarks([])).toEqual([]);
	});

	it("keeps the reader's order across marks", () => {
		const marks: TaskMark[] = ["unknown-epic", "duplicated"];
		expect(describeMarks(marks)).toEqual(["Unknown epic", "Duplicate"]);
	});
});
