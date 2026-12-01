import { DAY_MS } from "@/util/timeUnits/index.js";
import type { FixtureTask } from "@/observer/seedFixtures/types/index.js";
import task from "@/observer/seedFixtures/scenarios/shared/tasks/task/index.js";

/** The `created` stamp of the first task; each later task is one day older. */
const NEWEST_CREATED_MS = Date.parse("2026-11-28T09:00:00.000Z");

/** The one task that carries no `created` stamp. */
const UNDATED_SLUG = "inbox-triage";

/**
 * The tasks of `s-roadmap`, grouped by the case they show (see `boardPlan` for the sprints and epics):
 *
 * - The active sprint `2026-11-s3` holds `observer` and `scoring` tasks and tasks with no epic. Blockers: one
 *   open inside the sprint (`live-feed`), one done outside it (`schema-v1`), one missing (`gone-task`), one done
 *   inside it (`release-notes`) and one open outside it (`onboarding-copy`). `live-feed` is related to a task
 *   that exists and to one that does not, and `score-golden` has a `target`.
 * - The closed sprint holds an archived task and one left in `done`.
 * - A task of the planned sprint sits in Todo, and one of no sprint too.
 * - Tasks name a sprint with no note, an unreadable sprint note, an epic with no note and an unreadable epic note.
 * - `torn-note` cannot be parsed, `inbox-triage` has no `created`, and `twin-task` is in two folders.
 */
export default function boardTasks(): FixtureTask[] {
	const tasks: FixtureTask[] = [
		{
			...task({ column: "in-progress", title: "Live feed reconnects", slug: "live-feed", priority: "p1", type: "feature", sprint: "2026-11-s3", epic: "observer" }),
			related: ["board-filters", "vanished-task"],
		},
		task({ column: "todo", title: "Board filters", slug: "board-filters", priority: "p2", type: "feature", sprint: "2026-11-s3", epic: "observer", blockedBy: ["live-feed"] }),
		task({ column: "done", title: "Observer polish", slug: "observer-polish", priority: "p3", type: "change", sprint: "2026-11-s3", epic: "observer" }),
		task({ column: "in-review", title: "Rank misaligned specs first", slug: "score-ranking", priority: "p1", type: "bug", sprint: "2026-11-s3", epic: "scoring", blockedBy: ["schema-v1"] }),
		{
			...task({ column: "todo", title: "Golden tests for the ranking", slug: "score-golden", priority: "p2", type: "test", sprint: "2026-11-s3", epic: "scoring", blockedBy: ["gone-task"] }),
			target: "2026-12-20",
		},
		task({ column: "todo", title: "Twin task, first copy", slug: "twin-task", priority: "p2", type: "change", sprint: "2026-11-s3", epic: "scoring" }),
		task({ column: "done", title: "Release notes", slug: "release-notes", priority: "p3", type: "housekeeping", sprint: "2026-11-s3" }),
		task({ column: "todo", title: "Docs pass", slug: "docs-pass", priority: "p2", type: "housekeeping", sprint: "2026-11-s3", blockedBy: ["release-notes", "onboarding-copy"] }),
		task({ column: "archive", title: "Freeze the event schema", slug: "schema-v1", priority: "p1", type: "feature", sprint: "2025-12-s1", epic: "cli" }),
		task({ column: "done", title: "Tidy the command table", slug: "legacy-tidy", priority: "p3", type: "housekeeping", sprint: "2025-12-s1", epic: "cli" }),
		task({ column: "backlog", title: "Spike server-sent events", slug: "spike-sse", priority: "p3", type: "feature", sprint: "2026-12-spike", epic: "observer" }),
		task({ column: "backlog", title: "Onboarding copy", slug: "onboarding-copy", priority: "p2", type: "feature", sprint: "2026-12-s1", epic: "onboarding" }),
		task({ column: "backlog", title: "Onboarding tour", slug: "onboarding-tour", priority: "p3", type: "feature", sprint: "2026-12-s1", epic: "onboarding" }),
		task({ column: "todo", title: "Calendar sync", slug: "calendar-sync", priority: "p2", type: "feature", sprint: "2026-12-s1", epic: "onboarding" }),
		task({ column: "backlog", title: "Twin task, second copy", slug: "twin-task", priority: "p3", type: "change", sprint: "2026-12-s1", epic: "scoring" }),
		task({ column: "backlog", title: "Year-end report", slug: "year-end-report", priority: "p2", type: "feature", sprint: "2026-12-s2", epic: "scoring" }),
		task({ column: "backlog", title: "Voice notes", slug: "idea-voice", priority: "p3", type: "feature", sprint: "later", epic: "someday-ideas" }),
		task({ column: "backlog", title: "Repair the sprint note", slug: "fix-sprint-note", priority: "p2", type: "bug", sprint: "broken-sprint", epic: "observer" }),
		task({ column: "backlog", title: "Repair the epic note", slug: "fix-epic-note", priority: "p2", type: "bug", sprint: "2026-12-s1", epic: "broken-epic" }),
		task({ column: "backlog", title: "Chase a sprint that was never written", slug: "ghost-sprint-task", priority: "p3", type: "change", sprint: "2026-09-s9", epic: "scoring" }),
		task({ column: "backlog", title: "Chase an epic that was never written", slug: "ghost-epic-task", priority: "p3", type: "change", sprint: "2026-12-s1", epic: "no-such-epic" }),
		task({ column: "todo", title: "Triage the inbox", slug: UNDATED_SLUG, priority: "p2", type: "housekeeping" }),
		{ ...task({ column: "todo", title: "Torn note", slug: "torn-note", priority: "p2", type: "bug" }), raw: "This note lost its frontmatter.\n" },
	];

	return tasks.map((entry, index) =>
		entry.slug === UNDATED_SLUG || entry.raw !== undefined
			? entry
			: { ...entry, created: new Date(NEWEST_CREATED_MS - index * DAY_MS).toISOString() },
	);
}
