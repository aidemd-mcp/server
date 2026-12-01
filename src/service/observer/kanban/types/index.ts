/** The on-disk task folder names (brain kanban guide, `kanban/kanban.md`): the four columns, kept in `board/`, and `backlog`, which sits beside it. */
export type BoardColumnId = "backlog" | "todo" | "in-progress" | "in-review" | "done";

/** What the newest session reported that the board needs: its kanban tag. Missing when not reported. */
export interface ReportedLocation {
	/** The project's kanban tag the session reported. */
	kanbanTag?: string;
}

/** Answer when the board cannot be located: the observer renders the reason, detail and hint. */
export interface BoardUnavailable {
	state: "unavailable";
	/**
	 * Why the board is unavailable. Each reason names the locating step that
	 * failed (observer brief commitment 110):
	 * - `no-brain-config`: the project has no `.aide/config/brain.aide` (`parseBrainAide` kind `missing`).
	 * - `brain-config-unreadable`: the config cannot be read (kind `unreadable`, `malformed-frontmatter` or `malformed-body`).
	 * - `no-kanban-field`: the config declares no `kanban` field, or its `kanban.path` is not filled in yet.
	 * - `kanban-field-malformed`: the `kanban` field is present but faulty (other than its source).
	 * - `unsupported-source`: `kanban.source` names a board kind other than `folder`.
	 * - `kanban-folder-missing`: the kanban folder is not an absolute path or is not a folder that exists.
	 * - `no-kanban-tag`: no session has reported a kanban tag.
	 * - `board-folder-missing`: the tag is not a single folder name, or its folder inside the kanban folder is missing.
	 *
	 * `board-read-failed` is set by a caller whose call to `board/read` threw (it
	 * violates this module's never-throw contract), with the error in `detail`, so
	 * the page never shows a folder as missing when the read itself broke.
	 */
	reason:
		| "no-kanban-tag"
		| "board-folder-missing"
		| "board-read-failed"
		| "no-brain-config"
		| "brain-config-unreadable"
		| "no-kanban-field"
		| "kanban-field-malformed"
		| "unsupported-source"
		| "kanban-folder-missing";
	/** Names the path or value that was checked. */
	detail: string;
	/** What the user can do about it: the reason's text from `shared/boardHints`. */
	hint: string;
}

/** The four board columns: every column folder except `backlog`, which sits beside the board. */
export type SprintColumnId = Exclude<BoardColumnId, "backlog">;

/** Every task folder a task note can sit in: the four columns, `backlog` and `archive`. */
export type TaskFolderId = BoardColumnId | "archive";

/** A flag the reader puts on a task it shows: why the task is out of the ordinary in the view it appears in. */
export type TaskMark = "duplicated" | "unknown-sprint" | "unknown-epic";

/** One task on the board: either parsed from its note, or marked unreadable. */
export type BoardTask =
	| {
			state: "readable";
			/** The note's file name without `.md`. */
			slug: string;
			/** The task folder the note sits in. */
			column: TaskFolderId;
			/** The first `# ` heading of the note, else the slug. */
			title: string;
			/** The frontmatter priority; p2 when absent or unknown. */
			priority: "p0" | "p1" | "p2" | "p3";
			/** The frontmatter `type`, when a non-empty string. */
			type?: string;
			/** The frontmatter `tags` as strings. */
			tags: string[];
			/** The frontmatter `updated` as a string, when present. */
			updated?: string;
			/** The frontmatter `created` as a string, when present; a YAML date is rendered like `updated`. */
			created?: string;
			/** True when the session record's `## Kanban` section names this slug. */
			inSession: boolean;
			/** The frontmatter `sprint`: the name of the sprint the task is tagged with, when a non-empty string. */
			sprint?: string;
			/** The frontmatter `epic`: the slug of the epic the task belongs to, when a non-empty string. */
			epic?: string;
			/** The frontmatter `blocked-by`: slugs of tasks that must finish first; absent when empty. */
			blockedBy?: string[];
			/** The frontmatter `related`: slugs of related tasks; absent when empty. */
			related?: string[];
			/** The frontmatter `target`: the date or text the task aims at, dates rendered `YYYY-MM-DD`. */
			target?: string;
			/** Why the task is out of the ordinary in the view it appears in; absent when none. */
			marks?: TaskMark[];
	  }
	| {
			state: "unreadable";
			/** The note's file name without `.md`. */
			slug: string;
			/** The task folder the note sits in. */
			column: TaskFolderId;
			/** Why the note could not be parsed or read. */
			reason: string;
			/** True when the session record's `## Kanban` section names this slug. */
			inSession: boolean;
			/** Why the task is out of the ordinary in the view it appears in; absent when none. */
			marks?: TaskMark[];
	  };

/** A task whose note was parsed: the only kind a board column holds. */
export type ReadableTask = Extract<BoardTask, { state: "readable" }>;

/** One column of the board with its tasks. */
export interface BoardColumn {
	id: SprintColumnId;
	label: "Todo" | "In Progress" | "In Review" | "Done";
	tasks: ReadableTask[];
}

/** The lifecycle a sprint note's `status` names. */
export type SprintStatus = "planned" | "active" | "closed";

/** One sprint note read from `sprints/`: its frontmatter, or why it could not be read. */
export type SprintNote =
	| {
			state: "readable";
			/** The note's file name without `.md`: the name tasks tag themselves with. */
			name: string;
			/** The frontmatter `goal`, when a string. */
			goal?: string;
			/** The frontmatter `start`, dates rendered `YYYY-MM-DD`. */
			start?: string;
			/** The frontmatter `end`, dates rendered `YYYY-MM-DD`. */
			end?: string;
			/** The frontmatter `status`; `unknown` when absent or not a `SprintStatus`. */
			status: SprintStatus | "unknown";
	  }
	| {
			state: "unreadable";
			/** The note's file name without `.md`. */
			name: string;
			/** Why the note could not be read or parsed. */
			reason: string;
	  };

/** A run of calendar days, `YYYY-MM-DD` on both sides, the end day included. */
export interface Span {
	start: string;
	end: string;
}

/** A sprint as the board and the backlog show it. */
export interface SprintSummary {
	name: string;
	goal?: string;
	start?: string;
	end?: string;
}

/** The sprint a sprint board shows: the one active sprint, none (with the next planned one), or a conflict of several. */
export type BoardSprint =
	| { state: "active"; sprint: SprintSummary }
	| { state: "none"; next: SprintSummary | null }
	| { state: "conflict"; active: SprintSummary[] };

/** A located board: four columns, in `SPRINT_COLUMNS` order, and the sprint they show. */
export interface Board {
	state: "available";
	/** The project's kanban tag. */
	kanbanTag: string;
	/** Absolute path of the project folder, which holds `board/` and the folders beside it. */
	boardFolder: string;
	columns: BoardColumn[];
	sprint: BoardSprint;
}

/** Result of reading the board. */
export type BoardResult = Board | BoardUnavailable;

/** Result of reading one task. */
export type TaskReadResult =
	| {
			state: "found";
			slug: string;
			column: TaskFolderId;
			/** The note's full text exactly as stored. */
			markdown: string;
			task: BoardTask;
			/** The `blocked-by` then `related` slugs of the task that have no note in any task folder; `[]` when none. */
			missingRefs: string[];
	  }
	| { state: "not-found"; slug: string }
	| { state: "refused"; slug: string; detail: string }
	| BoardUnavailable;

/** The lifecycle an epic note's `status` names. */
export type EpicStatus = "open" | "done";

/** One epic note read from `epics/`: its frontmatter, or why it could not be read. */
export type EpicNote =
	| {
			state: "readable";
			/** The note's file name without `.md`: the slug tasks name in their `epic` field. */
			slug: string;
			/** The frontmatter `title`, else the slug. */
			title: string;
			/** The frontmatter `goal`, when a string. */
			goal?: string;
			/** The frontmatter `target`, dates rendered `YYYY-MM-DD`. */
			target?: string;
			/** The frontmatter `status`; `unknown` when absent or not an `EpicStatus`. */
			status: EpicStatus | "unknown";
	  }
	| {
			state: "unreadable";
			/** The note's file name without `.md`. */
			slug: string;
			/** Why the note could not be read or parsed. */
			reason: string;
	  };

/** The status the tasks give an epic: `done` by its note, `in-progress` once a member is started, else `backlog`. */
export type DerivedEpicStatus = "backlog" | "in-progress" | "done";

/**
 * An epic note with its derived counts and status: `total` tasks name it, `done` of them sit in
 * `done/` or `archive/`, and `derived` is the status the note and its tasks give together.
 */
export type EpicEntry = EpicNote & { done: number; total: number; derived: DerivedEpicStatus };

/** The unarchived tasks of one planned or active sprint, whatever folder each sits in. */
export interface BacklogGroup {
	sprint: SprintSummary & { status: "planned" | "active" };
	tasks: BoardTask[];
}

/** An epic as the backlog's filter offers it: the slug tasks name and the title to show. */
export interface EpicOption {
	slug: string;
	title: string;
}

/** The unarchived tasks naming one sprint that is not planned or active, and why it is not listed as a group. */
export interface BacklogOtherSprint {
	name: string;
	/** `closed` and `unknown-status` are readable notes, `unreadable` a note that failed, `missing` a name with no note. */
	reason: "closed" | "unknown-status" | "unreadable" | "missing";
	tasks: BoardTask[];
}

/** The backlog, read on request: every unarchived task, grouped by the sprint it is tagged with. */
export interface AvailableBacklog {
	state: "available";
	kanbanTag: string;
	groups: BacklogGroup[];
	/** Tasks tagged with a sprint that is closed, of unknown status, unreadable or has no note, by sprint name. */
	otherSprints: BacklogOtherSprint[];
	/** Tasks tagged with no sprint, and notes that could not be parsed. */
	unassigned: BoardTask[];
	/** Sprint notes that could not be read, with why. */
	unreadableSprints: { name: string; reason: string }[];
	/** Every epic note, for the page's epic filter. */
	epicOptions: EpicOption[];
}

/** Result of the backlog read. */
export type BacklogResult = AvailableBacklog | BoardUnavailable;

/** An epic with every task that names it, archived ones included: `total` equals `tasks.length`. */
export type EpicWithTasks = EpicEntry & { tasks: BoardTask[] };

/** The epics, read on request: each with its derived done count and its tasks, in roadmap order. */
export interface AvailableEpics {
	state: "available";
	kanbanTag: string;
	epics: EpicWithTasks[];
	/** Tasks naming an epic that has no readable note. */
	unknownEpic: BoardTask[];
}

/** Result of the epics read. */
export type EpicsResult = AvailableEpics | BoardUnavailable;

/** One sprint under an epic (or the no-epic group): how many of that group's tasks it holds and how many are done. */
export interface RoadmapSprint {
	name: string;
	status: SprintStatus | "unknown";
	/** The sprint's span; null when its note is unreadable or undated. */
	span: Span | null;
	/** The group's tasks that name this sprint. */
	total: number;
	/** Those of them sitting in `done/` or `archive/`. */
	done: number;
	/** Why the sprint note could not be read; absent for a readable note. */
	unreadable?: string;
}

/** One epic's row of the roadmap: its span and the sprints its tasks name. */
export interface RoadmapRow {
	epic: EpicEntry;
	/** The earliest start and latest end over the epic's dated sprints; null when none is dated. */
	span: Span | null;
	sprints: RoadmapSprint[];
}

/** One dated sprint on the roadmap's time axis. */
export interface RoadmapAxisSprint {
	name: string;
	status: SprintStatus | "unknown";
	start: string;
	end: string;
}

/** The roadmap, derived on request from the tasks' fields and the sprint and epic notes: no task, slug or blocker in it. */
export interface AvailableRoadmap {
	state: "available";
	kanbanTag: string;
	/** Every epic note, in roadmap order. */
	rows: RoadmapRow[];
	/** The sprints of tasks that name no epic, or one no note describes. */
	noEpic: RoadmapSprint[];
	/** Every dated sprint note, tasks or none, in sprint order. */
	sprints: RoadmapAxisSprint[];
}

/** Result of the roadmap read. */
export type RoadmapResult = AvailableRoadmap | BoardUnavailable;

/** A board located and ready to read: what every planning read starts from. Internal. */
export interface OpenedSprintBoard {
	state: "sprint";
	boardFolder: string;
	kanbanTag: string;
	/** The session record's `## Kanban` section text. */
	sessionKanban: string;
}

/** A task a sprint's task names in `blocked-by`, with whether it is finished: `missing` when no note has that slug. */
export interface SprintBlocker {
	slug: string;
	/** `done` in `done/` or `archive/`, `open` in any other folder (unreadable notes included), `missing` when no task has the slug. */
	state: "done" | "open" | "missing";
}

/** One task of an opened sprint with the blockers it names. */
export interface SprintTask {
	task: BoardTask;
	blockers: SprintBlocker[];
}

/** The tasks of one epic inside an opened sprint; `epic` is null for tasks with no epic or one no note describes. */
export interface SprintGroup {
	epic: EpicEntry | null;
	tasks: SprintTask[];
}

/** The sprint an opened sprint read describes: its summary, its status and, for an unreadable note, why. */
export type SprintDetail = SprintSummary & {
	status: SprintStatus | "unknown";
	/** Why the sprint note could not be read; absent for a readable note. */
	unreadable?: string;
};

/** One sprint, opened on request: every task naming it, grouped by epic in roadmap order, each with its blockers. */
export interface AvailableSprint {
	state: "available";
	kanbanTag: string;
	sprint: SprintDetail;
	groups: SprintGroup[];
}

/** Result of reading one sprint. */
export type SprintResult =
	| AvailableSprint
	| { state: "not-found"; name: string }
	| { state: "refused"; name: string; detail: string }
	| BoardUnavailable;
