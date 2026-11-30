import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import readSprints from "@/service/observer/kanban/shared/readSprints/index.js";

let board: string;

beforeEach(async () => {
	board = await mkdtemp(join(tmpdir(), "kanban-sprints-"));
	await mkdir(join(board, "sprints"));
});

afterEach(async () => {
	await rm(board, { recursive: true, force: true });
});

/** Writes one sprint note into the board's sprints folder. */
async function writeSprint({ file, lines }: { file: string; lines: string[] }): Promise<void> {
	await writeFile(join(board, "sprints", file), ["---", ...lines, "---", "# body"].join("\n"));
}

describe("readSprints", () => {
	it("returns [] when the sprints folder does not exist", async () => {
		expect(await readSprints({ boardFolder: join(board, "nowhere") })).toEqual([]);
	});

	it("reads goal, dates and status, rendering YAML dates as YYYY-MM-DD", async () => {
		await writeSprint({
			file: "s4.md",
			lines: ["goal: Ship the reader", "start: 2026-11-23", "end: 2026-12-06", "status: active"],
		});

		expect(await readSprints({ boardFolder: board })).toEqual([
			{ state: "readable", name: "s4", goal: "Ship the reader", start: "2026-11-23", end: "2026-12-06", status: "active" },
		]);
	});

	it.each([
		["planned", "planned"],
		["closed", "closed"],
		["paused", "unknown"],
		["", "unknown"],
	])("maps status %j to %s", async (value, expected) => {
		await writeSprint({ file: "s1.md", lines: [`status: "${value}"`] });

		const [sprint] = await readSprints({ boardFolder: board });

		expect(sprint).toMatchObject({ state: "readable", status: expected });
	});

	it("is unknown status and leaves out absent fields when the frontmatter has none of them", async () => {
		await writeSprint({ file: "s1.md", lines: ["project: demo"] });

		expect(await readSprints({ boardFolder: board })).toEqual([{ state: "readable", name: "s1", status: "unknown" }]);
	});

	it("returns notes in name order", async () => {
		await writeSprint({ file: "s2.md", lines: ["status: planned"] });
		await writeSprint({ file: "s1.md", lines: ["status: closed"] });

		const names = (await readSprints({ boardFolder: board })).map((sprint) => sprint.name);

		expect(names).toEqual(["s1", "s2"]);
	});

	it("reports a note with no or broken frontmatter as unreadable with the reason", async () => {
		await writeFile(join(board, "sprints", "bare.md"), "# no frontmatter");
		await writeFile(join(board, "sprints", "list.md"), "---\n- a\n---\n");

		expect(await readSprints({ boardFolder: board })).toEqual([
			{ state: "unreadable", name: "bare", reason: "no frontmatter" },
			{ state: "unreadable", name: "list", reason: "frontmatter is not a mapping" },
		]);
	});

	it("ignores non-.md files, sub-folders and names that are not one safe segment", async () => {
		await writeSprint({ file: "s1.md", lines: ["status: planned"] });
		await writeFile(join(board, "sprints", "notes.txt"), "x");
		await mkdir(join(board, "sprints", "folder.md"));
		await writeFile(join(board, "sprints", ".hidden.md"), "---\nstatus: active\n---\n");

		const names = (await readSprints({ boardFolder: board })).map((sprint) => sprint.name);

		expect(names).toEqual(["s1"]);
	});
});
