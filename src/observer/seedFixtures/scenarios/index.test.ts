import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import read from "@/service/observer/event/read/index.js";
import readBacklog from "@/service/observer/kanban/backlog/read/index.js";
import readEpics from "@/service/observer/kanban/epics/read/index.js";
import readRoadmap from "@/service/observer/kanban/roadmap/read/index.js";
import readSprint from "@/service/observer/kanban/sprint/read/index.js";
import readTask from "@/service/observer/kanban/task/read/index.js";
import { DAY_MS } from "@/util/timeUnits/index.js";
import type { BoardTask, DerivedEpicStatus, EpicWithTasks } from "@/service/observer/kanban/types/index.js";
import { inputSchema, movedInputSchema } from "@/service/observer/event/shared/schema/index.js";
import rebuildStatus from "@/observer/rebuildStatus/index.js";
import resolveRoot from "@/util/runtimePaths/resolveRoot/index.js";
import seedFixtures from "@/observer/seedFixtures/index.js";
import type { FixtureSet, FixtureSprint, SeededFixtures } from "@/observer/seedFixtures/types/index.js";
import scenarios from "./index.js";

/** Seeding all fifteen scenarios (about two hundred files and a dozen child processes) takes a few seconds. */
const SEED_TIMEOUT_MS = 120_000;

const EXPECTED_LABELS = [
	"s-not-installed",
	"s-no-events",
	"s-building",
	"s-waiting",
	"s-idle",
	"s-two-live",
	"s-board-error",
	"s-large",
	"s-qa-fix",
	"s-no-folder",
	"s-no-sprint",
	"s-new-board",
	"s-two-active",
	"s-roadmap",
	"s-proposed",
];

const EXPECTED_IDS = [
	"notInstalled",
	"noEvents",
	"building",
	"waiting",
	"idle",
	"twoSessions",
	"brainUnreachable",
	"large",
	"qaFixRound",
	"noRoot",
	"noActiveSprint",
	"newBoard",
	"sprintConflict",
	"planning",
	"proposed",
];

/** The catalog scenario with this id. */
function scenarioOf(id: string) {
	const found = scenarios({ set: "sessions" }).find((scenario) => scenario.id === id);
	if (!found) throw new Error(`No scenario ${id}`);
	return found;
}

/** The intent specs a project's files hold: the root's `.aide/intent.aide` and every `<path>/.aide`. */
function countSpecs(files: Record<string, string>): number {
	return Object.keys(files).filter((path) => path === ".aide/intent.aide" || path.endsWith("/.aide")).length;
}

/** The tasks and the plan of a scenario whose board has one. */
function boardOf(id: string) {
	const { board } = scenarioOf(id).project;
	if (board === null || !("tasks" in board) || board.plan === undefined) throw new Error(`${id} has no board with a plan`);
	return { tasks: board.tasks, plan: board.plan };
}

/** The start and end a sprint of the fixture plan is dated with; a `raw` note is read for them as the board would. */
function datesOf(sprint: FixtureSprint): { start?: string; end?: string } {
	if (!("raw" in sprint)) return { start: sprint.start, end: sprint.end };
	return { start: /^start: (\S+)$/m.exec(sprint.raw)?.[1], end: /^end: (\S+)$/m.exec(sprint.raw)?.[1] };
}

/** The folders a board looks a slug up in, in order: the first copy wins. */
const FOLDER_ORDER = ["todo", "in-progress", "in-review", "done", "backlog", "archive"];

/**
 * The epic slugs of a scenario's plan in the order the roadmap rule gives: by the earliest start, then the latest
 * end, of the dated sprints the epic's tasks name, then slug, with the epics that have no dated sprint last by slug.
 * Worked out from the fixture alone, so a read that orders differently fails against it.
 */
function epicOrderByRule(id: string): string[] {
	const { tasks, plan } = boardOf(id);
	const spans = new Map(
		plan.sprints.flatMap((sprint) => {
			const { start, end } = datesOf(sprint);
			return start !== undefined && end !== undefined ? [[sprint.name, { start, end }] as const] : [];
		}),
	);
	// One copy per slug: the Map keeps the last entry of a key, and the sort puts the first folder of the lookup order last.
	const kept = [...new Map([...tasks].sort((a, b) => FOLDER_ORDER.indexOf(b.column) - FOLDER_ORDER.indexOf(a.column)).map((task) => [task.slug, task])).values()];

	const ordered = plan.epics.map((epic) => {
		const named = kept.flatMap((task) => (task.raw === undefined && task.epic === epic.slug && task.sprint !== undefined && spans.has(task.sprint) ? [spans.get(task.sprint)!] : []));
		const span = named.length === 0 ? null : { start: named.map((s) => s.start).sort()[0]!, end: named.map((s) => s.end).sort().at(-1)! };
		return { slug: epic.slug, span };
	});

	return ordered
		.sort((left, right) => {
			if (left.span !== null && right.span !== null) {
				if (left.span.start !== right.span.start) return left.span.start < right.span.start ? -1 : 1;
				if (left.span.end !== right.span.end) return left.span.end < right.span.end ? -1 : 1;
			}
			if ((left.span === null) !== (right.span === null)) return left.span === null ? 1 : -1;
			return left.slug.localeCompare(right.slug);
		})
		.map(({ slug }) => slug);
}

/** The status the rule gives an epic: done by its note, else in progress once a task sits in a started folder, else backlog. */
function deriveEpicStatus(epic: EpicWithTasks): DerivedEpicStatus {
	if (epic.state === "readable" && epic.status === "done") return "done";
	return epic.tasks.some((task: BoardTask) => ["in-progress", "in-review", "done", "archive"].includes(task.column)) ? "in-progress" : "backlog";
}

describe("scenarios catalog", () => {
	it("holds the fifteen scenarios, the handoff's ten in its order, then the no-folder case, the four board edge cases and the proposed structure, labelled with its state names and with unique ids", () => {
		const ids = scenarios({ set: "sessions" }).map((scenario) => scenario.id);

		expect(ids).toEqual(EXPECTED_IDS);
		expect(scenarios({ set: "sessions" }).map((scenario) => scenario.label)).toEqual(EXPECTED_LABELS);
		expect(new Set(ids).size).toBe(ids.length);
	});

	it("only holds events that parse as agent input, in time order, and starts every session with session_started", () => {
		for (const { id, project } of (["sessions", "home-many"] as const).flatMap((set) => scenarios({ set }))) {
			for (const session of project.sessions) {
				expect(session.events[0]?.kind, `${id} first event`).toBe("session_started");

				let previous = Number.POSITIVE_INFINITY;
				for (const { offsetMin, ...input } of session.events) {
					expect(inputSchema.safeParse(input).success || movedInputSchema.safeParse(input).success, `${id} ${input.kind}`).toBe(true);
					expect(offsetMin, `${id} ${input.kind} offset`).toBeGreaterThanOrEqual(0);
					expect(offsetMin, `${id} ${input.kind} order`).toBeLessThanOrEqual(previous);
					previous = offsetMin;
				}
			}
		}
	});

	it("gives the large scenario the handoff's 47 modules and its column totals, and the others its 14 modules", () => {
		const columnCounts = (id: string) => {
			const { board } = scenarioOf(id).project;
			const tasks = board !== null && "tasks" in board ? board.tasks : [];
			expect(new Set(tasks.map((task) => `${task.column}/${task.slug}`)).size, `${id} unique tasks`).toBe(tasks.length);
			return Object.fromEntries(
				["backlog", "todo", "in-progress", "in-review", "done", "archive"].map((column) => [column, tasks.filter((task) => task.column === column).length]),
			);
		};

		// Done is the active sprint's five newest tasks; the older ones are in the archive (128 and 14 in all).
		expect(countSpecs(scenarioOf("large").project.files)).toBe(47);
		expect(columnCounts("large")).toEqual({ backlog: 41, todo: 22, "in-progress": 2, "in-review": 1, done: 5, archive: 123 });
		expect(countSpecs(scenarioOf("building").project.files)).toBe(14);
		expect(columnCounts("building")).toEqual({ backlog: 4, todo: 3, "in-progress": 2, "in-review": 1, done: 5, archive: 9 });
		expect(countSpecs(scenarioOf("noEvents").project.files)).toBe(1);
	});

	it("stamps every task and makes the handoff's five Done tasks the newest", () => {
		const { board } = scenarioOf("building").project;
		const tasks = board !== null && "tasks" in board ? board.tasks : [];
		const done = tasks.filter((task) => task.column === "done").sort((a, b) => (a.updated! < b.updated! ? 1 : -1));

		expect(tasks.every((task) => task.updated !== undefined)).toBe(true);
		expect(done.slice(0, 5).map((task) => task.slug)).toEqual([
			"plan-substep-numbers",
			"event-brain-folder",
			"qa-open-count",
			"release-event",
			"cli-help-tidy",
		]);
	});

	it("cuts each scenario's history at its handoff state", () => {
		const kinds = (id: string, session = 0) => scenarioOf(id).project.sessions[session]!.events.map((event) => event.kind);
		const last = (id: string, session = 0) => scenarioOf(id).project.sessions[session]!.events.at(-1)!;

		expect(kinds("noEvents")).toEqual(["session_started", "prompt"]);
		expect(last("building")).toMatchObject({ kind: "phase_started", phase: "build" });
		expect(kinds("building").at(-2)).toBe("commit");
		expect(last("idle")).toMatchObject({ kind: "release", version: "v0.9.2" });
		expect(last("twoSessions")).toMatchObject({ kind: "phase_started", phase: "plan" });
		expect(last("twoSessions", 1)).toMatchObject({ kind: "phase_started", phase: "research", module: "src/tools/validate" });
		expect(last("qaFixRound")).toMatchObject({ kind: "phase_started", phase: "fix" });
		expect(kinds("qaFixRound").filter((kind) => kind === "qa_verdict")).toHaveLength(2);
		expect(last("noRoot")).toMatchObject({ kind: "phase_started", phase: "build" });
		expect(scenarioOf("building").project.sessions).toHaveLength(4);
	});

	it("ends the waiting scenario on the plan approval gate, with that plan proposed", () => {
		const { project } = scenarioOf("waiting");
		const events = project.sessions[0]!.events;

		expect(events.at(-1)).toMatchObject({ kind: "gate_waiting", file: "src/tools/score/plan.aide" });
		expect(project.files["src/tools/score/plan.aide"]).toMatch(/^---\nstatus: proposed\n/);
	});

	it("leaves the not-installed project without files and the no-root project without a reported root", () => {
		expect(scenarioOf("notInstalled").project).toMatchObject({ installed: false, files: {} });
		expect(scenarioOf("noRoot").project).toMatchObject({ reportRoot: false, board: null });
	});
});

describe("scenarios as the observer reads them", () => {
	let base: string;
	let seeded: SeededFixtures;
	let statuses: Map<string, Awaited<ReturnType<typeof rebuildStatus>>>;

	// Seeding spawns a child per ended session, so the catalog is seeded once and every test only reads it.
	beforeAll(async () => {
		base = await mkdtemp(join(tmpdir(), "aide-scenarios-"));
		vi.stubEnv("AIDEMD_HOME", join(base, "appdata", "aidemd"));

		seeded = await seedFixtures({ appDataRoot: resolveRoot().root, workDir: join(base, "work"), now: Date.now(), set: "sessions" });

		const projects = await read();
		statuses = new Map();
		for (const scenario of seeded.scenarios) {
			const log = projects.find((project) => project.projectKey === scenario.projectKey);
			if (!log || log.projectRoot === null) continue;
			const sessions = log.sessions.map(({ sessionId, events }) => ({ projectKey: log.projectKey, sessionId, events }));
			statuses.set(scenario.id, await rebuildStatus({ projectKey: log.projectKey, projectRoot: log.projectRoot, sessions }));
		}
	}, SEED_TIMEOUT_MS);

	afterAll(async () => {
		vi.unstubAllEnvs();
		await rm(base, { recursive: true, force: true });
	});

	/** The seeded project root of a scenario. */
	const rootOf = (id: string) => seeded.scenarios.find((scenario) => scenario.id === id)!.projectRoot;

	it("seeds one project per scenario, each with the sessions its scenario lists", () => {
		expect(seeded.scenarios.map((scenario) => scenario.id)).toEqual(EXPECTED_IDS);
		for (const scenario of seeded.scenarios) {
			expect(scenario.sessionIds, scenario.id).toHaveLength(scenarioOf(scenario.id).project.sessions.length);
		}
		expect(new Set(seeded.scenarios.map((scenario) => scenario.projectKey)).size).toBe(EXPECTED_IDS.length);
	});

	it("reads building as Build step 4 of 9 on src/tools/score, with nothing waiting", () => {
		const status = statuses.get("building")!;

		expect(status.running[0]).toMatchObject({ phase: "build", module: "src/tools/score", buildStep: { reached: 4, total: 9 } });
		expect(status.waiting).toEqual([]);
		expect(status.sessions.filter((session) => session.liveness.state === "working")).toHaveLength(1);
		expect(status.sessions.filter((session) => session.liveness.state === "ended")).toHaveLength(3);
		expect(status.board.state).toBe("available");
		expect(status.sessionRecord.state).toBe("present");
		expect(status.board).toMatchObject({ state: "available", kanbanTag: "aidemd" });
	});

	it("reads waiting as the plan approval being surfaced", () => {
		const status = statuses.get("waiting")!;

		expect(status.surfaced).toMatchObject({ file: "src/tools/score/plan.aide", kind: "plan" });
		expect(status.waiting).toHaveLength(1);
	});

	it("reads idle as a working session quiet for over thirty minutes with no work running", () => {
		const status = statuses.get("idle")!;

		expect(status.sessions.some((session) => session.liveness.state === "working" && session.liveness.maybeStuck)).toBe(true);
		expect(status.running).toEqual([]);
		expect(status.waiting).toEqual([]);
	});

	it("reads twoSessions as two live sessions, the newest running Research on src/tools/validate", () => {
		const status = statuses.get("twoSessions")!;

		expect(status.sessions.filter((session) => session.liveness.state === "working")).toHaveLength(2);
		expect(status.running[0]).toMatchObject({ phase: "research", module: "src/tools/validate" });
		expect(status.running.map((work) => work.module).sort()).toEqual(["src/tools/score", "src/tools/validate"]);
	});

	it("shows the four states across the sessions: working, waiting, quiet and ended", () => {
		const states = (id: string) => statuses.get(id)!.sessions.map((session) => session.liveness);

		expect(states("building").filter((liveness) => liveness.state === "working" && !liveness.maybeStuck)).toHaveLength(1);
		expect(states("waiting").filter((liveness) => liveness.state === "waiting")).toHaveLength(1);
		expect(states("idle").filter((liveness) => liveness.state === "working" && liveness.maybeStuck)).toHaveLength(1);
		expect(states("building").filter((liveness) => liveness.state === "ended" && liveness.endedBy === "user")).toHaveLength(3);
		expect(states("noEvents")).toMatchObject([{ state: "working", maybeStuck: false }]);
	});

	it("reads qaFixRound with a skipped Research cell on the rail of its running pipeline", () => {
		const [rail] = statuses.get("qaFixRound")!.rails;

		expect(rail.stages.find((stage) => stage.phase === "research")).toMatchObject({ state: "skipped", reason: "routing skipped research" });
	});

	/** The location every scenario's sessions report: the shared kanban tag. */
	const reported = { kanbanTag: "aidemd" };

	/** The scenario's backlog read, which must be available. */
	async function availableBacklog(id: string) {
		const result = await readBacklog({ reported, projectRoot: rootOf(id) });
		if (result.state !== "available") throw new Error(`${id} backlog is ${result.state}`);
		return result;
	}

	/** The scenario's epics read, which must be available. */
	async function availableEpics(id: string) {
		const result = await readEpics({ reported, projectRoot: rootOf(id) });
		if (result.state !== "available") throw new Error(`${id} epics is ${result.state}`);
		return result;
	}

	/** The scenario's roadmap read, which must be available. */
	async function availableRoadmap(id: string) {
		const result = await readRoadmap({ reported, projectRoot: rootOf(id) });
		if (result.state !== "available") throw new Error(`${id} roadmap is ${result.state}`);
		return result;
	}

	/** One sprint of the scenario, which must be available. */
	async function availableSprint(id: string, name: string) {
		const result = await readSprint({ reported, projectRoot: rootOf(id), name });
		if (result.state !== "available") throw new Error(`${id} sprint ${name} is ${result.state}`);
		return result;
	}

	/** Fails when the answer, as JSON, names any task of the scenario's board: the roadmap carries counts, never a task. */
	function expectNoTaskSlug({ id, answer }: { id: string; answer: unknown }): void {
		const text = JSON.stringify(answer);
		for (const slug of boardOf(id).tasks.map((task) => task.slug)) expect(text, `${id} names ${slug}`).not.toContain(`"${slug}"`);
	}

	it("reads the shared boards with the active sprint and no layout field", () => {
		for (const id of ["building", "waiting", "idle", "qaFixRound", "noEvents"]) {
			const board = statuses.get(id)!.board;

			expect(board, id).toMatchObject({
				state: "available",
				sprint: { state: "active", sprint: { name: "2026-11-s3", start: "2026-11-23", end: "2026-12-06" } },
			});
			expect(board, id).not.toHaveProperty("layout");
		}
	});

	it("reads s-no-sprint as a board with no active sprint, whose next sprint is the one its tasks are tagged with", () => {
		const board = statuses.get("noActiveSprint")!.board;

		expect(board).toMatchObject({ state: "available", sprint: { state: "none", next: { name: "2026-11-s3" } } });
		expect(board).not.toHaveProperty("layout");
		if (board.state !== "available") throw new Error("board not available");
		expect(board.columns.map((column) => column.tasks.length)).toEqual([0, 0, 0, 0]);
	});

	it("reads the backlog of the shared board by sprint: the active sprint's tasks from the columns and the next sprint's two, two unassigned and no other sprint", async () => {
		const result = await availableBacklog("idle");

		expect(result.groups.map((group) => [group.sprint.name, group.tasks.length])).toEqual([
			["2026-11-s3", 11],
			["2026-12-s1", 2],
		]);
		expect(new Set(result.groups[0]!.tasks.map((task) => task.column))).toEqual(new Set(["todo", "in-progress", "in-review", "done"]));
		expect(result.groups[1]!.tasks.map((task) => task.column)).toEqual(["backlog", "backlog"]);
		expect(result.unassigned).toHaveLength(2);
		expect(result.otherSprints).toEqual([]);
		expect(result.epicOptions.map((option) => option.slug).sort()).toEqual(["cli", "observer", "scoring"]);
	});

	it("reads the backlog of s-no-sprint with the empty columns' tasks in it, its group counts unchanged", async () => {
		const result = await availableBacklog("noActiveSprint");

		expect(result.groups.map((group) => [group.sprint.name, group.tasks.length])).toEqual([
			["2026-11-s3", 11],
			["2026-12-s1", 2],
		]);
		expect(result.groups[0]!.tasks.every((task) => task.column === "backlog")).toBe(true);
	});

	it("reads the epics of the shared board in roadmap order with their tasks and the derived statuses the rule gives, and the task whose epic has no note", async () => {
		const result = await availableEpics("idle");

		expect(result.epics.map((epic) => epic.slug)).toEqual(epicOrderByRule("idle"));
		for (const epic of result.epics) {
			expect(epic.total, epic.slug).toBe(epic.tasks.length);
			expect(epic.total, epic.slug).toBeGreaterThan(0);
			expect(epic.derived, epic.slug).toBe(deriveEpicStatus(epic));
		}
		expect(result.epics.find((epic) => epic.slug === "cli")).toMatchObject({ state: "readable", status: "done", derived: "done" });
		expect(result.unknownEpic.map((task) => task.slug)).toEqual(["cli-spec-search"]);
	});

	it("reads the roadmap of the shared board with a row per epic in the same order, its dated sprints, the epic with no note as the no-epic group and no task slug anywhere", async () => {
		const result = await availableRoadmap("idle");

		expect(result.rows.map((row) => row.epic.slug)).toEqual(epicOrderByRule("idle"));
		expect(result.sprints.map((sprint) => sprint.name)).toEqual(["2026-11-s2", "2026-11-s3", "2026-12-s1"]);
		// The one task naming an epic with no note is tagged with the next sprint, so that sprint is the whole no-epic group.
		expect(result.noEpic).toMatchObject([{ name: "2026-12-s1", total: 1, done: 0 }]);
		expectNoTaskSlug({ id: "idle", answer: result });
	});

	it("reads s-new-board with every planning read available and empty: four empty columns, its unarchived tasks unassigned, no epics, no rows and no sprints", async () => {
		const board = statuses.get("newBoard")!.board;
		if (board.state !== "available") throw new Error("board not available");
		expect(board.sprint).toEqual({ state: "none", next: null });
		expect(board.columns.map((column) => column.tasks.length)).toEqual([0, 0, 0, 0]);

		const backlog = await availableBacklog("newBoard");
		expect(backlog.groups).toEqual([]);
		expect(backlog.otherSprints).toEqual([]);
		expect(backlog.unreadableSprints).toEqual([]);
		expect(backlog.epicOptions).toEqual([]);
		expect(backlog.unassigned).toHaveLength(15);
		expect(backlog.unassigned.every((task) => task.state === "readable" && task.sprint === undefined && task.epic === undefined)).toBe(true);
		expect(new Set(backlog.unassigned.map((task) => task.column))).toEqual(new Set(["todo", "in-progress", "in-review", "done", "backlog"]));

		expect(await availableEpics("newBoard")).toMatchObject({ epics: [], unknownEpic: [] });
		expect(await availableRoadmap("newBoard")).toMatchObject({ rows: [], noEpic: [], sprints: [] });
		expect(await readSprint({ reported, projectRoot: rootOf("newBoard"), name: "2026-11-s3" })).toEqual({ state: "not-found", name: "2026-11-s3" });
	});

	it("reads s-two-active as a conflict naming both sprints, with both sprints' tasks in the columns and both groups active in the backlog", async () => {
		const board = statuses.get("sprintConflict")!.board;
		if (board.state !== "available") throw new Error("board not available");
		expect(board.sprint).toMatchObject({ state: "conflict", active: [{ name: "2026-11-s3" }, { name: "2026-12-s1" }] });
		expect(board.columns.map((column) => column.tasks.length)).toEqual([5, 2, 1, 5]);

		const names = new Set(board.columns.flatMap((column) => column.tasks.map((task) => task.sprint)));
		expect(names).toEqual(new Set(["2026-11-s3", "2026-12-s1"]));

		const backlog = await availableBacklog("sprintConflict");
		expect(backlog.groups.map((group) => [group.sprint.name, group.sprint.status])).toEqual([
			["2026-11-s3", "active"],
			["2026-12-s1", "active"],
		]);
	});

	describe("s-roadmap", () => {
		it("reads its sprints on the roadmap axis: closed, active, two planned, one of a status that is none of the three, and not the dateless or the unreadable one", async () => {
			const axis = new Map((await availableRoadmap("planning")).sprints.map((sprint) => [sprint.name, sprint]));

			expect(axis.get("2025-12-s1")).toMatchObject({ status: "closed", start: "2025-12-08", end: "2025-12-21" });
			expect(axis.get("2026-11-s3")).toMatchObject({ status: "active" });
			expect(["2026-12-s1", "2026-12-s2"].map((name) => axis.get(name)?.status)).toEqual(["planned", "planned"]);
			expect(axis.get("2026-12-spike")).toMatchObject({ status: "unknown" });
			expect(axis.has("later")).toBe(false);
			expect(axis.has("broken-sprint")).toBe(false);
		});

		it("spans more than a year across a year end, in start order, with two sprints overlapping in time", async () => {
			const { sprints } = await availableRoadmap("planning");
			const starts = sprints.map((sprint) => sprint.start);
			const axis = new Map(sprints.map((sprint) => [sprint.name, sprint]));
			const active = axis.get("2026-11-s3")!;
			const spike = axis.get("2026-12-spike")!;

			expect(starts).toEqual([...starts].sort());
			expect(Date.parse(sprints.at(-1)!.end) - Date.parse(sprints[0]!.start)).toBeGreaterThan(365 * DAY_MS);
			expect(axis.get("2026-12-s2")).toMatchObject({ start: "2026-12-21", end: "2027-01-03" });
			expect(spike.start <= active.end && active.start <= spike.end).toBe(true);
		});

		it("keeps a dated sprint that no task names on the axis and in no row, and opens it empty", async () => {
			const roadmap = await availableRoadmap("planning");
			const named = [...roadmap.rows.flatMap((row) => row.sprints), ...roadmap.noEpic].map((sprint) => sprint.name);

			expect(roadmap.sprints.map((sprint) => sprint.name)).toContain("2026-01-s1");
			expect(named).not.toContain("2026-01-s1");
			expect(await readSprint({ reported, projectRoot: rootOf("planning"), name: "2026-01-s1" })).toMatchObject({
				state: "available",
				sprint: { name: "2026-01-s1", status: "closed" },
				groups: [],
			});
		});

		it("rows every epic note, done and unreadable ones included, in roadmap order, the dateless sprint without a span and one epic with nothing scheduled", async () => {
			const { rows } = await availableRoadmap("planning");
			const row = (slug: string) => rows.find((candidate) => candidate.epic.slug === slug)!;

			expect(rows.map((candidate) => candidate.epic.slug)).toEqual(epicOrderByRule("planning"));
			expect(rows.map((candidate) => candidate.epic.slug).sort()).toEqual(["broken-epic", "cli", "observer", "onboarding", "scoring", "someday-ideas"]);
			expect(row("cli").epic).toMatchObject({ status: "done", derived: "done", done: 2, total: 2 });
			expect(row("someday-ideas")).toMatchObject({ span: null, sprints: [{ name: "later", span: null, total: 1, done: 0 }] });
			expect(row("someday-ideas").epic.derived).toBe("backlog");
			expect(row("broken-epic").epic).toMatchObject({ state: "unreadable", derived: "backlog" });
		});

		it("derives the epics' statuses: one in progress, one with nothing started, and a target on one", async () => {
			const { rows } = await availableRoadmap("planning");
			const epic = (slug: string) => rows.find((candidate) => candidate.epic.slug === slug)!.epic;

			expect(epic("observer")).toMatchObject({ derived: "in-progress", done: 1, total: 5 });
			expect(epic("scoring")).toMatchObject({ derived: "in-progress", target: "2026-12-20" });
			expect(epic("onboarding")).toMatchObject({ derived: "backlog", done: 0, total: 3 });
		});

		it("shares the active sprint between two epics and the tasks with no epic, and counts the sprint of a task naming an epic with no note there too", async () => {
			const { rows, noEpic } = await availableRoadmap("planning");
			const sprintOf = (slug: string) => rows.find((row) => row.epic.slug === slug)!.sprints.find((sprint) => sprint.name === "2026-11-s3");

			expect(sprintOf("observer")).toMatchObject({ total: 3, done: 1 });
			expect(sprintOf("scoring")).toMatchObject({ total: 3, done: 0 });
			expect(noEpic.find((sprint) => sprint.name === "2026-11-s3")).toMatchObject({ total: 2, done: 1 });
			expect(noEpic.find((sprint) => sprint.name === "2026-12-s1")).toMatchObject({ total: 1, done: 0 });
		});

		it("shows an unreadable sprint note under the epic of the task that names it, without a span", async () => {
			const { rows } = await availableRoadmap("planning");
			const broken = rows.find((row) => row.epic.slug === "observer")!.sprints.find((sprint) => sprint.name === "broken-sprint");

			expect(broken).toMatchObject({ span: null, total: 1, done: 0 });
			expect(broken?.unreadable).toEqual(expect.any(String));
		});

		it("never carries a task slug on the roadmap", async () => {
			expectNoTaskSlug({ id: "planning", answer: await availableRoadmap("planning") });
		});

		it("puts the active sprint on the board with only its tasks, and none of a planned sprint, of no sprint, of a closed sprint or an unparseable note", () => {
			const board = statuses.get("planning")!.board;
			if (board.state !== "available") throw new Error("board not available");

			expect(board.sprint).toMatchObject({ state: "active", sprint: { name: "2026-11-s3" } });
			expect(board.columns.map((column) => [column.id, column.tasks.map((task) => task.slug).sort()])).toEqual([
				["todo", ["board-filters", "docs-pass", "score-golden", "twin-task"]],
				["in-progress", ["live-feed"]],
				["in-review", ["score-ranking"]],
				["done", ["observer-polish", "release-notes"]],
			]);
			expect(board.columns[0]!.tasks.find((task) => task.slug === "twin-task")?.marks).toContain("duplicated");
		});

		it("lists the backlog groups active first, then planned by start with the dateless one last, tasks newest created first and a task in a column of a planned sprint with its folder", async () => {
			const { groups } = await availableBacklog("planning");

			expect(groups.map((group) => group.sprint.name)).toEqual(["2026-11-s3", "2026-12-s1", "2026-12-s2", "later"]);
			expect(groups[0]!.tasks.map((task) => task.slug)).toEqual([
				"live-feed",
				"board-filters",
				"observer-polish",
				"score-ranking",
				"score-golden",
				"twin-task",
				"release-notes",
				"docs-pass",
			]);
			expect(groups[1]!.tasks.map((task) => [task.slug, task.column])).toEqual([
				["onboarding-copy", "backlog"],
				["onboarding-tour", "backlog"],
				["calendar-sync", "todo"],
				["fix-epic-note", "backlog"],
				["ghost-epic-task", "backlog"],
			]);
			expect(groups[2]!.tasks.map((task) => task.slug)).toEqual(["year-end-report"]);
			expect(groups[3]!.tasks.map((task) => task.slug)).toEqual(["idea-voice"]);
			expect(groups[3]!.sprint).not.toHaveProperty("start");
		});

		it("lists a slug that sits in two folders once, marked duplicated, with the copy the board shows", async () => {
			const backlog = await availableBacklog("planning");
			const copies = [...backlog.groups.flatMap((group) => group.tasks), ...backlog.otherSprints.flatMap((other) => other.tasks), ...backlog.unassigned].filter(
				(task) => task.slug === "twin-task",
			);

			expect(copies).toHaveLength(1);
			expect(copies[0]).toMatchObject({ column: "todo", marks: ["duplicated"] });
			expect(await readTask({ reported, projectRoot: rootOf("planning"), slug: "twin-task" })).toMatchObject({ state: "found", column: "todo" });
		});

		it("groups tasks of a closed sprint left unarchived, of a status that is none of the three, of an unreadable sprint note and of a sprint with no note after the planned ones", async () => {
			const { otherSprints, unreadableSprints } = await availableBacklog("planning");

			expect(otherSprints.map((other) => [other.name, other.reason, other.tasks.map((task) => task.slug)])).toEqual([
				["2025-12-s1", "closed", ["legacy-tidy"]],
				["2026-09-s9", "missing", ["ghost-sprint-task"]],
				["2026-12-spike", "unknown-status", ["spike-sse"]],
				["broken-sprint", "unreadable", ["fix-sprint-note"]],
			]);
			expect(otherSprints[0]!.tasks[0]).toMatchObject({ column: "done" });
			expect(otherSprints[1]!.tasks[0]!.marks).toContain("unknown-sprint");
			expect(unreadableSprints.map((note) => note.name)).toEqual(["broken-sprint"]);
		});

		it("lists a task of no sprint and a note that cannot be parsed as unassigned, the undated task before the unreadable one", async () => {
			const { unassigned } = await availableBacklog("planning");

			expect(unassigned.map((task) => [task.slug, task.column, task.state])).toEqual([
				["inbox-triage", "todo", "readable"],
				["torn-note", "todo", "unreadable"],
			]);
			expect(unassigned[0]).not.toHaveProperty("created");
		});

		it("offers every epic note to the backlog's filter, an unreadable one titled by its slug", async () => {
			const { epicOptions } = await availableBacklog("planning");

			expect(epicOptions).toHaveLength(6);
			expect(epicOptions.find((option) => option.slug === "broken-epic")).toEqual({ slug: "broken-epic", title: "broken-epic" });
			expect(epicOptions.find((option) => option.slug === "cli")).toEqual({ slug: "cli", title: "Terminal commands" });
		});

		it("reads the epics with their tasks and statuses by the rule, archived tasks included, an unreadable note by its reason and the task whose epic has no note apart", async () => {
			const result = await availableEpics("planning");
			const epic = (slug: string) => result.epics.find((candidate) => candidate.slug === slug)!;

			expect(result.epics.map((candidate) => candidate.slug)).toEqual(epicOrderByRule("planning"));
			for (const entry of result.epics) {
				expect(entry.total, entry.slug).toBe(entry.tasks.length);
				expect(entry.derived, entry.slug).toBe(deriveEpicStatus(entry));
			}
			expect(epic("cli").tasks.map((task) => task.slug).sort()).toEqual(["legacy-tidy", "schema-v1"]);
			expect(epic("broken-epic")).toMatchObject({ state: "unreadable", total: 1 });
			expect(epic("broken-epic").tasks.map((task) => task.slug)).toEqual(["fix-epic-note"]);
			expect(epic("scoring").tasks.find((task) => task.slug === "ghost-sprint-task")?.marks).toContain("unknown-sprint");
			expect(result.unknownEpic.map((task) => task.slug)).toEqual(["ghost-epic-task"]);
		});

		it("opens the active sprint by epic in roadmap order with the tasks of no epic last, each task with its blockers done, open and missing, inside and outside the sprint", async () => {
			const sprint = await availableSprint("planning", "2026-11-s3");
			const tasks = sprint.groups.flatMap((group) => group.tasks);
			const blockersOf = (slug: string) => tasks.find((entry) => entry.task.slug === slug)?.blockers;

			expect(sprint.sprint).toMatchObject({ name: "2026-11-s3", status: "active", start: "2026-11-23", end: "2026-12-06" });
			expect(sprint.groups.map((group) => group.epic?.slug ?? null)).toEqual([
				...epicOrderByRule("planning").filter((slug) => slug === "observer" || slug === "scoring"),
				null,
			]);
			expect(sprint.groups.at(-1)!.tasks.map((entry) => entry.task.slug).sort()).toEqual(["docs-pass", "release-notes"]);
			expect(blockersOf("board-filters")).toEqual([{ slug: "live-feed", state: "open" }]);
			expect(blockersOf("score-ranking")).toEqual([{ slug: "schema-v1", state: "done" }]);
			expect(blockersOf("score-golden")).toEqual([{ slug: "gone-task", state: "missing" }]);
			expect(blockersOf("docs-pass")).toEqual([
				{ slug: "release-notes", state: "done" },
				{ slug: "onboarding-copy", state: "open" },
			]);
			expect(tasks.find((entry) => entry.task.slug === "score-golden")?.task).toMatchObject({ target: "2026-12-20" });
		});

		it("opens a planned sprint with a task naming an epic with no note under no epic, marked", async () => {
			const sprint = await availableSprint("planning", "2026-12-s1");
			const loose = sprint.groups.at(-1)!;

			expect(sprint.groups.map((group) => group.epic?.slug ?? null)).toEqual(["broken-epic", "onboarding", null]);
			expect(loose.tasks.map((entry) => entry.task.slug)).toEqual(["ghost-epic-task"]);
			expect(loose.tasks[0]!.task.marks).toContain("unknown-epic");
		});

		it("opens a closed sprint with its archived task, a dateless sprint with no dates, a sprint of an unknown status and an unreadable sprint note with its reason", async () => {
			const closed = await availableSprint("planning", "2025-12-s1");
			expect(closed.groups.flatMap((group) => group.tasks.map((entry) => entry.task.slug)).sort()).toEqual(["legacy-tidy", "schema-v1"]);

			const later = await availableSprint("planning", "later");
			expect(later.sprint).toMatchObject({ name: "later", status: "planned" });
			expect(later.sprint).not.toHaveProperty("start");
			expect(later.groups.map((group) => [group.epic?.slug, group.tasks.map((entry) => entry.task.slug)])).toEqual([["someday-ideas", ["idea-voice"]]]);

			const spike = await availableSprint("planning", "2026-12-spike");
			expect(spike.sprint).toMatchObject({ status: "unknown", start: "2026-11-30", end: "2026-12-10" });

			const broken = await availableSprint("planning", "broken-sprint");
			expect(broken.sprint).toMatchObject({ status: "unknown", unreadable: expect.any(String) });
			expect(broken.groups.flatMap((group) => group.tasks.map((entry) => entry.task.slug))).toEqual(["fix-sprint-note"]);
		});

		it("answers a sprint with no note as not found and a name that climbs out of the board as refused", async () => {
			const projectRoot = rootOf("planning");

			expect(await readSprint({ reported, projectRoot, name: "2026-09-s9" })).toEqual({ state: "not-found", name: "2026-09-s9" });
			expect(await readSprint({ reported, projectRoot, name: "../x" })).toMatchObject({ state: "refused", name: "../x" });
		});

		it("names the references of a task that no note answers: a related task that does not exist, and none for one that does", async () => {
			const projectRoot = rootOf("planning");

			expect(await readTask({ reported, projectRoot, slug: "live-feed" })).toMatchObject({ state: "found", missingRefs: ["vanished-task"] });
			expect(await readTask({ reported, projectRoot, slug: "board-filters" })).toMatchObject({ state: "found", missingRefs: [] });
			expect(await readTask({ reported, projectRoot, slug: "score-golden" })).toMatchObject({ state: "found", missingRefs: ["gone-task"] });
		});
	});

	it("reads brainUnreachable with a board that cannot be located", () => {
		const status = statuses.get("brainUnreachable")!;

		expect(status.board).toMatchObject({ state: "unavailable", reason: "kanban-folder-missing" });
	});

	it("reads qaFixRound as Fix round 2", () => {
		const status = statuses.get("qaFixRound")!;

		expect(status.running[0]).toMatchObject({ phase: "fix", qaFixRound: 2 });
		const todo = status.workFiles.find((file) => file.file === "src/tools/score/todo.aide");
		expect(todo?.read).toMatchObject({ state: "present", steps: { done: 3, total: 5 } });
	});

	it("reads the proposed scenario with its new specs proposed, the invalid one unreadable and the rest approved", () => {
		const status = statuses.get("proposed")!;
		const approvals = Object.fromEntries(
			status.tree.flatMap((node) => node.files.filter((file) => file.kind === "intent").map((file) => [file.folder, "approval" in file ? file.approval : undefined])),
		);

		expect(approvals).toEqual({
			".": "approved",
			src: "approved",
			"src/tools": "approved",
			"src/tools/score": "approved",
			"src/billing": "proposed",
			"src/billing/invoices": "proposed",
			"src/billing/invoices/render": "proposed",
			"src/billing/refunds": "proposed",
			"src/billing/ledger": "unreadable",
		});
		expect(status.surfaced).toMatchObject({ file: "src/billing/.aide" });
	});

	it("shows the proposed scenario’s move as one history row", () => {
		const rows = statuses.get("proposed")!.history.filter((row) => row.kind === "folder_moved");

		expect(rows.map((row) => row.label)).toEqual(["Moved src/refunds → src/billing/refunds"]);
	});

	it("records the proposed scenario’s single move from src/refunds to src/billing/refunds", () => {
		const moves = scenarioOf("proposed").project.sessions[0]!.events.filter((event) => event.kind === "folder_moved");

		expect(moves).toMatchObject([{ kind: "folder_moved", from: "src/refunds", to: "src/billing/refunds" }]);
	});

	it("reads every spec of every other scenario as approved", () => {
		for (const [id, status] of statuses) {
			if (id === "proposed") continue;
			for (const node of status.tree) {
				for (const file of node.files) {
					if (file.kind === "intent") expect(file.approval, `${id} ${file.file}`).toBe("approved");
				}
			}
		}
	});

	it("reads notInstalled as a project with no AIDE files", () => {
		expect(statuses.get("notInstalled")!.tree).toEqual([]);
	});

	it("writes the session record the observer parses into its named sections", async () => {
		const status = statuses.get("building")!;
		if (status.sessionRecord.state !== "present") throw new Error("session record not present");

		const headings = status.sessionRecord.sections.map((section) => section.heading);
		expect(headings).toEqual([
			"Where this cycle stopped",
			"State summary",
			"Kanban",
			"Architectural intent",
			"Anti-regression invariants",
			"Open questions",
		]);
		const stopped = status.sessionRecord.sections.find((section) => section.heading === "Where this cycle stopped");
		expect(stopped?.subsections.map((sub) => sub.heading)).toEqual(["What the next agent must do"]);
		expect(stopped?.subsections[0]?.markdown.split("\n")).toHaveLength(4);
		const questions = status.sessionRecord.sections.find((section) => section.heading === "Open questions");
		expect(questions).toMatchObject({ markdown: "", subsections: [] });

		const root = seeded.scenarios.find((scenario) => scenario.id === "building")!.projectRoot;
		expect(await readFile(join(root, ".aide", "intent.aide"), "utf-8")).toContain("the AIDE methodology as an MCP server and CLI");
	});
});

describe("scenario sets", () => {
	const idsOf = (set: FixtureSet) => scenarios({ set }).map((scenario) => scenario.id);

	it("holds the five Home projects in home and adds the seven ended ones after them in home-many", () => {
		expect(idsOf("home")).toEqual(["aidemdMcp", "aidemdSite", "leadCrawler", "ledgerApi", "docsPortal"]);
		expect(idsOf("home-many")).toEqual([
			...idsOf("home"),
			"billingWorker",
			"searchIndexer",
			"mobileShell",
			"authGateway",
			"metricsAgent",
			"infraScripts",
			"designTokens",
		]);
		expect(new Set(idsOf("home-many")).size).toBe(12);
	});

	it("gives home one waiting gate, on aidemd-site, and three sessions that are live and recent", () => {
		const home = scenarios({ set: "home" });
		const open = home.flatMap(({ id, project }) =>
			project.sessions.flatMap(({ events }) => {
				const opened = events.filter((event) => event.kind === "gate_waiting").length;
				const resolved = events.filter((event) => event.kind === "gate_resolved").length;
				return opened > resolved ? [id] : [];
			}),
		);
		const live = home.flatMap(({ id, project }) =>
			project.sessions.filter((session) => session.pid === "live" && session.events.at(-1)!.offsetMin <= 30).map(() => id),
		);

		expect(open).toEqual(["aidemdSite"]);
		expect(live.sort()).toEqual(["aidemdMcp", "aidemdSite", "leadCrawler"]);
	});

	it("names the handoff's session tasks, event counts and kanban tags", () => {
		const home = Object.fromEntries(scenarios({ set: "home" }).map(({ id, project }) => [id, project]));
		const board = (id: string) => (home[id].board !== null && "tasks" in home[id].board ? home[id].board.kanbanTag : undefined);

		expect(["aidemdMcp", "aidemdSite", "leadCrawler", "ledgerApi", "docsPortal"].map(board)).toEqual(["aidemd", "aidemd-site", "crawler", "ledger", "docs"]);
		expect(home.leadCrawler.sessions.map((session) => session.events.length)).toEqual([77, 260]);
		expect(home.ledgerApi.sessions[0]).toMatchObject({ pid: "live" });
		expect(home.ledgerApi.sessions[0].events).toHaveLength(64);
		expect(home.docsPortal.sessions[0].events).toHaveLength(88);
		expect(home.aidemdSite.files["src/pages/docs/score/plan.aide"]).toMatch(/^---\nstatus: proposed\n/);
	});
});

describe("home sets as the observer reads them", () => {
	let base: string;
	let seeded: SeededFixtures;
	let statuses: Map<string, Awaited<ReturnType<typeof rebuildStatus>>>;

	beforeAll(async () => {
		base = await mkdtemp(join(tmpdir(), "aide-home-scenarios-"));
		vi.stubEnv("AIDEMD_HOME", join(base, "appdata", "aidemd"));

		seeded = await seedFixtures({ appDataRoot: resolveRoot().root, workDir: join(base, "work"), now: Date.now(), set: "home" });

		const projects = await read();
		statuses = new Map();
		for (const scenario of seeded.scenarios) {
			const log = projects.find((project) => project.projectKey === scenario.projectKey);
			if (!log || log.projectRoot === null) continue;
			const sessions = log.sessions.map(({ sessionId, events }) => ({ projectKey: log.projectKey, sessionId, events }));
			statuses.set(scenario.id, await rebuildStatus({ projectKey: log.projectKey, projectRoot: log.projectRoot, sessions }));
		}
	}, SEED_TIMEOUT_MS);

	afterAll(async () => {
		vi.unstubAllEnvs();
		await rm(base, { recursive: true, force: true });
	});

	it("seeds exactly the five Home projects, one session log per session", () => {
		expect(seeded.scenarios.map((scenario) => scenario.id)).toEqual(["aidemdMcp", "aidemdSite", "leadCrawler", "ledgerApi", "docsPortal"]);
		expect(seeded.scenarios.map((scenario) => scenario.sessionIds.length)).toEqual([4, 1, 2, 1, 1]);
	});

	it("reads aidemd-site as waiting on its plan approval, lead-crawler as running QA and ledger-api as idle", () => {
		expect(statuses.get("aidemdSite")!.waiting).toHaveLength(1);
		expect(statuses.get("aidemdSite")!.surfaced).toMatchObject({ file: "src/pages/docs/score/plan.aide", kind: "plan" });
		expect(statuses.get("leadCrawler")!.running[0]).toMatchObject({ phase: "qa", module: "src/crawl/robots" });
		expect(statuses.get("aidemdMcp")!.running[0]).toMatchObject({ phase: "build", buildStep: { reached: 4, total: 9 } });
		expect(statuses.get("ledgerApi")!.sessions.some((session) => session.liveness.state === "working" && session.liveness.maybeStuck)).toBe(true);
		expect(statuses.get("docsPortal")!.sessions.every((session) => session.liveness.state === "ended")).toBe(true);
	});
});
