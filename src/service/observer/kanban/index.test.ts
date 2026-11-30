import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import readBoard from "@/service/observer/kanban/board/read/index.js";
import readBacklog from "@/service/observer/kanban/backlog/read/index.js";
import readEpics from "@/service/observer/kanban/epics/read/index.js";
import readRoadmap from "@/service/observer/kanban/roadmap/read/index.js";
import readTask from "@/service/observer/kanban/task/read/index.js";
import type { BoardTask, TaskFolderId } from "@/service/observer/kanban/types/index.js";

const TAG = "demo";

/** Every task of the fixture board and the folders its notes sit in, in the order the lookup rule prefers them. */
const TASKS: { slug: string; folders: TaskFolderId[] }[] = [
	{ slug: "col-backlog", folders: ["todo", "backlog"] },
	{ slug: "col-archive", folders: ["in-progress", "archive"] },
	{ slug: "backlog-archive", folders: ["backlog", "archive"] },
	{ slug: "everywhere", folders: ["todo", "done", "backlog", "archive"] },
	{ slug: "once", folders: ["todo"] },
	{ slug: "once-backlog", folders: ["backlog"] },
];

/** The slugs that sit in more than one folder and so are marked `duplicated` wherever they show. */
const DUPLICATED = ["col-backlog", "col-archive", "backlog-archive", "everywhere"];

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
	await writeFile(join(kanban, TAG, "sprints", "s4.md"), "---\nstatus: active\nstart: 2026-11-01\n---\n# s4\n");
	await writeFile(join(kanban, TAG, "epics", "auth.md"), "---\ntitle: Auth\nstatus: open\n---\n# Auth\n");
	await writeFile(
		join(kanban, TAG, "roadmap.md"),
		["## [[epics/auth|Auth]]", ...TASKS.map(({ slug }, index) => `${index + 1}. [[${slug}]]`), "", "## Unplanned", ""].join("\n"),
	);
	for (const { slug, folders } of TASKS) {
		for (const folder of folders) {
			await mkdir(join(kanban, TAG, folder), { recursive: true });
			await writeFile(join(kanban, TAG, folder, `${slug}.md`), `---\npriority: p2\nsprint: s4\nepic: auth\n---\n# ${slug}\n`);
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

/** The fixture board's tasks as the board shows them, with the column each sits in. */
async function boardTasks(): Promise<BoardTask[]> {
	const board = await readBoard(input());
	if (board.state !== "available") throw new Error("expected an available board");
	return board.columns.flatMap((column) => column.tasks);
}

/** Every task the fixture backlog answer lists, whichever list holds it. */
async function backlogTasks(): Promise<BoardTask[]> {
	const backlog = await readBacklog(input());
	if (backlog.state !== "available") throw new Error("expected an available backlog");
	return [...backlog.groups.flatMap((group) => group.tasks), ...backlog.unknownSprint, ...backlog.unassigned];
}

describe("kanban views of one board", () => {
	it("shows no slug twice across the board and the backlog together", async () => {
		const slugs = [...(await boardTasks()), ...(await backlogTasks())].map((task) => task.slug);

		expect(new Set(slugs).size).toBe(slugs.length);
	});

	it("shows the four tasks with copies once, marked duplicated, and the other two unmarked", async () => {
		const shown = [...(await boardTasks()), ...(await backlogTasks())];

		for (const slug of DUPLICATED) {
			const matches = shown.filter((task) => task.slug === slug);
			expect(matches).toHaveLength(1);
			expect(isDuplicated(matches[0])).toBe(true);
		}
		for (const slug of ["once", "once-backlog"]) {
			expect(isDuplicated(shown.find((task) => task.slug === slug))).toBe(false);
		}
	});

	it("puts col-backlog, col-archive and everywhere on the board and backlog-archive in the backlog", async () => {
		const board = (await boardTasks()).map((task) => task.slug).sort();
		const backlog = (await backlogTasks()).map((task) => task.slug).sort();

		expect(board).toEqual(["col-archive", "col-backlog", "everywhere", "once"]);
		expect(backlog).toEqual(["backlog-archive", "once-backlog"]);
	});

	it("gives the roadmap the same column and the same duplicated mark for every slug", async () => {
		const shown = [...(await boardTasks()), ...(await backlogTasks())];
		const roadmap = await readRoadmap(input());
		if (roadmap.state !== "available") throw new Error("expected an available roadmap");

		const entries = roadmap.sections.flatMap((section) => section.entries);
		expect(entries).toHaveLength(TASKS.length);
		for (const entry of entries) {
			if (entry.kind !== "task") throw new Error("expected every roadmap entry to resolve to a task");
			const seen = shown.find((task) => task.slug === entry.task.slug);
			expect(entry.task.column).toBe(seen?.column);
			expect(isDuplicated(entry.task)).toBe(isDuplicated(seen));
		}
	});

	it("counts all six tasks once in the epic", async () => {
		const epics = await readEpics(input());
		if (epics.state !== "available") throw new Error("expected available epics");

		expect(epics.epics[0]).toMatchObject({ slug: "auth", total: TASKS.length });
	});

	it("opens each slug from the column the views show", async () => {
		const shown = [...(await boardTasks()), ...(await backlogTasks())];

		for (const { slug } of TASKS) {
			const result = await readTask({ ...input(), slug });
			if (result.state !== "found") throw new Error(`expected ${slug} to be found`);
			expect(result.column).toBe(shown.find((task) => task.slug === slug)?.column);
		}
	});
});
