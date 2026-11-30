import type { FixtureScenario } from "@/observer/seedFixtures/types/index.js";
import KANBAN_TAG from "@/observer/seedFixtures/scenarios/shared/kanbanTag/index.js";
import SPRINT_NAMES from "@/observer/seedFixtures/scenarios/shared/sprintNames/index.js";
import sprintPlan from "@/observer/seedFixtures/scenarios/shared/sprintPlan/index.js";
import boardTasks from "@/observer/seedFixtures/scenarios/shared/tasks/index.js";
import idle from "@/observer/seedFixtures/scenarios/idle/index.js";

/**
 * `s-no-sprint`: the idle scenario's project, in a folder of its own, whose board is in the sprint layout with
 * no active sprint. The current sprint is still planned, so it is the board's `next`, and every task tagged
 * with it sits back in `backlog/`, leaving the four columns empty.
 */
export default function noActiveSprint(): FixtureScenario {
	const { project } = idle();
	const tasks = boardTasks({ large: false }).map((entry) =>
		entry.sprint === SPRINT_NAMES.current ? { ...entry, column: "backlog" as const } : entry,
	);

	return {
		id: "noActiveSprint",
		label: "s-no-sprint",
		project: {
			...project,
			folderName: "ticketing-service",
			board: { kanbanTag: KANBAN_TAG, tasks, plan: sprintPlan({ active: false }) },
		},
	};
}
