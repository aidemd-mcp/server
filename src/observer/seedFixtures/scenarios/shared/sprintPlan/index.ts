import type { FixtureBoardPlan } from "@/observer/seedFixtures/types/index.js";
import SPRINT_NAMES from "@/observer/seedFixtures/scenarios/shared/sprintNames/index.js";

/**
 * The shared board's `roadmap.md`: the observer epic's tasks then the scoring epic's, in rank order. The scoring
 * list ranks `aide-validate-path-scope` above `aide-score-misaligned-rank`, its blocker, and ends on a link to
 * a task that does not exist; the Unplanned list names a task whose epic has no note.
 */
const ROADMAP = `# Roadmap

## [[observer|Observer page]]
1. [[viewer-reconnect]]
2. [[install-root-intent]]
3. [[brain-path-spaces]]

## [[scoring|Spec scoring]]
1. [[aide-validate-path-scope]]
2. [[aide-score-misaligned-rank]]
3. [[golden-plan-steps]]
4. [[retired-ranking-pass]]

## Unplanned
1. [[cli-spec-search]]
`;

/**
 * The sprints, epics and roadmap of the shared QA board. Three sprints: `2026-11-s2` closed, `2026-11-s3`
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
		roadmap: ROADMAP,
	};
}
