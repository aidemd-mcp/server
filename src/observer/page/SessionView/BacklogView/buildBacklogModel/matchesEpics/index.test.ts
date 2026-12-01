import { describe, expect, it } from "vitest";
import type { BoardTask } from "@/types/index.js";
import matchesEpics from "./index.js";

const readable = (epic?: string, marks?: Extract<BoardTask, { state: "readable" }>["marks"]): BoardTask => ({
	state: "readable",
	slug: "t",
	column: "backlog",
	title: "T",
	priority: "p2",
	tags: [],
	inSession: false,
	...(epic === undefined ? {} : { epic }),
	...(marks === undefined ? {} : { marks }),
});
const unreadable: BoardTask = { state: "unreadable", slug: "u", column: "backlog", reason: "bad", inSession: false };

describe("matchesEpics", () => {
	it("lets everything through when nothing is chosen", () => {
		expect(matchesEpics({ task: readable("auth"), chosen: new Set() })).toBe(true);
		expect(matchesEpics({ task: unreadable, chosen: new Set() })).toBe(true);
	});

	it("matches a task by its epic", () => {
		expect(matchesEpics({ task: readable("auth"), chosen: new Set(["auth"]) })).toBe(true);
		expect(matchesEpics({ task: readable("auth"), chosen: new Set(["billing"]) })).toBe(false);
		expect(matchesEpics({ task: readable("auth"), chosen: new Set([""]) })).toBe(false);
	});

	it("takes a task with no epic, one marked unknown-epic and an unreadable one under No epic only", () => {
		const none = new Set([""]);
		const some = new Set(["auth"]);
		for (const task of [readable(), readable("gone", ["unknown-epic"]), unreadable]) {
			expect(matchesEpics({ task, chosen: none })).toBe(true);
			expect(matchesEpics({ task, chosen: some })).toBe(false);
		}
	});
});
