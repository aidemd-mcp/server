import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import openSprintBoard from "@/service/observer/kanban/shared/openSprintBoard/index.js";

const TAG = "demo";

let root: string;
let kanban: string;
let project: string;

beforeEach(async () => {
	root = await mkdtemp(join(tmpdir(), "kanban-open-"));
	kanban = join(root, "kanban");
	project = join(root, "project");
	await mkdir(join(kanban, TAG), { recursive: true });
	await mkdir(join(project, ".aide"), { recursive: true });
});

afterEach(async () => {
	await rm(root, { recursive: true, force: true });
});

/** Opens the demo board, the kanban folder given as the override so no brain config is needed. */
function open(reported: { kanbanTag?: string } | null = { kanbanTag: TAG }) {
	return openSprintBoard({ reported, kanbanOverride: kanban, projectRoot: project });
}

describe("openSprintBoard", () => {
	it("passes an unavailable board through unchanged", async () => {
		const opened = await open(null);

		expect(opened).toMatchObject({ state: "unavailable", reason: "no-kanban-tag" });
	});

	it("opens a board with no sprints folder: its folder, tag and an empty session section when there is no record", async () => {
		const opened = await open();

		expect(opened).toEqual({ state: "sprint", boardFolder: join(kanban, TAG), kanbanTag: TAG, sessionKanban: "" });
	});

	it("opens a board that has a sprints folder the same way", async () => {
		await mkdir(join(kanban, TAG, "sprints"));

		const opened = await open();

		expect(opened).toEqual({ state: "sprint", boardFolder: join(kanban, TAG), kanbanTag: TAG, sessionKanban: "" });
	});

	it("carries the session record's Kanban section", async () => {
		await writeFile(join(project, ".aide", "session.aide"), "---\nstatus: active\n---\n\n## Kanban\n\n- [[a-task]] moved\n");

		const opened = await open();

		expect(opened).toMatchObject({ state: "sprint" });
		if (opened.state !== "sprint") throw new Error("expected a sprint board");
		expect(opened.sessionKanban).toContain("a-task");
	});
});
