import { describe, expect, it } from "vitest";
import type { ReadableTask } from "@/types/index.js";
import buildTaskCard from "./index.js";

const readable: ReadableTask = { state: "readable", slug: "fix-login", column: "todo", title: "Fix the login bug", priority: "p1", type: "bug", tags: [], inSession: false };

describe("buildTaskCard", () => {
	it("gives a task its title, priority and type", () => {
		expect(buildTaskCard({ task: readable, linked: false })).toEqual({
			slug: "fix-login",
			title: "Fix the login bug",
			priority: "p1",
			type: "bug",
			linked: false,
			chips: [],
		});
	});

	it("leaves the type null when the note has none", () => {
		const { type: _type, ...untyped } = readable;
		expect(buildTaskCard({ task: untyped, linked: false }).type).toBeNull();
	});

	it("words the reader's marks as chips", () => {
		expect(buildTaskCard({ task: { ...readable, marks: ["unknown-epic", "duplicated"] }, linked: false }).chips).toEqual(["Unknown epic", "Duplicate"]);
	});

	it("carries the linked flag it is given", () => {
		expect(buildTaskCard({ task: readable, linked: true }).linked).toBe(true);
	});
});
