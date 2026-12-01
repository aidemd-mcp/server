import type { FixtureBoardPlan } from "@/observer/seedFixtures/types/index.js";

/**
 * The sprint and epic notes of `s-roadmap`, one for each case the roadmap, the sprint details, the epics and the
 * backlog have to show.
 *
 * Sprints, oldest first: `2025-12-s1` closed; `2026-01-s1` closed and dated, named by no task; `2026-11-s3`
 * active, shared by two epics and by tasks with no epic; `2026-12-spike` of a status that is none of the three
 * and overlapping the active sprint and the next one; `2026-12-s1` planned; `2026-12-s2` planned and crossing the
 * year end; `later` planned with no dates; `broken-sprint` unreadable. The dates run from December 2025 to
 * January 2027, more than a year across two year ends.
 *
 * Epics: `observer` (work under way), `scoring` (with a target), `onboarding` (nothing started), `cli` (done),
 * `someday-ideas` (its only task names the dateless sprint, so nothing is scheduled) and `broken-epic`
 * (unreadable).
 */
export default function boardPlan(): FixtureBoardPlan {
	return {
		sprints: [
			{ name: "2025-12-s1", goal: "Freeze the event schema", start: "2025-12-08", end: "2025-12-21", status: "closed" },
			{ name: "2026-01-s1", goal: "Quiet sprint nobody tagged", start: "2026-01-05", end: "2026-01-18", status: "closed" },
			{ name: "2026-11-s3", goal: "Show the sprint board and rank misaligned specs", start: "2026-11-23", end: "2026-12-06", status: "active" },
			{
				name: "2026-12-spike",
				raw: "---\ngoal: Try server-sent events\nstart: 2026-11-30\nend: 2026-12-10\nstatus: paused\n---\n# 2026-12-spike\n",
			},
			{ name: "2026-12-s1", goal: "Plan views for the backlog, epics and roadmap", start: "2026-12-07", end: "2026-12-20", status: "planned" },
			{ name: "2026-12-s2", goal: "Year-end report and onboarding", start: "2026-12-21", end: "2027-01-03", status: "planned" },
			{ name: "later", goal: "Work nobody has dated yet", status: "planned" },
			{ name: "broken-sprint", raw: "This note lost its frontmatter.\n" },
		],
		epics: [
			{ slug: "observer", title: "Observer page", goal: "Show what every session of a project is doing", status: "open" },
			{ slug: "scoring", title: "Spec scoring", goal: "Rank specs so the next agent starts in the right place", target: "2026-12-20", status: "open" },
			{ slug: "onboarding", title: "Onboarding", goal: "Get a new project from install to first session", status: "open" },
			{ slug: "cli", title: "Terminal commands", goal: "Keep the command line as capable as the tools", status: "done" },
			{ slug: "someday-ideas", title: "Someday ideas", goal: "Ideas with no date", status: "open" },
			{ slug: "broken-epic", raw: "This note lost its frontmatter.\n" },
		],
	};
}
