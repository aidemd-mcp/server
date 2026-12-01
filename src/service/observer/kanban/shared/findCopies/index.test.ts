import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import findCopies from "@/service/observer/kanban/shared/findCopies/index.js";
import placeFolder from "@/service/observer/kanban/__fixtures__/placeFolder/index.js";

let board: string;

beforeEach(async () => {
	board = await mkdtemp(join(tmpdir(), "kanban-copies-"));
});

afterEach(async () => {
	await rm(board, { recursive: true, force: true });
});

/** Writes an empty note into a folder of the temp board. */
async function writeNote(folder: string, slug: string): Promise<void> {
	await mkdir(join(board, placeFolder(folder)), { recursive: true });
	await writeFile(join(board, placeFolder(folder), `${slug}.md`), "x");
}

describe("findCopies", () => {
	it("finds a slug with a copy in one folder", async () => {
		await writeNote("backlog", "a");

		expect(await findCopies({ boardFolder: board, slugs: ["a", "b"], folders: ["backlog", "archive"] })).toEqual(new Set(["a"]));
	});

	it("finds a slug with copies in two folders once", async () => {
		await writeNote("backlog", "a");
		await writeNote("archive", "a");

		expect(await findCopies({ boardFolder: board, slugs: ["a"], folders: ["backlog", "archive"] })).toEqual(new Set(["a"]));
	});

	it("finds nothing when no folder holds a copy", async () => {
		await writeNote("todo", "a");

		expect(await findCopies({ boardFolder: board, slugs: ["a"], folders: ["backlog", "archive"] })).toEqual(new Set());
	});

	it("treats a missing folder as no copy", async () => {
		expect(await findCopies({ boardFolder: board, slugs: ["a"], folders: ["archive"] })).toEqual(new Set());
	});

	it("does not count a directory named like a note", async () => {
		await mkdir(join(board, placeFolder("archive"), "a.md"), { recursive: true });

		expect(await findCopies({ boardFolder: board, slugs: ["a"], folders: ["archive"] })).toEqual(new Set());
	});

	it("counts a symlinked note", async (context) => {
		await mkdir(join(board, placeFolder("archive")), { recursive: true });
		await writeFile(join(board, "target.md"), "x");
		try {
			await symlink(join(board, "target.md"), join(board, placeFolder("archive"), "a.md"));
		} catch {
			context.skip();
			return;
		}

		expect(await findCopies({ boardFolder: board, slugs: ["a"], folders: ["archive"] })).toEqual(new Set(["a"]));
	});

	it("gives an empty set for no slugs", async () => {
		await writeNote("backlog", "a");

		expect(await findCopies({ boardFolder: board, slugs: [], folders: ["backlog"] })).toEqual(new Set());
	});
});
