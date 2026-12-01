import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdir, mkdtemp, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import readBoard from "@/service/observer/kanban/board/read/index.js";
import readBacklog from "@/service/observer/kanban/backlog/read/index.js";
import readEpics from "@/service/observer/kanban/epics/read/index.js";
import readRoadmap from "@/service/observer/kanban/roadmap/read/index.js";
import readSprint from "@/service/observer/kanban/sprint/read/index.js";
import readTask from "@/service/observer/kanban/task/read/index.js";
import type { BoardTask, TaskFolderId } from "@/service/observer/kanban/types/index.js";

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
			await mkdir(join(kanban, TAG, folder), { recursive: true });
			await writeFile(join(kanban, TAG, folder, `${slug}.md`), `${broken ? BROKEN : READABLE}# ${slug}\n`);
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
