import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import readRoadmap from "@/service/observer/kanban/roadmap/read/index.js";
import MIGRATE_HINT from "@/service/observer/kanban/shared/migrateHint/index.js";

const TAG = "demo";

let root: string;
let kanban: string;
let project: string;

beforeEach(async () => {
	root = await mkdtemp(join(tmpdir(), "kanban-roadmap-"));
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
	await mkdir(join(kanban, TAG, folder), { recursive: true });
	await writeFile(join(kanban, TAG, folder, `${name}.md`), `---\n${frontmatter}\n---\n# ${name}\n`);
}

/** Writes the demo board's `roadmap.md`. */
async function writeRoadmap(lines: string[]): Promise<void> {
	await writeFile(join(kanban, TAG, "roadmap.md"), lines.join("\n"));
}

/** Makes the demo board a sprint-layout board. */
async function makeSprintBoard(): Promise<void> {
	await mkdir(join(kanban, TAG, "sprints"), { recursive: true });
}

/** Reads the demo board's roadmap and requires it to be available. */
async function readAvailable() {
	const roadmap = await readRoadmap({ reported: { kanbanTag: TAG }, kanbanOverride: kanban, projectRoot: project });
	if (roadmap.state !== "available") throw new Error(`expected an available roadmap, got ${roadmap.state}`);
	return roadmap;
}

describe("readRoadmap", () => {
	it("passes an unavailable board through", async () => {
		const roadmap = await readRoadmap({ reported: null, kanbanOverride: kanban, projectRoot: project });

		expect(roadmap).toMatchObject({ state: "unavailable", reason: "no-kanban-tag" });
	});

	it("answers not-set-up on a legacy board", async () => {
		const roadmap = await readRoadmap({ reported: { kanbanTag: TAG }, kanbanOverride: kanban, projectRoot: project });

		expect(roadmap).toEqual({ state: "not-set-up", hint: MIGRATE_HINT });
	});

	it("answers no-roadmap when roadmap.md does not exist", async () => {
		await makeSprintBoard();

		const roadmap = await readRoadmap({ reported: { kanbanTag: TAG }, kanbanOverride: kanban, projectRoot: project });

		expect(roadmap).toEqual({
			state: "no-roadmap",
			kanbanTag: TAG,
			detail: `${join(kanban, TAG)}/roadmap.md does not exist`,
		});
	});

	it("answers no-roadmap with the error code when roadmap.md cannot be read", async () => {
		await makeSprintBoard();
		await mkdir(join(kanban, TAG, "roadmap.md"));

		const roadmap = await readRoadmap({ reported: { kanbanTag: TAG }, kanbanOverride: kanban, projectRoot: project });

		expect(roadmap).toMatchObject({ state: "no-roadmap", detail: expect.stringMatching(/^roadmap\.md cannot be read: \w+$/) });
	});

	it("lists the auth epic 4 of 8 with archived tasks, and marks export-csv above its blocker schema-v2", async () => {
		await makeSprintBoard();
		await writeNote({ folder: "epics", name: "auth", frontmatter: "title: Authentication\nstatus: open" });
		await writeNote({ folder: "epics", name: "data", frontmatter: "title: Data\nstatus: open" });
		for (const name of ["arch0", "arch1", "arch2"]) await writeNote({ folder: "archive", name, frontmatter: "epic: auth" });
		await writeNote({ folder: "done", name: "done0", frontmatter: "epic: auth" });
		for (const name of ["wip0", "wip1"]) await writeNote({ folder: "in-progress", name, frontmatter: "epic: auth" });
		for (const name of ["later0", "later1"]) await writeNote({ folder: "backlog", name, frontmatter: "epic: auth" });
		await writeNote({ folder: "todo", name: "export-csv", frontmatter: "epic: data\nblocked-by: [schema-v2]" });
		await writeNote({ folder: "todo", name: "schema-v2", frontmatter: "epic: data" });
		await writeRoadmap([
			"# Roadmap",
			"## [[epics/auth|Authentication]]",
			"1. [[arch0]]",
			"2. [[arch1]]",
			"3. [[arch2]]",
			"4. [[done0]]",
			"5. [[wip0]]",
			"6. [[wip1]]",
			"7. [[later0]]",
			"8. [[later1]]",
			"## [[epics/data]]",
			"1. [[export-csv]]",
			"2. [[schema-v2]]",
			"## Unplanned",
		]);

		const roadmap = await readAvailable();

		const [auth, data] = roadmap.sections;
		expect(auth!.epic).toMatchObject({ slug: "auth", done: 4, total: 8 });
		expect(auth!.entries.map((entry) => (entry.kind === "task" ? entry.task.column : "missing"))).toEqual([
			"archive",
			"archive",
			"archive",
			"done",
			"in-progress",
			"in-progress",
			"backlog",
			"backlog",
		]);
		expect(data!.entries[0]).toMatchObject({
			kind: "task",
			aboveBlockers: ["schema-v2"],
			task: { slug: "export-csv", marks: ["above-blocker"] },
		});
		expect(data!.entries[1]).toMatchObject({ blocks: ["export-csv"] });
	});

	it("resolves a dangling link to missing and drops a repeated slug", async () => {
		await makeSprintBoard();
		await writeNote({ folder: "todo", name: "real", frontmatter: "priority: p1" });
		await writeRoadmap(["## Work", "1. [[real]]", "2. [[ghost]]", "3. [[real]]"]);

		const roadmap = await readAvailable();

		expect(roadmap.sections[0]!.epic).toEqual({ state: "missing", slug: "Work" });
		expect(roadmap.sections[0]!.entries).toMatchObject([
			{ kind: "task", rank: 1, task: { slug: "real", marks: ["duplicated"] } },
			{ kind: "missing", rank: 2, slug: "ghost" },
		]);
	});

	it("lists an unranked epic task, an open epic with no section and unranked epic-less tasks", async () => {
		await makeSprintBoard();
		await writeNote({ folder: "epics", name: "auth", frontmatter: "status: open" });
		await writeNote({ folder: "epics", name: "later", frontmatter: "status: open" });
		await writeNote({ folder: "epics", name: "shipped", frontmatter: "status: done" });
		await writeNote({ folder: "todo", name: "ranked", frontmatter: "epic: auth" });
		await writeNote({ folder: "todo", name: "loose", frontmatter: "epic: auth" });
		await writeNote({ folder: "todo", name: "waiting", frontmatter: "epic: later" });
		await writeNote({ folder: "todo", name: "stray", frontmatter: "priority: p3" });
		await writeRoadmap(["## [[epics/auth]]", "1. [[ranked]]", "## Unplanned"]);

		const roadmap = await readAvailable();

		expect(roadmap.sections.map((section) => [section.epic.slug, section.ranked])).toEqual([
			["auth", true],
			["later", false],
		]);
		expect(roadmap.sections[0]!.unranked.map((task) => [task.slug, task.marks])).toEqual([["loose", ["unranked"]]]);
		expect(roadmap.sections[1]!.unranked.map((task) => task.slug)).toEqual(["waiting"]);
		expect(roadmap.unrankedUnplanned.map((task) => task.slug)).toEqual(["stray"]);
	});

	it("lets no link list decide membership: a task listed under epic A whose epic is B counts for B and shows under A", async () => {
		await makeSprintBoard();
		await writeNote({ folder: "epics", name: "a", frontmatter: "status: open" });
		await writeNote({ folder: "epics", name: "b", frontmatter: "status: open" });
		await writeNote({ folder: "todo", name: "wanderer", frontmatter: "epic: b" });
		await writeNote({ folder: "epics", name: "sprint-link", frontmatter: "status: open\ngoal: see [[wanderer]]" });
		await writeRoadmap(["## [[epics/a]]", "1. [[wanderer]]", "## [[epics/b]]"]);

		const roadmap = await readAvailable();

		const [a, b] = roadmap.sections;
		expect(a!.epic).toMatchObject({ slug: "a", total: 0 });
		expect(a!.entries).toMatchObject([{ kind: "task", task: { slug: "wanderer", epic: "b" } }]);
		expect(b!.epic).toMatchObject({ slug: "b", total: 1 });
		expect(b!.unranked).toEqual([]);
	});
});
