import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import readAllTasks from "@/service/observer/kanban/shared/readAllTasks/index.js";
import type { TaskFolderId } from "@/service/observer/kanban/types/index.js";
import placeFolder from "@/service/observer/kanban/__fixtures__/placeFolder/index.js";

let board: string;

beforeEach(async () => {
	board = await mkdtemp(join(tmpdir(), "kanban-all-tasks-"));
});

afterEach(async () => {
	await rm(board, { recursive: true, force: true });
});

/** Writes one task note into a folder of the temp board. */
async function writeTask({ folder, slug, body = `# Title of ${slug}` }: { folder: TaskFolderId; slug: string; body?: string }): Promise<void> {
	await mkdir(join(board, placeFolder(folder)), { recursive: true });
	await writeFile(join(board, placeFolder(folder), `${slug}.md`), `---\npriority: p2\n---\n${body}\n`);
}

describe("readAllTasks", () => {
	it("reads the four columns, the backlog and the archive in lookup order", async () => {
		await writeTask({ folder: "archive", slug: "g" });
		await writeTask({ folder: "backlog", slug: "f" });
		await writeTask({ folder: "done", slug: "e" });
		await writeTask({ folder: "in-review", slug: "d" });
		await writeTask({ folder: "in-progress", slug: "c" });
		await writeTask({ folder: "todo", slug: "b" });

		const tasks = await readAllTasks({ boardFolder: board, sessionKanban: "" });

		expect(tasks.map((task) => [task.slug, task.column])).toEqual([
			["b", "todo"],
			["c", "in-progress"],
			["d", "in-review"],
			["e", "done"],
			["f", "backlog"],
			["g", "archive"],
		]);
	});

	it("keeps a slug found in several folders once, from the first, marked duplicated", async () => {
		await writeTask({ folder: "archive", slug: "a" });
		await writeTask({ folder: "todo", slug: "a" });
		await writeTask({ folder: "backlog", slug: "a" });

		const tasks = await readAllTasks({ boardFolder: board, sessionKanban: "" });

		expect(tasks).toHaveLength(1);
		expect(tasks[0].column).toBe("todo");
		expect(tasks[0].marks).toEqual(["duplicated"]);
	});

	it("reads a missing folder as empty and a board without any folder as no tasks", async () => {
		expect(await readAllTasks({ boardFolder: board, sessionKanban: "" })).toEqual([]);

		await writeTask({ folder: "done", slug: "only" });
		const tasks = await readAllTasks({ boardFolder: board, sessionKanban: "" });
		expect(tasks.map((task) => task.slug)).toEqual(["only"]);
	});

	it("keeps an unreadable note as an unreadable task instead of dropping it", async () => {
		await mkdir(join(board, placeFolder("backlog")), { recursive: true });
		await writeFile(join(board, placeFolder("backlog"), "broken.md"), "no frontmatter here\n");

		const tasks = await readAllTasks({ boardFolder: board, sessionKanban: "" });

		expect(tasks).toHaveLength(1);
		expect(tasks[0]).toMatchObject({ state: "unreadable", slug: "broken", column: "backlog" });
	});

	it("marks tasks the session record names", async () => {
		await writeTask({ folder: "archive", slug: "named-task" });

		const [task] = await readAllTasks({ boardFolder: board, sessionKanban: "- [[named-task]] moved" });

		expect(task.inSession).toBe(true);
	});
});
