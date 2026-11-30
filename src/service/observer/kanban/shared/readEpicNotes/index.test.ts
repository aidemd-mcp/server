import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import readEpicNotes from "@/service/observer/kanban/shared/readEpicNotes/index.js";

let board: string;

beforeEach(async () => {
	board = await mkdtemp(join(tmpdir(), "kanban-epic-notes-"));
});

afterEach(async () => {
	await rm(board, { recursive: true, force: true });
});

/** Writes an epic note into the board's `epics/` folder. */
async function writeEpic(name: string, content: string): Promise<void> {
	await mkdir(join(board, "epics"), { recursive: true });
	await writeFile(join(board, "epics", name), content);
}

describe("readEpicNotes", () => {
	it("reads an empty list when the folder is missing", async () => {
		expect(await readEpicNotes({ boardFolder: board })).toEqual([]);
	});

	it("reads title, goal, target (dates as YYYY-MM-DD) and status, in slug order", async () => {
		await writeEpic("billing.md", "---\ntitle: Billing\ngoal: Get paid\ntarget: 2026-12-31\nstatus: open\n---\n");
		await writeEpic("auth.md", "---\nstatus: done\n---\n");

		expect(await readEpicNotes({ boardFolder: board })).toEqual([
			{ state: "readable", slug: "auth", title: "auth", status: "done" },
			{ state: "readable", slug: "billing", title: "Billing", goal: "Get paid", target: "2026-12-31", status: "open" },
		]);
	});

	it.each([
		["absent", "---\ntitle: X\n---\n"],
		["not an epic status", "---\nstatus: paused\n---\n"],
		["wrong-typed", "---\nstatus: 3\n---\n"],
	])("reads a %s status as unknown", async (_name, content) => {
		await writeEpic("x.md", content);
		expect(await readEpicNotes({ boardFolder: board })).toMatchObject([{ state: "readable", slug: "x", status: "unknown" }]);
	});

	it("keeps an unreadable note with its reason and ignores non-notes and unsafe names", async () => {
		await writeEpic("broken.md", "no frontmatter here\n");
		await writeEpic("notes.txt", "---\nstatus: open\n---\n");
		await writeEpic("bad name.md", "---\nstatus: open\n---\n");

		expect(await readEpicNotes({ boardFolder: board })).toEqual([{ state: "unreadable", slug: "broken", reason: "no frontmatter" }]);
	});
});
