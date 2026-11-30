import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import readBacklog from "@/service/observer/kanban/backlog/read/index.js";
import MIGRATE_HINT from "@/service/observer/kanban/shared/migrateHint/index.js";

const TAG = "demo";

let root: string;
let kanban: string;
let project: string;

beforeEach(async () => {
	root = await mkdtemp(join(tmpdir(), "kanban-backlog-"));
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

/** Reads the demo board's backlog. */
function read(reported: { kanbanTag?: string } | null = { kanbanTag: TAG }) {
	return readBacklog({ reported, kanbanOverride: kanban, projectRoot: project });
}

describe("readBacklog", () => {
	it("passes an unavailable board through", async () => {
		expect(await read(null)).toMatchObject({ state: "unavailable", reason: "no-kanban-tag" });
	});

	it("answers not-set-up on a legacy board", async () => {
		expect(await read()).toEqual({ state: "not-set-up", hint: MIGRATE_HINT });
	});

	it("groups the backlog by sprint and shows no task of any other folder", async () => {
		await writeNote({ folder: "sprints", name: "s4", frontmatter: "status: active\nstart: 2026-11-01" });
		await writeNote({ folder: "sprints", name: "s5", frontmatter: "status: planned" });
		await writeNote({ folder: "backlog", name: "straggler", frontmatter: "priority: p1\nsprint: s4" });
		await writeNote({ folder: "backlog", name: "later", frontmatter: "priority: p2\nsprint: s5" });
		await writeNote({ folder: "backlog", name: "stale", frontmatter: "priority: p2\nsprint: s0" });
		await writeNote({ folder: "backlog", name: "loose", frontmatter: "priority: p3" });
		await writeNote({ folder: "todo", name: "on-board", frontmatter: "priority: p0\nsprint: s4" });
		await writeNote({ folder: "archive", name: "shipped", frontmatter: "priority: p0\nsprint: s4" });

		const backlog = await read();

		expect(backlog).toMatchObject({ state: "available", kanbanTag: TAG });
		if (backlog.state !== "available") throw new Error("expected an available backlog");
		expect(backlog.groups.map((group) => [group.sprint.name, group.tasks.map((task) => task.slug)])).toEqual([
			["s4", ["straggler"]],
			["s5", ["later"]],
		]);
		expect(backlog.unknownSprint.map((task) => task.slug)).toEqual(["stale"]);
		expect(backlog.unassigned.map((task) => task.slug)).toEqual(["loose"]);
		expect(backlog.unreadableSprints).toEqual([]);
	});

	it.each(["todo", "in-progress", "in-review", "done"])("leaves out a backlog task that also sits in %s", async (column) => {
		await writeNote({ folder: "sprints", name: "s4", frontmatter: "status: active" });
		await writeNote({ folder: "backlog", name: "twin", frontmatter: "priority: p1\nsprint: s4" });
		await writeNote({ folder: "backlog", name: "tagless", frontmatter: "priority: p1" });
		await writeNote({ folder: "backlog", name: "stale", frontmatter: "priority: p1\nsprint: s0" });
		for (const slug of ["twin", "tagless", "stale"]) await writeNote({ folder: column, name: slug, frontmatter: "priority: p1" });

		const backlog = await read();

		if (backlog.state !== "available") throw new Error("expected an available backlog");
		expect(backlog.groups.flatMap((group) => group.tasks)).toEqual([]);
		expect(backlog.unknownSprint).toEqual([]);
		expect(backlog.unassigned).toEqual([]);
	});

	it("leaves out a backlog task whose column copy is unreadable", async () => {
		await writeNote({ folder: "sprints", name: "s4", frontmatter: "status: active" });
		await writeNote({ folder: "backlog", name: "twin", frontmatter: "priority: p1\nsprint: s4" });
		await writeNote({ folder: "todo", name: "twin", frontmatter: "priority: [p1" });

		const backlog = await read();

		if (backlog.state !== "available") throw new Error("expected an available backlog");
		expect(backlog.groups.flatMap((group) => group.tasks)).toEqual([]);
	});

	it("keeps an archived backlog task in its group, marked duplicated", async () => {
		await writeNote({ folder: "sprints", name: "s4", frontmatter: "status: active" });
		await writeNote({ folder: "backlog", name: "twin", frontmatter: "priority: p1\nsprint: s4" });
		await writeNote({ folder: "archive", name: "twin", frontmatter: "priority: p1\nsprint: s4" });

		const backlog = await read();

		if (backlog.state !== "available") throw new Error("expected an available backlog");
		expect(backlog.groups[0].tasks).toEqual([expect.objectContaining({ slug: "twin", marks: ["duplicated"] })]);
	});

	it("puts duplicated before unknown-sprint when both apply", async () => {
		await writeNote({ folder: "backlog", name: "twin", frontmatter: "priority: p1\nsprint: s0" });
		await writeNote({ folder: "archive", name: "twin", frontmatter: "priority: p1\nsprint: s0" });
		await mkdir(join(kanban, TAG, "sprints"), { recursive: true });

		const backlog = await read();

		if (backlog.state !== "available") throw new Error("expected an available backlog");
		expect(backlog.unknownSprint[0].marks).toEqual(["duplicated", "unknown-sprint"]);
	});

	it("drops a task that sits in a column, backlog and archive", async () => {
		await writeNote({ folder: "sprints", name: "s4", frontmatter: "status: active" });
		for (const folder of ["todo", "backlog", "archive"]) {
			await writeNote({ folder, name: "everywhere", frontmatter: "priority: p1\nsprint: s4" });
		}

		const backlog = await read();

		if (backlog.state !== "available") throw new Error("expected an available backlog");
		expect(backlog.groups.flatMap((group) => group.tasks)).toEqual([]);
		expect(backlog.unknownSprint).toEqual([]);
		expect(backlog.unassigned).toEqual([]);
	});
});
