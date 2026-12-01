import openSprintBoard from "@/service/observer/kanban/shared/openSprintBoard/index.js";
import readAllTasks from "@/service/observer/kanban/shared/readAllTasks/index.js";
import readEpicNotes from "@/service/observer/kanban/shared/readEpicNotes/index.js";
import readSprints from "@/service/observer/kanban/shared/readSprints/index.js";
import { SEGMENT_PATTERN } from "@/service/observer/kanban/shared/locateBoard/index.js";
import groupByEpic from "@/service/observer/kanban/sprint/read/groupByEpic/index.js";
import type { ReportedLocation, SprintDetail, SprintNote, SprintResult } from "@/service/observer/kanban/types/index.js";

/** The sprint note as the answer shows it: readable fields and status, or the reason an unreadable note failed. */
function detailOf(note: SprintNote): SprintDetail {
	if (note.state === "unreadable") return { name: note.name, status: "unknown", unreadable: note.reason };
	return {
		name: note.name,
		...(note.goal !== undefined ? { goal: note.goal } : {}),
		...(note.start !== undefined ? { start: note.start } : {}),
		...(note.end !== undefined ? { end: note.end } : {}),
		status: note.status,
	};
}

/**
 * Reads one sprint's tasks, on request: every task whose own `sprint` names it, whatever folder it
 * sits in (a task left in `backlog/` and archived tasks of a closed sprint included), grouped by
 * epic in roadmap order with a last group for tasks with no epic or an unknown one, each task with
 * the state of every task blocking it. Opens the board (an unavailable board passes through); a
 * name that is not one safe file-name segment is `refused` and nothing is read for it; a name with
 * no note is `not-found`; an unreadable note answers available with its reason. Every task folder,
 * the sprint notes and the epic notes are read in parallel, once. Read-only; never throws.
 */
export default async function readSprint({
	reported,
	kanbanOverride,
	projectRoot,
	name,
}: {
	reported: ReportedLocation | null;
	kanbanOverride?: string;
	projectRoot: string;
	name: string;
}): Promise<SprintResult> {
	const opened = await openSprintBoard({ reported, kanbanOverride, projectRoot });
	if (opened.state !== "sprint") return opened;

	if (!SEGMENT_PATTERN.test(name) || name.includes("..")) {
		return { state: "refused", name, detail: `${name} is not a single sprint name` };
	}

	const { boardFolder, kanbanTag, sessionKanban } = opened;
	const [tasks, sprints, notes] = await Promise.all([
		readAllTasks({ boardFolder, sessionKanban }),
		readSprints({ boardFolder }),
		readEpicNotes({ boardFolder }),
	]);

	const note = sprints.find((candidate) => candidate.name === name);
	if (note === undefined) return { state: "not-found", name };

	return { state: "available", kanbanTag, sprint: detailOf(note), groups: groupByEpic({ name, tasks, sprints, notes }) };
}
