import compareTasks from "@/service/observer/kanban/shared/compareTasks/index.js";
import buildEpicEntries from "@/service/observer/kanban/shared/buildEpicEntries/index.js";
import markUnknownEpic from "@/service/observer/kanban/shared/markUnknownEpic/index.js";
import orderEpics from "@/service/observer/kanban/shared/orderEpics/index.js";
import resolveBlockers from "@/service/observer/kanban/sprint/read/resolveBlockers/index.js";
import type { BoardTask, EpicNote, ReadableTask, SprintGroup, SprintNote, SprintTask } from "@/service/observer/kanban/types/index.js";

/**
 * Groups the readable tasks that name a sprint by epic, each task with its blockers. Groups follow
 * `orderEpics` over every task of the board, so the order matches the roadmap's; only epics with a
 * task in the sprint get a group. The last group, `epic: null`, holds the tasks with no epic or one
 * no note describes (the latter marked `unknown-epic`); it is left out when empty. Inside a group
 * tasks follow `compareTasks`. Blockers are resolved against every task of the board. Pure; never
 * throws; does not mutate its input.
 */
export default function groupByEpic({
	name,
	tasks,
	sprints,
	notes,
}: {
	name: string;
	tasks: BoardTask[];
	sprints: SprintNote[];
	notes: EpicNote[];
}): SprintGroup[] {
	const bySlug = new Map(tasks.map((task) => [task.slug, task]));
	const members = markUnknownEpic({
		tasks: tasks.filter((task): task is ReadableTask => task.state === "readable" && task.sprint === name),
		notes,
	}).sort(compareTasks);
	const withBlockers = (task: BoardTask): SprintTask => ({ task, blockers: resolveBlockers({ task, bySlug }) });

	const { epics } = buildEpicEntries({ notes, tasks });
	const groups: SprintGroup[] = orderEpics({ epics, tasks, sprints }).map(({ epic }) => ({
		epic,
		tasks: members.filter((task) => task.state === "readable" && task.epic === epic.slug).map(withBlockers),
	}));

	const known = new Set(notes.map((note) => note.slug));
	const loose = members.filter((task) => task.state === "readable" && (task.epic === undefined || !known.has(task.epic)));
	return [...groups.filter((group) => group.tasks.length > 0), ...(loose.length > 0 ? [{ epic: null, tasks: loose.map(withBlockers) }] : [])];
}
