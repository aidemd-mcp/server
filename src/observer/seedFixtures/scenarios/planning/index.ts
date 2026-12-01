import type { FixtureScenario } from "@/observer/seedFixtures/types/index.js";
import KANBAN_TAG from "@/observer/seedFixtures/scenarios/shared/kanbanTag/index.js";
import idle from "@/observer/seedFixtures/scenarios/idle/index.js";
import boardPlan from "./boardPlan/index.js";
import boardTasks from "./boardTasks/index.js";

/**
 * `s-roadmap`: the idle scenario's project, in a folder of its own, whose board holds every edge case the
 * roadmap, the sprint details, the epics and the backlog show. They live on a board of their own, never the shared
 * one, so the handoff's column counts that every session scenario is checked against stay as they are. The cases
 * are listed in `boardPlan` (sprints and epics) and `boardTasks` (tasks, blockers and broken notes).
 */
export default function planning(): FixtureScenario {
	const { project } = idle();

	return {
		id: "planning",
		label: "s-roadmap",
		project: {
			...project,
			folderName: "release-planner",
			board: { kanbanTag: KANBAN_TAG, tasks: boardTasks(), plan: boardPlan() },
		},
	};
}
