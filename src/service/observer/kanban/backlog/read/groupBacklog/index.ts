import type { AvailableBacklog, BacklogGroup, BoardTask, SprintNote } from "@/service/observer/kanban/types/index.js";

/** A readable sprint note that still takes backlog tasks. */
type OpenSprint = Extract<SprintNote, { state: "readable" }> & { status: "planned" | "active" };

/** Whether a sprint note is readable and `active` or `planned`, the only sprints a backlog task can be grouped under. */
function isOpenSprint(note: SprintNote): note is OpenSprint {
	return note.state === "readable" && (note.status === "active" || note.status === "planned");
}

/** Orders sprints active first, then planned by `start` (missing last), then by name. */
function compareSprints(left: OpenSprint, right: OpenSprint): number {
	if (left.status !== right.status) return left.status === "active" ? -1 : 1;
	if (left.start !== right.start) {
		if (left.start === undefined) return 1;
		if (right.start === undefined) return -1;
		return left.start.localeCompare(right.start);
	}
	return left.name.localeCompare(right.name);
}

/** Marks a task `unknown-sprint`, keeping the marks it already carries. */
function markUnknownSprint(task: BoardTask): BoardTask {
	return { ...task, marks: [...(task.marks ?? []), "unknown-sprint"] };
}

/**
 * Groups backlog tasks by the sprint each is tagged with: one group per readable active or planned
 * sprint (active first, then planned by `start`, then name), tasks naming no such sprint in
 * `unknownSprint` marked `unknown-sprint`, tasks with no tag in `unassigned`, and the sprint notes
 * that could not be read in `unreadableSprints`. An unreadable task has no tag to read, so it is
 * unassigned. Only each task's own `sprint` decides its group, never a link in a sprint note's body.
 * Task order inside each list is the given order. Pure; never throws.
 */
export default function groupBacklog({
	tasks,
	sprints,
}: {
	tasks: BoardTask[];
	sprints: SprintNote[];
}): Pick<AvailableBacklog, "groups" | "unknownSprint" | "unassigned" | "unreadableSprints"> {
	const open = sprints.filter(isOpenSprint).sort(compareSprints);

	const groups: BacklogGroup[] = open.map((sprint) => ({
		sprint: {
			name: sprint.name,
			...(sprint.goal !== undefined ? { goal: sprint.goal } : {}),
			...(sprint.start !== undefined ? { start: sprint.start } : {}),
			...(sprint.end !== undefined ? { end: sprint.end } : {}),
			status: sprint.status,
		},
		tasks: tasks.filter((task) => task.state === "readable" && task.sprint === sprint.name),
	}));

	const names = new Set(open.map((sprint) => sprint.name));
	return {
		groups,
		unknownSprint: tasks
			.filter((task) => task.state === "readable" && task.sprint !== undefined && !names.has(task.sprint))
			.map(markUnknownSprint),
		unassigned: tasks.filter((task) => task.state !== "readable" || task.sprint === undefined),
		unreadableSprints: sprints.flatMap((note) => (note.state === "unreadable" ? [{ name: note.name, reason: note.reason }] : [])),
	};
}
