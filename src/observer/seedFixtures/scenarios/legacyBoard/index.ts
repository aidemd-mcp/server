import type { FixtureScenario } from "@/observer/seedFixtures/types/index.js";
import KANBAN_TAG from "@/observer/seedFixtures/scenarios/shared/kanbanTag/index.js";
import boardTasks from "@/observer/seedFixtures/scenarios/shared/tasks/index.js";
import idle from "@/observer/seedFixtures/scenarios/idle/index.js";

/**
 * `s-old-board`: the idle scenario's project, in a folder of its own, whose board is still in the old layout:
 * today's five column folders, no sprints, epics or roadmap, and tasks with no planning fields.
 */
export default function legacyBoard(): FixtureScenario {
	const { project } = idle();

	return {
		id: "legacyBoard",
		label: "s-old-board",
		project: {
			...project,
			folderName: "invoicing-service",
			board: { kanbanTag: KANBAN_TAG, tasks: boardTasks({ large: false, legacy: true }) },
		},
	};
}
