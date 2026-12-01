import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import findTaskCopies from "./index.js";
import placeFolder from "@/service/observer/kanban/__fixtures__/placeFolder/index.js";

let root: string;
let boardFolder: string;

/** Writes a note into a column folder of the temp board. */
async function writeNote({ column, slug }: { column: string; slug: string }): Promise<string> {
	await mkdir(join(boardFolder, placeFolder(column)), { recursive: true });
	const path = join(boardFolder, placeFolder(column), `${slug}.md`);
	await writeFile(path, "---\npriority: p2\n---\n# T\n");
	return path;
}

beforeEach(async () => {
	root = await mkdtemp(join(tmpdir(), "find-copies-"));
	boardFolder = join(root, "kanban", "tag");
	await mkdir(boardFolder, { recursive: true });
});

afterEach(async () => {
	await rm(root, { recursive: true, force: true });
});

describe("findTaskCopies", () => {
	it("finds a single note in its column, inside the board", async () => {
		const path = await writeNote({ column: "in-progress", slug: "fix-it" });
		expect(await findTaskCopies({ boardFolder, slug: "fix-it" })).toEqual({
			state: "found",
			copies: [{ column: "in-progress", path, inside: true }],
		});
	});

	it("returns not-found for an unknown slug", async () => {
		await writeNote({ column: "todo", slug: "other" });
		expect(await findTaskCopies({ boardFolder, slug: "fix-it" })).toEqual({ state: "not-found" });
	});

	it.each(["archive", "backlog"])("finds a note only in %s/", async (column) => {
		const path = await writeNote({ column, slug: "parked" });
		expect(await findTaskCopies({ boardFolder, slug: "parked" })).toEqual({
			state: "found",
			copies: [{ column, path, inside: true }],
		});
	});

	it("lists every copy in TASK_FOLDERS order", async () => {
		const archive = await writeNote({ column: "archive", slug: "twice" });
		const backlog = await writeNote({ column: "backlog", slug: "twice" });
		const todo = await writeNote({ column: "todo", slug: "twice" });
		expect(await findTaskCopies({ boardFolder, slug: "twice" })).toEqual({
			state: "found",
			copies: [
				{ column: "todo", path: todo, inside: true },
				{ column: "backlog", path: backlog, inside: true },
				{ column: "archive", path: archive, inside: true },
			],
		});
	});

	it("never returns a sprint, epic or roadmap note", async () => {
		for (const folder of ["sprints", "epics"]) {
			await mkdir(join(boardFolder, folder), { recursive: true });
			await writeFile(join(boardFolder, folder, "s4.md"), "---\nstatus: active\n---\n");
		}
		await writeFile(join(boardFolder, "roadmap.md"), "# Roadmap\n");
		expect(await findTaskCopies({ boardFolder, slug: "s4" })).toEqual({ state: "not-found" });
		expect(await findTaskCopies({ boardFolder, slug: "roadmap" })).toEqual({ state: "not-found" });
	});

	it.each(["../../secret", "..\\..\\secret", "../other-tag/todo/x", "a/b", ".hidden", "", "a..b"])(
		"refuses the slug %j",
		async (slug) => {
			expect((await findTaskCopies({ boardFolder, slug })).state).toBe("refused");
		},
	);

	it("returns a symlinked note that resolves outside the board marked not inside", async (context) => {
		const outside = join(root, "secret.md");
		await writeFile(outside, "secret");
		await mkdir(join(boardFolder, placeFolder("todo")), { recursive: true });
		try {
			await symlink(outside, join(boardFolder, placeFolder("todo"), "linked.md"));
		} catch (error) {
			if ((error as NodeJS.ErrnoException).code === "EPERM") return context.skip();
			throw error;
		}
		expect(await findTaskCopies({ boardFolder, slug: "linked" })).toEqual({
			state: "found",
			copies: [{ column: "todo", path: join(boardFolder, placeFolder("todo"), "linked.md"), inside: false }],
		});
	});
});
