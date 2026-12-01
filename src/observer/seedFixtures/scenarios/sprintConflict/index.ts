import type { FixtureScenario } from "@/observer/seedFixtures/types/index.js";
import KANBAN_TAG from "@/observer/seedFixtures/scenarios/shared/kanbanTag/index.js";
import SPRINT_NAMES from "@/observer/seedFixtures/scenarios/shared/sprintNames/index.js";
import sprintPlan from "@/observer/seedFixtures/scenarios/shared/sprintPlan/index.js";
import boardTasks from "@/observer/seedFixtures/scenarios/shared/tasks/index.js";
import idle from "@/observer/seedFixtures/scenarios/idle/index.js";

/**
 * `s-two-active`: the idle scenario's project, in a folder of its own, whose board has two sprint notes
 * marked `active`: the current sprint and the one after it. The tasks of both sit in the columns (the next
 * sprint's two backlog tasks move to Todo), so the board holds both sprints' work.
 */
export default function sprintConflict(): FixtureScenario {
	const { project } = idle();
	const plan = sprintPlan({ active: true });
	const tasks = boardTasks({ large: false }).map((entry) =>
		entry.sprint === SPRINT_NAMES.next ? { ...entry, column: "todo" as const } : entry,
	);

	return {
		id: "sprintConflict",
		label: "s-two-active",
		project: {
			...project,
			folderName: "dispatch-service",
			board: {
				kanbanTag: KANBAN_TAG,
				tasks,
				plan: {
					...plan,
					sprints: plan.sprints.map((sprint) =>
						sprint.name === SPRINT_NAMES.next && "status" in sprint ? { ...sprint, status: "active" as const } : sprint,
					),
				},
			},
		},
	};
}
