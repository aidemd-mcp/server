import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import readEpics from "@/service/observer/kanban/epics/read/index.js";
import MIGRATE_HINT from "@/service/observer/kanban/shared/migrateHint/index.js";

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
	await mkdir(join(kanban, TAG, folder), { recursive: true });
	await writeFile(join(kanban, TAG, folder, `${name}.md`), `---\n${frontmatter}\n---\n# ${name}\n`);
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

	it("answers not-set-up on a legacy board", async () => {
		expect(await read()).toEqual({ state: "not-set-up", hint: MIGRATE_HINT });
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
		expect(epics.epics).toEqual([{ state: "unreadable", slug: "broken", reason: "no frontmatter", done: 0, total: 1 }]);
		expect(epics.unknownEpic.map((task) => [task.slug, task.marks])).toEqual([["orphan0", ["unknown-epic"]]]);
	});

	it("orders epics as the roadmap's sections do when roadmap.md reads, else by slug", async () => {
		await mkdir(join(kanban, TAG, "sprints"), { recursive: true });
		await writeNote({ folder: "epics", name: "alpha", frontmatter: "status: open" });
		await writeNote({ folder: "epics", name: "beta", frontmatter: "status: open" });

		const bySlug = await read();
		await writeFile(join(kanban, TAG, "roadmap.md"), "## [[epics/beta]]\n1. [[x]]\n");
		const byRoadmap = await read();

		if (bySlug.state !== "available" || byRoadmap.state !== "available") throw new Error("expected available epics");
		expect(bySlug.epics.map((epic) => epic.slug)).toEqual(["alpha", "beta"]);
		expect(byRoadmap.epics.map((epic) => epic.slug)).toEqual(["beta", "alpha"]);
	});
});
