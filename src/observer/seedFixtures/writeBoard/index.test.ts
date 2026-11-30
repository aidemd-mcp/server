import { mkdtemp, readFile, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import parseTaskNote from "@/service/observer/kanban/shared/parseTaskNote/index.js";
import writeBoard from "./index.js";
import type { FixtureBoardPlan, FixtureTask } from "@/observer/seedFixtures/types/index.js";

let brainPath: string;

beforeEach(async () => {
	brainPath = await mkdtemp(join(tmpdir(), "aide-write-board-"));
});

afterEach(async () => {
	await rm(brainPath, { recursive: true, force: true });
});

function makeTask(overrides: Partial<FixtureTask> = {}): FixtureTask {
	return { column: "todo", slug: "wire-the-score", title: "Wire the score", priority: "p1", type: "feature", ...overrides };
}

describe("writeBoard", () => {
	it("writes the five column folders under kanban/<tag>, even when empty", async () => {
		await writeBoard({ brainPath, kanbanTag: "aidemd-mcp", tasks: [] });

		const columns = (await readdir(join(brainPath, "kanban", "aidemd-mcp"))).sort();
		expect(columns).toEqual(["backlog", "done", "in-progress", "in-review", "todo"]);
	});

	it("writes each task as <column>/<slug>.md with priority, type, tags and the default title heading", async () => {
		await writeBoard({ brainPath, kanbanTag: "aidemd-mcp", tasks: [makeTask()] });

		const note = await readFile(join(brainPath, "kanban", "aidemd-mcp", "todo", "wire-the-score.md"), "utf-8");
		expect(note).toBe("---\npriority: p1\ntype: feature\ntags: []\n---\n# Wire the score\n");
	});

	it("writes the task's updated stamp, which the board parser reads back as a string", async () => {
		await writeBoard({
			brainPath,
			kanbanTag: "aidemd-mcp",
			tasks: [makeTask({ column: "done", updated: "2026-11-22T18:00:00.000Z" })],
		});

		const markdown = await readFile(join(brainPath, "kanban", "aidemd-mcp", "done", "wire-the-score.md"), "utf-8");
		expect(markdown).toContain('updated: "2026-11-22T18:00:00.000Z"\n---');
		const task = parseTaskNote({ slug: "wire-the-score", column: "done", markdown, inSession: false });
		expect(task).toMatchObject({ state: "readable", updated: "2026-11-22T18:00:00.000Z" });
	});

	it("writes the task's own markdown when given, and the board parser reads the note back", async () => {
		await writeBoard({
			brainPath,
			kanbanTag: "aidemd-mcp",
			tasks: [makeTask({ column: "done", markdown: "# Wire it\n\nDone and dusted." })],
		});

		const markdown = await readFile(join(brainPath, "kanban", "aidemd-mcp", "done", "wire-the-score.md"), "utf-8");
		const task = parseTaskNote({ slug: "wire-the-score", column: "done", markdown, inSession: false });
		expect(task).toMatchObject({ state: "readable", title: "Wire it", priority: "p1", column: "done" });
	});

	it("writes no sprint-layout folders and no roadmap without a plan, even for a task that carries planning fields", async () => {
		await writeBoard({ brainPath, kanbanTag: "aidemd-mcp", tasks: [makeTask()] });

		const folders = await readdir(join(brainPath, "kanban", "aidemd-mcp"));
		expect(folders).not.toContain("sprints");
		expect(folders).not.toContain("epics");
		expect(folders).not.toContain("archive");
		expect(folders).not.toContain("roadmap.md");
	});
});

describe("writeBoard with a plan", () => {
	const plan: FixtureBoardPlan = {
		sprints: [{ name: "2026-11-s3", goal: "Show the board", start: "2026-11-23", end: "2026-12-06", status: "active" }],
		epics: [
			{ slug: "observer", title: "Observer page", goal: "Show every session", target: "2026-12-20", status: "open" },
			{ slug: "cli", title: "Terminal commands", goal: "Keep the CLI capable", status: "done" },
		],
		roadmap: "# Roadmap\n\n## [[observer]]\n1. [[wire-the-score]]\n",
	};
	const tasks = [
		makeTask({
			sprint: "2026-11-s3",
			epic: "observer",
			blockedBy: ["other-task", "third-task"],
			related: ["fourth-task"],
			target: "2026-12-01",
		}),
		makeTask({ column: "archive", slug: "old-work", title: "Old work", sprint: "2026-11-s2", epic: "cli" }),
	];

	it("writes the column folders, backlog, archive, sprints and epics, and the roadmap", async () => {
		await writeBoard({ brainPath, kanbanTag: "aidemd-mcp", tasks, plan });

		const entries = (await readdir(join(brainPath, "kanban", "aidemd-mcp"))).sort();
		expect(entries).toEqual(["archive", "backlog", "done", "epics", "in-progress", "in-review", "roadmap.md", "sprints", "todo"]);
		expect(await readFile(join(brainPath, "kanban", "aidemd-mcp", "roadmap.md"), "utf-8")).toBe(plan.roadmap);
	});

	it("writes each task's sprint, epic, blocked-by, related and target lines, which the board parser reads back", async () => {
		await writeBoard({ brainPath, kanbanTag: "aidemd-mcp", tasks, plan });

		const markdown = await readFile(join(brainPath, "kanban", "aidemd-mcp", "todo", "wire-the-score.md"), "utf-8");
		expect(markdown).toBe(
			"---\npriority: p1\ntype: feature\ntags: []\nsprint: 2026-11-s3\nepic: observer\nblocked-by: [other-task, third-task]\nrelated: [fourth-task]\ntarget: 2026-12-01\n---\n# Wire the score\n",
		);
		expect(parseTaskNote({ slug: "wire-the-score", column: "todo", markdown, inSession: false })).toMatchObject({
			state: "readable",
			sprint: "2026-11-s3",
			epic: "observer",
			blockedBy: ["other-task", "third-task"],
			related: ["fourth-task"],
			target: "2026-12-01",
		});
		const archived = await readFile(join(brainPath, "kanban", "aidemd-mcp", "archive", "old-work.md"), "utf-8");
		expect(archived).toContain("sprint: 2026-11-s2\nepic: cli\n");
	});

	it("writes a sprint note with its goal, dates and status, and links the tasks tagged with it", async () => {
		await writeBoard({ brainPath, kanbanTag: "aidemd-mcp", tasks, plan });

		const note = await readFile(join(brainPath, "kanban", "aidemd-mcp", "sprints", "2026-11-s3.md"), "utf-8");
		expect(note).toBe("---\ngoal: Show the board\nstart: 2026-11-23\nend: 2026-12-06\nstatus: active\n---\n# 2026-11-s3\n- [[wire-the-score]]\n");
	});

	it("writes an epic note with its title, goal, target when set and status, and links the tasks that name it", async () => {
		await writeBoard({ brainPath, kanbanTag: "aidemd-mcp", tasks, plan });

		const observer = await readFile(join(brainPath, "kanban", "aidemd-mcp", "epics", "observer.md"), "utf-8");
		expect(observer).toBe(
			"---\ntitle: Observer page\ngoal: Show every session\ntarget: 2026-12-20\nstatus: open\n---\n# Observer page\n- [[wire-the-score]]\n",
		);
		const cli = await readFile(join(brainPath, "kanban", "aidemd-mcp", "epics", "cli.md"), "utf-8");
		expect(cli).toBe("---\ntitle: Terminal commands\ngoal: Keep the CLI capable\nstatus: done\n---\n# Terminal commands\n- [[old-work]]\n");
	});
});
