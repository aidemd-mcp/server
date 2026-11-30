import { describe, expect, it } from "vitest";
import type { Board, BoardSprint } from "@/types/index.js";
import buildToolbar from "./index.js";

function sprintBoard({ sprint }: { sprint: BoardSprint }): Board {
	return { state: "available", kanbanTag: "proj", boardFolder: "/brain/kanban/proj", columns: [], layout: "sprint", sprint };
}

describe("buildToolbar", () => {
	it("names the active sprint with its dates and goal", () => {
		const board = sprintBoard({ sprint: { state: "active", sprint: { name: "s-12", start: "2026-11-23", end: "2026-12-06", goal: "Ship the board" } } });
		expect(buildToolbar({ board })).toEqual({ kind: "sprint", name: "Sprint s-12", dates: "23 Nov – 6 Dec", goal: "Ship the board" });
	});

	it("leaves dates and goal null when the sprint note has neither", () => {
		const board = sprintBoard({ sprint: { state: "active", sprint: { name: "s-12" } } });
		expect(buildToolbar({ board })).toEqual({ kind: "sprint", name: "Sprint s-12", dates: null, goal: null });
	});

	it("puts a question mark for a missing end date", () => {
		const board = sprintBoard({ sprint: { state: "active", sprint: { name: "s-12", start: "2026-11-23" } } });
		expect(buildToolbar({ board })).toMatchObject({ dates: "23 Nov – ?" });
	});

	it("offers the next planned sprint with its start", () => {
		const board = sprintBoard({ sprint: { state: "none", next: { name: "s-13", start: "2026-12-07" } } });
		expect(buildToolbar({ board })).toEqual({ kind: "none", next: { name: "s-13", label: "Next: s-13, planned from 7 Dec" } });
	});

	it("names the next sprint alone when it has no start", () => {
		const board = sprintBoard({ sprint: { state: "none", next: { name: "s-13" } } });
		expect(buildToolbar({ board })).toEqual({ kind: "none", next: { name: "s-13", label: "Next: s-13" } });
	});

	it("has no next sprint when none is planned", () => {
		expect(buildToolbar({ board: sprintBoard({ sprint: { state: "none", next: null } }) })).toEqual({ kind: "none", next: null });
	});

	it("names two sprints marked active and says a start or close did not finish", () => {
		const board = sprintBoard({ sprint: { state: "conflict", active: [{ name: "s-11" }, { name: "s-12" }] } });
		expect(buildToolbar({ board })).toEqual({ kind: "conflict", text: "s-11 and s-12 are both marked active. A sprint start or close did not finish." });
	});

	it("lists three sprints marked active", () => {
		const board = sprintBoard({ sprint: { state: "conflict", active: [{ name: "a" }, { name: "b" }, { name: "c" }] } });
		expect(buildToolbar({ board })).toEqual({ kind: "conflict", text: "a, b and c are all marked active. A sprint start or close did not finish." });
	});

	it("carries the reader's migrate hint for an old-layout board", () => {
		const board: Board = { state: "available", kanbanTag: "proj", boardFolder: "/b", columns: [], layout: "legacy", hint: "Run /aide:upgrade." };
		expect(buildToolbar({ board })).toEqual({ kind: "legacy", hint: "Run /aide:upgrade." });
	});
});
