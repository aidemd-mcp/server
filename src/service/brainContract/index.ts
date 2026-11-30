/** A required section that is read at runtime from the brain config; it is never written into the brain. */
type LiveSectionEntry = {
	marker: string;
	field: string;
	purpose: string;
	role: "live";
};

/** A required section whose body is written into the brain at setup, at the brain-relative `seedPath`. */
type SeedSectionEntry = {
	marker: string;
	field: string;
	purpose: string;
	role: "seed";
	seedPath: string;
};

/** One required body section of the brain config: live entries carry no `seedPath`, seed entries always do. */
export type BrainSectionContractEntry = LiveSectionEntry | SeedSectionEntry;

/**
 * The one published source of the brain config's required-section contract.
 * The parser enforces it, provisionBrain's repair draws from it, and agents
 * read it through `aide_init`'s brain config step. The array order is the
 * required body order. Adding a required section is one appended entry here
 * plus the matching block in the bundled template; existing entries never
 * reorder.
 */
const brainContract = [
	{
		marker: "orientation",
		field: "orientation",
		purpose:
			"Runtime briefing aide_brain returns when an agent reaches for the brain: which tools reach it and which entry points to start from.",
		role: "live",
	},
	{
		marker: "config",
		field: "config",
		purpose:
			"Backend-specific wiring and seeding flow /aide:brain config runs: fill unwired launcher slots, run sync, then seed the brain.",
		role: "live",
	},
	{
		marker: "playbook-index",
		field: "playbookIndex",
		purpose:
			"Coding-playbook index seeded into the brain; routes each task to the playbook sections that apply.",
		role: "seed",
		seedPath: "coding-playbook/coding-playbook.md",
	},
	{
		marker: "study-playbook",
		field: "studyPlaybook",
		purpose:
			"Playbook navigation guide the study-playbook skill sends agents to before they write or review code.",
		role: "seed",
		seedPath: "coding-playbook/study-playbook.md",
	},
	{
		marker: "update-playbook",
		field: "updatePlaybook",
		purpose:
			"Playbook maintenance guide /aide:update-playbook follows when conventions are added, changed, or removed.",
		role: "seed",
		seedPath: "coding-playbook/update-playbook.md",
	},
	{
		marker: "research-index",
		field: "researchIndex",
		purpose:
			"Research index seeded into the brain; domain research is filed under it by domain.",
		role: "seed",
		seedPath: "research/research.md",
	},
	{
		marker: "kanban-index",
		field: "kanbanIndex",
		purpose:
			"Kanban index the kanban skill sends agents to first: the per-project folders (the active sprint's board columns, backlog, archive, sprints, epics and roadmap), the task format, priorities, project linking, the cleanup rules, how to reach the tasks, and a link to each operation's guide.",
		role: "seed",
		seedPath: "kanban/kanban.md",
	},
	{
		marker: "kanban-create",
		field: "kanbanCreate",
		purpose:
			"Kanban guide for creating a task: gather its details, propose where it lands, then write it with its sprint, epic and roadmap links.",
		role: "seed",
		seedPath: "kanban/guide/create.md",
	},
	{
		marker: "kanban-work",
		field: "kanbanWork",
		purpose:
			"Kanban guide for working a task: pick it, plan, implement, test and self-review it behind the user's approval gates.",
		role: "seed",
		seedPath: "kanban/guide/work.md",
	},
	{
		marker: "kanban-manage",
		field: "kanbanManage",
		purpose:
			"Kanban guide for viewing the active sprint's board and the backlog, applying the cleanup rules, and moving tasks.",
		role: "seed",
		seedPath: "kanban/guide/manage.md",
	},
	{
		marker: "kanban-move",
		field: "kanbanMove",
		purpose:
			"Kanban guide for moving the current session's task to a named board column or to the backlog.",
		role: "seed",
		seedPath: "kanban/guide/move.md",
	},
	{
		marker: "kanban-complete",
		field: "kanbanComplete",
		purpose:
			"Kanban guide for moving the current session's task to In Review, or to Done, in the active sprint.",
		role: "seed",
		seedPath: "kanban/guide/complete.md",
	},
	{
		marker: "kanban-stash",
		field: "kanbanStash",
		purpose:
			"Kanban guide for saving the session's changes, decisions, open questions and remaining work into the current task.",
		role: "seed",
		seedPath: "kanban/guide/stash.md",
	},
	{
		marker: "kanban-review",
		field: "kanbanReview",
		purpose:
			"Kanban guide for reviewing the current task's changes and running the fix cycle when changes are requested.",
		role: "seed",
		seedPath: "kanban/guide/review.md",
	},
	{
		marker: "kanban-plan-sprint",
		field: "kanbanPlanSprint",
		purpose:
			"Kanban guide for planning a sprint: name it with its goal and dates, and tag the backlog tasks it will hold.",
		role: "seed",
		seedPath: "kanban/guide/plan-sprint.md",
	},
	{
		marker: "kanban-start-sprint",
		field: "kanbanStartSprint",
		purpose:
			"Kanban guide for starting a planned sprint: refused while another is active, it marks the sprint active, then moves its tasks onto the board.",
		role: "seed",
		seedPath: "kanban/guide/start-sprint.md",
	},
	{
		marker: "kanban-close-sprint",
		field: "kanbanCloseSprint",
		purpose:
			"Kanban guide for closing the active sprint: unfinished tasks return to the backlog for the sprint the user names, done tasks are archived, and the sprint is marked closed last.",
		role: "seed",
		seedPath: "kanban/guide/close-sprint.md",
	},
	{
		marker: "kanban-rank",
		field: "kanbanRank",
		purpose:
			"Kanban guide for ranking the roadmap one level at a time, with a blocked task kept after its blockers unless the user confirms the named exception.",
		role: "seed",
		seedPath: "kanban/guide/rank.md",
	},
	{
		marker: "kanban-epic",
		field: "kanbanEpic",
		purpose:
			"Kanban guide for creating or editing an epic, changing which tasks belong to it, and marking it done.",
		role: "seed",
		seedPath: "kanban/guide/epic.md",
	},
] as const satisfies readonly BrainSectionContractEntry[];

export default brainContract;

/** Camel-case field name of a required section, derived from the contract. */
export type BrainSectionField = (typeof brainContract)[number]["field"];

/** Kebab-case marker name of a required section, derived from the contract. */
export type BrainSectionMarker = (typeof brainContract)[number]["marker"];
