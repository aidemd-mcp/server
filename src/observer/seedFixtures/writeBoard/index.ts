import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import BOARD_COLUMNS from "@/service/observer/kanban/shared/columns/index.js";
import type { FixtureBoardPlan, FixtureTask } from "@/observer/seedFixtures/types/index.js";

/** The folders a sprint-layout board holds: the four board columns, the backlog and archive beside them, and the two record folders. */
const SPRINT_FOLDERS = ["todo", "in-progress", "in-review", "done", "backlog", "archive", "sprints", "epics"];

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

/** The note text of one task: frontmatter (priority, type, tags, the planning fields and `updated` when it has them), then the markdown body whose first heading is the title. */
function renderNote(task: FixtureTask): string {
	const frontmatter = [
		"---",
		`priority: ${task.priority}`,
		`type: ${task.type}`,
		"tags: []",
		...planningLines(task),
		...(task.updated === undefined ? [] : [`updated: "${task.updated}"`]),
		"---",
	].join("\n");
	return `${frontmatter}\n${task.markdown ?? `# ${task.title}`}\n`;
}

/** A record note: its frontmatter lines, then a title heading and one `[[slug]]` link per task. */
function renderRecord({ lines, title, slugs }: { lines: string[]; title: string; slugs: string[] }): string {
	const body = [`# ${title}`, ...slugs.map((slug) => `- [[${slug}]]`)].join("\n");
	return `---\n${lines.join("\n")}\n---\n${body}\n`;
}

/** Writes `sprints/<name>.md`, `epics/<slug>.md` and `roadmap.md` of a sprint-layout board; each record links the tasks tagged with it. */
async function writeRecords({
	boardFolder,
	tasks,
	plan,
}: {
	boardFolder: string;
	tasks: FixtureTask[];
	plan: FixtureBoardPlan;
}): Promise<void> {
	for (const sprint of plan.sprints) {
		const lines = [`goal: ${sprint.goal}`, `start: ${sprint.start}`, `end: ${sprint.end}`, `status: ${sprint.status}`];
		const slugs = tasks.filter((task) => task.sprint === sprint.name).map((task) => task.slug);
		await writeFile(join(boardFolder, "sprints", `${sprint.name}.md`), renderRecord({ lines, title: sprint.name, slugs }), "utf-8");
	}

	for (const epic of plan.epics) {
		const lines = [
			`title: ${epic.title}`,
			`goal: ${epic.goal}`,
			...(epic.target === undefined ? [] : [`target: ${epic.target}`]),
			`status: ${epic.status}`,
		];
		const slugs = tasks.filter((task) => task.epic === epic.slug).map((task) => task.slug);
		await writeFile(join(boardFolder, "epics", `${epic.slug}.md`), renderRecord({ lines, title: epic.title, slugs }), "utf-8");
	}

	await writeFile(join(boardFolder, "roadmap.md"), plan.roadmap, "utf-8");
}

/**
 * Writes a board under the brain: `<brainPath>/kanban/<kanbanTag>/<folder>/<slug>.md` for each task. Without a
 * `plan` the board is in the old layout, with all five column folders created so an empty column still reads as
 * a column. With a `plan` it is in the sprint layout: the column folders, `backlog`, `archive`, `sprints` and
 * `epics`, plus a note per sprint and epic of the plan (each linking the tasks tagged with it) and `roadmap.md`.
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

	const folders = plan === undefined ? BOARD_COLUMNS.map((column) => column.id) : SPRINT_FOLDERS;
	for (const folder of folders) {
		await mkdir(join(boardFolder, folder), { recursive: true });
	}

	for (const task of tasks) {
		await writeFile(join(boardFolder, task.column, `${task.slug}.md`), renderNote(task), "utf-8");
	}

	if (plan !== undefined) await writeRecords({ boardFolder, tasks, plan });
}
