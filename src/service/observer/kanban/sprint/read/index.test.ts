import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import readSprint from "@/service/observer/kanban/sprint/read/index.js";
import placeFolder from "@/service/observer/kanban/__fixtures__/placeFolder/index.js";

const TAG = "demo";

let root: string;
let kanban: string;
let project: string;

beforeEach(async () => {
	root = await mkdtemp(join(tmpdir(), "kanban-sprint-"));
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

/** Reads one sprint of the demo board. */
function read(name: string, reported: { kanbanTag?: string } | null = { kanbanTag: TAG }) {
	return readSprint({ reported, kanbanOverride: kanban, projectRoot: project, name });
}

/** Writes the sprints and epics of the spec's s4 example. */
async function writeSprintExample(): Promise<void> {
	await writeNote({ folder: "sprints", name: "s3", frontmatter: "start: 2026-10-12\nend: 2026-11-06\nstatus: closed" });
	await writeNote({ folder: "sprints", name: "s4", frontmatter: "goal: Ship CSV\nstart: 2026-11-09\nend: 2026-12-06\nstatus: active" });
	await writeNote({ folder: "epics", name: "auth", frontmatter: "title: Authentication\nstatus: open" });
	await writeNote({ folder: "epics", name: "scoring", frontmatter: "title: Scoring\nstatus: open" });
}

describe("readSprint", () => {
	it("passes an unavailable board through before anything else", async () => {
		expect(await read("../x", null)).toMatchObject({ state: "unavailable", reason: "no-kanban-tag" });
	});

	it("answers the s4 example: auth's tasks then scoring's, by priority, each with its blockers", async () => {
		await writeSprintExample();
		await writeNote({ folder: "in-progress", name: "auth-a", frontmatter: "priority: p0\nsprint: s4\nepic: auth" });
		await writeNote({ folder: "todo", name: "auth-b", frontmatter: "priority: p2\nsprint: s4\nepic: auth" });
		await writeNote({ folder: "todo", name: "auth-c", frontmatter: "priority: p1\nsprint: s4\nepic: auth" });
		await writeNote({ folder: "todo", name: "export-csv", frontmatter: "priority: p1\nsprint: s4\nepic: scoring\nblocked-by: [schema-v2, shipped, ghost]" });
		await writeNote({ folder: "backlog", name: "score-b", frontmatter: "priority: p3\nsprint: s4\nepic: scoring" });
		await writeNote({ folder: "backlog", name: "schema-v2", frontmatter: "priority: p2" });
		await writeNote({ folder: "archive", name: "shipped", frontmatter: "priority: p2\nsprint: s3\nepic: auth" });

		const result = await read("s4");

		if (result.state !== "available") throw new Error("expected an available sprint");
		expect(result.kanbanTag).toBe(TAG);
		expect(result.sprint).toEqual({ name: "s4", goal: "Ship CSV", start: "2026-11-09", end: "2026-12-06", status: "active" });
		expect(result.groups.map((group) => group.epic?.slug)).toEqual(["auth", "scoring"]);
		expect(result.groups[0].tasks.map((entry) => entry.task.slug)).toEqual(["auth-a", "auth-c", "auth-b"]);
		expect(result.groups[1].tasks.map((entry) => entry.task.slug)).toEqual(["export-csv", "score-b"]);
		expect(result.groups[1].tasks[0].blockers).toEqual([
			{ slug: "schema-v2", state: "open" },
			{ slug: "shipped", state: "done" },
			{ slug: "ghost", state: "missing" },
		]);
		expect(result.groups[1].tasks[1].task).toMatchObject({ slug: "score-b", column: "backlog" });
	});

	it("lists the archived tasks of a closed sprint", async () => {
		await writeSprintExample();
		await writeNote({ folder: "archive", name: "old-a", frontmatter: "sprint: s3\nepic: auth" });
		await writeNote({ folder: "archive", name: "old-b", frontmatter: "sprint: s3" });

		const result = await read("s3");

		if (result.state !== "available") throw new Error("expected an available sprint");
		expect(result.sprint.status).toBe("closed");
		expect(result.groups.map((group) => group.epic?.slug ?? null)).toEqual(["auth", null]);
		expect(result.groups.flatMap((group) => group.tasks.map((entry) => entry.task.column))).toEqual(["archive", "archive"]);
	});

	it.each(["../x", "a/b", "", "..", "a..b"])("refuses the name %j and reads nothing outside the board", async (name) => {
		await writeSprintExample();
		await writeFile(join(root, "x.md"), "---\nstart: 2026-11-09\nend: 2026-12-06\nstatus: active\n---\n");

		expect(await read(name)).toMatchObject({ state: "refused", name });
	});

	it("answers not-found for a name with no note, even when tasks name it", async () => {
		await writeNote({ folder: "todo", name: "a", frontmatter: "sprint: s9" });

		expect(await read("s9")).toEqual({ state: "not-found", name: "s9" });
	});

	it("answers available with the reason for an unreadable sprint note and lists its tasks", async () => {
		await mkdir(join(kanban, TAG, "sprints"), { recursive: true });
		await writeFile(join(kanban, TAG, "sprints", "s4.md"), "no frontmatter\n");
		await writeNote({ folder: "todo", name: "a", frontmatter: "sprint: s4" });

		const result = await read("s4");

		if (result.state !== "available") throw new Error("expected an available sprint");
		expect(result.sprint).toMatchObject({ name: "s4", status: "unknown" });
		expect(result.sprint.unreadable).toEqual(expect.any(String));
		expect(result.groups.flatMap((group) => group.tasks.map((entry) => entry.task.slug))).toEqual(["a"]);
	});

	it("gives groups [] for a sprint with no tasks", async () => {
		await writeSprintExample();
		await writeNote({ folder: "todo", name: "a", frontmatter: "sprint: s3\nepic: auth" });

		const result = await read("s4");

		if (result.state !== "available") throw new Error("expected an available sprint");
		expect(result.groups).toEqual([]);
	});

	it("reads a board with no sprints/ folder as not-found", async () => {
		expect(await read("s4")).toEqual({ state: "not-found", name: "s4" });
	});
});
