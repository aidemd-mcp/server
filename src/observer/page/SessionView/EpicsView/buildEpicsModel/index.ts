import type { AvailableEpics, BoardTask, DerivedEpicStatus } from "@/types/index.js";
import FOLDER_LABELS from "@/service/observer/kanban/shared/folderLabels/index.js";
import type { EpicRowModel, EpicsModel, PlanningItem } from "@/observer/page/types/index.js";
import buildPlanningTaskRow from "@/observer/page/SessionView/buildPlanningTaskRow/index.js";

const STATUS_WORDS: Record<DerivedEpicStatus, "Backlog" | "In Progress" | "Done"> = {
	backlog: "Backlog",
	"in-progress": "In Progress",
	done: "Done",
};

/** The sprint text of a task in an epic: `No sprint`, `<name> (no such sprint)` when the reader marked it, else the name. */
function describeSprint({ task }: { task: BoardTask }): string {
	if (task.state === "unreadable" || task.sprint === undefined) return "No sprint";
	return task.marks?.includes("unknown-sprint") ? `${task.sprint} (no such sprint)` : task.sprint;
}

/** A task of an epic as a row with its folder label; its sprint text replaces the `Unknown sprint` chip and the epic badge is left out. */
function buildEpicItem({ task }: { task: BoardTask }): PlanningItem {
	const row = buildPlanningTaskRow({ task: { ...task, marks: task.marks?.filter((mark) => mark !== "unknown-sprint") } });
	return { row: { ...row, epic: null, sprint: describeSprint({ task }) }, state: FOLDER_LABELS[task.column] };
}

/**
 * The Epics view's model: one row per epic in the order the read gave them, done ones included (title
 * or slug, goal, the status the tasks derive as `Backlog` / `In Progress` / `Done`, an `Unknown status
 * in note` chip when the note's own status was unknown, `Target <date>` when set, `<done>/<total> done`),
 * each with its tasks in the read's order, folder label and sprint worded. An epic note that could not
 * be read is a row with its reason and its tasks. The tasks naming an epic with no readable note follow
 * as their own list with their folder labels (empty when none).
 */
export default function buildEpicsModel({ result }: { result: AvailableEpics }): EpicsModel {
	const rows = result.epics.map((epic): EpicRowModel => {
		const progress = `${epic.done}/${epic.total} done`;
		const items = epic.tasks.map((task) => buildEpicItem({ task }));
		if (epic.state === "unreadable") return { kind: "unreadable", slug: epic.slug, reason: epic.reason, progress, items };
		return {
			kind: "epic",
			slug: epic.slug,
			title: epic.title,
			goal: epic.goal ?? null,
			status: STATUS_WORDS[epic.derived],
			noteChip: epic.status === "unknown" ? "Unknown status in note" : null,
			target: epic.target === undefined ? null : `Target ${epic.target}`,
			progress,
			items,
		};
	});
	const unknownEpic = result.unknownEpic.map((task): PlanningItem => ({ row: buildPlanningTaskRow({ task }), state: FOLDER_LABELS[task.column] }));
	return { rows, unknownEpic };
}
