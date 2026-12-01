import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mkdir, mkdtemp, readdir, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import read from "@/service/observer/kanban/board/read/index.js";
import findCopies from "@/service/observer/kanban/shared/findCopies/index.js";
import type { BoardColumnId } from "@/service/observer/kanban/types/index.js";
import placeFolder from "@/service/observer/kanban/__fixtures__/placeFolder/index.js";

vi.mock("@/service/observer/kanban/shared/findCopies/index.js", async (importOriginal) => {
	const actual = await importOriginal<typeof import("@/service/observer/kanban/shared/findCopies/index.js")>();
	return { default: vi.fn(actual.default) };
});

const TAG = "demo";

let root: string;
let brain: string;
let project: string;

beforeEach(async () => {
	vi.mocked(findCopies).mockClear();
	root = await mkdtemp(join(tmpdir(), "kanban-board-"));
	brain = join(root, "brain");
	project = join(root, "project");
	await mkdir(join(brain, "kanban", TAG), { recursive: true });
	await mkdir(join(project, ".aide"), { recursive: true });
	await writeBrainConfig();
});

afterEach(async () => {
	await rm(root, { recursive: true, force: true });
});

/** Writes the project's brain config with its kanban field pointing at the temp brain's kanban folder. */
async function writeBrainConfig(): Promise<void> {
	await mkdir(join(project, ".aide", "config"), { recursive: true });
	await writeFile(
		join(project, ".aide", "config", "brain.aide"),
		`---
name: test
mcpServerConfig:
  command: mcpvault
  args:
    - "x"
kanban:
  source: folder
  path: ${JSON.stringify(join(brain, "kanban"))}
---
`,
	);
}

/** Writes one task note into a column of a project's board in the temp brain. */
async function writeTask({
	tag = TAG,
	column,
	slug,
	frontmatter = "priority: p2\nsprint: s4",
	body,
}: {
	tag?: string;
	column: BoardColumnId | "archive";
	slug: string;
	frontmatter?: string;
	body?: string;
}): Promise<void> {
	await mkdir(join(brain, "kanban", tag, placeFolder(column)), { recursive: true });
	await writeFile(
		join(brain, "kanban", tag, placeFolder(column), `${slug}.md`),
		`---\nproject: ${tag}\n${frontmatter}\n---\n${body ?? `# Title of ${slug}`}\n`,
	);
}

/** Writes the project's session record with the given Kanban section and an optional extra section. */
async function writeSession({ kanban, summary = "" }: { kanban: string; summary?: string }): Promise<void> {
	await writeFile(
		join(project, ".aide", "session.aide"),
		`---\nstatus: active\n---\n\n## State summary\n\n${summary}\n\n## Kanban\n\n${kanban}\n`,
	);
}

/** Every path under a folder with its size and mtime, to prove a read changed nothing. */
async function snapshot(folder: string): Promise<string[]> {
	const entries = await readdir(folder, { recursive: true });
	const lines = await Promise.all(
		entries.sort().map(async (entry) => {
			const info = await stat(join(folder, entry));
			return `${entry}|${info.size}|${info.mtimeMs}`;
		}),
	);
	return lines;
}

/** Writes one sprint note into the temp board's `sprints/` folder, which makes it a sprint board. */
async function writeSprint({ name, frontmatter }: { name: string; frontmatter: string }): Promise<void> {
	await mkdir(join(brain, "kanban", TAG, "sprints"), { recursive: true });
	await writeFile(join(brain, "kanban", TAG, "sprints", `${name}.md`), `---\n${frontmatter}\n---\n# ${name}\n`);
}

/** Reads the board with the demo tag reported; the board's folder comes from the project's brain config. */
function readBoard() {
	return read({ reported: { kanbanTag: TAG }, projectRoot: project });
}

describe("board read", () => {
	beforeEach(async () => {
		await writeSprint({ name: "s4", frontmatter: "status: active" });
	});

	it("returns the four columns in order with labels and each task's fields", async () => {
		await writeTask({ column: "todo", slug: "add-thing", frontmatter: "priority: p1\ntype: feature\ntags: [a, b]\nsprint: s4" });

		const board = await readBoard();

		if (board.state !== "available") throw new Error("expected an available board");
		expect(board.kanbanTag).toBe(TAG);
		expect(board.columns.map((column) => [column.id, column.label])).toEqual([
			["todo", "Todo"],
			["in-progress", "In Progress"],
			["in-review", "In Review"],
			["done", "Done"],
		]);
		expect(board.columns[0].tasks).toEqual([
			{
				state: "readable",
				slug: "add-thing",
				column: "todo",
				title: "Title of add-thing",
				priority: "p1",
				type: "feature",
				tags: ["a", "b"],
				inSession: false,
				sprint: "s4",
			},
		]);
	});

	it("keeps a column empty when its folder is missing and the board stays available", async () => {
		await writeTask({ column: "todo", slug: "only-task" });

		const board = await readBoard();

		if (board.state !== "available") throw new Error("expected an available board");
		expect(board.columns.find((column) => column.id === "in-review")?.tasks).toEqual([]);
		expect(board.columns.find((column) => column.id === "todo")?.tasks).toHaveLength(1);
	});

	it("never shows archive tasks", async () => {
		await writeTask({ column: "archive", slug: "old-task" });
		await writeTask({ column: "done", slug: "finished" });

		const board = await readBoard();

		if (board.state !== "available") throw new Error("expected an available board");
		const slugs = board.columns.flatMap((column) => column.tasks.map((task) => task.slug));
		expect(slugs).toEqual(["finished"]);
	});

	it("marks a task the session's Kanban section names, not one named in another section", async () => {
		await writeTask({ column: "in-progress", slug: "named-task" });
		await writeTask({ column: "todo", slug: "mentioned-only" });
		await writeSession({ kanban: "`named-task` (In Progress)", summary: "also touched mentioned-only here" });

		const board = await readBoard();

		if (board.state !== "available") throw new Error("expected an available board");
		const marks = Object.fromEntries(board.columns.flatMap((column) => column.tasks.map((task) => [task.slug, task.inSession])));
		expect(marks).toEqual({ "named-task": true, "mentioned-only": false });
	});

	it("marks every task unmarked when there is no session record", async () => {
		await writeTask({ column: "todo", slug: "some-task" });

		const board = await readBoard();

		if (board.state !== "available") throw new Error("expected an available board");
		expect(board.columns.flatMap((column) => column.tasks).every((task) => !task.inSession)).toBe(true);
	});

	it("sorts by priority, then updated descending, then slug", async () => {
		const sprint = "\nsprint: s4";
		await writeTask({ column: "todo", slug: "b-p2", frontmatter: `priority: p2${sprint}` });
		await writeTask({ column: "todo", slug: "a-p2", frontmatter: `priority: p2${sprint}` });
		await writeTask({ column: "todo", slug: "old-p1", frontmatter: `priority: p1${sprint}\nupdated: "2026-01-01T00:00:00"` });
		await writeTask({ column: "todo", slug: "new-p1", frontmatter: `priority: p1${sprint}\nupdated: "2026-03-01T00:00:00"` });
		await writeTask({ column: "todo", slug: "top-p0", frontmatter: `priority: p0${sprint}` });

		const board = await readBoard();

		if (board.state !== "available") throw new Error("expected an available board");
		expect(board.columns[0].tasks.map((task) => task.slug)).toEqual(["top-p0", "new-p1", "old-p1", "a-p2", "b-p2"]);
	});

	it("answers no-brain-config for a project with no brain config, even when nothing was reported", async () => {
		await writeTask({ column: "todo", slug: "some-task" });
		const bare = await mkdtemp(join(tmpdir(), "kanban-board-bare-"));

		try {
			const result = await read({ reported: null, projectRoot: bare });

			expect(result).toMatchObject({ state: "unavailable", reason: "no-brain-config" });
		} finally {
			await rm(bare, { recursive: true, force: true });
		}
	});

	it("reads the board from the brain config when the session reported no brain folder at all", async () => {
		await writeTask({ column: "todo", slug: "some-task" });

		const result = await read({ reported: { kanbanTag: TAG }, projectRoot: project });

		if (result.state !== "available") throw new Error("expected an available board");
		expect(result.boardFolder).toBe(join(brain, "kanban", TAG));
		expect(result.columns[0].tasks.map((task) => task.slug)).toEqual(["some-task"]);
	});

	it("uses the override kanban folder but still the reported tag", async () => {
		await writeTask({ column: "todo", slug: "some-task" });
		await rm(join(project, ".aide", "config"), { recursive: true, force: true });

		const result = await read({
			reported: { kanbanTag: TAG },
			kanbanOverride: join(brain, "kanban"),
			projectRoot: project,
		});

		if (result.state !== "available") throw new Error("expected an available board");
		expect(result.boardFolder).toBe(join(brain, "kanban", TAG));
	});

	it("never shows another project's board from the same brain", async () => {
		await writeTask({ column: "todo", slug: "mine" });
		await writeTask({ tag: "other-tag", column: "todo", slug: "theirs" });

		const board = await readBoard();

		if (board.state !== "available") throw new Error("expected an available board");
		expect(board.columns.flatMap((column) => column.tasks.map((task) => task.slug))).toEqual(["mine"]);
	});

	it("is read-only: the brain and the project are identical before and after", async () => {
		await writeTask({ column: "todo", slug: "some-task" });
		await writeTask({ column: "done", slug: "bad", frontmatter: "priority: [p1" });
		await writeSession({ kanban: "`some-task` (Todo)" });
		const brainBefore = await snapshot(brain);
		const projectBefore = await snapshot(project);

		await readBoard();

		expect(await snapshot(brain)).toEqual(brainBefore);
		expect(await snapshot(project)).toEqual(projectBefore);
	});
});

describe("board read — a board with no sprints folder", () => {
	it("reads the four columns with no sprint yet: none and no next", async () => {
		await writeTask({ column: "todo", slug: "waiting", frontmatter: "priority: p2" });
		await writeTask({ column: "done", slug: "finished", frontmatter: "priority: p2" });

		const board = await readBoard();

		if (board.state !== "available") throw new Error("expected an available board");
		expect(board.columns.map((column) => column.id)).toEqual(["todo", "in-progress", "in-review", "done"]);
		expect(board.sprint).toEqual({ state: "none", next: null });
		expect(board).not.toHaveProperty("layout");
		expect(board).not.toHaveProperty("hint");
	});

	it("reads four empty columns from a board folder with no column folders at all", async () => {
		const board = await readBoard();

		if (board.state !== "available") throw new Error("expected an available board");
		expect(board.columns.map((column) => column.tasks)).toEqual([[], [], [], []]);
		expect(board.sprint).toEqual({ state: "none", next: null });
	});

	it("reads a board whose sprints folder is empty the same way", async () => {
		await mkdir(join(brain, "kanban", TAG, "sprints"), { recursive: true });

		const board = await readBoard();

		if (board.state !== "available") throw new Error("expected an available board");
		expect(board.sprint).toEqual({ state: "none", next: null });
	});
});

describe("board read — sprint notes", () => {
	it("shows the four columns and the active sprint with its goal and dates", async () => {
		await writeSprint({ name: "s4", frontmatter: "status: active\ngoal: Ship the reader\nstart: 2026-11-23\nend: 2026-12-06" });
		await writeTask({ column: "todo", slug: "in-sprint", frontmatter: "priority: p2\nsprint: s4" });

		const board = await readBoard();

		if (board.state !== "available") throw new Error("expected a sprint board");
		expect(board.columns.map((column) => [column.id, column.label])).toEqual([
			["todo", "Todo"],
			["in-progress", "In Progress"],
			["in-review", "In Review"],
			["done", "Done"],
		]);
		expect(board.sprint).toEqual({
			state: "active",
			sprint: { name: "s4", goal: "Ship the reader", start: "2026-11-23", end: "2026-12-06" },
		});
		expect(board.columns[0].tasks[0].marks).toBeUndefined();
	});

	it("answers none with the next planned sprint when no sprint is active", async () => {
		await writeSprint({ name: "s3", frontmatter: "status: closed" });
		await writeSprint({ name: "s5", frontmatter: "status: planned\nstart: 2026-12-07" });

		const board = await readBoard();

		if (board.state !== "available") throw new Error("expected a sprint board");
		expect(board.sprint).toEqual({ state: "none", next: { name: "s5", start: "2026-12-07" } });
	});

	it("answers none with no next sprint when nothing is planned", async () => {
		await writeSprint({ name: "s3", frontmatter: "status: closed" });

		const board = await readBoard();

		if (board.state !== "available") throw new Error("expected a sprint board");
		expect(board.sprint).toEqual({ state: "none", next: null });
	});

	it("answers conflict listing every active sprint and picks none", async () => {
		await writeSprint({ name: "s4", frontmatter: "status: active" });
		await writeSprint({ name: "s5", frontmatter: "status: active" });
		await writeTask({ column: "todo", slug: "a", frontmatter: "priority: p2\nsprint: s4" });
		await writeTask({ column: "todo", slug: "b", frontmatter: "priority: p2\nsprint: s9" });

		const board = await readBoard();

		if (board.state !== "available") throw new Error("expected a sprint board");
		expect(board.sprint).toEqual({ state: "conflict", active: [{ name: "s4" }, { name: "s5" }] });
		expect(board.columns[0].tasks.map((task) => task.slug)).toEqual(["a"]);
	});

	it("holds the tasks of both sprints of a conflict", async () => {
		await writeSprint({ name: "s4", frontmatter: "status: active" });
		await writeSprint({ name: "s5", frontmatter: "status: active" });
		await writeTask({ column: "todo", slug: "a", frontmatter: "priority: p2\nsprint: s4" });
		await writeTask({ column: "in-progress", slug: "b", frontmatter: "priority: p2\nsprint: s5" });
		await writeTask({ column: "todo", slug: "c", frontmatter: "priority: p2\nsprint: s9" });

		const board = await readBoard();

		if (board.state !== "available") throw new Error("expected a sprint board");
		expect(board.columns.map((column) => column.tasks.map((task) => task.slug))).toEqual([["a"], ["b"], [], []]);
	});

	it("leaves out a column task of another sprint, of none, and an unreadable one", async () => {
		await writeSprint({ name: "s4", frontmatter: "status: active" });
		await writeTask({ column: "todo", slug: "mine", frontmatter: "priority: p2\nsprint: s4" });
		await writeTask({ column: "in-progress", slug: "strayed", frontmatter: "priority: p2\nsprint: s3" });
		await writeTask({ column: "in-progress", slug: "untagged", frontmatter: "priority: p2" });
		await writeTask({ column: "done", slug: "broken", frontmatter: "priority: [p1" });

		const board = await readBoard();

		if (board.state !== "available") throw new Error("expected a sprint board");
		expect(board.columns.flatMap((column) => column.tasks.map((task) => task.slug))).toEqual(["mine"]);
	});

	it("shows four empty columns and looks up no copy when no sprint is active", async () => {
		await writeSprint({ name: "s3", frontmatter: "status: closed" });
		await writeTask({ column: "todo", slug: "a", frontmatter: "priority: p2\nsprint: s3" });
		await writeTask({ column: "backlog", slug: "a", frontmatter: "priority: p2\nsprint: s3" });

		const board = await readBoard();

		if (board.state !== "available") throw new Error("expected a sprint board");
		expect(board.columns.map((column) => column.tasks)).toEqual([[], [], [], []]);
		expect(vi.mocked(findCopies).mock.calls.flatMap(([input]) => input.slugs)).toEqual([]);
	});

	it("looks up backlog and archive copies for the shown tasks only", async () => {
		await writeSprint({ name: "s4", frontmatter: "status: active" });
		await writeTask({ column: "todo", slug: "shown", frontmatter: "priority: p2\nsprint: s4" });
		await writeTask({ column: "todo", slug: "hidden", frontmatter: "priority: p2\nsprint: s3" });

		await readBoard();

		expect(vi.mocked(findCopies).mock.calls.map(([input]) => [input.slugs, input.folders])).toEqual([[["shown"], ["backlog", "archive"]]]);
	});

	it("shows a slug readable in Done with a broken copy in Todo once, in Done, marked duplicated", async () => {
		await writeSprint({ name: "s4", frontmatter: "status: active" });
		await writeTask({ column: "todo", slug: "twice", frontmatter: "priority: [p1" });
		await writeTask({ column: "done", slug: "twice", frontmatter: "priority: p2\nsprint: s4" });

		const board = await readBoard();

		if (board.state !== "available") throw new Error("expected a sprint board");
		expect(board.columns.map((column) => column.tasks.map((task) => task.slug))).toEqual([[], [], [], ["twice"]]);
		expect(board.columns[3].tasks[0]).toMatchObject({ state: "readable", column: "done", marks: ["duplicated"] });
	});

	it("shows only the column tasks on a half-done start: backlog stragglers tagged to the active sprint stay off the board", async () => {
		await writeSprint({ name: "s4", frontmatter: "status: active" });
		for (const slug of ["one", "two", "three"]) {
			await writeTask({ column: "todo", slug, frontmatter: "priority: p2\nsprint: s4" });
		}
		for (const slug of ["late-one", "late-two"]) {
			await writeTask({ column: "backlog", slug, frontmatter: "priority: p2\nsprint: s4" });
		}

		const board = await readBoard();

		if (board.state !== "available") throw new Error("expected an available board");
		const tasks = board.columns.flatMap((column) => column.tasks);
		expect(tasks.map((task) => task.slug).sort()).toEqual(["one", "three", "two"]);
		expect(tasks.every((task) => task.marks === undefined)).toBe(true);
	});

	it("shows a slug found in Todo and Done once, from Todo, marked duplicated", async () => {
		await writeSprint({ name: "s4", frontmatter: "status: active" });
		await writeTask({ column: "todo", slug: "twice", frontmatter: "priority: p2\nsprint: s4" });
		await writeTask({ column: "done", slug: "twice", frontmatter: "priority: p2\nsprint: s4" });

		const board = await readBoard();

		if (board.state !== "available") throw new Error("expected an available board");
		expect(board.columns.map((column) => column.tasks.map((task) => task.slug))).toEqual([["twice"], [], [], []]);
		expect(board.columns[0].tasks[0]).toMatchObject({ column: "todo", marks: ["duplicated"] });
	});

	it("never reads backlog or archive: a malformed note there changes nothing", async () => {
		await writeSprint({ name: "s4", frontmatter: "status: active" });
		await writeTask({ column: "todo", slug: "fine", frontmatter: "priority: p2\nsprint: s4" });
		await writeTask({ column: "backlog", slug: "broken-backlog", frontmatter: "priority: [p1" });
		await writeTask({ column: "archive", slug: "broken-archive", frontmatter: "priority: [p1" });

		const board = await readBoard();

		if (board.state !== "available") throw new Error("expected an available board");
		expect(board.columns.flatMap((column) => column.tasks.map((task) => task.slug))).toEqual(["fine"]);
	});

	it.each([
		["backlog", ["todo", "backlog"]],
		["archive", ["todo", "archive"]],
		["a column, done and backlog", ["todo", "done", "backlog"]],
	] as const)("shows a slug in %s once, from Todo, marked duplicated once", async (_label, folders) => {
		await writeSprint({ name: "s4", frontmatter: "status: active" });
		for (const column of folders) await writeTask({ column, slug: "twin", frontmatter: "priority: p2\nsprint: s4" });

		const board = await readBoard();

		if (board.state !== "available") throw new Error("expected an available board");
		const shown = board.columns.flatMap((column) => column.tasks);
		expect(shown.map((task) => [task.slug, task.column])).toEqual([["twin", "todo"]]);
		expect(shown[0].marks).toEqual(["duplicated"]);
	});

	it("is read-only on a sprint board too", async () => {
		await writeSprint({ name: "s4", frontmatter: "status: active" });
		await writeTask({ column: "todo", slug: "some-task", frontmatter: "priority: p2\nsprint: s4" });
		const brainBefore = await snapshot(brain);

		await readBoard();

		expect(await snapshot(brain)).toEqual(brainBefore);
	});
});
