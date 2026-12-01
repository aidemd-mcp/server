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
	it("writes backlog, archive and board under kanban/<tag>, with the four columns in board/, even when empty, and nothing else without a plan", async () => {
		await writeBoard({ brainPath, kanbanTag: "aidemd-mcp", tasks: [] });

		expect((await readdir(join(brainPath, "kanban", "aidemd-mcp"))).sort()).toEqual(["archive", "backlog", "board"]);
		expect((await readdir(join(brainPath, "kanban", "aidemd-mcp", "board"))).sort()).toEqual(["done", "in-progress", "in-review", "todo"]);
	});

	it("writes each task as <path of its column>/<slug>.md with priority, type, tags and the default title heading", async () => {
		await writeBoard({ brainPath, kanbanTag: "aidemd-mcp", tasks: [makeTask()] });

		const note = await readFile(join(brainPath, "kanban", "aidemd-mcp", "board", "todo", "wire-the-score.md"), "utf-8");
		expect(note).toBe("---\npriority: p1\ntype: feature\ntags: []\n---\n# Wire the score\n");
	});

	it("writes the task's updated stamp, which the board parser reads back as a string", async () => {
		await writeBoard({
			brainPath,
			kanbanTag: "aidemd-mcp",
			tasks: [makeTask({ column: "done", updated: "2026-11-22T18:00:00.000Z" })],
		});

		const markdown = await readFile(join(brainPath, "kanban", "aidemd-mcp", "board", "done", "wire-the-score.md"), "utf-8");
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

		const markdown = await readFile(join(brainPath, "kanban", "aidemd-mcp", "board", "done", "wire-the-score.md"), "utf-8");
		const task = parseTaskNote({ slug: "wire-the-score", column: "done", markdown, inSession: false });
		expect(task).toMatchObject({ state: "readable", title: "Wire it", priority: "p1", column: "done" });
	});

	it("writes no sprint or epic folder and no roadmap without a plan, even for a task that carries planning fields", async () => {
		await writeBoard({ brainPath, kanbanTag: "aidemd-mcp", tasks: [makeTask({ sprint: "2026-11-s3", epic: "observer" })] });

		const folders = await readdir(join(brainPath, "kanban", "aidemd-mcp"));
		expect(folders).not.toContain("sprints");
		expect(folders).not.toContain("epics");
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

	it("writes board with its four columns, backlog, archive, sprints and epics, and no roadmap", async () => {
		await writeBoard({ brainPath, kanbanTag: "aidemd-mcp", tasks, plan });

		const entries = (await readdir(join(brainPath, "kanban", "aidemd-mcp"))).sort();
		expect(entries).toEqual(["archive", "backlog", "board", "epics", "sprints"]);
		expect((await readdir(join(brainPath, "kanban", "aidemd-mcp", "board"))).sort()).toEqual(["done", "in-progress", "in-review", "todo"]);
	});

	it("writes each task's sprint, epic, blocked-by, related and target lines, which the board parser reads back", async () => {
		await writeBoard({ brainPath, kanbanTag: "aidemd-mcp", tasks, plan });

		const markdown = await readFile(join(brainPath, "kanban", "aidemd-mcp", "board", "todo", "wire-the-score.md"), "utf-8");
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

	it("writes a sprint note with its goal, dates and status, and no links", async () => {
		await writeBoard({ brainPath, kanbanTag: "aidemd-mcp", tasks, plan });

		const note = await readFile(join(brainPath, "kanban", "aidemd-mcp", "sprints", "2026-11-s3.md"), "utf-8");
		expect(note).toBe("---\ngoal: Show the board\nstart: 2026-11-23\nend: 2026-12-06\nstatus: active\n---\n# 2026-11-s3\n");
	});

	it("writes an epic note with its title, goal, target when set and status, and no links", async () => {
		await writeBoard({ brainPath, kanbanTag: "aidemd-mcp", tasks, plan });

		const observer = await readFile(join(brainPath, "kanban", "aidemd-mcp", "epics", "observer.md"), "utf-8");
		expect(observer).toBe(
			"---\ntitle: Observer page\ngoal: Show every session\ntarget: 2026-12-20\nstatus: open\n---\n# Observer page\n",
		);
		const cli = await readFile(join(brainPath, "kanban", "aidemd-mcp", "epics", "cli.md"), "utf-8");
		expect(cli).toBe("---\ntitle: Terminal commands\ngoal: Keep the CLI capable\nstatus: done\n---\n# Terminal commands\n");
	});

	it("leaves a date the sprint does not have out of its note", async () => {
		const dateless: FixtureBoardPlan = {
			sprints: [
				{ name: "no-dates", goal: "Nothing scheduled", status: "planned" },
				{ name: "start-only", goal: "No end yet", start: "2026-12-01", status: "planned" },
			],
			epics: [],
		};
		await writeBoard({ brainPath, kanbanTag: "aidemd-mcp", tasks: [], plan: dateless });

		const none = await readFile(join(brainPath, "kanban", "aidemd-mcp", "sprints", "no-dates.md"), "utf-8");
		expect(none).toBe("---\ngoal: Nothing scheduled\nstatus: planned\n---\n# no-dates\n");
		const startOnly = await readFile(join(brainPath, "kanban", "aidemd-mcp", "sprints", "start-only.md"), "utf-8");
		expect(startOnly).toBe("---\ngoal: No end yet\nstart: 2026-12-01\nstatus: planned\n---\n# start-only\n");
	});

	it("writes a raw sprint note and a raw epic note exactly as given", async () => {
		const raw: FixtureBoardPlan = {
			sprints: [{ name: "broken-sprint", raw: "---\ngoal: [unclosed\n---\n# broken-sprint\n" }],
			epics: [{ slug: "broken-epic", raw: "no frontmatter at all\n" }],
		};
		await writeBoard({ brainPath, kanbanTag: "aidemd-mcp", tasks: [], plan: raw });

		expect(await readFile(join(brainPath, "kanban", "aidemd-mcp", "sprints", "broken-sprint.md"), "utf-8")).toBe(
			"---\ngoal: [unclosed\n---\n# broken-sprint\n",
		);
		expect(await readFile(join(brainPath, "kanban", "aidemd-mcp", "epics", "broken-epic.md"), "utf-8")).toBe("no frontmatter at all\n");
	});
});

describe("writeBoard task stamps and raw notes", () => {
	it("writes created after the planning lines and before updated, and the board parser reads it back", async () => {
		await writeBoard({
			brainPath,
			kanbanTag: "aidemd-mcp",
			tasks: [makeTask({ sprint: "2026-11-s3", created: "2026-11-20T09:00:00.000Z", updated: "2026-11-22T18:00:00.000Z" })],
		});

		const markdown = await readFile(join(brainPath, "kanban", "aidemd-mcp", "board", "todo", "wire-the-score.md"), "utf-8");
		expect(markdown).toBe(
			'---\npriority: p1\ntype: feature\ntags: []\nsprint: 2026-11-s3\ncreated: "2026-11-20T09:00:00.000Z"\nupdated: "2026-11-22T18:00:00.000Z"\n---\n# Wire the score\n',
		);
		expect(parseTaskNote({ slug: "wire-the-score", column: "todo", markdown, inSession: false })).toMatchObject({
			state: "readable",
			created: "2026-11-20T09:00:00.000Z",
			updated: "2026-11-22T18:00:00.000Z",
		});
	});

	it("writes no created line for a task without one", async () => {
		await writeBoard({ brainPath, kanbanTag: "aidemd-mcp", tasks: [makeTask()] });

		const markdown = await readFile(join(brainPath, "kanban", "aidemd-mcp", "board", "todo", "wire-the-score.md"), "utf-8");
		expect(markdown).not.toContain("created");
	});

	it("writes a task's raw text exactly as given, which the board parser reads as unreadable", async () => {
		const raw = "---\npriority: [p1\n---\n# Broken\n";
		await writeBoard({ brainPath, kanbanTag: "aidemd-mcp", tasks: [makeTask({ raw })] });

		const markdown = await readFile(join(brainPath, "kanban", "aidemd-mcp", "board", "todo", "wire-the-score.md"), "utf-8");
		expect(markdown).toBe(raw);
		expect(parseTaskNote({ slug: "wire-the-score", column: "todo", markdown, inSession: false })).toMatchObject({ state: "unreadable" });
	});
});
