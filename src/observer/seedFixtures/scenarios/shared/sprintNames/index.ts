/** The names of the shared board's three sprints: tasks tag themselves with them and `sprintPlan` writes a note for each. */
const SPRINT_NAMES = {
	/** The closed sprint the archived Done tasks belong to. */
	closed: "2026-11-s2",
	/** The sprint the board's columns show: active in most scenarios, planned in `s-no-sprint`. */
	current: "2026-11-s3",
	/** The planned sprint two backlog tasks are tagged with. */
	next: "2026-12-s1",
} as const;

export default SPRINT_NAMES;
