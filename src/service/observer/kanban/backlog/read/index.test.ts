import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import readBacklog from "@/service/observer/kanban/backlog/read/index.js";
import placeFolder from "@/service/observer/kanban/__fixtures__/placeFolder/index.js";
import type { AvailableBacklog } from "@/service/observer/kanban/types/index.js";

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
	await mkdir(join(kanban, TAG, placeFolder(folder)), { recursive: true });
	await writeFile(join(kanban, TAG, placeFolder(folder), `${name}.md`), `---\n${frontmatter}\n---\n# ${name}\n`);
}

/** Reads the demo board's backlog. */
function read(reported: { kanbanTag?: string } | null = { kanbanTag: TAG }) {
	return readBacklog({ reported, kanbanOverride: kanban, projectRoot: project });
}

/** Reads the backlog and fails the test unless it is available. */
async function readAvailable(): Promise<AvailableBacklog> {
	const backlog = await read();
	if (backlog.state !== "available") throw new Error("expected an available backlog");
	return backlog;
}

/** The slugs of a list of tasks. */
function slugs(tasks: { slug: string }[]): string[] {
	return tasks.map((task) => task.slug);
}

describe("readBacklog", () => {
	it("passes an unavailable board through", async () => {
		expect(await read(null)).toMatchObject({ state: "unavailable", reason: "no-kanban-tag" });
	});

	it("answers available on a board folder with no sprints/ folder, every folder empty", async () => {
		expect(await read()).toEqual({
			state: "available",
			kanbanTag: TAG,
			groups: [],
			otherSprints: [],
			unassigned: [],
			unreadableSprints: [],
			epicOptions: [],
		});
	});

	it("reads a backlog task of a board with no sprints/ folder as unassigned", async () => {
		await writeNote({ folder: "backlog", name: "parked", frontmatter: "priority: p2" });

		expect(slugs((await readAvailable()).unassigned)).toEqual(["parked"]);
	});

	it("holds an active sprint's column and backlog tasks together, each with its folder", async () => {
		await writeNote({ folder: "sprints", name: "s4", frontmatter: "status: active\nstart: 2026-11-01" });
		await writeNote({ folder: "todo", name: "on-board", frontmatter: "priority: p0\nsprint: s4\ncreated: 2026-11-03" });
		await writeNote({ folder: "done", name: "shipped", frontmatter: "priority: p1\nsprint: s4\ncreated: 2026-11-02" });
		await writeNote({ folder: "backlog", name: "straggler", frontmatter: "priority: p1\nsprint: s4\ncreated: 2026-11-01" });

		const backlog = await readAvailable();

		expect(backlog.groups).toHaveLength(1);
		expect(backlog.groups[0].tasks.map((task) => [task.slug, task.column])).toEqual([
			["on-board", "todo"],
			["shipped", "done"],
			["straggler", "backlog"],
		]);
	});

	it("lists a column task of a planned, closed, missing and unknown-status sprint and one of none in its own list", async () => {
		await writeNote({ folder: "sprints", name: "s5", frontmatter: "status: planned" });
		await writeNote({ folder: "sprints", name: "s1", frontmatter: "status: closed" });
		await writeNote({ folder: "sprints", name: "s2", frontmatter: "status: weird" });
		await writeNote({ folder: "todo", name: "planned-one", frontmatter: "sprint: s5" });
		await writeNote({ folder: "in-progress", name: "closed-one", frontmatter: "sprint: s1" });
		await writeNote({ folder: "in-review", name: "missing-one", frontmatter: "sprint: s0" });
		await writeNote({ folder: "done", name: "unknown-one", frontmatter: "sprint: s2" });
		await writeNote({ folder: "todo", name: "loose-one", frontmatter: "priority: p3" });

		const backlog = await readAvailable();

		expect(backlog.groups.map((group) => [group.sprint.name, slugs(group.tasks)])).toEqual([["s5", ["planned-one"]]]);
		expect(backlog.otherSprints.map((other) => [other.name, other.reason, slugs(other.tasks)])).toEqual([
			["s0", "missing", ["missing-one"]],
			["s1", "closed", ["closed-one"]],
			["s2", "unknown-status", ["unknown-one"]],
		]);
		expect(backlog.otherSprints[0].tasks[0].marks).toEqual(["unknown-sprint"]);
		expect(backlog.otherSprints[1].tasks[0].marks).toBeUndefined();
		expect(slugs(backlog.unassigned)).toEqual(["loose-one"]);
	});

	it("lists a column task of an unreadable sprint note under it, and the note in unreadableSprints", async () => {
		await writeNote({ folder: "sprints", name: "s3", frontmatter: "status: [active" });
		await writeNote({ folder: "todo", name: "stuck", frontmatter: "sprint: s3" });

		const backlog = await readAvailable();

		expect(backlog.otherSprints.map((other) => [other.name, other.reason, slugs(other.tasks)])).toEqual([["s3", "unreadable", ["stuck"]]]);
		expect(backlog.unreadableSprints.map((sprint) => sprint.name)).toEqual(["s3"]);
	});

	it("puts an unparseable column note and backlog note in unassigned, unreadable, with their folder", async () => {
		await writeNote({ folder: "sprints", name: "s4", frontmatter: "status: active" });
		await writeNote({ folder: "in-progress", name: "broken-col", frontmatter: "priority: [p1" });
		await writeNote({ folder: "backlog", name: "broken-back", frontmatter: "priority: [p1" });

		const backlog = await readAvailable();

		expect(backlog.unassigned.map((task) => [task.slug, task.state, task.column]).sort()).toEqual([
			["broken-back", "unreadable", "backlog"],
			["broken-col", "unreadable", "in-progress"],
		]);
		expect(backlog.groups[0].tasks).toEqual([]);
	});

	it("gives two active sprints two active groups, each with its own tasks", async () => {
		await writeNote({ folder: "sprints", name: "s4", frontmatter: "status: active" });
		await writeNote({ folder: "sprints", name: "s3", frontmatter: "status: active" });
		await writeNote({ folder: "todo", name: "four", frontmatter: "sprint: s4" });
		await writeNote({ folder: "backlog", name: "three", frontmatter: "sprint: s3" });

		const backlog = await readAvailable();

		expect(backlog.groups.map((group) => [group.sprint.name, group.sprint.status, slugs(group.tasks)])).toEqual([
			["s3", "active", ["three"]],
			["s4", "active", ["four"]],
		]);
	});

	it("lists a slug in a column, backlog and archive once, from the column, marked duplicated", async () => {
		await writeNote({ folder: "sprints", name: "s4", frontmatter: "status: active" });
		for (const folder of ["todo", "backlog", "archive"]) {
			await writeNote({ folder, name: "everywhere", frontmatter: "priority: p1\nsprint: s4" });
		}

		const backlog = await readAvailable();

		expect(backlog.groups[0].tasks).toEqual([expect.objectContaining({ slug: "everywhere", column: "todo", marks: ["duplicated"] })]);
	});

	it("lists a backlog task that also sits in a column once, marked duplicated", async () => {
		await writeNote({ folder: "sprints", name: "s4", frontmatter: "status: active" });
		await writeNote({ folder: "backlog", name: "twin", frontmatter: "sprint: s4" });
		await writeNote({ folder: "done", name: "twin", frontmatter: "sprint: s4" });

		const backlog = await readAvailable();

		expect(backlog.groups[0].tasks).toEqual([expect.objectContaining({ slug: "twin", column: "done", marks: ["duplicated"] })]);
	});

	it("keeps the readable copy when the column copy is broken", async () => {
		await writeNote({ folder: "sprints", name: "s4", frontmatter: "status: active" });
		await writeNote({ folder: "backlog", name: "twin", frontmatter: "priority: p1\nsprint: s4" });
		await writeNote({ folder: "todo", name: "twin", frontmatter: "priority: [p1" });

		const backlog = await readAvailable();

		expect(backlog.groups[0].tasks).toEqual([expect.objectContaining({ slug: "twin", state: "readable", column: "backlog", marks: ["duplicated"] })]);
		expect(backlog.unassigned).toEqual([]);
	});

	it("keeps an archived backlog task in its group, marked duplicated", async () => {
		await writeNote({ folder: "sprints", name: "s4", frontmatter: "status: active" });
		await writeNote({ folder: "backlog", name: "twin", frontmatter: "priority: p1\nsprint: s4" });
		await writeNote({ folder: "archive", name: "twin", frontmatter: "priority: p1\nsprint: s4" });

		const backlog = await readAvailable();

		expect(backlog.groups[0].tasks).toEqual([expect.objectContaining({ slug: "twin", marks: ["duplicated"] })]);
	});

	it("puts duplicated before unknown-sprint when both apply", async () => {
		await writeNote({ folder: "backlog", name: "twin", frontmatter: "priority: p1\nsprint: s0" });
		await writeNote({ folder: "archive", name: "twin", frontmatter: "priority: p1\nsprint: s0" });

		const backlog = await readAvailable();

		expect(backlog.otherSprints[0].tasks[0].marks).toEqual(["duplicated", "unknown-sprint"]);
	});

	it("never lists a task that only sits in archive, and never opens an archive note", async () => {
		await writeNote({ folder: "sprints", name: "s4", frontmatter: "status: active" });
		await writeNote({ folder: "archive", name: "shipped", frontmatter: "sprint: s4" });
		await writeNote({ folder: "archive", name: "broken", frontmatter: "priority: [p1" });

		const backlog = await readAvailable();

		expect(backlog.groups[0].tasks).toEqual([]);
		expect(backlog.unassigned).toEqual([]);
		expect(backlog.otherSprints).toEqual([]);
	});

	it("changes nothing when an archive note is unreadable", async () => {
		await writeNote({ folder: "sprints", name: "s4", frontmatter: "status: active" });
		await writeNote({ folder: "backlog", name: "live", frontmatter: "sprint: s4" });
		const before = await readAvailable();

		await writeNote({ folder: "archive", name: "junk", frontmatter: "priority: [p1" });
		await writeFile(join(kanban, TAG, placeFolder("archive"), "binary.md"), Buffer.from([0xff, 0xfe, 0x00]));

		expect(await readAvailable()).toEqual(before);
	});

	it("orders each list by created, newest first, tasks without one last, ties by slug", async () => {
		await writeNote({ folder: "sprints", name: "s4", frontmatter: "status: active" });
		await writeNote({ folder: "backlog", name: "old", frontmatter: "sprint: s4\ncreated: 2026-01-01" });
		await writeNote({ folder: "todo", name: "new", frontmatter: "sprint: s4\ncreated: 2026-11-30" });
		await writeNote({ folder: "backlog", name: "undated", frontmatter: "sprint: s4" });
		await writeNote({ folder: "backlog", name: "tie-b", frontmatter: "sprint: s4\ncreated: 2026-06-01" });
		await writeNote({ folder: "in-review", name: "tie-a", frontmatter: "sprint: s4\ncreated: 2026-06-01" });

		const backlog = await readAvailable();

		expect(slugs(backlog.groups[0].tasks)).toEqual(["new", "tie-a", "tie-b", "old", "undated"]);
	});

	it("marks a task naming an epic with no note, and lists every epic note as an option", async () => {
		await writeNote({ folder: "epics", name: "auth", frontmatter: "title: Auth\nstatus: done" });
		await writeNote({ folder: "epics", name: "billing", frontmatter: "title: Billing" });
		await writeNote({ folder: "epics", name: "broken", frontmatter: "title: [x" });
		await writeNote({ folder: "backlog", name: "known", frontmatter: "epic: auth" });
		await writeNote({ folder: "backlog", name: "stray", frontmatter: "epic: ghost" });

		const backlog = await readAvailable();

		const byslug = new Map(backlog.unassigned.map((task) => [task.slug, task]));
		expect(byslug.get("known")?.marks).toBeUndefined();
		expect(byslug.get("stray")?.marks).toEqual(["unknown-epic"]);
		expect(backlog.epicOptions).toEqual([
			{ slug: "auth", title: "Auth" },
			{ slug: "billing", title: "Billing" },
			{ slug: "broken", title: "broken" },
		]);
	});

	it("is not changed by a stray roadmap.md", async () => {
		await writeNote({ folder: "sprints", name: "s4", frontmatter: "status: active" });
		await writeNote({ folder: "backlog", name: "a", frontmatter: "sprint: s4" });
		const before = await readAvailable();

		await writeFile(join(kanban, TAG, "roadmap.md"), "# Roadmap\n\n- [[a]]\n");

		expect(await readAvailable()).toEqual(before);
	});
});
