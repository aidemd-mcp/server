import markUnknownSprint from "@/service/observer/kanban/shared/markUnknownSprint/index.js";
import type {
	AvailableBacklog,
	BacklogGroup,
	BacklogOtherSprint,
	BoardTask,
	SprintNote,
} from "@/service/observer/kanban/types/index.js";

/** A readable sprint note that still takes tasks as a group. */
type OpenSprint = Extract<SprintNote, { state: "readable" }> & { status: "planned" | "active" };

/** Whether a sprint note is readable and `active` or `planned`, the only sprints that form a group. */
function isOpenSprint(note: SprintNote): note is OpenSprint {
	return note.state === "readable" && (note.status === "active" || note.status === "planned");
}

/** Orders sprints active first (by name), then planned by `start` (missing last), then by name. */
function compareOpen(left: OpenSprint, right: OpenSprint): number {
	if (left.status !== right.status) return left.status === "active" ? -1 : 1;
	if (left.status === "planned" && left.start !== right.start) {
		if (left.start === undefined) return 1;
		if (right.start === undefined) return -1;
		return left.start.localeCompare(right.start);
	}
	return left.name.localeCompare(right.name);
}

/** Why a sprint that is not a group is not one: its note's state or status, or that it has no note. */
function reasonOf(note: SprintNote | undefined): BacklogOtherSprint["reason"] {
	if (note === undefined) return "missing";
	if (note.state === "unreadable") return "unreadable";
	return note.status === "closed" ? "closed" : "unknown-status";
}

/**
 * Groups the unarchived tasks by the sprint each is tagged with, whatever folder it sits in: one
 * group per readable active or planned sprint (every active one by name first, then planned by
 * `start`, missing last, then name; kept when empty); `otherSprints` for tasks naming a closed,
 * unknown-status, unreadable or missing sprint, one entry per name with tasks, by name; tasks with no
 * tag, and unreadable tasks (which have none to read), in `unassigned`; and the sprint notes that
 * could not be read in `unreadableSprints`. Only a task of a `missing` sprint is marked
 * `unknown-sprint`. Only each task's own `sprint` decides its list, never a link in a sprint note's
 * body. Task order inside each list is the given order. Pure; never throws.
 */
export default function groupBacklog({
	tasks,
	sprints,
}: {
	tasks: BoardTask[];
	sprints: SprintNote[];
}): Pick<AvailableBacklog, "groups" | "otherSprints" | "unassigned" | "unreadableSprints"> {
	const marked = markUnknownSprint({ tasks, sprints });
	const open = sprints.filter(isOpenSprint).sort(compareOpen);
	const openNames = new Set(open.map((sprint) => sprint.name));

	const groups: BacklogGroup[] = open.map((sprint) => ({
		sprint: {
			name: sprint.name,
			...(sprint.goal !== undefined ? { goal: sprint.goal } : {}),
			...(sprint.start !== undefined ? { start: sprint.start } : {}),
			...(sprint.end !== undefined ? { end: sprint.end } : {}),
			status: sprint.status,
		},
		tasks: marked.filter((task) => task.state === "readable" && task.sprint === sprint.name),
	}));

	const notes = new Map(sprints.map((note) => [note.name, note]));
	const others = new Map<string, BoardTask[]>();
	for (const task of marked) {
		if (task.state !== "readable" || task.sprint === undefined || openNames.has(task.sprint)) continue;
		others.set(task.sprint, [...(others.get(task.sprint) ?? []), task]);
	}
	const otherSprints: BacklogOtherSprint[] = [...others.entries()]
		.sort(([left], [right]) => left.localeCompare(right))
		.map(([name, named]) => ({ name, reason: reasonOf(notes.get(name)), tasks: named }));

	return {
		groups,
		otherSprints,
		unassigned: marked.filter((task) => task.state !== "readable" || task.sprint === undefined),
		unreadableSprints: sprints.flatMap((note) => (note.state === "unreadable" ? [{ name: note.name, reason: note.reason }] : [])),
	};
}
