import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import findMissingRefs from "./index.js";
import placeFolder from "@/service/observer/kanban/__fixtures__/placeFolder/index.js";
import type { BoardTask } from "@/service/observer/kanban/types/index.js";

let root: string;
let boardFolder: string;

/** Writes a note into a folder of the temp board. */
async function writeNote({ column, slug }: { column: string; slug: string }): Promise<void> {
	await mkdir(join(boardFolder, placeFolder(column)), { recursive: true });
	await writeFile(join(boardFolder, placeFolder(column), `${slug}.md`), "---\npriority: p2\n---\n# T\n");
}

/** A readable task naming the given references. */
function makeTask(overrides: { blockedBy?: string[]; related?: string[] } = {}): BoardTask {
	return { state: "readable", slug: "me", column: "todo", title: "Me", priority: "p2", tags: [], inSession: false, ...overrides };
}

beforeEach(async () => {
	root = await mkdtemp(join(tmpdir(), "missing-refs-"));
	boardFolder = join(root, "kanban", "tag");
	await mkdir(boardFolder, { recursive: true });
});

afterEach(async () => {
	await rm(root, { recursive: true, force: true });
});

describe("findMissingRefs", () => {
	it("counts a reference present only in archive as present", async () => {
		await writeNote({ column: "archive", slug: "old" });
		expect(await findMissingRefs({ boardFolder, task: makeTask({ blockedBy: ["old"] }) })).toEqual([]);
	});

	it("names a reference with no note in any task folder", async () => {
		await writeNote({ column: "todo", slug: "here" });
		expect(await findMissingRefs({ boardFolder, task: makeTask({ blockedBy: ["here", "gone"] }) })).toEqual(["gone"]);
	});

	it("lists a slug named in both lists once, blocked-by first", async () => {
		const task = makeTask({ blockedBy: ["b", "a"], related: ["a", "c"] });
		expect(await findMissingRefs({ boardFolder, task })).toEqual(["b", "a", "c"]);
	});

	it("never looks up a slug that is not one segment, and names it missing", async () => {
		await mkdir(join(boardFolder, "sprints"), { recursive: true });
		await writeFile(join(boardFolder, "sprints", "s4.md"), "---\nstatus: active\n---\n");
		const task = makeTask({ blockedBy: ["../sprints/s4", "a/b", "a..b"] });
		expect(await findMissingRefs({ boardFolder, task })).toEqual(["../sprints/s4", "a/b", "a..b"]);
	});

	it("names nothing for a task with no references or an unreadable task", async () => {
		expect(await findMissingRefs({ boardFolder, task: makeTask() })).toEqual([]);
		const unreadable: BoardTask = { state: "unreadable", slug: "me", column: "todo", reason: "bad", inSession: false };
		expect(await findMissingRefs({ boardFolder, task: unreadable })).toEqual([]);
	});
});
