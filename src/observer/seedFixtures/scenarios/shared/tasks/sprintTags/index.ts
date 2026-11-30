import type { FixtureTask } from "@/observer/seedFixtures/types/index.js";
import SPRINT_NAMES from "@/observer/seedFixtures/scenarios/shared/sprintNames/index.js";

/** How many Done tasks stay in the active sprint's `done/`: the handoff's five newest. */
const ACTIVE_DONE_COUNT = 5;

/** How many backlog tasks are planned into the next sprint; the rest of the backlog stays unassigned. */
const PLANNED_BACKLOG_COUNT = 2;

/** The epic the named tasks belong to; one names `search`, which has no epic note. */
const EPIC_OF: Record<string, string> = {
	"viewer-reconnect": "observer",
	"event-brain-folder": "observer",
	"release-event": "observer",
	"brain-path-spaces": "observer",
	"install-root-intent": "observer",
	"init-kanban-tag": "observer",
	"aide-score-misaligned-rank": "scoring",
	"aide-validate-path-scope": "scoring",
	"qa-open-count": "scoring",
	"golden-plan-steps": "scoring",
	"plan-substep-numbers": "scoring",
	"doctor-brain-hint": "scoring",
	"remove-pipeline-json": "scoring",
	"cli-help-tidy": "cli",
	"cli-spec-search": "search",
};

/** The epics a generated task cycles through: finished work may belong to the done `cli` epic, open work only to the two open ones. */
const DONE_CYCLE = ["observer", "scoring", "cli"];
const OPEN_CYCLE = ["observer", "scoring"];

/** The one task with a blocker: it is ranked above that blocker in the shared roadmap. */
const BLOCKED_BY: Record<string, string[]> = { "aide-validate-path-scope": ["aide-score-misaligned-rank"] };

/**
 * Puts the board's tasks in the sprint layout: every Todo, In Progress and In Review task joins the active
 * sprint, the five newest Done tasks stay in `done/` in it and the older ones move to `archive/` in the closed
 * sprint, two backlog tasks join the next sprint and the rest of the backlog stays unassigned. Each task names an
 * epic (one names a missing one), and one task is blocked by another. Tasks keep their order.
 */
export default function sprintTags(tasks: FixtureTask[]): FixtureTask[] {
	const seen = new Map<string, number>();
	let generated = 0;

	return tasks.map((entry) => {
		const position = seen.get(entry.column) ?? 0;
		seen.set(entry.column, position + 1);

		const isDone = entry.column === "done";
		const archived = isDone && position >= ACTIVE_DONE_COUNT;
		const column = archived ? "archive" : entry.column;

		let sprint: string | undefined;
		if (archived) sprint = SPRINT_NAMES.closed;
		else if (entry.column === "backlog") sprint = position < PLANNED_BACKLOG_COUNT ? SPRINT_NAMES.next : undefined;
		else sprint = SPRINT_NAMES.current;

		let epic = EPIC_OF[entry.slug];
		if (epic === undefined) {
			const cycle = isDone ? DONE_CYCLE : OPEN_CYCLE;
			epic = cycle[generated % cycle.length];
			generated += 1;
		}

		const blockedBy = BLOCKED_BY[entry.slug];
		return {
			...entry,
			column,
			...(sprint === undefined ? {} : { sprint }),
			epic,
			...(blockedBy === undefined ? {} : { blockedBy }),
		};
	});
}
