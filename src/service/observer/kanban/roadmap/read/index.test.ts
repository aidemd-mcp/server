import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import readRoadmap from "@/service/observer/kanban/roadmap/read/index.js";
import placeFolder from "@/service/observer/kanban/__fixtures__/placeFolder/index.js";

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
async function writeNote({
	folder,
	name,
	frontmatter,
	body = "",
}: {
	folder: string;
	name: string;
	frontmatter: string;
	body?: string;
}): Promise<void> {
	await mkdir(join(kanban, TAG, placeFolder(folder)), { recursive: true });
	await writeFile(join(kanban, TAG, placeFolder(folder), `${name}.md`), `---\n${frontmatter}\n---\n# ${name}\n${body}`);
}

/** Writes a sprint note. */
async function writeSprint({ name, status, start, end }: { name: string; status: string; start?: string; end?: string }): Promise<void> {
	const dates = [start !== undefined ? `start: ${start}` : "", end !== undefined ? `end: ${end}` : ""].filter(Boolean);
	await writeNote({ folder: "sprints", name, frontmatter: [`status: ${status}`, ...dates].join("\n") });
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

	it("answers available and empty on a board folder with no sprints/, epics/ or task folders", async () => {
		const roadmap = await readAvailable();

		expect(roadmap).toEqual({ state: "available", kanbanTag: TAG, rows: [], noEpic: [], sprints: [] });
	});

	it("derives the spec's example: auth 3 of 3 in s3 and 1 of 3 in s4, two unsprinted tasks under neither", async () => {
		await writeSprint({ name: "s3", status: "closed", start: "2026-03-01", end: "2026-03-14" });
		await writeSprint({ name: "s4", status: "active", start: "2026-03-15", end: "2026-03-28" });
		await writeNote({ folder: "epics", name: "auth", frontmatter: "title: Authentication\nstatus: open" });
		for (const name of ["a0", "a1"]) await writeNote({ folder: "archive", name, frontmatter: "epic: auth\nsprint: s3" });
		await writeNote({ folder: "done", name: "a2", frontmatter: "epic: auth\nsprint: s3" });
		await writeNote({ folder: "done", name: "b0", frontmatter: "epic: auth\nsprint: s4" });
		for (const name of ["b1", "b2"]) await writeNote({ folder: "in-progress", name, frontmatter: "epic: auth\nsprint: s4" });
		for (const name of ["later0", "later1"]) await writeNote({ folder: "backlog", name, frontmatter: "epic: auth" });

		const roadmap = await readAvailable();

		expect(roadmap.rows).toHaveLength(1);
		expect(roadmap.rows[0].epic).toMatchObject({ slug: "auth", done: 4, total: 8 });
		expect(roadmap.rows[0].span).toEqual({ start: "2026-03-01", end: "2026-03-28" });
		expect(roadmap.rows[0].sprints).toMatchObject([
			{ name: "s3", status: "closed", total: 3, done: 3 },
			{ name: "s4", status: "active", total: 3, done: 1 },
		]);
		expect(roadmap.noEpic).toEqual([]);
		expect(roadmap.sprints).toEqual([
			{ name: "s3", status: "closed", start: "2026-03-01", end: "2026-03-14" },
			{ name: "s4", status: "active", start: "2026-03-15", end: "2026-03-28" },
		]);
	});

	it("counts a sprint under two epics separately", async () => {
		await writeSprint({ name: "s4", status: "active", start: "2026-03-15", end: "2026-03-28" });
		for (const slug of ["auth", "data"]) await writeNote({ folder: "epics", name: slug, frontmatter: "status: open" });
		await writeNote({ folder: "done", name: "a", frontmatter: "epic: auth\nsprint: s4" });
		await writeNote({ folder: "todo", name: "b", frontmatter: "epic: auth\nsprint: s4" });
		await writeNote({ folder: "todo", name: "c", frontmatter: "epic: data\nsprint: s4" });

		const roadmap = await readAvailable();

		expect(roadmap.rows.map((row) => [row.epic.slug, row.sprints[0]?.total, row.sprints[0]?.done])).toEqual([
			["auth", 2, 1],
			["data", 1, 0],
		]);
	});

	it("counts a slug that sits in two folders once per epic", async () => {
		await writeSprint({ name: "s4", status: "active", start: "2026-03-15", end: "2026-03-28" });
		await writeNote({ folder: "epics", name: "auth", frontmatter: "status: open" });
		await writeNote({ folder: "todo", name: "twice", frontmatter: "epic: auth\nsprint: s4" });
		await writeNote({ folder: "archive", name: "twice", frontmatter: "epic: auth\nsprint: s4" });

		const roadmap = await readAvailable();

		expect(roadmap.rows[0].sprints).toMatchObject([{ name: "s4", total: 1 }]);
	});

	it("lists an empty dated sprint on the axis only", async () => {
		await writeSprint({ name: "s9", status: "planned", start: "2026-09-01", end: "2026-09-14" });
		await writeNote({ folder: "epics", name: "auth", frontmatter: "status: open" });

		const roadmap = await readAvailable();

		expect(roadmap.sprints).toEqual([{ name: "s9", status: "planned", start: "2026-09-01", end: "2026-09-14" }]);
		expect(roadmap.rows[0].sprints).toEqual([]);
		expect(roadmap.noEpic).toEqual([]);
	});

	it("puts an undated sprint's row last and keeps it off the axis", async () => {
		await writeSprint({ name: "undated", status: "planned" });
		await writeSprint({ name: "s1", status: "planned", start: "2026-01-01", end: "2026-01-14" });
		await writeNote({ folder: "epics", name: "auth", frontmatter: "status: open" });
		await writeNote({ folder: "todo", name: "a", frontmatter: "epic: auth\nsprint: undated" });
		await writeNote({ folder: "todo", name: "b", frontmatter: "epic: auth\nsprint: s1" });

		const roadmap = await readAvailable();

		expect(roadmap.rows[0].sprints.map((entry) => entry.name)).toEqual(["s1", "undated"]);
		expect(roadmap.rows[0].sprints[1]).toMatchObject({ span: null });
		expect(roadmap.sprints.map((entry) => entry.name)).toEqual(["s1"]);
	});

	it("gives an epic whose tasks are in no sprint a null span, no sprints and a place after the dated epics", async () => {
		await writeSprint({ name: "s1", status: "planned", start: "2026-01-01", end: "2026-01-14" });
		await writeNote({ folder: "epics", name: "aaa-unsprinted", frontmatter: "status: open" });
		await writeNote({ folder: "epics", name: "zzz-dated", frontmatter: "status: open" });
		await writeNote({ folder: "todo", name: "a", frontmatter: "epic: aaa-unsprinted" });
		await writeNote({ folder: "todo", name: "b", frontmatter: "epic: zzz-dated\nsprint: s1" });

		const roadmap = await readAvailable();

		expect(roadmap.rows.map((row) => row.epic.slug)).toEqual(["zzz-dated", "aaa-unsprinted"]);
		expect(roadmap.rows[1]).toMatchObject({ span: null, sprints: [] });
	});

	it("never turns an epic's or task's target into a span", async () => {
		await writeNote({ folder: "epics", name: "auth", frontmatter: "status: open\ntarget: 2026-12-01" });
		await writeNote({ folder: "todo", name: "a", frontmatter: "epic: auth\ntarget: 2026-12-31" });

		const roadmap = await readAvailable();

		expect(roadmap.rows[0].span).toBeNull();
		expect(roadmap.sprints).toEqual([]);
	});

	it("keeps rows for done and unreadable epics and lists tasks with no epic under noEpic", async () => {
		await writeSprint({ name: "s1", status: "planned", start: "2026-01-01", end: "2026-01-14" });
		await writeNote({ folder: "epics", name: "finished", frontmatter: "status: done" });
		await mkdir(join(kanban, TAG, "epics"), { recursive: true });
		await writeFile(join(kanban, TAG, "epics", "broken.md"), "---\nstatus: [oops\n---\n");
		await writeNote({ folder: "todo", name: "loose", frontmatter: "sprint: s1" });
		await writeNote({ folder: "todo", name: "ghost-epic", frontmatter: "epic: nowhere\nsprint: s1" });

		const roadmap = await readAvailable();

		expect(roadmap.rows.map((row) => row.epic.slug).sort()).toEqual(["broken", "finished"]);
		expect(roadmap.rows.find((row) => row.epic.slug === "broken")!.epic).toMatchObject({ state: "unreadable" });
		expect(roadmap.noEpic).toMatchObject([{ name: "s1", total: 2, done: 0 }]);
	});

	it("is not changed by link lists in a sprint or epic note, or by a stray roadmap.md", async () => {
		await writeSprint({ name: "s1", status: "planned", start: "2026-01-01", end: "2026-01-14" });
		await writeNote({ folder: "epics", name: "auth", frontmatter: "status: open", body: "1. [[a]]\n2. [[b]]\n" });
		await writeNote({ folder: "todo", name: "a", frontmatter: "sprint: s1" });
		await writeNote({ folder: "todo", name: "b", frontmatter: "epic: auth\nsprint: s1" });
		const before = await readAvailable();

		await writeFile(join(kanban, TAG, "roadmap.md"), "## [[epics/auth]]\n\n1. [[a]]\n2. [[b]]\n\n## Unplanned\n");
		await writeNote({ folder: "sprints", name: "s1", frontmatter: "status: planned\nstart: 2026-01-01\nend: 2026-01-14", body: "- [[a]]\n- [[b]]\n" });
		const after = await readAvailable();

		expect(after).toEqual(before);
		expect(before.rows[0].sprints).toMatchObject([{ name: "s1", total: 1 }]);
		expect(before.noEpic).toMatchObject([{ name: "s1", total: 1 }]);
	});

	it("carries no task slug in its answer", async () => {
		await writeSprint({ name: "s1", status: "planned", start: "2026-01-01", end: "2026-01-14" });
		await writeNote({ folder: "epics", name: "auth", frontmatter: "status: open" });
		await writeNote({ folder: "todo", name: "needle-slug", frontmatter: "epic: auth\nsprint: s1\nblocked-by: [other-needle]" });

		const roadmap = await readAvailable();

		expect(JSON.stringify(roadmap)).not.toContain("needle");
	});

	it("answers available on a board with no sprints/ and keeps a missing epics/ or archive/ empty", async () => {
		await writeNote({ folder: "todo", name: "a", frontmatter: "priority: p1" });

		const roadmap = await readAvailable();

		expect(roadmap).toEqual({ state: "available", kanbanTag: TAG, rows: [], noEpic: [], sprints: [] });
	});
});
