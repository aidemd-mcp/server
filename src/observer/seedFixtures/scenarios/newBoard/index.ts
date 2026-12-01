import type { FixtureScenario } from "@/observer/seedFixtures/types/index.js";
import KANBAN_TAG from "@/observer/seedFixtures/scenarios/shared/kanbanTag/index.js";
import boardTasks from "@/observer/seedFixtures/scenarios/shared/tasks/index.js";
import idle from "@/observer/seedFixtures/scenarios/idle/index.js";

/**
 * `s-new-board`: the idle scenario's project, in a folder of its own, whose board has no sprints yet: no
 * `sprints/` or `epics/` folder, and tasks naming no sprint and no epic. The tasks sit in the columns and
 * the backlog as they would on a board nobody has planned.
 */
export default function newBoard(): FixtureScenario {
	const { project } = idle();
	const tasks = boardTasks({ large: false }).map(({ sprint: _sprint, epic: _epic, ...entry }) => entry);

	return {
		id: "newBoard",
		label: "s-new-board",
		project: {
			...project,
			folderName: "invoicing-service",
			board: { kanbanTag: KANBAN_TAG, tasks },
		},
	};
}
