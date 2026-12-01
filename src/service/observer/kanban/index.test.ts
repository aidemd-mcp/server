import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { mkdir, mkdtemp, readdir, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import readBoard from "@/service/observer/kanban/board/read/index.js";
import readBacklog from "@/service/observer/kanban/backlog/read/index.js";
import readEpics from "@/service/observer/kanban/epics/read/index.js";
import readRoadmap from "@/service/observer/kanban/roadmap/read/index.js";
import readSprint from "@/service/observer/kanban/sprint/read/index.js";
import readTask from "@/service/observer/kanban/task/read/index.js";
import type { BoardTask, TaskFolderId } from "@/service/observer/kanban/types/index.js";
import placeFolder from "@/service/observer/kanban/__fixtures__/placeFolder/index.js";

const TAG = "demo";

const READABLE = "---\npriority: p2\nsprint: s4\nepic: auth\n---\n";
const BROKEN = "---\npriority: [p2\n---\n";

/** One note of the fixture board: the folder it sits in and whether its frontmatter parses. */
interface Copy {
	folder: TaskFolderId;
	broken?: boolean;
}

/** Every task of the fixture board and the copies of its note, in the order the lookup rule prefers them. */
const TASKS: { slug: string; copies: Copy[] }[] = [
	{ slug: "col-backlog", copies: [{ folder: "todo" }, { folder: "backlog" }] },
	{ slug: "col-archive", copies: [{ folder: "in-progress" }, { folder: "archive" }] },
	{ slug: "backlog-archive", copies: [{ folder: "backlog" }, { folder: "archive" }] },
	{ slug: "everywhere", copies: [{ folder: "todo" }, { folder: "done" }, { folder: "backlog" }, { folder: "archive" }] },
	{ slug: "once", copies: [{ folder: "todo" }] },
	{ slug: "once-backlog", copies: [{ folder: "backlog" }] },
	{ slug: "broken-column", copies: [{ folder: "todo", broken: true }, { folder: "backlog" }] },
];

/** The slugs the views mark `duplicated` wherever they show them: the ones with more than one note. */
const DUPLICATED = TASKS.filter(({ copies }) => copies.length > 1).map(({ slug }) => slug);

let root: string;
let kanban: string;
let project: string;

beforeAll(async () => {
	root = await mkdtemp(join(tmpdir(), "kanban-views-"));
	kanban = join(root, "kanban");
	project = join(root, "project");
	await mkdir(join(project, ".aide"), { recursive: true });
	await mkdir(join(kanban, TAG, "sprints"), { recursive: true });
	await mkdir(join(kanban, TAG, "epics"), { recursive: true });
	await writeFile(join(kanban, TAG, "sprints", "s4.md"), "---\nstatus: active\nstart: 2026-11-01\nend: 2026-11-30\n---\n# s4\n");
	await writeFile(join(kanban, TAG, "epics", "auth.md"), "---\ntitle: Auth\nstatus: open\n---\n# Auth\n");
	for (const { slug, copies } of TASKS) {
		for (const { folder, broken } of copies) {
			await mkdir(join(kanban, TAG, placeFolder(folder)), { recursive: true });
			await writeFile(join(kanban, TAG, placeFolder(folder), `${slug}.md`), `${broken ? BROKEN : READABLE}# ${slug}\n`);
		}
	}
});

afterAll(async () => {
	await rm(root, { recursive: true, force: true });
});

/** The arguments every read takes for the fixture board. */
function input() {
	return { reported: { kanbanTag: TAG }, kanbanOverride: kanban, projectRoot: project };
}

/** Whether a task carries the `duplicated` mark. */
function isDuplicated(task: BoardTask | undefined): boolean {
	return task?.marks?.includes("duplicated") ?? false;
}

/** The slug of a task, readable or not. */
function slugOf(task: BoardTask): string {
	return task.slug;
}

/** The fixture board's tasks as the board shows them, with the column each sits in. */
async function boardTasks(): Promise<BoardTask[]> {
	const board = await readBoard(input());
	if (board.state !== "available") throw new Error("expected an available board");
	return board.columns.flatMap((column) => column.tasks);
}

/** Every task of the backlog's active group, the one the board's sprint is listed under. */
async function activeGroupTasks(): Promise<BoardTask[]> {
	const backlog = await readBacklog(input());
	if (backlog.state !== "available") throw new Error("expected an available backlog");
	const active = backlog.groups.filter((group) => group.sprint.status === "active");
	expect(active).toHaveLength(1);
	return active[0].tasks;
}

/** Every task the backlog answer lists, whichever list holds it. */
async function backlogTasks(): Promise<BoardTask[]> {
	const backlog = await readBacklog(input());
	if (backlog.state !== "available") throw new Error("expected an available backlog");
	return [
		...backlog.groups.flatMap((group) => group.tasks),
		...backlog.otherSprints.flatMap((other) => other.tasks),
		...backlog.unassigned,
	];
}

/** Every task of the epics answer: those of each epic and those naming an epic with no note. */
async function epicTasks(): Promise<BoardTask[]> {
	const epics = await readEpics(input());
	if (epics.state !== "available") throw new Error("expected available epics");
	return [...epics.epics.flatMap((epic) => epic.tasks), ...epics.unknownEpic];
}

/** Every task of the s4 sprint answer. */
async function sprintTasks(): Promise<BoardTask[]> {
	const sprint = await readSprint({ ...input(), name: "s4" });
	if (sprint.state !== "available") throw new Error("expected an available sprint");
	return sprint.groups.flatMap((group) => group.tasks.map(({ task }) => task));
}

describe("kanban views of one board", () => {
	it("shows no slug twice inside any one view", async () => {
		const views = {
			board: await boardTasks(),
			backlog: await backlogTasks(),
			epics: await epicTasks(),
			sprint: await sprintTasks(),
		};

		for (const [name, tasks] of Object.entries(views)) {
			const slugs = tasks.map(slugOf);
			expect(new Set(slugs).size, `${name} lists a slug twice: ${slugs.join(", ")}`).toBe(slugs.length);
		}
	});

	it("puts every board task in the backlog's active group, in the same folder and with the same duplicated mark", async () => {
		const active = await activeGroupTasks();
		const board = await boardTasks();

		expect(board.map(slugOf).sort()).toEqual(["col-archive", "col-backlog", "everywhere", "once"]);
		for (const task of board) {
			const listed = active.find((candidate) => candidate.slug === task.slug);
			expect(listed, `${task.slug} is missing from the backlog's active group`).toBeDefined();
			expect(listed?.column).toBe(task.column);
			expect(isDuplicated(listed)).toBe(isDuplicated(task));
		}
	});

	it("lists all seven tasks in the backlog's active group, the broken column copy from its backlog note", async () => {
		const active = await activeGroupTasks();

		expect(active.map(slugOf).sort()).toEqual(TASKS.map(({ slug }) => slug).sort());
		expect(active.find((task) => task.slug === "broken-column")).toMatchObject({ state: "readable", column: "backlog" });
	});

	it("marks every slug with more than one note duplicated and the others unmarked, in the backlog", async () => {
		const listed = await activeGroupTasks();

		for (const { slug } of TASKS) {
			expect(isDuplicated(listed.find((task) => task.slug === slug)), slug).toBe(DUPLICATED.includes(slug));
		}
	});

	it("counts every slug once in the epics read, under its epic", async () => {
		const epics = await readEpics(input());
		if (epics.state !== "available") throw new Error("expected available epics");

		expect(epics.epics).toHaveLength(1);
		expect(epics.epics[0]).toMatchObject({ slug: "auth", total: TASKS.length });
		expect(epics.epics[0].tasks.map(slugOf).sort()).toEqual(TASKS.map(({ slug }) => slug).sort());
		expect(epics.unknownEpic).toEqual([]);
	});

	it("counts every slug once in the roadmap, under its epic and sprint, and names no task", async () => {
		const roadmap = await readRoadmap(input());
		if (roadmap.state !== "available") throw new Error("expected an available roadmap");

		expect(roadmap.rows).toHaveLength(1);
		expect(roadmap.rows[0].sprints).toMatchObject([{ name: "s4", total: TASKS.length }]);
		expect(roadmap.noEpic).toEqual([]);
		const json = JSON.stringify(roadmap);
		for (const { slug } of TASKS) expect(json).not.toContain(slug);
	});

	it("agrees with the backlog on the folder and mark of every task the sprint read lists", async () => {
		const active = await activeGroupTasks();
		const sprint = await sprintTasks();

		expect(sprint.map(slugOf).sort()).toEqual(active.map(slugOf).sort());
		for (const task of sprint) {
			const listed = active.find((candidate) => candidate.slug === task.slug);
			expect(listed?.column, `${task.slug} folder`).toBe(task.column);
			expect(isDuplicated(listed), `${task.slug} duplicated mark`).toBe(isDuplicated(task));
		}
	});

	it("opens each slug from the folder the views show", async () => {
		const shown = await activeGroupTasks();

		for (const { slug } of TASKS) {
			const result = await readTask({ ...input(), slug });
			if (result.state !== "found") throw new Error(`expected ${slug} to be found`);
			expect(result.column, slug).toBe(shown.find((task) => task.slug === slug)?.column);
			expect(result.task.state, slug).toBe("readable");
		}
	});

	it("opens the broken column slug from its readable backlog note", async () => {
		const result = await readTask({ ...input(), slug: "broken-column" });

		expect(result).toMatchObject({ state: "found", column: "backlog" });
	});

	it("writes no roadmap.md into the fixture board", async () => {
		expect(await readdir(join(kanban, TAG))).not.toContain("roadmap.md");
	});
});

/** Where a test's own board lives: a fresh kanban folder and project root, paths below them written out by each test. */
let own: { root: string; kanban: string; project: string; tagFolder: string };

/** The arguments every read takes for the test's own board. */
function ownInput() {
	return { reported: { kanbanTag: TAG }, kanbanOverride: own.kanban, projectRoot: own.project };
}

/** Writes each file, given by its path under the project folder, creating the folders above it. */
async function writeOwn(files: Record<string, string>): Promise<void> {
	for (const [path, text] of Object.entries(files)) {
		await mkdir(dirname(join(own.tagFolder, path)), { recursive: true });
		await writeFile(join(own.tagFolder, path), text);
	}
}

/** A task note of the active sprint, with an epic. */
function note(slug: string): string {
	return `${READABLE}# ${slug}\n`;
}

const SPRINT_NOTE = "---\nstatus: active\nstart: 2026-11-01\nend: 2026-11-30\n---\n# s4\n";
const EPIC_NOTE = "---\ntitle: Auth\nstatus: open\n---\n# Auth\n";

describe("kanban columns come from board/", () => {
	beforeEach(async () => {
		const root = await mkdtemp(join(tmpdir(), "kanban-board-folder-"));
		own = {
			root,
			kanban: join(root, "kanban"),
			project: join(root, "project"),
			tagFolder: join(root, "kanban", TAG),
		};
		await mkdir(join(own.project, ".aide"), { recursive: true });
		await mkdir(own.kanban, { recursive: true });
	});

	afterEach(async () => {
		await rm(own.root, { recursive: true, force: true });
	});

	it.each([
		["todo", "board/todo/t-1.md"],
		["in-progress", "board/in-progress/t-1.md"],
		["in-review", "board/in-review/t-1.md"],
		["done", "board/done/t-1.md"],
	])("shows a task of board/%s in that column", async (column, path) => {
		await writeOwn({ "sprints/s4.md": SPRINT_NOTE, [path]: note("t-1") });

		const board = await readBoard(ownInput());

		if (board.state !== "available") throw new Error("expected an available board");
		expect(board.boardFolder).toBe(own.tagFolder);
		expect(board.columns.map(({ id }) => id)).toEqual(["todo", "in-progress", "in-review", "done"]);
		for (const { id, tasks } of board.columns) {
			expect(tasks.map(slugOf), id).toEqual(id === column ? ["t-1"] : []);
		}
		expect(board.columns.find(({ id }) => id === column)?.tasks[0].column).toBe(column);
	});

	describe.each([
		["no board folder", async () => undefined],
		["a board that is a plain file", async () => writeOwn({ board: "not a folder" })],
	])("with %s and notes in backlog, archive, sprints and epics", (_name, arrange) => {
		beforeEach(async () => {
			await writeOwn({
				"sprints/s4.md": SPRINT_NOTE,
				"epics/auth.md": EPIC_NOTE,
				"backlog/b-1.md": note("b-1"),
				"archive/a-1.md": note("a-1"),
			});
			await arrange();
		});

		it("answers the board with the active sprint and four empty columns", async () => {
			const board = await readBoard(ownInput());

			if (board.state !== "available") throw new Error("expected an available board");
			expect(board.sprint).toMatchObject({ state: "active", sprint: { name: "s4" } });
			expect(board.columns.map(({ id, tasks }) => [id, tasks.length])).toEqual([
				["todo", 0],
				["in-progress", 0],
				["in-review", 0],
				["done", 0],
			]);
		});

		it("answers backlog, epics, roadmap and sprint with those notes", async () => {
			const backlog = await readBacklog(ownInput());
			const epics = await readEpics(ownInput());
			const roadmap = await readRoadmap(ownInput());
			const sprint = await readSprint({ ...ownInput(), name: "s4" });

			if (backlog.state !== "available") throw new Error("expected an available backlog");
			expect(backlog.groups).toHaveLength(1);
			expect(backlog.groups[0].tasks.map(slugOf)).toEqual(["b-1"]);
			if (epics.state !== "available") throw new Error("expected available epics");
			expect(epics.epics[0]).toMatchObject({ slug: "auth", total: 2 });
			if (roadmap.state !== "available") throw new Error("expected an available roadmap");
			expect(roadmap.rows[0].sprints).toMatchObject([{ name: "s4", total: 2 }]);
			if (sprint.state !== "available") throw new Error("expected an available sprint");
			expect(sprint.groups.flatMap((group) => group.tasks.map(({ task }) => task.slug)).sort()).toEqual(["a-1", "b-1"]);
		});

		it("opens a backlog task and an archive task", async () => {
			expect(await readTask({ ...ownInput(), slug: "b-1" })).toMatchObject({ state: "found", column: "backlog" });
			expect(await readTask({ ...ownInput(), slug: "a-1" })).toMatchObject({ state: "found", column: "archive" });
		});
	});

	it("leaves the other three columns empty when board/ holds only todo/", async () => {
		await writeOwn({ "sprints/s4.md": SPRINT_NOTE, "board/todo/t-1.md": note("t-1") });

		const board = await readBoard(ownInput());

		if (board.state !== "available") throw new Error("expected an available board");
		expect(board.columns.map(({ id, tasks }) => [id, tasks.map(slugOf)])).toEqual([
			["todo", ["t-1"]],
			["in-progress", []],
			["in-review", []],
			["done", []],
		]);
	});

	it("answers unavailable with board-folder-missing for every read when the project folder is missing", async () => {
		const answers = [
			await readBoard(ownInput()),
			await readBacklog(ownInput()),
			await readEpics(ownInput()),
			await readRoadmap(ownInput()),
			await readSprint({ ...ownInput(), name: "s4" }),
			await readTask({ ...ownInput(), slug: "t-1" }),
		];

		for (const answer of answers) expect(answer).toMatchObject({ state: "unavailable", reason: "board-folder-missing" });
	});
});

/** A board task of the active sprint that names `stray` as a blocker and as a related task. */
const NAMING_NOTE = "---\npriority: p2\nsprint: s4\nepic: auth\nblocked-by: [stray]\nrelated: [stray]\n---\n# t-1\n";

/** Every answer a board gives for the test's own board, with the task read of the stray slug. */
async function readEverything() {
	return {
		board: await readBoard(ownInput()),
		backlog: await readBacklog(ownInput()),
		epics: await readEpics(ownInput()),
		roadmap: await readRoadmap(ownInput()),
		sprint: await readSprint({ ...ownInput(), name: "s4" }),
		named: await readTask({ ...ownInput(), slug: "t-1" }),
		stray: await readTask({ ...ownInput(), slug: "stray" }),
	};
}

describe("kanban task notes outside the task folders are not read", () => {
	beforeEach(async () => {
		const root = await mkdtemp(join(tmpdir(), "kanban-stray-folder-"));
		own = {
			root,
			kanban: join(root, "kanban"),
			project: join(root, "project"),
			tagFolder: join(root, "kanban", TAG),
		};
		await mkdir(join(own.project, ".aide"), { recursive: true });
		await mkdir(own.kanban, { recursive: true });
		await writeOwn({
			"sprints/s4.md": SPRINT_NOTE,
			"epics/auth.md": EPIC_NOTE,
			"board/todo/t-1.md": NAMING_NOTE,
		});
	});

	afterEach(async () => {
		await rm(own.root, { recursive: true, force: true });
	});

	describe.each([
		["todo/stray.md"],
		["in-progress/stray.md"],
		["in-review/stray.md"],
		["done/stray.md"],
		["board/stray.md"],
	])("a note at <project folder>/%s", (path) => {
		it("is in no list, count or group and leaves every answer as it was", async () => {
			const before = await readEverything();

			await writeOwn({ [path]: note("stray") });
			const after = await readEverything();

			expect(after).toEqual(before);
			if (after.board.state !== "available") throw new Error("expected an available board");
			expect(after.board.columns.map(({ tasks }) => tasks.map(slugOf))).toEqual([["t-1"], [], [], []]);
			if (after.backlog.state !== "available") throw new Error("expected an available backlog");
			expect(after.backlog.groups.map((group) => group.tasks.map(slugOf))).toEqual([["t-1"]]);
			expect(after.backlog.otherSprints).toEqual([]);
			expect(after.backlog.unassigned).toEqual([]);
			if (after.epics.state !== "available") throw new Error("expected available epics");
			expect(after.epics.epics[0]).toMatchObject({ slug: "auth", total: 1 });
			expect(after.epics.epics[0].tasks.map(slugOf)).toEqual(["t-1"]);
			expect(after.epics.unknownEpic).toEqual([]);
			if (after.roadmap.state !== "available") throw new Error("expected an available roadmap");
			expect(after.roadmap.rows[0].sprints).toMatchObject([{ name: "s4", total: 1 }]);
			expect(after.roadmap.noEpic).toEqual([]);
			if (after.sprint.state !== "available") throw new Error("expected an available sprint");
			expect(after.sprint.groups.flatMap((group) => group.tasks.map(({ task }) => task.slug))).toEqual(["t-1"]);
			expect(after.stray).toMatchObject({ state: "not-found" });
		});

		it("is named as a missing reference and a missing blocker", async () => {
			await writeOwn({ [path]: note("stray") });

			const named = await readTask({ ...ownInput(), slug: "t-1" });
			const sprint = await readSprint({ ...ownInput(), name: "s4" });

			if (named.state !== "found") throw new Error("expected t-1 to open");
			expect(named.missingRefs).toEqual(["stray"]);
			if (sprint.state !== "available") throw new Error("expected an available sprint");
			expect(sprint.groups[0].tasks[0].blockers).toEqual([{ slug: "stray", state: "missing" }]);
		});

		it("is read once it sits in board/todo", async () => {
			await writeOwn({ "board/todo/stray.md": note("stray") });

			const board = await readBoard(ownInput());
			const epics = await readEpics(ownInput());
			const roadmap = await readRoadmap(ownInput());
			const sprint = await readSprint({ ...ownInput(), name: "s4" });
			const named = await readTask({ ...ownInput(), slug: "t-1" });

			if (board.state !== "available") throw new Error("expected an available board");
			expect(board.columns[0].tasks.map(slugOf).sort()).toEqual(["stray", "t-1"]);
			if (epics.state !== "available") throw new Error("expected available epics");
			expect(epics.epics[0]).toMatchObject({ slug: "auth", total: 2 });
			if (roadmap.state !== "available") throw new Error("expected an available roadmap");
			expect(roadmap.rows[0].sprints).toMatchObject([{ name: "s4", total: 2 }]);
			if (sprint.state !== "available") throw new Error("expected an available sprint");
			expect(sprint.groups[0].tasks.map(({ task }) => task.slug).sort()).toEqual(["stray", "t-1"]);
			expect(sprint.groups[0].tasks.find(({ task }) => task.slug === "t-1")?.blockers).toEqual([
				{ slug: "stray", state: "open" },
			]);
			expect(await readTask({ ...ownInput(), slug: "stray" })).toMatchObject({ state: "found", column: "todo" });
			if (named.state !== "found") throw new Error("expected t-1 to open");
			expect(named.missingRefs).toEqual([]);
		});
	});

	it("shows a slug held in <project folder>/todo and board/todo once, not duplicated", async () => {
		await writeOwn({ "todo/t-2.md": note("t-2"), "board/todo/t-2.md": note("t-2") });

		const board = await readBoard(ownInput());

		if (board.state !== "available") throw new Error("expected an available board");
		const tasks = board.columns[0].tasks.filter((task) => task.slug === "t-2");
		expect(tasks).toHaveLength(1);
		expect(isDuplicated(tasks[0])).toBe(false);
	});

	it("marks a slug held in board/todo and backlog/ as duplicated", async () => {
		await writeOwn({ "backlog/t-2.md": note("t-2"), "board/todo/t-2.md": note("t-2") });

		const board = await readBoard(ownInput());

		if (board.state !== "available") throw new Error("expected an available board");
		const tasks = board.columns[0].tasks.filter((task) => task.slug === "t-2");
		expect(tasks).toHaveLength(1);
		expect(isDuplicated(tasks[0])).toBe(true);
	});
});

/** A task note of the active sprint whose title and body appear in an answer only when the note was read. */
const LINKED_NOTE = `${READABLE}# LinkedTitleMarker\nLinkedBodyMarker\n`;
const LINKED_MARKERS = ["LinkedTitleMarker", "LinkedBodyMarker"];

/** A backlog task of the active sprint that names `secret` and a slug with no note as related tasks. */
const NAMER_NOTE = "---\npriority: p2\nsprint: s4\nepic: auth\nrelated: [secret, ghost]\n---\n# namer\n";

/** Every answer of the five reads for the test's own board and the task reads of the given slugs, as the text a page would receive. */
async function answerText(slugs: string[]): Promise<string> {
	const { board, backlog, epics, roadmap, sprint } = await readEverything();
	const tasks = await Promise.all(slugs.map((slug) => readTask({ ...ownInput(), slug })));
	return JSON.stringify([board, backlog, epics, roadmap, sprint, tasks]);
}

/** Links `<project folder>/board` to an absolute target; a junction on Windows, so no extra rights are needed, an ordinary link elsewhere. */
async function linkBoard(target: string): Promise<void> {
	await symlink(target, join(own.tagFolder, "board"), "junction");
}

/** Writes `todo/secret.md` into a folder of the test, outside or inside the project folder, and returns the folder. */
async function writeLinkedFolder(folder: string): Promise<string> {
	await mkdir(join(folder, "todo"), { recursive: true });
	await writeFile(join(folder, "todo", "secret.md"), LINKED_NOTE);
	return folder;
}

describe("kanban board that is a link", () => {
	beforeEach(async () => {
		const root = await mkdtemp(join(tmpdir(), "kanban-linked-board-"));
		own = {
			root,
			kanban: join(root, "kanban"),
			project: join(root, "project"),
			tagFolder: join(root, "kanban", TAG),
		};
		await mkdir(join(own.project, ".aide"), { recursive: true });
		await writeOwn({ "sprints/s4.md": SPRINT_NOTE, "epics/auth.md": EPIC_NOTE });
	});

	afterEach(async () => {
		await rm(own.root, { recursive: true, force: true });
	});

	describe("leading outside the project folder", () => {
		beforeEach(async () => {
			await linkBoard(await writeLinkedFolder(join(own.root, "elsewhere")));
		});

		it("shows its note in no column and lists it unreadable in the backlog's unassigned, in column todo", async () => {
			const board = await readBoard(ownInput());
			const backlog = await readBacklog(ownInput());

			if (board.state !== "available") throw new Error("expected an available board");
			expect(board.columns.map(({ id, tasks }) => [id, tasks.map(slugOf)])).toEqual([
				["todo", []],
				["in-progress", []],
				["in-review", []],
				["done", []],
			]);
			if (backlog.state !== "available") throw new Error("expected an available backlog");
			expect(backlog.groups.flatMap((group) => group.tasks)).toEqual([]);
			expect(backlog.unassigned).toMatchObject([
				{ state: "unreadable", slug: "secret", column: "todo", reason: "note resolves outside the board" },
			]);
		});

		it("refuses the task read of its slug", async () => {
			expect(await readTask({ ...ownInput(), slug: "secret" })).toEqual({
				state: "refused",
				slug: "secret",
				detail: "note resolves outside the board",
			});
		});

		it("opens the copy in backlog/ when the slug has one inside", async () => {
			await writeOwn({ "backlog/secret.md": note("secret") });

			const task = await readTask({ ...ownInput(), slug: "secret" });

			expect(task).toMatchObject({ state: "found", column: "backlog", markdown: note("secret") });
			expect(JSON.stringify(task)).not.toContain(LINKED_MARKERS[0]);
		});

		it("counts the slug as present for a task naming it in related, and a slug with no note as missing", async () => {
			await writeOwn({ "backlog/namer.md": NAMER_NOTE });

			const named = await readTask({ ...ownInput(), slug: "namer" });

			if (named.state !== "found") throw new Error("expected namer to open");
			expect(named.missingRefs).toEqual(["ghost"]);
		});

		it.each(LINKED_MARKERS)("carries %s in no answer", async (marker) => {
			await writeOwn({ "backlog/namer.md": NAMER_NOTE });

			expect(await answerText(["secret", "namer"])).not.toContain(marker);
		});
	});

	describe("leading to a folder inside the project folder", () => {
		beforeEach(async () => {
			await linkBoard(await writeLinkedFolder(join(own.tagFolder, "inner-board")));
		});

		it("shows its tasks in Todo and opens them", async () => {
			const board = await readBoard(ownInput());
			const task = await readTask({ ...ownInput(), slug: "secret" });

			if (board.state !== "available") throw new Error("expected an available board");
			expect(board.columns.map(({ id, tasks }) => [id, tasks.map(slugOf)])).toEqual([
				["todo", ["secret"]],
				["in-progress", []],
				["in-review", []],
				["done", []],
			]);
			expect(task).toMatchObject({ state: "found", column: "todo", markdown: LINKED_NOTE });
		});

		it.each(LINKED_MARKERS)("carries %s in the answers, so the outside case's absence is the link's doing", async (marker) => {
			expect(await answerText(["secret"])).toContain(marker);
		});
	});

	describe("dangling", () => {
		it("answers four empty columns and every other read as without board/", async () => {
			await writeOwn({ "backlog/t-1.md": note("t-1"), "archive/a-1.md": note("a-1") });
			const without = await readEverything();
			const target = await writeLinkedFolder(join(own.root, "elsewhere"));
			await linkBoard(target);
			await rm(target, { recursive: true });

			const after = await readEverything();

			expect(after).toEqual(without);
			if (after.board.state !== "available") throw new Error("expected an available board");
			expect(after.board.columns.map(({ tasks }) => tasks.length)).toEqual([0, 0, 0, 0]);
			expect(after.named).toMatchObject({ state: "found", column: "backlog" });
		});
	});
});
