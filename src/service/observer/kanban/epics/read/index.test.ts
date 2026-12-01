import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import readEpics from "@/service/observer/kanban/epics/read/index.js";
import placeFolder from "@/service/observer/kanban/__fixtures__/placeFolder/index.js";

const TAG = "demo";

let root: string;
let kanban: string;
let project: string;

beforeEach(async () => {
	root = await mkdtemp(join(tmpdir(), "kanban-epics-"));
	kanban = join(root, "kanban");
	project = join(root, "project");
	await mkdir(join(kanban, TAG), { recursive: true });
	await mkdir(join(project, ".aide"), { recursive: true });
});

afterEach(async () => {
	await rm(root, { recursive: true, force: true });
});

/** Writes a note into a folder of the demo board. */
async function writeNote({ folder, name, frontmatter }: { folder: string; name: string; frontmatter: string }): Promise<void> {
	await mkdir(join(kanban, TAG, placeFolder(folder)), { recursive: true });
	await writeFile(join(kanban, TAG, placeFolder(folder), `${name}.md`), `---\n${frontmatter}\n---\n# ${name}\n`);
}

/** Writes `count` tasks of one epic into a folder, named `<prefix><n>`. */
async function writeTasks({ folder, prefix, count, epic }: { folder: string; prefix: string; count: number; epic: string }): Promise<void> {
	for (let index = 0; index < count; index++) {
		await writeNote({ folder, name: `${prefix}${index}`, frontmatter: `priority: p2\nepic: ${epic}` });
	}
}

/** Reads the demo board's epics. */
function read(reported: { kanbanTag?: string } | null = { kanbanTag: TAG }) {
	return readEpics({ reported, kanbanOverride: kanban, projectRoot: project });
}

describe("readEpics", () => {
	it("passes an unavailable board through", async () => {
		expect(await read(null)).toMatchObject({ state: "unavailable", reason: "no-kanban-tag" });
	});

	it("answers available with no epics on a board folder with no sprints/, epics/ or task folders", async () => {
		expect(await read()).toEqual({ state: "available", kanbanTag: TAG, epics: [], unknownEpic: [] });
	});

	it("counts the tasks of a board with no sprints/ folder and a missing epics/ folder as unknownEpic", async () => {
		await writeNote({ folder: "todo", name: "a", frontmatter: "priority: p2\nepic: ghost" });

		const epics = await read();

		if (epics.state !== "available") throw new Error("expected available epics");
		expect(epics.epics).toEqual([]);
		expect(epics.unknownEpic.map((task) => task.slug)).toEqual(["a"]);
	});

	it("counts the auth example 4 of 8 with archived tasks counted", async () => {
		await mkdir(join(kanban, TAG, "sprints"), { recursive: true });
		await writeNote({ folder: "epics", name: "auth", frontmatter: "title: Authentication\nstatus: open" });
		await writeTasks({ folder: "archive", prefix: "arch", count: 3, epic: "auth" });
		await writeTasks({ folder: "done", prefix: "done", count: 1, epic: "auth" });
		await writeTasks({ folder: "in-progress", prefix: "wip", count: 2, epic: "auth" });
		await writeTasks({ folder: "backlog", prefix: "later", count: 2, epic: "auth" });

		const epics = await read();

		if (epics.state !== "available") throw new Error("expected available epics");
		expect(epics.epics).toMatchObject([{ slug: "auth", title: "Authentication", done: 4, total: 8 }]);
		expect(epics.unknownEpic).toEqual([]);
	});

	it("lists a task naming a missing epic note as unknownEpic and keeps an unreadable epic note with its counts", async () => {
		await mkdir(join(kanban, TAG, "sprints"), { recursive: true });
		await mkdir(join(kanban, TAG, "epics"), { recursive: true });
		await writeFile(join(kanban, TAG, "epics", "broken.md"), "no frontmatter\n");
		await writeTasks({ folder: "todo", prefix: "t", count: 1, epic: "broken" });
		await writeTasks({ folder: "todo", prefix: "orphan", count: 1, epic: "gone" });

		const epics = await read();

		if (epics.state !== "available") throw new Error("expected available epics");
		expect(epics.epics).toMatchObject([{ state: "unreadable", slug: "broken", reason: "no frontmatter", done: 0, total: 1, derived: "backlog" }]);
		expect(epics.epics[0].tasks.map((task) => task.slug)).toEqual(["t0"]);
		expect(epics.unknownEpic.map((task) => [task.slug, task.marks])).toEqual([["orphan0", ["unknown-epic"]]]);
	});

	it("lists undated epics in slug order and ignores a roadmap.md beside them", async () => {
		await mkdir(join(kanban, TAG, "sprints"), { recursive: true });
		await writeNote({ folder: "epics", name: "alpha", frontmatter: "status: open" });
		await writeNote({ folder: "epics", name: "beta", frontmatter: "status: open" });
		await writeFile(join(kanban, TAG, "roadmap.md"), "## [[epics/beta]]\n1. [[x]]\n");

		const epics = await read();

		if (epics.state !== "available") throw new Error("expected available epics");
		expect(epics.epics.map((epic) => epic.slug)).toEqual(["alpha", "beta"]);
	});

	it("derives each epic's status from its note and tasks", async () => {
		await mkdir(join(kanban, TAG, "sprints"), { recursive: true });
		await writeNote({ folder: "epics", name: "closed", frontmatter: "status: done" });
		await writeNote({ folder: "epics", name: "idle", frontmatter: "status: open" });
		await writeNote({ folder: "epics", name: "moving", frontmatter: "status: open" });
		await writeTasks({ folder: "todo", prefix: "c", count: 1, epic: "closed" });
		await writeTasks({ folder: "backlog", prefix: "i", count: 1, epic: "idle" });
		await writeTasks({ folder: "in-review", prefix: "m", count: 1, epic: "moving" });

		const epics = await read();

		if (epics.state !== "available") throw new Error("expected available epics");
		expect(epics.epics.map((epic) => [epic.slug, epic.derived])).toEqual([
			["closed", "done"],
			["idle", "backlog"],
			["moving", "in-progress"],
		]);
	});

	it("orders epics by span start, then end, with undated epics after the dated, by slug", async () => {
		await writeNote({ folder: "sprints", name: "s1", frontmatter: "status: closed\nstart: 2026-01-01\nend: 2026-01-14" });
		await writeNote({ folder: "sprints", name: "s2", frontmatter: "status: active\nstart: 2026-02-01\nend: 2026-02-14" });
		await writeNote({ folder: "sprints", name: "s3", frontmatter: "status: planned\nstart: 2026-01-01\nend: 2026-03-01" });
		for (const slug of ["a-undated", "b-late", "c-wide", "d-narrow", "e-tie", "z-none"]) {
			await writeNote({ folder: "epics", name: slug, frontmatter: "status: open" });
		}
		await writeNote({ folder: "todo", name: "t1", frontmatter: "epic: b-late\nsprint: s2" });
		await writeNote({ folder: "todo", name: "t2", frontmatter: "epic: c-wide\nsprint: s3" });
		await writeNote({ folder: "todo", name: "t3", frontmatter: "epic: d-narrow\nsprint: s1" });
		await writeNote({ folder: "todo", name: "t4", frontmatter: "epic: e-tie\nsprint: s1" });
		await writeNote({ folder: "todo", name: "t5", frontmatter: "epic: a-undated" });

		const epics = await read();

		if (epics.state !== "available") throw new Error("expected available epics");
		expect(epics.epics.map((epic) => epic.slug)).toEqual(["d-narrow", "e-tie", "c-wide", "b-late", "a-undated", "z-none"]);
	});

	it("lists archived tasks under their epic, counts them, and orders them by sprint start then priority", async () => {
		await writeNote({ folder: "sprints", name: "old", frontmatter: "status: closed\nstart: 2026-01-01\nend: 2026-01-14" });
		await writeNote({ folder: "sprints", name: "new", frontmatter: "status: active\nstart: 2026-02-01\nend: 2026-02-14" });
		await writeNote({ folder: "epics", name: "auth", frontmatter: "status: open" });
		await writeNote({ folder: "archive", name: "shipped", frontmatter: "epic: auth\nsprint: old\npriority: p3" });
		await writeNote({ folder: "todo", name: "current", frontmatter: "epic: auth\nsprint: new\npriority: p0" });
		await writeNote({ folder: "backlog", name: "loose", frontmatter: "epic: auth\npriority: p0" });
		await writeNote({ folder: "todo", name: "other", frontmatter: "priority: p0" });

		const epics = await read();

		if (epics.state !== "available") throw new Error("expected available epics");
		expect(epics.epics).toHaveLength(1);
		expect(epics.epics[0].tasks.map((task) => task.slug)).toEqual(["shipped", "current", "loose"]);
		expect(epics.epics[0].total).toBe(epics.epics[0].tasks.length);
		expect(epics.epics[0].done).toBe(1);
	});

	it("marks a task naming a missing sprint unknown-sprint in its epic's tasks", async () => {
		await writeNote({ folder: "epics", name: "auth", frontmatter: "status: open" });
		await writeNote({ folder: "todo", name: "lost", frontmatter: "epic: auth\nsprint: ghost" });

		const epics = await read();

		if (epics.state !== "available") throw new Error("expected available epics");
		expect(epics.epics[0].tasks).toMatchObject([{ slug: "lost", marks: ["unknown-sprint"] }]);
	});

	it("keeps the unreadable epic's reason, counts and tasks", async () => {
		await mkdir(join(kanban, TAG, "epics"), { recursive: true });
		await writeFile(join(kanban, TAG, "epics", "broken.md"), "no frontmatter\n");
		await writeNote({ folder: "archive", name: "kept", frontmatter: "epic: broken" });

		const epics = await read();

		if (epics.state !== "available") throw new Error("expected available epics");
		expect(epics.epics[0]).toMatchObject({ state: "unreadable", slug: "broken", reason: "no frontmatter", total: 1, done: 1 });
		expect(epics.epics[0].tasks.map((task) => task.slug)).toEqual(["kept"]);
	});
});
