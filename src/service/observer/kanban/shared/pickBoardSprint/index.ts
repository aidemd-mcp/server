import type { BoardSprint, SprintNote, SprintSummary } from "@/service/observer/kanban/types/index.js";

type ReadableSprint = Extract<SprintNote, { state: "readable" }>;

/** The summary a board shows for a sprint: its name, goal and dates. */
function summarize(sprint: ReadableSprint): SprintSummary {
	return {
		name: sprint.name,
		...(sprint.goal !== undefined ? { goal: sprint.goal } : {}),
		...(sprint.start !== undefined ? { start: sprint.start } : {}),
		...(sprint.end !== undefined ? { end: sprint.end } : {}),
	};
}

/** Orders planned sprints by `start` (missing last), then name. */
function compareByStart(left: ReadableSprint, right: ReadableSprint): number {
	if (left.start !== right.start) {
		if (left.start === undefined) return 1;
		if (right.start === undefined) return -1;
		return left.start < right.start ? -1 : 1;
	}
	return left.name.localeCompare(right.name);
}

/**
 * Decides which sprint the board shows from the sprint notes' own `status` field only; body links
 * are never read. One active sprint is `active`; two or more are a `conflict` listing all by name;
 * none is `none` with `next`, the first planned sprint by start date (missing last), then name, or null.
 * Unreadable notes are ignored.
 */
export default function pickBoardSprint(sprints: SprintNote[]): BoardSprint {
	const readable = sprints.filter((sprint): sprint is ReadableSprint => sprint.state === "readable");

	const active = readable.filter((sprint) => sprint.status === "active").sort((a, b) => a.name.localeCompare(b.name));
	if (active.length === 1) return { state: "active", sprint: summarize(active[0]) };
	if (active.length > 1) return { state: "conflict", active: active.map(summarize) };

	const [next] = readable.filter((sprint) => sprint.status === "planned").sort(compareByStart);
	return { state: "none", next: next ? summarize(next) : null };
}
