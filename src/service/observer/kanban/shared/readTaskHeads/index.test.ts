import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { chmod, mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import readTaskHeads from "@/service/observer/kanban/shared/readTaskHeads/index.js";
import readColumn from "@/service/observer/kanban/shared/readColumn/index.js";
import placeFolder from "@/service/observer/kanban/__fixtures__/placeFolder/index.js";

let root: string;
let board: string;

beforeEach(async () => {
	root = await mkdtemp(join(tmpdir(), "kanban-task-heads-"));
	board = join(root, "board");
	await mkdir(join(board, placeFolder("archive")), { recursive: true });
});

afterEach(async () => {
	await rm(root, { recursive: true, force: true });
});

/** Writes a note into the archive folder of the temp board. */
async function writeNote(name: string, text: string): Promise<void> {
	await writeFile(join(board, placeFolder("archive"), name), text);
}

/** Creates a symlink, or returns false where the platform will not allow one. */
async function makeLink(target: string, path: string, type?: "junction"): Promise<boolean> {
	try {
		await symlink(target, path, type);
		return true;
	} catch (error) {
		if ((error as NodeJS.ErrnoException).code === "EPERM") return false;
		throw error;
	}
}

describe("readTaskHeads", () => {
	it("returns the same tasks as readColumn over plain, YAML-only, broken and frontmatter-less notes", async () => {
		await writeNote("flat.md", "---\npriority: p1\nepic: auth\ntags: [a]\nupdated: 2026-11-01\n---\n# Flat\n");
		await writeNote("flat-newer.md", "---\npriority: p1\nepic: auth\nupdated: 2026-11-20\n---\n# Newer\n");
		await writeNote("yaml-only.md", "---\n# a comment\npriority: p0\nblocked-by:\n  - x\n  - y\ncount: 3\n---\n# Yaml only\n");
		await writeNote("broken.md", "---\na: [unclosed\n---\n# Broken\n");
		await writeNote("bare.md", "# No frontmatter\n");
		await writeNote("not-a-mapping.md", "---\n- a\n---\n");
		await writeNote("ignored.txt", "not a note");
		await mkdir(join(board, placeFolder("archive"), "sub.md"));

		const heads = await readTaskHeads({ boardFolder: board, column: "archive", sessionKanban: "flat is in the session" });
		const column = await readColumn({ boardFolder: board, column: "archive", sessionKanban: "flat is in the session" });

		expect(heads).toEqual(column);
		expect(heads.map((task) => task.slug)).toEqual(["yaml-only", "flat-newer", "flat", "bare", "broken", "not-a-mapping"]);
		expect(heads.find((task) => task.slug === "flat")).toMatchObject({ state: "readable", inSession: true });
	});

	it("returns the same unreadable task as readColumn for a note that cannot be read", async (context) => {
		await writeNote("locked.md", "---\npriority: p1\n---\n");
		await chmod(join(board, placeFolder("archive"), "locked.md"), 0o000);
		if (process.platform === "win32") return context.skip();

		expect(await readTaskHeads({ boardFolder: board, column: "archive", sessionKanban: "" })).toEqual(
			await readColumn({ boardFolder: board, column: "archive", sessionKanban: "" }),
		);
	});

	it("marks a symlinked note that resolves outside the board unreadable and keeps one pointing inside, as readColumn does", async (context) => {
		await writeFile(join(root, "secret.md"), "---\npriority: p0\n---\n# Secret\n");
		await writeNote("real.md", "---\npriority: p2\n---\n# Real\n");
		const outside = await makeLink(join(root, "secret.md"), join(board, placeFolder("archive"), "outside.md"));
		const inside = await makeLink(join(board, placeFolder("archive"), "real.md"), join(board, placeFolder("archive"), "inside.md"));
		if (!outside || !inside) return context.skip();

		const heads = await readTaskHeads({ boardFolder: board, column: "archive", sessionKanban: "" });

		expect(heads).toEqual(await readColumn({ boardFolder: board, column: "archive", sessionKanban: "" }));
		expect(heads.find((task) => task.slug === "outside")).toEqual({
			state: "unreadable",
			slug: "outside",
			column: "archive",
			reason: "note resolves outside the board",
			inSession: false,
		});
		expect(heads.find((task) => task.slug === "inside")).toMatchObject({ state: "readable", title: "Real" });
	});

	it("marks every note unreadable when the folder itself resolves outside the board, as readColumn does", async (context) => {
		await mkdir(join(root, "elsewhere"));
		await writeFile(join(root, "elsewhere", "a.md"), "---\npriority: p1\n---\n# A\n");
		await rm(join(board, placeFolder("archive")), { recursive: true });
		if (!(await makeLink(join(root, "elsewhere"), join(board, placeFolder("archive"))))) return context.skip();

		const heads = await readTaskHeads({ boardFolder: board, column: "archive", sessionKanban: "" });

		expect(heads).toEqual(await readColumn({ boardFolder: board, column: "archive", sessionKanban: "" }));
		expect(heads).toMatchObject([{ state: "unreadable", slug: "a", reason: "note resolves outside the board" }]);
	});

	it("answers todo as readColumn does when board is linked outside the project folder", async (context) => {
		await mkdir(join(root, "elsewhere", "todo"), { recursive: true });
		await writeFile(join(root, "elsewhere", "todo", "a.md"), "---\npriority: p1\n---\n# A\n");
		if (!(await makeLink(join(root, "elsewhere"), join(board, "board"), "junction"))) return context.skip();

		const heads = await readTaskHeads({ boardFolder: board, column: "todo", sessionKanban: "" });

		expect(heads).toEqual(await readColumn({ boardFolder: board, column: "todo", sessionKanban: "" }));
		expect(heads).toMatchObject([{ state: "unreadable", slug: "a", column: "todo", reason: "note resolves outside the board" }]);
	});

	it("reads the same linked board as readable when it leads inside the project folder", async (context) => {
		await mkdir(join(board, "inner", "todo"), { recursive: true });
		await writeFile(join(board, "inner", "todo", "a.md"), "---\npriority: p1\n---\n# A\n");
		if (!(await makeLink(join(board, "inner"), join(board, "board"), "junction"))) return context.skip();

		const heads = await readTaskHeads({ boardFolder: board, column: "todo", sessionKanban: "" });

		expect(heads).toEqual(await readColumn({ boardFolder: board, column: "todo", sessionKanban: "" }));
		expect(heads).toMatchObject([{ state: "readable", slug: "a", title: "A" }]);
	});

	it("reads a missing folder as empty", async () => {
		expect(await readTaskHeads({ boardFolder: board, column: "todo", sessionKanban: "" })).toEqual([]);
	});
});
