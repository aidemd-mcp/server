import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { TaskFolderId } from "@/service/observer/kanban/types/index.js";
import type { FixtureBoardPlan, FixtureEpic, FixtureSprint, FixtureTask } from "@/observer/seedFixtures/types/index.js";

/** The path under a board's folder of each task folder: the four board columns sit in `board/`, `backlog` and `archive` beside it. */
const BOARD_FOLDERS = {
	todo: "board/todo",
	"in-progress": "board/in-progress",
	"in-review": "board/in-review",
	done: "board/done",
	backlog: "backlog",
	archive: "archive",
} as const satisfies Record<TaskFolderId, string>;

/** The two record folders a board holds only when it has a plan. */
const PLAN_FOLDERS = ["sprints", "epics"];

/** The frontmatter lines a task's planning fields add, in the order the kanban guide lists them; a field the task does not set adds none. */
function planningLines(task: FixtureTask): string[] {
	return [
		...(task.sprint === undefined ? [] : [`sprint: ${task.sprint}`]),
		...(task.epic === undefined ? [] : [`epic: ${task.epic}`]),
		...(task.blockedBy === undefined ? [] : [`blocked-by: [${task.blockedBy.join(", ")}]`]),
		...(task.related === undefined ? [] : [`related: [${task.related.join(", ")}]`]),
		...(task.target === undefined ? [] : [`target: ${task.target}`]),
	];
}

/** The note text of one task: its `raw` text as it is, else frontmatter (priority, type, tags, the planning fields, `created` and `updated` when it has them), then the markdown body whose first heading is the title. */
function renderNote(task: FixtureTask): string {
	if (task.raw !== undefined) return task.raw;
	const frontmatter = [
		"---",
		`priority: ${task.priority}`,
		`type: ${task.type}`,
		"tags: []",
		...planningLines(task),
		...(task.created === undefined ? [] : [`created: "${task.created}"`]),
		...(task.updated === undefined ? [] : [`updated: "${task.updated}"`]),
		"---",
	].join("\n");
	return `${frontmatter}\n${task.markdown ?? `# ${task.title}`}\n`;
}

/** A record note: its frontmatter lines, then the title heading; a record carries no links. */
function renderRecord({ lines, title }: { lines: string[]; title: string }): string {
	return `---\n${lines.join("\n")}\n---\n# ${title}\n`;
}

/** The note text of one sprint: its `raw` text as it is, else its goal, the dates it has and its status. */
function renderSprint(sprint: FixtureSprint): string {
	if ("raw" in sprint) return sprint.raw;
	const lines = [
		`goal: ${sprint.goal}`,
		...(sprint.start === undefined ? [] : [`start: ${sprint.start}`]),
		...(sprint.end === undefined ? [] : [`end: ${sprint.end}`]),
		`status: ${sprint.status}`,
	];
	return renderRecord({ lines, title: sprint.name });
}

/** The note text of one epic: its `raw` text as it is, else its title, goal, target when set and status. */
function renderEpic(epic: FixtureEpic): string {
	if ("raw" in epic) return epic.raw;
	const lines = [
		`title: ${epic.title}`,
		`goal: ${epic.goal}`,
		...(epic.target === undefined ? [] : [`target: ${epic.target}`]),
		`status: ${epic.status}`,
	];
	return renderRecord({ lines, title: epic.title });
}

/** Writes `sprints/<name>.md` and `epics/<slug>.md` of a board with a plan. */
async function writeRecords({ boardFolder, plan }: { boardFolder: string; plan: FixtureBoardPlan }): Promise<void> {
	for (const sprint of plan.sprints) {
		await writeFile(join(boardFolder, "sprints", `${sprint.name}.md`), renderSprint(sprint), "utf-8");
	}

	for (const epic of plan.epics) {
		await writeFile(join(boardFolder, "epics", `${epic.slug}.md`), renderEpic(epic), "utf-8");
	}
}

/**
 * Writes a board under the brain: `<brainPath>/kanban/<kanbanTag>/<path of its column>/<slug>.md` for each task.
 * Every board gets `board/todo`, `board/in-progress`, `board/in-review` and `board/done` (the four columns sit in
 * `board/`), `backlog` and `archive`, created even when empty so an empty column still reads as a column.
 * With a `plan` it also gets `sprints` and `epics`, with a note per sprint and epic of the plan;
 * without one neither folder exists. A note's text is written as given when it carries `raw`.
 */
export default async function writeBoard({
	brainPath,
	kanbanTag,
	tasks,
	plan,
}: {
	brainPath: string;
	kanbanTag: string;
	tasks: FixtureTask[];
	plan?: FixtureBoardPlan;
}): Promise<void> {
	const boardFolder = join(brainPath, "kanban", kanbanTag);

	const taskFolders = Object.values(BOARD_FOLDERS);
	const folders = plan === undefined ? taskFolders : [...taskFolders, ...PLAN_FOLDERS];
	for (const folder of folders) {
		await mkdir(join(boardFolder, folder), { recursive: true });
	}

	for (const task of tasks) {
		await writeFile(join(boardFolder, BOARD_FOLDERS[task.column], `${task.slug}.md`), renderNote(task), "utf-8");
	}

	if (plan !== undefined) await writeRecords({ boardFolder, plan });
}
