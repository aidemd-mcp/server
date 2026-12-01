import type { FixtureBoardPlan } from "@/observer/seedFixtures/types/index.js";
import SPRINT_NAMES from "@/observer/seedFixtures/scenarios/shared/sprintNames/index.js";

/**
 * The sprints and epics of the shared QA board. Three sprints: `2026-11-s2` closed, `2026-11-s3`
 * (`active` when given, else planned, which leaves the board with no active sprint) and `2026-12-s1` planned.
 * Three epics: `observer`, `scoring` (with a target date) and `cli` (done).
 */
export default function sprintPlan({ active }: { active: boolean }): FixtureBoardPlan {
	return {
		sprints: [
			{
				name: SPRINT_NAMES.closed,
				goal: "Land the event log and the first board view",
				start: "2026-11-09",
				end: "2026-11-22",
				status: "closed",
			},
			{
				name: SPRINT_NAMES.current,
				goal: "Show the sprint board and rank misaligned specs",
				start: "2026-11-23",
				end: "2026-12-06",
				status: active ? "active" : "planned",
			},
			{
				name: SPRINT_NAMES.next,
				goal: "Plan views for the backlog, epics and roadmap",
				start: "2026-12-07",
				end: "2026-12-20",
				status: "planned",
			},
		],
		epics: [
			{ slug: "observer", title: "Observer page", goal: "Show what every session of a project is doing", status: "open" },
			{ slug: "scoring", title: "Spec scoring", goal: "Rank specs so the next agent starts in the right place", target: "2026-12-20", status: "open" },
			{ slug: "cli", title: "Terminal commands", goal: "Keep the command line as capable as the tools", status: "done" },
		],
	};
}
